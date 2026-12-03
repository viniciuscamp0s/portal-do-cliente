import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { assinar, criarEvento, enviarWebhook, montarPayload, lerEstado, arquivoDeEstado } from '../comum.mjs';
import { entregar } from '../saida.mjs';
import { criarReceptor, validarPayload } from './receber.mjs';

const ev = (titulo, data) => criarEvento({ conector: 'teste', referencia: 'r1', data, titulo });
const SEGREDO = 'segredo-de-teste';

async function subir(opcoes = {}) {
  const recebidos = [];
  const srv = criarReceptor({ segredo: SEGREDO, aoReceber: (e) => recebidos.push(e), ...opcoes });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, recebidos, url: `http://127.0.0.1:${srv.address().port}/` };
}
const postar = (url, corpo, cabecalhos = {}) => fetch(url, { method: 'POST', body: corpo, headers: { 'Content-Type': 'application/json', ...cabecalhos } });
const assinado = (corpo) => ({ 'X-Portal-Assinatura': `sha256=${assinar(corpo, SEGREDO)}` });

test('validarPayload aceita o formato e recusa o que está errado', () => {
  const bom = montarPayload({ conector: 'x', referencia: 'r', eventos: [ev('um', '2026-01-01')] });
  assert.equal(validarPayload(bom).ok, true);
  assert.equal(validarPayload(null).ok, false);
  assert.equal(validarPayload({ ...bom, versao: 2 }).ok, false);
  assert.equal(validarPayload({ ...bom, tipo: 'outro' }).ok, false);
  assert.equal(validarPayload({ ...bom, eventos: 'x' }).ok, false);
  assert.equal(validarPayload({ ...bom, eventos: [{ titulo: 't' }] }).ok, false);
  assert.equal(validarPayload({ ...bom, eventos: [{ id: 'a' }] }).ok, false);
  assert.equal(validarPayload({ ...bom, eventos: [{ id: 'a', titulo: 't', data: 'nunca' }] }).ok, false);
  assert.equal(validarPayload({ ...bom, eventos: Array.from({ length: 501 }, (_, i) => ({ id: String(i), titulo: 't' })) }).ok, false);
});

test('criarReceptor sem segredo recusa existir', () => {
  assert.throws(() => criarReceptor({ segredo: '' }), /WEBHOOK_SEGREDO/);
});

test('o receptor recebe evento assinado e ignora repetição', async () => {
  const { srv, recebidos, url } = await subir();
  try {
    const corpo = JSON.stringify(montarPayload({ conector: 'x', referencia: 'r', eventos: [ev('um', '2026-01-01'), ev('dois', '2026-01-02')] }));
    const r1 = await postar(url, corpo, assinado(corpo));
    assert.equal(r1.status, 200);
    assert.deepEqual(await r1.json(), { ok: true, recebidos: 2, repetidos: 0 });
    const r2 = await postar(url, corpo, assinado(corpo));
    assert.deepEqual(await r2.json(), { ok: true, recebidos: 0, repetidos: 2 });
    assert.equal(recebidos.length, 2);
  } finally { srv.close(); }
});

test('o receptor recusa sem assinatura, com assinatura errada, GET e corpo ruim', async () => {
  const { srv, recebidos, url } = await subir();
  try {
    const corpo = JSON.stringify(montarPayload({ conector: 'x', referencia: 'r', eventos: [ev('um', '2026-01-01')] }));
    assert.equal((await postar(url, corpo)).status, 401);
    assert.equal((await postar(url, corpo, { 'X-Portal-Assinatura': `sha256=${assinar(corpo, 'outro')}` })).status, 401);
    assert.equal((await fetch(url)).status, 405);
    const naoJson = 'isto não é json';
    assert.equal((await postar(url, naoJson, assinado(naoJson))).status, 400);
    const semTipo = JSON.stringify({ versao: 1, eventos: [] });
    assert.equal((await postar(url, semTipo, assinado(semTipo))).status, 400);
    assert.equal(recebidos.length, 0);
  } finally { srv.close(); }
});

test('o receptor corta corpo acima de 1 MB', async () => {
  const { srv, url } = await subir();
  try {
    const gigante = JSON.stringify({ lixo: 'x'.repeat(1024 * 1024 + 10) });
    let status;
    try { status = (await postar(url, gigante, assinado(gigante))).status; } catch { status = 'conexão cortada'; }
    assert.ok(status === 413 || status === 'conexão cortada', String(status));
  } finally { srv.close(); }
});

