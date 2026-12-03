// Conector DataJud (API pública do CNJ). Sem dependências, Node 18+.
// Fonte do contrato: https://datajud-wiki.cnj.jus.br/api-publica/
import { criarEvento, dormir, ordenarPorData, paraIso } from '../comum.mjs';
import { tribunalPorCodigo } from './tribunais.mjs';

export const URL_BASE = 'https://api-publica.datajud.cnj.jus.br';

export class ErroDataJud extends Error {
  constructor(codigo, mensagem, extra = {}) {
    super(mensagem);
    this.name = 'ErroDataJud';
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}

// ---------- número do processo ----------

/** Só os dígitos, se forem exatamente 20. Aceita com ou sem máscara. */
export function limparNumero(texto) {
  const d = String(texto ?? '').replace(/[\s.\-]/g, '');
  return /^\d{20}$/.test(d) ? d : null;
}

export function formatarNumero(digitos) {
  const d = limparNumero(digitos);
  if (!d) return null;
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16, 20)}`;
}

/**
 * Dígito verificador (Resolução CNJ 65/2008, módulo 97 base 10): DD = 98 menos o resto de
 * (sequencial, ano, J, TR, origem e "00", colados nessa ordem) dividido por 97.
 * Conferir é o inverso: com o DD no fim, o número todo dá resto 1.
 */
export function digitoVerificadorEsperado(sequencial, ano, j, tr, origem) {
  const base = BigInt(`${sequencial}${ano}${j}${tr}${origem}00`);
  return String(98n - (base % 97n)).padStart(2, '0');
}

/**
 * Valida o número único e já separa as partes.
 * Devolve { ok: true, digitos, mascara, partes, tribunal } ou { ok: false, motivo }.
 */
export function validarNumero(texto) {
  const digitos = limparNumero(texto);
  if (!digitos) return { ok: false, motivo: 'o número do processo precisa ter 20 dígitos (com ou sem pontos e traço)' };
  const partes = {
    sequencial: digitos.slice(0, 7),
    dv: digitos.slice(7, 9),
    ano: digitos.slice(9, 13),
    j: digitos.slice(13, 14),
    tr: digitos.slice(14, 16),
    origem: digitos.slice(16, 20),
  };
  const esperado = digitoVerificadorEsperado(partes.sequencial, partes.ano, partes.j, partes.tr, partes.origem);
  if (esperado !== partes.dv) {
    return { ok: false, motivo: `dígito verificador não confere (o número traz "-${partes.dv}" e o certo seria "-${esperado}"); confira se foi digitado direito` };
  }
  const ano = Number(partes.ano);
  const anoAtual = new Date().getFullYear();
  if (ano < 1900 || ano > anoAtual + 1) return { ok: false, motivo: `ano do processo fora do esperado (${partes.ano})` };
  const tribunal = tribunalPorCodigo(partes.j, partes.tr);
  return { ok: true, digitos, mascara: formatarNumero(digitos), partes, tribunal };
}

export const urlDoIndice = (alias, base = URL_BASE) => `${base}/api_publica_${alias}/_search`;

export const consultaPorNumero = (digitos) => ({ query: { match: { numeroProcesso: digitos } } });

// ---------- normalização ----------

function textoDosComplementos(lista) {
  if (!Array.isArray(lista)) return '';
  return lista
    .map((c) => {
      const rotulo = c?.nome ?? c?.descricao ?? '';
      const valor = c?.valor !== undefined && c?.valor !== null && c?.valor !== '' ? String(c.valor) : '';
      if (rotulo && valor && String(rotulo) !== valor) return `${rotulo}: ${valor}`;
      return rotulo || valor;
    })
    .filter(Boolean)
    .join('; ');
}

/**
 * Transforma a resposta do DataJud em { processos[], eventos[] }.
 * Um mesmo processo pode vir em mais de um grau (G1, G2, JE...): cada grau é um item de processos[].
 */
export function normalizarResposta(json, referencia) {
  const hits = json?.hits?.hits ?? [];
  const processos = [];
  const eventos = [];
  for (const h of hits) {
    const s = h?._source ?? {};
    const grau = s.grau ?? '';
    processos.push({
      numero: s.numeroProcesso ?? referencia,
      tribunal: s.tribunal ?? '',
      grau,
      classe: s.classe?.nome ?? '',
      orgaoJulgador: s.orgaoJulgador?.nome ?? '',
      assuntos: (s.assuntos ?? []).flat().map((a) => a?.nome).filter(Boolean),
      ajuizadoEm: paraIso(s.dataAjuizamento),
      atualizadoEm: paraIso(s.dataHoraUltimaAtualizacao),
      movimentos: (s.movimentos ?? []).length,
    });
    for (const m of s.movimentos ?? []) {
      const complemento = textoDosComplementos(m.complementosTabelados);
      const orgao = m.orgaoJulgador?.nomeOrgao ?? m.orgaoJulgador?.nome ?? '';
      const detalhe = [complemento, orgao && `Órgão: ${orgao}`, grau && `Grau: ${grau}`].filter(Boolean).join('\n');
      eventos.push(
        criarEvento({
          conector: 'datajud',
          referencia,
          data: m.dataHora,
          titulo: m.nome ?? `Movimento ${m.codigo ?? ''}`.trim(),
          detalhe,
          chave: [grau, m.dataHora, m.codigo, m.nome, complemento].join('|'),
        }),
      );
    }
  }
  // O DataJud às vezes registra o mesmo andamento duas vezes (mesmo grau, hora, código e complemento).
  // Para o cliente é um fato só: fica o primeiro.
  const unicos = [...new Map(eventos.map((e) => [e.id, e])).values()];
  return { processos, eventos: ordenarPorData(unicos) };
}

// ---------- chamada à API ----------

function mensagemDoErro(status, corpo) {
  if (status === 401 || status === 403) {
    return 'a API recusou a chave (erro ' + status + '). O CNJ pode ter trocado a chave pública: pegue a atual em https://datajud-wiki.cnj.jus.br/api-publica/acesso e atualize DATAJUD_API_KEY';
  }
  if (status === 404) return 'índice do tribunal não encontrado na API pública (erro 404)';
  if (status === 429) return 'a API do DataJud está sobrecarregada (erro 429). Tente de novo em alguns minutos';
  if (status === 504) return 'a API do DataJud demorou demais (erro 504, cerca de 60 segundos). Não adianta repetir na hora: tente mais tarde';
  if (status >= 500) return `a API do DataJud falhou (erro ${status}). Tente mais tarde`;
  return `a API respondeu com erro ${status}${corpo ? `: ${String(corpo).slice(0, 120)}` : ''}`;
}

/**
 * Faz uma chamada POST _search com as regras que a API pública exige na prática:
 *  - 429: repete até 3 vezes, esperando 2 s, 4 s, 8 s (ou o Retry-After);
 *  - 504: NÃO repete (já levou ~60 s; repetir só piora a fila);
 *  - outros 5xx: repete uma vez;
 *  - resposta 200 com _shards.failed > 0 e nenhum resultado: erro, nunca "processo não existe".
 * Devolve { json, status, ms }.
 */
export async function pesquisar(alias, corpo, { chave, fetchFn = fetch, base = URL_BASE, timeoutMs = 70000, esperaBaseMs = 2000, tentativas429 = 3 } = {}) {
  if (!chave) {
    throw new ErroDataJud('sem_chave', 'falta a chave: defina DATAJUD_API_KEY (veja .env.example). É a chave pública do CNJ, em https://datajud-wiki.cnj.jus.br/api-publica/acesso');
  }
  if (!alias || /[^a-z0-9-]/.test(alias) || alias.includes('*')) {
    throw new ErroDataJud('alias_invalido', `alias de tribunal inválido: "${alias}" (curinga api_publica_* não funciona: a API responde 504)`);
  }
  let repeticoes429 = 0;
  let repetiu5xx = false;
  for (;;) {
    const t0 = Date.now();
    let resp;
    try {
      resp = await fetchFn(urlDoIndice(alias, base), {
        method: 'POST',
        headers: { Authorization: `APIKey ${chave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const expirou = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      throw new ErroDataJud(expirou ? 'tempo_esgotado' : 'rede', expirou ? `sem resposta em ${Math.round(timeoutMs / 1000)} s` : `falha de rede: ${e?.cause?.code ?? e?.message ?? e}`);
    }
    const ms = Date.now() - t0;
    const texto = await resp.text();
    let json = null;
    try { json = JSON.parse(texto); } catch { /* corpo que não é JSON */ }

    if (resp.status === 429 && repeticoes429 < tentativas429) {
      const espera = Number(resp.headers?.get?.('retry-after')) * 1000 || esperaBaseMs * 2 ** repeticoes429;
      repeticoes429++;
      await dormir(espera);
      continue;
    }
    if (resp.status >= 500 && resp.status !== 504 && !repetiu5xx) {
      repetiu5xx = true;
      await dormir(esperaBaseMs);
      continue;
    }
    if (!resp.ok) throw new ErroDataJud(`http_${resp.status}`, mensagemDoErro(resp.status, texto), { status: resp.status, ms });
    if (!json) throw new ErroDataJud('resposta_invalida', 'a API respondeu 200 mas o corpo não é JSON', { status: resp.status, ms });
    const falhas = json?._shards?.failed ?? 0;
    const achou = (json?.hits?.hits ?? []).length;
    if (falhas > 0 && achou === 0) {
      throw new ErroDataJud('resposta_incompleta', `a API respondeu com ${falhas} parte(s) do índice falhando e nenhum resultado. Isso NÃO quer dizer que o processo não existe: tente de novo mais tarde`, { status: resp.status, ms });
    }
    return { json, status: resp.status, ms, parcial: falhas > 0 };
  }
}

/**
 * Interface comum dos conectores: referencia (número do processo) -> { processos, eventos, tribunal, parcial }.
 * O diff contra o estado guardado fica por conta de quem chama (consultar.mjs ou o portal).
 */
export async function buscarAtualizacoes(referencia, opcoes = {}) {
  const v = validarNumero(referencia);
  if (!v.ok) throw new ErroDataJud('numero_invalido', v.motivo);
  if (!v.tribunal.alias) throw new ErroDataJud('tribunal_fora_da_api', `${v.tribunal.motivo}. Use outro conector ou lance os andamentos à mão`);
  const { json, ms, parcial } = await pesquisar(v.tribunal.alias, consultaPorNumero(v.digitos), opcoes);
  const { processos, eventos } = normalizarResposta(json, v.mascara);
  if (!processos.length) {
    throw new ErroDataJud(
      'nao_encontrado',
      'o processo não apareceu no DataJud. Pode ser muito recente (a base atrasa de 24 a 48 horas), estar em segredo de justiça (a API pública não traz) ou o tribunal ainda não enviou os dados',
      { ms },
    );
  }
  return { numero: v.mascara, tribunal: v.tribunal, processos, eventos, ms, parcial };
}
