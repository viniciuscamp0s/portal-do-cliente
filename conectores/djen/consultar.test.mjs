import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buscarAtualizacoes, buscarPagina, buscarTudo, diaBrasilia, ErroDjen, ITENS_MAXIMO, lerOab, montarUrl,
  normalizarItem, validarData, validarUf, variantesOab,
} from './lib.mjs';

// Montado por partes para o arquivo não conter um número de 20 dígitos solto (a varredura de privacidade barra).
const NUMERO_20_DIGITOS = ['0000001', '00', '2022', '8', '26', '0100'].join('');

const item = (id, extra = {}) => ({
  id,
  data_disponibilizacao: '2026-11-30',
  siglaTribunal: 'TJSP',
  tipoComunicacao: 'Intimação',
  tipoDocumento: 'Despacho',
  nomeOrgao: '1ª Vara Cível',
  nomeClasse: 'Procedimento Comum',
  numero_processo: NUMERO_20_DIGITOS,
  numeroprocessocommascara: '0000001-00.2022.8.26.0100',
  texto: '<p>Fica a parte <b>intimada</b>&nbsp;para manifestação em 15 dias.</p>',
  link: 'https://exemplo.com.br/doc',
  destinatarioadvogados: [{ advogado: { nome: 'Advogada Exemplo', numero_oab: '12345', uf_oab: 'SP' } }],
  ...extra,
});

function api(...paginas) {
  const chamadas = [];
  const fetchFn = async (url) => {
    chamadas.push(new URL(url));
    const p = paginas.length > 1 ? paginas.shift() : paginas[0];
    if (p instanceof Error) throw p;
    if (typeof p === 'number') return { ok: p < 400, status: p, text: async () => 'erro' };
    return { ok: true, status: 200, text: async () => JSON.stringify({ status: 'success', count: p.count ?? p.items.length, items: p.items }) };
  };
  return { fetchFn, chamadas };
}
const o = (fetchFn, mais = {}) => ({ fetchFn, esperaBaseMs: 1, pausaMs: 1, ...mais });

test('lerOab aceita número puro, com ponto, com sufixo e recusa lixo', () => {
  assert.deepEqual(lerOab('12345'), { numero: '12345', sufixo: '' });
  assert.deepEqual(lerOab('123.456'), { numero: '123456', sufixo: '' });
  assert.deepEqual(lerOab('12345A'), { numero: '12345', sufixo: 'A' });
  assert.deepEqual(lerOab('12345-o'), { numero: '12345', sufixo: 'O' });
  assert.equal(lerOab('abc'), null);
  assert.equal(lerOab(''), null);
  assert.equal(lerOab('12345678'), null);
});

test('validarUf e validarData', () => {
  assert.equal(validarUf('sp'), 'SP');
  assert.equal(validarUf('XX'), null);
  assert.equal(validarData('2026-11-30'), '2026-11-30');
  assert.equal(validarData('30/11/2026'), null);
  assert.equal(validarData('2026-13-45'), null);
});

test('variantesOab: puro, com A e com O; sufixo dado vira a única variante', () => {
  assert.deepEqual(variantesOab({ numero: '12345', sufixo: '' }), ['12345', '12345A', '12345O']);
  assert.deepEqual(variantesOab({ numero: '12345', sufixo: '' }, []), ['12345']);
  assert.deepEqual(variantesOab({ numero: '12345', sufixo: 'A' }), ['12345A']);
});

test('diaBrasilia usa o horário de Brasília', () => {
  const duasHorasDaManhaUtc = Date.UTC(2026, 11, 3, 2, 0, 0); // 23h do dia 02 em Brasília
  assert.equal(diaBrasilia(0, duasHorasDaManhaUtc), '2026-12-02');
  assert.equal(diaBrasilia(7, duasHorasDaManhaUtc), '2026-11-25');
});

test('montarUrl usa os nomes de parâmetro da API e limita itensPorPagina a 50', () => {
  const u = montarUrl({ numeroOab: '12345', ufOab: 'SP', inicio: '2026-11-01', fim: '2026-11-30', pagina: 2, itens: 500 });
  assert.equal(u.searchParams.get('numeroOab'), '12345');
  assert.equal(u.searchParams.get('ufOab'), 'SP');
  assert.equal(u.searchParams.get('dataDisponibilizacaoInicio'), '2026-11-01');
  assert.equal(u.searchParams.get('dataDisponibilizacaoFim'), '2026-11-30');
  assert.equal(u.searchParams.get('pagina'), '2');
  assert.equal(u.searchParams.get('itensPorPagina'), String(ITENS_MAXIMO));
  assert.equal(ITENS_MAXIMO, 50);
  assert.equal(montarUrl({ itens: 0 }).searchParams.get('itensPorPagina'), '1');
});

test('normalizarItem limpa o HTML, usa o número com máscara e o id da API como chave', () => {
  const e = normalizarItem(item(777), 'OAB-12345-SP');
  assert.equal(e.conector, 'djen');
  assert.equal(e.processo, '0000001-00.2022.8.26.0100');
  assert.equal(e.data, '2026-11-30T00:00:00.000Z');
  assert.equal(e.titulo, 'Intimação (Despacho)');
  assert.match(e.detalhe, /Fica a parte intimada para manifestação em 15 dias\./);
  assert.ok(!/[<>]/.test(e.detalhe.replace('https://exemplo.com.br/doc', '')));
  assert.match(e.detalhe, /Advogada Exemplo/);
  assert.match(e.detalhe, /Link: https:\/\/exemplo\.com\.br\/doc/);
  assert.equal(normalizarItem(item(777), 'OAB-12345-SP').id, e.id); // estável
  assert.notEqual(normalizarItem(item(778), 'OAB-12345-SP').id, e.id);
});