test('entregar: ponta a ponta, só o novo vai ao webhook e o estado só anda depois da entrega', async () => {
  const { srv, recebidos, url } = await subir();
  const pasta = mkdtempSync(join(tmpdir(), 'portal-e2e-'));
  const base = { conector: 'teste', referencia: 'r1', pastaDoConector: pasta, env: { WEBHOOK_URL: url, WEBHOOK_SEGREDO: SEGREDO }, escrever() {}, erro() {} };
  try {
    const e1 = ev('um', '2026-01-01');
    const e2 = ev('dois', '2026-01-02');
    // 1a leitura: ponto de partida, nada vai ao webhook
    let r = await entregar({ ...base, eventos: [e1] });
    assert.equal(r.codigo, 0);
    assert.equal(r.primeira, true);
    assert.equal(recebidos.length, 0);
    // 2a leitura: um andamento novo
    r = await entregar({ ...base, eventos: [e1, e2] });
    assert.equal(r.codigo, 0);
    assert.deepEqual(recebidos.map((e) => e.titulo), ['dois']);
    // 3a leitura: sem novidade, não chama o webhook
    r = await entregar({ ...base, eventos: [e1, e2] });
    assert.equal(r.mostrar.length, 0);
    assert.equal(recebidos.length, 1);
  } finally { srv.close(); }
});

test('entregar: webhook fora do ar NÃO gasta o estado (nada se perde) e a leitura seguinte entrega', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'portal-e2e-'));
  const erros = [];
  const e1 = ev('um', '2026-01-01');
  const e2 = ev('dois', '2026-01-02');
  const base = { conector: 'teste', referencia: 'r1', pastaDoConector: pasta, escrever() {}, erro: (m) => erros.push(m), esperaBaseMs: 1 };
  await entregar({ ...base, eventos: [e1], env: {} }); // ponto de partida, sem webhook
  // porta fechada: sobe um servidor, anota a porta e fecha
  const { srv, url } = await subir();
  srv.close();
  const falhou = await entregar({ ...base, eventos: [e1, e2], env: { WEBHOOK_URL: url, WEBHOOK_SEGREDO: SEGREDO } });
  assert.equal(falhou.codigo, 1);
  assert.match(erros[0], /NÃO foi atualizado/);
  assert.equal(lerEstado(arquivoDeEstado(pasta, 'r1')).ids.includes(e2.id), false);
  // webhook volta: o mesmo andamento é entregue
  const { srv: srv2, recebidos, url: url2 } = await subir();
  try {
    const ok = await entregar({ ...base, eventos: [e1, e2], env: { WEBHOOK_URL: url2, WEBHOOK_SEGREDO: SEGREDO } });
    assert.equal(ok.codigo, 0);
    assert.deepEqual(recebidos.map((e) => e.titulo), ['dois']);
  } finally { srv2.close(); }
});

test('entregar com segredo errado: o receptor recusa (401) e o estado não anda', async () => {
  const { srv, url } = await subir();
  const pasta = mkdtempSync(join(tmpdir(), 'portal-e2e-'));
  const erros = [];
  const e1 = ev('um', '2026-01-01');
  const e2 = ev('dois', '2026-01-02');
  try {
    const base = { conector: 'teste', referencia: 'r1', pastaDoConector: pasta, escrever() {}, erro: (m) => erros.push(m) };
    await entregar({ ...base, eventos: [e1], env: {} });
    const r = await entregar({ ...base, eventos: [e1, e2], env: { WEBHOOK_URL: url, WEBHOOK_SEGREDO: 'segredo-errado' } });
    assert.equal(r.codigo, 1);
    assert.match(erros[0], /401/);
  } finally { srv.close(); }
});

test('entregar --saida grava o mesmo corpo do webhook em arquivo e --tudo entrega o histórico', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'portal-e2e-'));
  const saida = join(pasta, 'sub', 'resultado.json');
  const e1 = ev('um', '2026-01-01');
  const e2 = ev('dois', '2026-01-02');
  const r = await entregar({ conector: 'teste', referencia: 'r1', pastaDoConector: pasta, eventos: [e1, e2], flags: { saida, tudo: true }, env: {}, escrever() {}, erro() {} });
  assert.equal(r.codigo, 0);
  const { readFileSync } = await import('node:fs');
  const j = JSON.parse(readFileSync(saida, 'utf8'));
  assert.equal(j.versao, 1);
  assert.equal(j.tipo, 'caso.eventos');
  assert.deepEqual(j.eventos.map((e) => e.titulo), ['um', 'dois']);
});

test('enviarWebhook direto no receptor entende o contrato', async () => {
  const { srv, recebidos, url } = await subir();
  try {
    const p = montarPayload({ conector: 'x', referencia: 'r', eventos: [ev('um', '2026-01-01')] });
    const r = await enviarWebhook(url, p, { segredo: SEGREDO });
    assert.equal(r.status, 200);
    assert.equal(recebidos.length, 1);
  } finally { srv.close(); }
});
