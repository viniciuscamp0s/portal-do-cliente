import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  arquivoDeEstado, assinar, carregarEnv, conferirAssinatura, criarEvento, diferenca, enviarWebhook, hashDe,
  lerArgumentos, limparHtml, montarPayload, nomeSeguro, paraIso, prepararLeitura, ordenarPorData,
} from './comum.mjs';

const pasta = () => mkdtempSync(join(tmpdir(), 'portal-'));

test('hashDe é estável e muda quando uma parte muda', () => {
  assert.equal(hashDe(['a', 'b']), hashDe(['a', 'b']));
  assert.notEqual(hashDe(['a', 'b']), hashDe(['a', 'c']));
  assert.notEqual(hashDe(['ab', 'c']), hashDe(['a', 'bc'])); // separador evita colisão
});

test('paraIso entende ISO, data compacta, data brasileira e recusa lixo', () => {
  assert.equal(paraIso('2026-11-30T10:00:00.000Z'), '2026-11-30T10:00:00.000Z');
  assert.equal(paraIso(['2026', '1130', '101500'].join('')), '2026-11-30T10:15:00.000Z');
  assert.equal(paraIso(['2026', '1130'].join('')), '2026-11-30T00:00:00.000Z');
  assert.equal(paraIso('30/11/2026'), '2026-11-30T00:00:00.000Z');
  assert.equal(paraIso('2026-11-30'), '2026-11-30T00:00:00.000Z');
  assert.equal(paraIso('amanhã'), null);
  assert.equal(paraIso(''), null);
  assert.equal(paraIso(null), null);
});

test('criarEvento: mesmo fato, mesmo id; chave explícita manda no id', () => {
  const a = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'Juntada', detalhe: 'd' });
  const b = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'Juntada', detalhe: 'd' });
  const c = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-02', titulo: 'Juntada', detalhe: 'd' });
  assert.equal(a.id, b.id);
  assert.notEqual(a.id, c.id);
  assert.equal(a.origem, 'conector');
  const d1 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'T1', chave: 'k' });
  const d2 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-05', titulo: 'T2', chave: 'k' });
  assert.equal(d1.id, d2.id);
});

test('ordenarPorData põe o mais antigo primeiro e o sem data no fim', () => {
  const e = [
    criarEvento({ conector: 'x', referencia: 'r', data: '2026-03-01', titulo: 'c' }),
    criarEvento({ conector: 'x', referencia: 'r', data: null, titulo: 'sem' }),
    criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'a' }),
  ];
  assert.deepEqual(ordenarPorData(e).map((x) => x.titulo), ['a', 'c', 'sem']);
});

test('limparHtml tira tags, entidades e script, e mantém quebras de parágrafo', () => {
  const html = '<p>Fica <b>intimada</b> a parte&nbsp;autora.</p><script>alert(1)</script><p>Prazo: 15 dias &amp; contagem.</p>';
  assert.equal(limparHtml(html), 'Fica intimada a parte autora.\nPrazo: 15 dias & contagem.');
  assert.equal(limparHtml(null), '');
  assert.equal(limparHtml('a<br/>b'), 'a\nb');
});

test('diferenca: primeira leitura vira ponto de partida; depois só o novo', () => {
  const e1 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'um' });
  const e2 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-02', titulo: 'dois' });
  const p = diferenca(null, [e1, e2]);
  assert.equal(p.primeira, true);
  assert.deepEqual(p.novos, []);
  assert.equal(p.total, 2);
  const q = diferenca({ ids: [e1.id] }, [e1, e2]);
  assert.equal(q.primeira, false);
  assert.deepEqual(q.novos.map((x) => x.titulo), ['dois']);
  assert.equal(diferenca(null, [e1], { baseNaPrimeira: false }).novos.length, 1);
});

test('prepararLeitura só grava o estado quando confirmar() é chamado', () => {
  const arq = arquivoDeEstado(pasta(), '0000001-00.2020.8.26.0100');
  const e1 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'um' });
  const e2 = criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-02', titulo: 'dois' });
  const l1 = prepararLeitura(arq, 'r', [e1]);
  assert.equal(existsSync(arq), false); // nada gravado ainda
  l1.confirmar();
  assert.equal(existsSync(arq), true);
  const l2 = prepararLeitura(arq, 'r', [e1, e2]);
  assert.deepEqual(l2.novos.map((x) => x.titulo), ['dois']);
  // não confirmou: a leitura seguinte entrega o mesmo evento de novo
  const l3 = prepararLeitura(arq, 'r', [e1, e2]);
  assert.deepEqual(l3.novos.map((x) => x.titulo), ['dois']);
});

test('estado ilegível conta como primeira leitura, sem quebrar', () => {
  const arq = arquivoDeEstado(pasta(), 'abc');
  prepararLeitura(arq, 'abc', []).confirmar();
  writeFileSync(arq, '{ quebrado');
  assert.equal(prepararLeitura(arq, 'abc', []).primeira, true);
});

test('nomeSeguro não deixa caminho escapar', () => {
  assert.equal(nomeSeguro('../../etc/passwd'), '.._.._etc_passwd');
  assert.equal(nomeSeguro('0000001-00.2020.8.26.0100'), '0000001-00.2020.8.26.0100');
  assert.equal(nomeSeguro(''), 'sem-nome');
});

