#!/usr/bin/env node
// Receptor de referência do conector "webhook": qualquer sistema externo (ou os outros conectores, com --webhook)
// manda eventos de caso por POST em JSON, assinados com HMAC. Serve de modelo para o receptor que você montar dentro
// do seu CRM e, sozinho, para testar a entrega de ponta a ponta. Sem dependências (Node 18+).
//
// USO
//   WEBHOOK_SEGREDO=<segredo> node conectores/webhook/receber.mjs [porta]      (porta padrão 8787)
//   Os eventos recebidos ficam em conectores/webhook/estado/eventos.jsonl (fora do git), um por linha.
//
// CONTRATO (versão 1)
//   POST /  Content-Type: application/json
//   X-Portal-Assinatura: sha256=<HMAC-SHA256 do corpo cru, em hexadecimal, com WEBHOOK_SEGREDO>
//   X-Portal-Entrega:    id estável da entrega; repetição do mesmo id é aceita e ignorada
//   corpo: { "versao": 1, "tipo": "caso.eventos", "conector": "datajud", "referencia": "...", "lido_em": "ISO",
//            "primeira_leitura": false, "eventos": [ { "id", "conector", "referencia", "processo", "data", "titulo", "detalhe", "origem" } ] }
//   respostas: 200 { ok, recebidos, repetidos }; 400 corpo inválido; 401 assinatura errada ou ausente; 413 corpo grande; 405 outro método
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv, conferirAssinatura } from '../comum.mjs';

const PASTA = dirname(fileURLToPath(import.meta.url));
const LIMITE_CORPO = 1024 * 1024;

/** Confere o formato do corpo. Devolve { ok: true } ou { ok: false, motivo }. */
export function validarPayload(p) {
  if (!p || typeof p !== 'object') return { ok: false, motivo: 'corpo não é um objeto JSON' };
  if (p.versao !== 1) return { ok: false, motivo: 'versao precisa ser 1' };
  if (p.tipo !== 'caso.eventos') return { ok: false, motivo: 'tipo precisa ser "caso.eventos"' };
  if (!Array.isArray(p.eventos)) return { ok: false, motivo: 'eventos precisa ser uma lista' };
  if (p.eventos.length > 500) return { ok: false, motivo: 'eventos passa de 500 por entrega' };
  for (const [i, e] of p.eventos.entries()) {
    if (!e || typeof e.id !== 'string' || !e.id) return { ok: false, motivo: `eventos[${i}].id ausente` };
    if (typeof e.titulo !== 'string' || !e.titulo) return { ok: false, motivo: `eventos[${i}].titulo ausente` };
    if (e.data !== null && e.data !== undefined && Number.isNaN(Date.parse(e.data))) return { ok: false, motivo: `eventos[${i}].data inválida` };
  }
  return { ok: true };
}

/** Cria o servidor. aoReceber(evento, payload) roda uma vez por evento novo (id ainda não visto). */
export function criarReceptor({ segredo, aoReceber = () => {}, vistos = new Set() }) {
  if (!segredo) throw new Error('falta WEBHOOK_SEGREDO: sem segredo o receptor recusaria tudo');
  return createServer((req, res) => {
    const responder = (codigo, corpo) => {
      res.writeHead(codigo, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(corpo));
    };
    if (req.method !== 'POST') return responder(405, { ok: false, erro: 'use POST' });
    const partes = [];
    let tamanho = 0;
    let estourou = false;
    req.on('data', (c) => {
      tamanho += c.length;
      if (tamanho > LIMITE_CORPO) {
        estourou = true;
        responder(413, { ok: false, erro: 'corpo grande demais' });
        req.destroy();
        return;
      }
      partes.push(c);
    });
    req.on('end', () => {
      if (estourou) return;
      const corpo = Buffer.concat(partes).toString('utf8');
      // A assinatura se confere ANTES de ler o JSON: quem não tem o segredo não chega nem no parser.
      if (!conferirAssinatura(corpo, segredo, req.headers['x-portal-assinatura'])) return responder(401, { ok: false, erro: 'assinatura inválida' });
      let payload;
      try {
        payload = JSON.parse(corpo);
      } catch {
        return responder(400, { ok: false, erro: 'corpo não é JSON' });
      }
      const v = validarPayload(payload);
      if (!v.ok) return responder(400, { ok: false, erro: v.motivo });
      let recebidos = 0;
      let repetidos = 0;
      for (const e of payload.eventos) {
        if (vistos.has(e.id)) { repetidos++; continue; }
        vistos.add(e.id);
        aoReceber(e, payload);
        recebidos++;
      }
      responder(200, { ok: true, recebidos, repetidos });
    });
  });
}

function principal() {
  carregarEnv();
  const porta = Number(process.argv[2]) || 8787;
  const arquivo = join(PASTA, 'estado', 'eventos.jsonl');
  mkdirSync(dirname(arquivo), { recursive: true });
  const vistos = new Set();
  if (existsSync(arquivo)) {
    for (const l of readFileSync(arquivo, 'utf8').split('\n').filter(Boolean)) {
      try { vistos.add(JSON.parse(l).id); } catch { /* linha ruim: ignora */ }
    }
  }
  const servidor = criarReceptor({
    segredo: process.env.WEBHOOK_SEGREDO,
    vistos,
    aoReceber: (e) => appendFileSync(arquivo, `${JSON.stringify(e)}\n`),
  });
  servidor.listen(porta, () => console.log(`receptor ouvindo na porta ${porta}; eventos em ${arquivo}`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { principal(); } catch (e) { console.error(e.message); process.exit(1); }
}
