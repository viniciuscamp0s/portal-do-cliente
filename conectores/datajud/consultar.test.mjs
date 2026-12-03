import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buscarAtualizacoes, consultaPorNumero, digitoVerificadorEsperado, ErroDataJud, formatarNumero, limparNumero,
  normalizarResposta, pesquisar, urlDoIndice, validarNumero,
} from './lib.mjs';
import { diferenca } from '../comum.mjs';
import { todosOsAliases, tribunalPorCodigo } from './tribunais.mjs';

/** Monta um número CNJ válido a partir das partes (calcula o dígito verificador). */
function numeroValido({ seq = '0000001', ano = '2022', j = '8', tr = '26', origem = '0100' } = {}) {
  return `${seq}${digitoVerificadorEsperado(seq, ano, j, tr, origem)}${ano}${j}${tr}${origem}`;
}

test('limparNumero aceita com e sem máscara e recusa tamanho errado', () => {
  const n = numeroValido();
  assert.equal(limparNumero(n), n);
  assert.equal(limparNumero(formatarNumero(n)), n);
  assert.equal(limparNumero(` ${formatarNumero(n)} `), n);
  assert.equal(limparNumero(n.slice(1)), null);
  assert.equal(limparNumero(`${n}0`), null);
  assert.equal(limparNumero('abc'), null);
  assert.equal(limparNumero(undefined), null);
});

test('formatarNumero põe a máscara NNNNNNN-DD.AAAA.J.TR.OOOO', () => {
  const n = numeroValido({ seq: '1234567', ano: '2021', j: '5', tr: '02', origem: '0001' });
  assert.match(formatarNumero(n), /^\d{7}-\d{2}\.2021\.5\.02\.0001$/);
});

test('validarNumero confere o dígito verificador', () => {
  const n = numeroValido();
  const ok = validarNumero(n);
  assert.equal(ok.ok, true);
  assert.equal(ok.tribunal.alias, 'tjsp');
  assert.equal(ok.mascara, formatarNumero(n));
  assert.equal(ok.partes.origem, '0100');
  // troca um dígito do sequencial: o verificador deixa de bater
  const errado = `${n[0] === '9' ? '8' : '9'}${n.slice(1)}`;
  const r = validarNumero(errado);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /verificador/);
  // dígito verificador trocado
  const dv = n.slice(7, 9);
  const outroDv = dv === '00' ? '01' : '00';
  assert.equal(validarNumero(n.slice(0, 7) + outroDv + n.slice(9)).ok, false);
  assert.equal(validarNumero('123').ok, false);
});

test('validarNumero recusa ano absurdo mesmo com verificador certo', () => {
  assert.equal(validarNumero(numeroValido({ ano: '1800' })).ok, false);
  assert.equal(validarNumero(numeroValido({ ano: '2999' })).ok, false);
});

test('o verificador segue a regra: sequencial, ano, J, TR, origem e dígito (nessa ordem) dão resto 1 na divisão por 97', () => {
  for (const tr of ['01', '13', '26']) {
    const n = numeroValido({ seq: '0012345', ano: '2019', j: '8', tr, origem: '0042' });
    const reordenado = `${n.slice(0, 7)}${n.slice(9)}${n.slice(7, 9)}`; // o dígito verificador vai para o fim
    assert.equal(BigInt(reordenado) % 97n, 1n);
  }
});

test('mapa do tribunal: Justiça Estadual (J=8) pela ordem alfabética das UFs', () => {
  assert.equal(tribunalPorCodigo('8', '26').alias, 'tjsp');
  assert.equal(tribunalPorCodigo('8', '13').alias, 'tjmg');
  assert.equal(tribunalPorCodigo('8', '19').alias, 'tjrj');
  assert.equal(tribunalPorCodigo('8', '21').alias, 'tjrs');
  assert.equal(tribunalPorCodigo('8', '07').alias, 'tjdft');
  assert.equal(tribunalPorCodigo('8', '01').alias, 'tjac');
  assert.equal(tribunalPorCodigo('8', '27').alias, 'tjto');
  assert.equal(tribunalPorCodigo('8', '28').alias, null);
  assert.equal(tribunalPorCodigo('8', '00').alias, null);
});

