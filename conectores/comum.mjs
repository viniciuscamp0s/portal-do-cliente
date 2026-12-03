// Peças comuns a todos os conectores. Sem dependências (Node 18+).
//
// Todo conector entrega o mesmo formato de evento e guarda o último estado lido, para imprimir só o que é novo.
//
//   buscarAtualizacoes(referencia) -> eventos[]
//
//   evento = {
//     id,          // estável: o mesmo fato lido duas vezes tem o mesmo id
//     conector,    // 'datajud', 'djen', 'webhook' ou 'manual'
//     referencia,  // o que foi consultado (número do processo, OAB, protocolo...)
//     processo,    // número do caso a que o fato se refere, quando a fonte informa (senão, igual à referência ou '')
//     data,        // ISO 8601, quando o fato aconteceu
//     titulo,      // o termo como a fonte escreve (pode ser técnico)
//     detalhe,     // complemento em texto puro, ou ''
//     origem,      // sempre 'conector' (no portal, a coluna caso_eventos.origem)
//   }
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Identificador curto e estável de um conjunto de partes. */
export function hashDe(partes) {
  return createHash('sha1').update(partes.map((p) => String(p ?? '')).join('\u001f')).digest('hex').slice(0, 20);
}

/** Converte data da fonte (ISO, AAAAMMDDHHMMSS ou AAAA-MM-DD) em ISO 8601. Devolve null se não entender. */
export function paraIso(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const s = String(valor).trim();
  const compacta = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?$/.exec(s);
  if (compacta) {
    const [, a, m, d, h = '00', mi = '00', se = '00'] = compacta;
    const iso = `${a}-${m}-${d}T${h}:${mi}:${se}.000Z`;
    return Number.isNaN(Date.parse(iso)) ? null : iso;
  }
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (br) return paraIso(`${br[3]}${br[2]}${br[1]}`);
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Monta um evento no formato comum. Quem chama dá a chave que faz o fato ser único. */
export function criarEvento({ conector, referencia, processo = '', data, titulo, detalhe = '', chave }) {
  const iso = paraIso(data);
  return {
    id: hashDe([conector, referencia, chave ?? `${iso}|${titulo}|${detalhe}`]),
    conector,
    referencia,
    processo: String(processo ?? ''),
    data: iso,
    titulo: String(titulo ?? '').trim(),
    detalhe: String(detalhe ?? '').trim(),
    origem: 'conector',
  };
}

/** Do mais antigo para o mais novo (evento sem data vai para o fim). */
export function ordenarPorData(eventos) {
  return [...eventos].sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999') || a.id.localeCompare(b.id));
}

/** Tira o HTML de um texto da fonte e devolve texto puro, em parágrafos curtos. */
export function limparHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|li|tr|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Compara a leitura de agora com o estado guardado.
 * Primeira leitura: guarda tudo como ponto de partida e não devolve nada como novo
 * (senão o cliente receberia o histórico inteiro do processo de uma vez).
 */
export function diferenca(estado, eventos, { baseNaPrimeira = true } = {}) {
  const vistos = new Set(estado?.ids ?? []);
  const primeira = !estado;
  const novos = primeira && baseNaPrimeira ? [] : eventos.filter((e) => !vistos.has(e.id));
  return { primeira, novos, total: eventos.length };
}

/** Nome de arquivo seguro para uma referência (só letras, números, ponto e hífen). */
export function nomeSeguro(referencia) {
  return String(referencia).replace(/[^A-Za-z0-9.-]+/g, '_').slice(0, 80) || 'sem-nome';
}

export function arquivoDeEstado(pastaDoConector, referencia) {
  return join(pastaDoConector, 'estado', `${nomeSeguro(referencia)}.json`);
}

export function lerEstado(arquivo) {
  if (!existsSync(arquivo)) return null;
  try {
    return JSON.parse(readFileSync(arquivo, 'utf8'));
  } catch {
    return null; // estado ilegível conta como primeira leitura: melhor que parar o conector
  }
}

export function gravarEstado(arquivo, estado) {
  mkdirSync(dirname(arquivo), { recursive: true });
  const tmp = `${arquivo}.tmp`;
  writeFileSync(tmp, JSON.stringify(estado, null, 2));
  renameSync(tmp, arquivo); // troca inteira: queda no meio não deixa estado pela metade
}

/**
 * Lê o estado e calcula o que é novo, SEM gravar. Devolve { primeira, novos, total, confirmar }.
 * Quem entrega os novos (imprime, grava JSON, manda ao webhook) chama confirmar() só depois que a entrega deu certo:
 * se o webhook estiver fora do ar, o estado não anda e a próxima leitura entrega de novo. Nada se perde.
 */
export function prepararLeitura(arquivo, referencia, eventos, { agora = () => new Date(), baseNaPrimeira = true } = {}) {
  const estado = lerEstado(arquivo);
  const r = diferenca(estado, eventos, { baseNaPrimeira });
  const confirmar = () => {
    const ids = [...new Set([...(estado?.ids ?? []), ...eventos.map((e) => e.id)])];
    gravarEstado(arquivo, { referencia, ids, ultimaLeitura: agora().toISOString() });
  };
  return { ...r, confirmar };
}

/** Atalho: lê, calcula e já grava o estado (use só quando não há entrega que possa falhar). */
export function aplicarLeitura(arquivo, referencia, eventos, { gravar = true, agora = () => new Date() } = {}) {
  const { confirmar, ...r } = prepararLeitura(arquivo, referencia, eventos, { agora });
  if (gravar) confirmar();
  return r;
}

export const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Carrega .env da raiz sem sobrescrever o que já está no ambiente. Aceita KEY=valor, com ou sem aspas. */
export function carregarEnv(arquivo = join(RAIZ, '.env')) {
  if (!existsSync(arquivo)) return;
  for (const linha of readFileSync(arquivo, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(linha);
    if (!m || linha.trim().startsWith('#')) continue;
    let v = m[2];
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined && v !== '') process.env[m[1]] = v;
  }
}

/** Lê argumentos: --flag, --chave valor (comValor) e --chave [valor] (valorOpcional). O resto vai em posicionais. */
export function lerArgumentos(argv, comValor = [], valorOpcional = []) {
  const flags = {};
  const posicionais = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const nome = a.slice(2);
      if (comValor.includes(nome)) flags[nome] = argv[++i];
      else if (valorOpcional.includes(nome) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[nome] = argv[++i];
      else flags[nome] = true;
    } else posicionais.push(a);
  }
  return { flags, posicionais };
}