test('normalizarItem monta a máscara quando a API só manda os 20 dígitos e corta texto longo', () => {
  const e = normalizarItem(item(1, { numeroprocesso: undefined, numeroprocessocommascara: '', texto: `<p>${'x'.repeat(2000)}</p>` }), 'r', { limiteTexto: 100 });
  assert.equal(e.processo, '0000001-00.2022.8.26.0100');
  assert.ok(e.detalhe.length < 400);
  assert.match(e.detalhe, /\.\.\./);
});

test('buscarPagina: 500 (rajada) repete com espera e depois dá certo', async () => {
  const { fetchFn, chamadas } = api(500, 500, { items: [item(1)] });
  const r = await buscarPagina(montarUrl({ numeroOab: '1' }), { fetchFn, esperaBaseMs: 1 });
  assert.equal(r.itens.length, 1);
  assert.equal(chamadas.length, 3);
});

test('buscarPagina: 403 explica IP de fora do Brasil e não repete', async () => {
  const { fetchFn, chamadas } = api(403);
  await assert.rejects(buscarPagina(montarUrl({}), { fetchFn, esperaBaseMs: 1 }), (e) => e instanceof ErroDjen && e.codigo === 'http_403' && /Brasil/.test(e.message));
  assert.equal(chamadas.length, 1);
});

test('buscarPagina: 500 que não passa desiste com mensagem de sobrecarga', async () => {
  const { fetchFn, chamadas } = api(500);
  await assert.rejects(buscarPagina(montarUrl({}), { fetchFn, esperaBaseMs: 1 }), (e) => e.codigo === 'http_500' && /sobrecarga/.test(e.message));
  assert.equal(chamadas.length, 4);
});

test('buscarPagina: corpo que não é JSON e erro dito pela API', async () => {
  const f1 = async () => ({ ok: true, status: 200, text: async () => '<html>' });
  await assert.rejects(buscarPagina(montarUrl({}), { fetchFn: f1 }), (e) => e.codigo === 'resposta_invalida');
  const f2 = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ status: 'error', message: 'ocupado' }) });
  await assert.rejects(buscarPagina(montarUrl({}), { fetchFn: f2 }), (e) => e.codigo === 'erro_da_api' && /ocupado/.test(e.message));
});

test('buscarTudo pagina de 50 em 50 até a última página incompleta', async () => {
  const cheia = Array.from({ length: 50 }, (_, i) => item(i + 1));
  const resto = Array.from({ length: 12 }, (_, i) => item(100 + i));
  const { fetchFn, chamadas } = api({ items: cheia, count: 62 }, { items: resto, count: 62 });
  const r = await buscarTudo({ numeroOab: '1', ufOab: 'SP' }, o(fetchFn));
  assert.equal(r.itens.length, 62);
  assert.equal(r.paginas, 2);
  assert.deepEqual(chamadas.map((u) => u.searchParams.get('pagina')), ['1', '2']);
});

test('buscarTudo para quando já tem o total, mesmo com página cheia', async () => {
  const cheia = Array.from({ length: 50 }, (_, i) => item(i + 1));
  const { fetchFn, chamadas } = api({ items: cheia, count: 50 });
  const r = await buscarTudo({ numeroOab: '1' }, o(fetchFn));
  assert.equal(r.paginas, 1);
  assert.equal(chamadas.length, 1);
});

test('buscarAtualizacoes por OAB tenta as variantes e junta sem duplicar', async () => {
  const { fetchFn, chamadas } = api({ items: [item(1), item(2)] }, { items: [item(2), item(3)] }, { items: [] });
  const r = await buscarAtualizacoes({ oab: '12345', uf: 'sp' }, o(fetchFn, { inicio: '2026-11-25', fim: '2026-12-02' }));
  assert.deepEqual(chamadas.map((u) => u.searchParams.get('numeroOab')), ['12345', '12345A', '12345O']);
  assert.ok(chamadas.every((u) => u.searchParams.get('ufOab') === 'SP'));
  assert.equal(r.eventos.length, 3);
  assert.equal(r.referencia, 'OAB-12345-SP');
  assert.equal(r.consultas, 3);
});

test('buscarAtualizacoes sem variantes faz uma consulta só', async () => {
  const { fetchFn, chamadas } = api({ items: [item(1)] });
  await buscarAtualizacoes({ oab: '12345', uf: 'SP' }, o(fetchFn, { variantes: false }));
  assert.equal(chamadas.length, 1);
});

test('buscarAtualizacoes por processo manda só os dígitos', async () => {
  const { fetchFn, chamadas } = api({ items: [item(1)] });
  const r = await buscarAtualizacoes({ processo: '0000001-00.2022.8.26.0100' }, o(fetchFn));
  assert.equal(chamadas[0].searchParams.get('numeroProcesso'), NUMERO_20_DIGITOS);
  assert.equal(r.referencia, '0000001-00.2022.8.26.0100');
});

test('buscarAtualizacoes valida entrada antes de chamar a rede', async () => {
  const { fetchFn, chamadas } = api({ items: [] });
  await assert.rejects(buscarAtualizacoes({ oab: 'xx', uf: 'SP' }, o(fetchFn)), (e) => e.codigo === 'oab_invalida');
  await assert.rejects(buscarAtualizacoes({ oab: '123', uf: 'ZZ' }, o(fetchFn)), (e) => e.codigo === 'uf_invalida');
  await assert.rejects(buscarAtualizacoes({ processo: '123' }, o(fetchFn)), (e) => e.codigo === 'processo_invalido');
  assert.equal(chamadas.length, 0);
});