test('assinatura HMAC confere e recusa corpo ou segredo trocado', () => {
  const corpo = '{"a":1}';
  const sig = `sha256=${assinar(corpo, 'segredo')}`;
  assert.equal(conferirAssinatura(corpo, 'segredo', sig), true);
  assert.equal(conferirAssinatura(`${corpo} `, 'segredo', sig), false);
  assert.equal(conferirAssinatura(corpo, 'outro', sig), false);
  assert.equal(conferirAssinatura(corpo, 'segredo', undefined), false);
  assert.equal(conferirAssinatura(corpo, '', sig), false);
  assert.equal(conferirAssinatura(corpo, 'segredo', 'sha256=curto'), false);
});

function respostas(...lista) {
  const chamadas = [];
  const fetchFn = async (url, opts) => {
    chamadas.push({ url: String(url), opts });
    const r = lista.shift();
    if (r instanceof Error) throw r;
    return { ok: r >= 200 && r < 300, status: r, text: async () => '' };
  };
  return { fetchFn, chamadas };
}
const payloadDe = () => montarPayload({ conector: 'x', referencia: 'r', primeira: false, eventos: [criarEvento({ conector: 'x', referencia: 'r', data: '2026-01-01', titulo: 'um' })] });

test('enviarWebhook assina o corpo e manda os cabeçalhos', async () => {
  const { fetchFn, chamadas } = respostas(200);
  const p = payloadDe();
  const r = await enviarWebhook('https://crm.exemplo.com.br/hook', p, { segredo: 's', fetchFn });
  assert.equal(r.status, 200);
  const h = chamadas[0].opts.headers;
  assert.equal(h['X-Portal-Evento'], 'caso.eventos');
  assert.equal(conferirAssinatura(chamadas[0].opts.body, 's', h['X-Portal-Assinatura']), true);
  assert.equal(JSON.parse(chamadas[0].opts.body).eventos.length, 1);
});

test('enviarWebhook repete 5xx e rede, mas não 4xx', async () => {
  const a = respostas(500, 502, 200);
  assert.equal((await enviarWebhook('http://x.exemplo.com.br/h', payloadDe(), { fetchFn: a.fetchFn, esperaBaseMs: 1 })).tentativas, 3);
  const b = respostas(new Error('rede caiu'), 200);
  assert.equal((await enviarWebhook('http://x.exemplo.com.br/h', payloadDe(), { fetchFn: b.fetchFn, esperaBaseMs: 1 })).tentativas, 2);
  const c = respostas(400, 200);
  await assert.rejects(enviarWebhook('http://x.exemplo.com.br/h', payloadDe(), { fetchFn: c.fetchFn, esperaBaseMs: 1 }), /respondeu 400/);
  assert.equal(c.chamadas.length, 1);
  const d = respostas(503, 503, 503, 503);
  await assert.rejects(enviarWebhook('http://x.exemplo.com.br/h', payloadDe(), { fetchFn: d.fetchFn, esperaBaseMs: 1, tentativas: 3 }), /não entregou/);
});

test('enviarWebhook recusa endereço que não é http(s)', async () => {
  await assert.rejects(enviarWebhook('ftp://x.exemplo.com.br', payloadDe()), /http/);
  await assert.rejects(enviarWebhook('isso não é endereço', payloadDe()), /válido/);
});

test('lerArgumentos separa flags, valores e posicionais', () => {
  const { flags, posicionais } = lerArgumentos(['proc', '--json', '--saida', 'a.json', '--webhook', '--ping', 'trf2'], ['saida'], ['webhook', 'ping']);
  assert.deepEqual(posicionais, ['proc']);
  assert.equal(flags.json, true);
  assert.equal(flags.saida, 'a.json');
  assert.equal(flags.webhook, true);
  assert.equal(flags.ping, 'trf2');
  assert.equal(lerArgumentos(['--webhook', 'https://x.exemplo.com.br'], [], ['webhook']).flags.webhook, 'https://x.exemplo.com.br');
});

test('carregarEnv lê o arquivo sem sobrescrever o ambiente', () => {
  const arq = join(pasta(), '.env');
  writeFileSync(arq, '# comentário\nTESTE_PORTAL_A=1\nTESTE_PORTAL_B="dois"\nTESTE_PORTAL_C=\n');
  process.env.TESTE_PORTAL_A = 'ja-existia';
  carregarEnv(arq);
  assert.equal(process.env.TESTE_PORTAL_A, 'ja-existia');
  assert.equal(process.env.TESTE_PORTAL_B, 'dois');
  assert.equal(process.env.TESTE_PORTAL_C, undefined);
  for (const k of ['TESTE_PORTAL_A', 'TESTE_PORTAL_B']) delete process.env[k];
});

test('enviarWebhook funciona de verdade contra um servidor local', async () => {
  let recebido;
  const srv = createServer((req, res) => {
    const partes = [];
    req.on('data', (c) => partes.push(c));
    req.on('end', () => { recebido = { corpo: Buffer.concat(partes).toString(), h: req.headers }; res.writeHead(200).end('{}'); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const r = await enviarWebhook(`http://127.0.0.1:${srv.address().port}/`, payloadDe(), { segredo: 'seg' });
    assert.equal(r.status, 200);
    assert.equal(conferirAssinatura(recebido.corpo, 'seg', recebido.h['x-portal-assinatura']), true);
  } finally { srv.close(); }
});

test('arquivoDeEstado fica dentro de estado/ do conector', () => {
  assert.match(arquivoDeEstado('/p/conectores/datajud', '123'), /conectores[\\/]datajud[\\/]estado[\\/]123\.json$/);
});