/** Mostra os eventos novos em texto, um bloco por evento. */
export function imprimirEventos(eventos, escrever = console.log) {
  for (const e of eventos) {
    const dia = e.data ? e.data.slice(0, 10) : 'sem data';
    escrever(`- ${dia}  ${e.titulo}`);
    if (e.detalhe) for (const l of e.detalhe.split('\n').slice(0, 6)) escrever(`    ${l}`);
  }
}

// ---------- entrega em webhook (qualquer CRM recebe) ----------

/** Assinatura HMAC-SHA256 do corpo, em hexadecimal. O receptor refaz a conta com o mesmo segredo. */
export function assinar(corpo, segredo) {
  return createHmac('sha256', segredo).update(corpo).digest('hex');
}

/** Confere a assinatura em tempo constante. */
export function conferirAssinatura(corpo, segredo, recebida) {
  if (!segredo || !recebida) return false;
  const esperado = Buffer.from(`sha256=${assinar(corpo, segredo)}`);
  const veio = Buffer.from(String(recebida));
  return esperado.length === veio.length && timingSafeEqual(esperado, veio);
}

/** Monta o corpo que todo conector manda ao webhook. */
export function montarPayload({ conector, referencia, primeira, eventos, lidoEm = new Date() }) {
  return { versao: 1, tipo: 'caso.eventos', conector, referencia, lido_em: lidoEm.toISOString(), primeira_leitura: !!primeira, eventos };
}

/**
 * POST do payload em JSON. Cabeçalhos: X-Portal-Evento, X-Portal-Entrega (id estável: o receptor ignora repetição)
 * e, com segredo, X-Portal-Assinatura: sha256=<hex>. Só http e https.
 * Repete até 3 vezes (2 s, 4 s, 8 s) em falha de rede, 429 e 5xx; 4xx não repete. Lança erro se não entregar.
 */
export async function enviarWebhook(url, payload, { segredo = '', fetchFn = fetch, esperaBaseMs = 2000, tentativas = 3, timeoutMs = 20000 } = {}) {
  let alvo;
  try {
    alvo = new URL(url);
  } catch {
    throw new Error('WEBHOOK_URL não é um endereço válido');
  }
  if (!/^https?:$/.test(alvo.protocol)) throw new Error('WEBHOOK_URL precisa começar com http:// ou https://');
  const corpo = JSON.stringify(payload);
  const entrega = hashDe([payload.conector, payload.referencia, ...payload.eventos.map((e) => e.id)]);
  const cabecalhos = { 'Content-Type': 'application/json', 'X-Portal-Evento': payload.tipo, 'X-Portal-Entrega': entrega };
  if (segredo) cabecalhos['X-Portal-Assinatura'] = `sha256=${assinar(corpo, segredo)}`;
  let ultimo = '';
  for (let i = 0; i <= tentativas; i++) {
    try {
      const r = await fetchFn(alvo, { method: 'POST', headers: cabecalhos, body: corpo, signal: AbortSignal.timeout(timeoutMs) });
      if (r.ok) return { status: r.status, tentativas: i + 1, entrega };
      ultimo = `o webhook respondeu ${r.status}`;
      if (r.status < 500 && r.status !== 429) throw new Error(ultimo); // 4xx: repetir não adianta
    } catch (e) {
      if (e.message.startsWith('o webhook respondeu 4')) throw e;
      ultimo = ultimo || `falha de rede: ${e?.cause?.code ?? e?.message ?? e}`;
    }
    if (i < tentativas) await dormir(esperaBaseMs * 2 ** i);
  }
  throw new Error(`não entregou ao webhook depois de ${tentativas + 1} tentativas (${ultimo})`);
}
