// Conector DJEN: comunicações e intimações do Diário de Justiça Eletrônico Nacional, pela API pública do
// Comunica PJe (CNJ). Sem dependências, Node 18+, sem chave.
//
// Regras da API que aprendemos na prática (por isso o código se comporta assim):
//  - itensPorPagina vai até 50; acima disso a API falha calada. Aqui o teto é 50.
//  - Chamadas em rajada derrubam a API com erro 500: espaçamos cada chamada (padrão 500 ms) e repetimos com espera.
//  - IP de fora do Brasil recebe 403. Rode o conector de um computador ou servidor no Brasil.
//  - O número da OAB pode estar cadastrado com sufixo (A, O) conforme o tribunal: por isso a busca tenta variantes.
//  - O campo "texto" vem em HTML: sempre sanitizado antes de virar texto do andamento.
import { criarEvento, dormir, limparHtml, ordenarPorData } from '../comum.mjs';

export const URL_PADRAO = 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
export const ITENS_MAXIMO = 50;
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SE', 'SP', 'TO'];

export class ErroDjen extends Error {
  constructor(codigo, mensagem, extra = {}) {
    super(mensagem);
    this.name = 'ErroDjen';
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}

// ---------- entrada ----------

/** Aceita "12345", "12.345", "12345A", "12345-A". Devolve { numero: '12345', sufixo: 'A' | '' } ou null. */
export function lerOab(texto) {
  const m = /^\s*(\d{1,3}(?:\.?\d{3})?|\d{1,7})\s*-?\s*([A-Za-z]?)\s*$/.exec(String(texto ?? ''));
  if (!m) return null;
  const numero = m[1].replace(/\./g, '');
  if (!/^\d{1,7}$/.test(numero)) return null;
  return { numero, sufixo: m[2].toUpperCase() };
}

export function validarUf(uf) {
  const u = String(uf ?? '').trim().toUpperCase();
  return UFS.includes(u) ? u : null;
}

/** Os valores de numeroOab que vamos tentar: o número puro e, se pedido, com cada sufixo (12345, 12345A, 12345O). */
export function variantesOab(oab, sufixos = ['A', 'O']) {
  const base = oab.numero;
  const lista = oab.sufixo ? [`${base}${oab.sufixo}`] : [base, ...sufixos.map((s) => `${base}${s}`)];
  return [...new Set(lista)];
}

/** AAAA-MM-DD em horário de Brasília, andando `dias` para trás (0 = hoje). */
export function diaBrasilia(dias = 0, agora = Date.now()) {
  return new Date(agora - 3 * 3600e3 - dias * 86400e3).toISOString().slice(0, 10);
}

export function validarData(texto) {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto ?? '') && !Number.isNaN(Date.parse(`${texto}T00:00:00Z`)) ? texto : null;
}

export function montarUrl({ base = URL_PADRAO, numeroOab, ufOab, numeroProcesso, siglaTribunal, inicio, fim, pagina = 1, itens = ITENS_MAXIMO }) {
  const u = new URL(base);
  if (numeroOab) u.searchParams.set('numeroOab', numeroOab);
  if (ufOab) u.searchParams.set('ufOab', ufOab);
  if (numeroProcesso) u.searchParams.set('numeroProcesso', numeroProcesso);
  if (siglaTribunal) u.searchParams.set('siglaTribunal', siglaTribunal);
  if (inicio) u.searchParams.set('dataDisponibilizacaoInicio', inicio);
  if (fim) u.searchParams.set('dataDisponibilizacaoFim', fim);
  u.searchParams.set('pagina', String(pagina));
  u.searchParams.set('itensPorPagina', String(Math.min(Math.max(1, itens), ITENS_MAXIMO)));
  return u;
}

// ---------- normalização ----------