test('mapa do tribunal: federal, trabalho, eleitoral, superiores e militar', () => {
  assert.equal(tribunalPorCodigo('4', '01').alias, 'trf1');
  assert.equal(tribunalPorCodigo('4', '06').alias, 'trf6');
  assert.equal(tribunalPorCodigo('4', '07').alias, null);
  assert.equal(tribunalPorCodigo('5', '02').alias, 'trt2');
  assert.equal(tribunalPorCodigo('5', '24').alias, 'trt24');
  assert.equal(tribunalPorCodigo('5', '00').alias, 'tst');
  assert.equal(tribunalPorCodigo('5', '25').alias, null);
  assert.equal(tribunalPorCodigo('6', '26').alias, 'tre-sp');
  assert.equal(tribunalPorCodigo('6', '00').alias, 'tse');
  assert.equal(tribunalPorCodigo('3', '00').alias, 'stj');
  assert.equal(tribunalPorCodigo('7', '00').alias, 'stm');
  assert.equal(tribunalPorCodigo('9', '26').alias, 'tjmsp');
  assert.equal(tribunalPorCodigo('9', '13').alias, 'tjmmg');
  assert.equal(tribunalPorCodigo('9', '21').alias, 'tjmrs');
  assert.equal(tribunalPorCodigo('9', '05').alias, null);
});

test('STF, CNJ e segmento inexistente explicam por que não há consulta', () => {
  assert.match(tribunalPorCodigo('1', '00').motivo, /STF/);
  assert.match(tribunalPorCodigo('2', '00').motivo, /CNJ/);
  assert.match(tribunalPorCodigo('0', '00').motivo, /desconhecido/);
});

test('todosOsAliases traz os 91 índices da API pública, sem curinga e sem repetição', () => {
  const lista = todosOsAliases();
  assert.equal(lista.length, 91);
  assert.equal(new Set(lista).size, 91);
  for (const a of ['tjsp', 'tjdft', 'trf1', 'trt24', 'tre-sp', 'tre-df', 'tst', 'tse', 'stj', 'stm', 'tjmsp']) assert.ok(lista.includes(a), a);
  assert.ok(lista.every((a) => /^[a-z0-9-]+$/.test(a)));
});

test('urlDoIndice e consulta seguem o contrato da API', () => {
  assert.equal(urlDoIndice('tjsp'), 'https://api-publica.datajud.cnj.jus.br/api_publica_tjsp/_search');
  assert.deepEqual(consultaPorNumero('123'), { query: { match: { numeroProcesso: '123' } } });
});

// ---------- normalização ----------
const resposta = (movimentos, extra = {}) => ({
  _shards: { failed: 0 },
  hits: {
    hits: [{
      _source: {
        numeroProcesso: 'x', tribunal: 'TJSP', grau: 'G1', classe: { nome: 'Procedimento Comum Cível' },
        orgaoJulgador: { nome: '1ª Vara Cível' }, dataAjuizamento: ['2022', '0110', '000000'].join(''), assuntos: [{ nome: 'Indenização' }],
        movimentos, ...extra,
      },
    }],
  },
});

const MOVS = [
  { codigo: 26, nome: 'Distribuição', dataHora: '2022-01-10T10:00:00.000Z', complementosTabelados: [{ nome: 'sorteio', descricao: 'tipo_de_distribuicao_redistribuicao', valor: 1 }] },
  { codigo: 193, nome: 'Juntada', dataHora: '2022-02-01T13:30:00.000Z' },
];

test('normalizarResposta transforma movimentos em eventos e resume o processo', () => {
  const { processos, eventos } = normalizarResposta(resposta(MOVS), '0000001-00.2022.8.26.0100');
  assert.equal(processos.length, 1);
  assert.equal(processos[0].classe, 'Procedimento Comum Cível');
  assert.equal(processos[0].ajuizadoEm, '2022-01-10T00:00:00.000Z');
  assert.equal(processos[0].movimentos, 2);
  assert.equal(eventos.length, 2);
  assert.equal(eventos[0].titulo, 'Distribuição');
  assert.match(eventos[0].detalhe, /sorteio: 1/);
  assert.match(eventos[0].detalhe, /Grau: G1/);
  assert.equal(eventos[0].conector, 'datajud');
  assert.equal(eventos[1].data, '2022-02-01T13:30:00.000Z');
});

