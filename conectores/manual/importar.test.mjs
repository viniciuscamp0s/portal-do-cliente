import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dividirLinha, lerPlanilha } from './importar.mjs';

test('dividirLinha respeita aspas e aspa dupla escapada', () => {
  assert.deepEqual(dividirLinha('a;"b;c";d', ';'), ['a', 'b;c', 'd']);
  assert.deepEqual(dividirLinha('a,"diz ""oi""",c', ','), ['a', 'diz "oi"', 'c']);
  assert.deepEqual(dividirLinha(' a ; b ', ';'), ['a', 'b']);
});

test('lerPlanilha lê ponto e vírgula, vírgula, datas brasileiras e BOM', () => {
  const csv = '\uFEFFdata;titulo;detalhe\n30/11/2026;Audiência marcada;Sala 3\n2026-12-01;Documento recebido;\n';
  const { eventos, erros } = lerPlanilha(csv, 'caso-1');
  assert.deepEqual(erros, []);
  assert.deepEqual(eventos.map((e) => e.titulo), ['Audiência marcada', 'Documento recebido']);
  assert.equal(eventos[0].data, '2026-11-30T00:00:00.000Z');
  assert.equal(eventos[0].conector, 'manual');
  assert.equal(eventos[0].processo, 'caso-1');
  const virgula = lerPlanilha('data,titulo\n2026-12-01,Algo', 'caso-1');
  assert.equal(virgula.eventos.length, 1);
});

test('lerPlanilha aceita data com hora e acusa linha ruim sem parar o resto', () => {
  const csv = 'data;titulo;detalhe\n2026-12-01 14:30;Reunião;\nnunca;Linha ruim;\n2026-12-02;;sem título\n2026-12-03;Boa;ok';
  const { eventos, erros } = lerPlanilha(csv, 'c');
  assert.deepEqual(eventos.map((e) => e.titulo), ['Reunião', 'Boa']);
  assert.equal(eventos[0].data, '2026-12-01T14:30:00.000Z');
  assert.equal(erros.length, 2);
  assert.match(erros[0], /linha 3.*data inválida/);
  assert.match(erros[1], /linha 4.*título vazio/);
});

test('lerPlanilha: cabeçalho sem as colunas obrigatórias e planilha vazia', () => {
  assert.match(lerPlanilha('a;b\n1;2', 'c').erros[0], /data e titulo/);
  assert.match(lerPlanilha('', 'c').erros[0], /vazia/);
});

test('importar a mesma linha duas vezes gera o mesmo id (não duplica)', () => {
  const csv = 'data;titulo;detalhe\n2026-12-01;Algo;x';
  assert.equal(lerPlanilha(csv, 'c').eventos[0].id, lerPlanilha(csv, 'c').eventos[0].id);
  assert.notEqual(lerPlanilha(csv, 'c').eventos[0].id, lerPlanilha(csv, 'outro').eventos[0].id);
});