const mascarar = (d) => (/^\d{20}$/.test(d) ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16, 20)}` : d);

/** Um item da API vira um evento no formato comum. O id do item da API é a chave: ler de novo não duplica. */
export function normalizarItem(item, referencia, { limiteTexto = 700 } = {}) {
  const processo = item.numeroprocessocommascara || mascarar(String(item.numero_processo ?? item.numeroProcesso ?? ''));
  const tipo = item.tipoComunicacao || 'Comunicação';
  let texto = limparHtml(item.texto);
  if (texto.length > limiteTexto) texto = `${texto.slice(0, limiteTexto).trimEnd()}...`;
  const advogados = (item.destinatarioadvogados ?? []).map((d) => d?.advogado?.nome).filter(Boolean);
  const detalhe = [
    processo && `Processo: ${processo}`,
    item.siglaTribunal && `Tribunal: ${item.siglaTribunal}`,
    item.nomeOrgao && `Órgão: ${item.nomeOrgao}`,
    item.nomeClasse && `Classe: ${item.nomeClasse}`,
    advogados.length ? `Advogado(s): ${advogados.join(', ')}` : '',
    texto && `Texto: ${texto}`,
    item.link && `Link: ${item.link}`,
  ]
    .filter(Boolean)
    .join('\n');
  return criarEvento({
    conector: 'djen',
    referencia,
    processo,
    data: item.data_disponibilizacao ?? item.datadisponibilizacao,
    titulo: item.tipoDocumento && item.tipoDocumento !== tipo ? `${tipo} (${item.tipoDocumento})` : tipo,
    detalhe,
    chave: `djen:${item.id ?? item.hash ?? `${processo}|${item.data_disponibilizacao}|${texto.slice(0, 80)}`}`,
  });
}

// ---------- chamada à API ----------

function mensagemDoErro(status, corpo) {
  if (status === 403) return 'a API recusou (erro 403). Isso acontece com IP de fora do Brasil: rode o conector de um computador ou servidor no Brasil';
  if (status === 429) return 'a API do DJEN limitou as chamadas (erro 429). Espere alguns minutos';
  if (status >= 500) return `a API do DJEN falhou (erro ${status}${corpo ? `: ${String(corpo).slice(0, 100)}` : ''}). Costuma ser sobrecarga ou rajada de chamadas: tente mais tarde`;
  return `a API respondeu com erro ${status}`;
}

/** Uma página, com repetição (2 s, 4 s, 8 s) para 429 e 5xx. 403 e outros 4xx não repetem. */
export async function buscarPagina(url, { fetchFn = fetch, esperaBaseMs = 2000, tentativas = 3, timeoutMs = 40000 } = {}) {
  let ultimoErro;
  for (let i = 0; i <= tentativas; i++) {
    const t0 = Date.now();
    try {
      const r = await fetchFn(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
      const texto = await r.text();
      const ms = Date.now() - t0;
      if (r.ok) {
        let json;
        try {
          json = JSON.parse(texto);
        } catch {
          throw new ErroDjen('resposta_invalida', 'a API respondeu 200 mas o corpo não é JSON', { ms });
        }
        if (json?.status === 'error') throw new ErroDjen('erro_da_api', `a API respondeu erro: ${json.message ?? 'sem mensagem'}`, { ms });
        return { itens: Array.isArray(json?.items) ? json.items : [], total: Number(json?.count ?? 0), ms };
      }
      ultimoErro = new ErroDjen(`http_${r.status}`, mensagemDoErro(r.status, texto), { status: r.status, ms });
      if (r.status !== 429 && r.status < 500) throw ultimoErro;
    } catch (e) {
      if (e instanceof ErroDjen && !/^http_(429|5)/.test(e.codigo)) throw e;
      ultimoErro = e instanceof ErroDjen ? e : new ErroDjen(e?.name === 'TimeoutError' ? 'tempo_esgotado' : 'rede', e?.name === 'TimeoutError' ? `sem resposta em ${Math.round(timeoutMs / 1000)} s` : `falha de rede: ${e?.cause?.code ?? e?.message ?? e}`);
    }
    if (i < tentativas) await dormir(esperaBaseMs * 2 ** i);
  }
  throw ultimoErro;
}

/** Todas as páginas de uma busca, com pausa entre chamadas. Devolve { itens, ms, paginas }. */
export async function buscarTudo(parametros, { pausaMs = 500, maxPaginas = 40, fetchFn = fetch, esperaBaseMs, base } = {}) {
  const itens = [];
  let ms = 0;
  let paginas = 0;
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const url = montarUrl({ ...parametros, base, pagina, itens: ITENS_MAXIMO });
    const r = await buscarPagina(url, { fetchFn, esperaBaseMs });
    ms += r.ms;
    paginas++;
    itens.push(...r.itens);
    if (r.itens.length < ITENS_MAXIMO || (r.total > 0 && itens.length >= r.total)) break;
    await dormir(pausaMs);
  }
  return { itens, ms, paginas };
}

/**
 * Interface comum dos conectores: referência -> eventos.
 * A referência é { oab, uf } (todas as variantes de sufixo) ou { processo } (número CNJ só com dígitos).
 */
export async function buscarAtualizacoes(ref, { inicio, fim, sufixos = ['A', 'O'], variantes = true, pausaMs = 500, fetchFn = fetch, esperaBaseMs, base } = {}) {
  const opcoes = { pausaMs, fetchFn, esperaBaseMs, base };
  let consultas;
  let rotulo;
  if (ref.processo) {
    const digitos = String(ref.processo).replace(/\D/g, '');
    if (digitos.length !== 20) throw new ErroDjen('processo_invalido', 'o número do processo precisa ter 20 dígitos');
    consultas = [{ numeroProcesso: digitos, inicio, fim }];
    rotulo = mascarar(digitos);
  } else {
    const oab = lerOab(ref.oab);
    const uf = validarUf(ref.uf);
    if (!oab) throw new ErroDjen('oab_invalida', 'número da OAB inválido (use só o número, como 12345)');
    if (!uf) throw new ErroDjen('uf_invalida', 'UF da OAB inválida (use a sigla, como SP)');
    consultas = (variantes ? variantesOab(oab, sufixos) : [oab.numero]).map((n) => ({ numeroOab: n, ufOab: uf, inicio, fim }));
    rotulo = `OAB-${oab.numero}-${uf}`;
  }
  const porId = new Map();
  let ms = 0;
  let primeira = true;
  for (const c of consultas) {
    if (!primeira) await dormir(pausaMs);
    primeira = false;
    const r = await buscarTudo(c, opcoes);
    ms += r.ms;
    for (const item of r.itens) {
      const e = normalizarItem(item, rotulo);
      porId.set(e.id, e);
    }
  }
  return { referencia: rotulo, eventos: ordenarPorData([...porId.values()]), ms, consultas: consultas.length };
}