test('normalizarResposta: mesmo andamento em dois graus são dois eventos; ids estáveis', () => {
  const dois = resposta(MOVS);
  dois.hits.hits.push({ _source: { ...dois.hits.hits[0]._source, grau: 'G2' } });
  const a = normalizarResposta(dois, 'r');
  const b = normalizarResposta(dois, 'r');
  assert.equal(a.eventos.length, 4);
  assert.deepEqual(a.eventos.map((e) => e.id), b.eventos.map((e) => e.id));
  assert.equal(new Set(a.eventos.map((e) => e.id)).size, 4);
});

test('normalizarResposta junta andamento registrado duas vezes (mesma hora, código e complemento) em um só', () => {
  const repetido = [...MOVS, { ...MOVS[1] }];
  const { eventos } = normalizarResposta(resposta(repetido), 'r');
  assert.equal(eventos.length, 2);
});

test('diff: um andamento novo aparece sozinho na leitura seguinte', () => {
  const antes = normalizarResposta(resposta(MOVS), 'r').eventos;
  const depois = normalizarResposta(resposta([...MOVS, { codigo: 970, nome: 'Conclusos para despacho', dataHora: '2022-03-01T09:00:00.000Z' }]), 'r').eventos;
  const d = diferenca({ ids: antes.map((e) => e.id) }, depois);
  assert.deepEqual(d.novos.map((e) => e.titulo), ['Conclusos para despacho']);
  assert.equal(diferenca({ ids: depois.map((e) => e.id) }, depois).novos.length, 0);
});

test('normalizarResposta tolera resposta vazia ou estranha', () => {
  assert.deepEqual(normalizarResposta({}, 'r'), { processos: [], eventos: [] });
  assert.equal(normalizarResposta(resposta(undefined), 'r').eventos.length, 0);
});

// ---------- chamada ----------
function api(...passos) {
  const chamadas = [];
  const fetchFn = async (url, opts) => {
    chamadas.push({ url: String(url), opts });
    const p = passos.length > 1 ? passos.shift() : passos[0];
    if (p instanceof Error) throw p;
    const corpo = typeof p.corpo === 'string' ? p.corpo : JSON.stringify(p.corpo ?? {});
    return { ok: p.status >= 200 && p.status < 300, status: p.status, text: async () => corpo, headers: { get: () => null } };
  };
  return { fetchFn, chamadas };
}
const opt = (fetchFn, mais = {}) => ({ chave: 'chave-de-teste', fetchFn, esperaBaseMs: 1, ...mais });

test('pesquisar manda a chave no cabeçalho APIKey e o corpo certo', async () => {
  const { fetchFn, chamadas } = api({ status: 200, corpo: resposta(MOVS) });
  const r = await pesquisar('tjsp', consultaPorNumero('123'), opt(fetchFn));
  assert.equal(r.status, 200);
  assert.equal(chamadas[0].url, 'https://api-publica.datajud.cnj.jus.br/api_publica_tjsp/_search');
  assert.equal(chamadas[0].opts.method, 'POST');
  assert.equal(chamadas[0].opts.headers.Authorization, 'APIKey chave-de-teste');
  assert.deepEqual(JSON.parse(chamadas[0].opts.body), { query: { match: { numeroProcesso: '123' } } });
});

test('pesquisar sem chave explica de onde pegar a chave pública', async () => {
  await assert.rejects(pesquisar('tjsp', {}, { chave: '' }), (e) => e.codigo === 'sem_chave' && /datajud-wiki\.cnj\.jus\.br/.test(e.message));
});

test('pesquisar recusa o curinga api_publica_* (a API responde 504)', async () => {
  await assert.rejects(pesquisar('*', {}, opt(api({ status: 200 }).fetchFn)), (e) => e.codigo === 'alias_invalido');
  await assert.rejects(pesquisar('tj*', {}, opt(api({ status: 200 }).fetchFn)), (e) => e.codigo === 'alias_invalido');
});

test('429 repete e depois dá certo', async () => {
  const { fetchFn, chamadas } = api({ status: 429, corpo: {} }, { status: 429, corpo: {} }, { status: 200, corpo: resposta(MOVS) });
  const r = await pesquisar('tjsp', {}, opt(fetchFn));
  assert.equal(r.status, 200);
  assert.equal(chamadas.length, 3);
});

test('429 que não passa desiste depois das repetições, com mensagem clara', async () => {
  const { fetchFn, chamadas } = api({ status: 429, corpo: {} });
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => e.codigo === 'http_429' && /sobrecarregada/.test(e.message));
  assert.equal(chamadas.length, 4); // 1 + 3 repetições
});

test('504 NÃO repete (a API leva ~60 s e repetir piora a fila)', async () => {
  const { fetchFn, chamadas } = api({ status: 504, corpo: 'timeout' });
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => e.codigo === 'http_504' && /mais tarde/.test(e.message));
  assert.equal(chamadas.length, 1);
});

test('outro 5xx repete uma vez só', async () => {
  const { fetchFn, chamadas } = api({ status: 502, corpo: '' });
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => e.codigo === 'http_502');
  assert.equal(chamadas.length, 2);
});

test('401 diz que a chave pública pode ter mudado e onde pegar a nova', async () => {
  const { fetchFn, chamadas } = api({ status: 401, corpo: {} });
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => /trocado a chave/.test(e.message) && /acesso/.test(e.message));
  assert.equal(chamadas.length, 1);
});

test('200 com _shards.failed e nenhum resultado NÃO vira "processo não existe"', async () => {
  const { fetchFn } = api({ status: 200, corpo: { _shards: { failed: 3 }, hits: { hits: [] } } });
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => e.codigo === 'resposta_incompleta' && /NÃO quer dizer/.test(e.message));
});

test('200 com _shards.failed mas com resultado passa, marcado como parcial', async () => {
  const corpo = { ...resposta(MOVS), _shards: { failed: 1 } };
  const r = await pesquisar('tjsp', {}, opt(api({ status: 200, corpo }).fetchFn));
  assert.equal(r.parcial, true);
});

test('erro de rede vira ErroDataJud, não exceção solta', async () => {
  const { fetchFn } = api(Object.assign(new Error('x'), { cause: { code: 'ECONNRESET' } }));
  await assert.rejects(pesquisar('tjsp', {}, opt(fetchFn)), (e) => e instanceof ErroDataJud && e.codigo === 'rede' && /ECONNRESET/.test(e.message));
});

test('buscarAtualizacoes: número inválido não chama a rede', async () => {
  const { fetchFn, chamadas } = api({ status: 200 });
  await assert.rejects(buscarAtualizacoes('123', opt(fetchFn)), (e) => e.codigo === 'numero_invalido');
  assert.equal(chamadas.length, 0);
});

test('buscarAtualizacoes: STF não está na API pública e o erro diz o que fazer', async () => {
  const { fetchFn, chamadas } = api({ status: 200 });
  const stf = numeroValido({ j: '1', tr: '00', origem: '0000' });
  await assert.rejects(buscarAtualizacoes(stf, opt(fetchFn)), (e) => e.codigo === 'tribunal_fora_da_api' && /à mão/.test(e.message));
  assert.equal(chamadas.length, 0);
});

test('buscarAtualizacoes: descobre o índice pelo número e devolve eventos', async () => {
  const n = numeroValido({ j: '4', tr: '01', origem: '3400' });
  const { fetchFn, chamadas } = api({ status: 200, corpo: resposta(MOVS) });
  const r = await buscarAtualizacoes(formatarNumero(n), opt(fetchFn));
  assert.match(chamadas[0].url, /api_publica_trf1\/_search$/);
  assert.equal(JSON.parse(chamadas[0].opts.body).query.match.numeroProcesso, n);
  assert.equal(r.tribunal.sigla, 'TRF1');
  assert.equal(r.eventos.length, 2);
  assert.equal(r.numero, formatarNumero(n));
});

test('buscarAtualizacoes: sem resultado explica as causas possíveis', async () => {
  const { fetchFn } = api({ status: 200, corpo: { _shards: { failed: 0 }, hits: { hits: [] } } });
  await assert.rejects(buscarAtualizacoes(numeroValido(), opt(fetchFn)), (e) => e.codigo === 'nao_encontrado' && /segredo de justiça/.test(e.message) && /48 horas/.test(e.message));
});
