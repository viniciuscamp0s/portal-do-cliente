#!/usr/bin/env node
// Busca intimações e comunicações no DJEN (Diário de Justiça Eletrônico Nacional) e entrega só o que é novo.
// API pública do Comunica PJe (CNJ), sem chave. Só responde a IP do Brasil (de fora, erro 403).
//
// USO
//   node conectores/djen/consultar.mjs --oab 12345 --uf SP               últimos 7 dias, todas as variantes de sufixo da OAB
//   node conectores/djen/consultar.mjs --oab 12345 --uf SP --dias 14     janela maior (máximo 30)
//   node conectores/djen/consultar.mjs --oab 12345 --uf SP --inicio 2026-11-01 --fim 2026-11-30
//   node conectores/djen/consultar.mjs --processo <número CNJ>           comunicações de um processo
//   node conectores/djen/consultar.mjs --oab 12345 --uf SP --sem-variantes   só o número puro, sem A e O
//   node conectores/djen/consultar.mjs --ping                            teste de rede, mede o tempo
//   (as opções --json, --saida, --webhook, --tudo, --sem-estado valem para todos os conectores: conectores/saida.mjs)
//
// O estado (conectores/djen/estado/, fora do git) guarda o id de cada comunicação já vista. A janela de 7 dias
// se sobrepõe de propósito: o que já foi visto não é entregue de novo. Primeira leitura: ponto de partida, nada entregue.
// Cada chamada espera 500 ms da anterior (CONECTORES_PAUSA_MS): rajada derruba a API com erro 500.
//
// SAÍDA: código 0 leu (com ou sem novidade); 1 erro; 2 uso errado.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv, lerArgumentos } from '../comum.mjs';
import { entregar } from '../saida.mjs';
import { buscarAtualizacoes, buscarPagina, diaBrasilia, ErroDjen, montarUrl, validarData } from './lib.mjs';

const PASTA = dirname(fileURLToPath(import.meta.url));

async function ping(base) {
  const t0 = Date.now();
  try {
    const url = montarUrl({ base, siglaTribunal: 'TJSP', inicio: diaBrasilia(1), fim: diaBrasilia(0), itens: 1 });
    const r = await buscarPagina(url, { tentativas: 1 });
    console.log(`ok: DJEN respondeu em ${r.ms} ms (${r.total} comunicações do TJSP em 2 dias)`);
    return 0;
  } catch (e) {
    console.error(`falhou: DJEN: ${e.message} (após ${Date.now() - t0} ms)`);
    return 1;
  }
}

async function principal() {
  carregarEnv();
  const { flags } = lerArgumentos(process.argv.slice(2), ['oab', 'uf', 'dias', 'inicio', 'fim', 'processo', 'sufixos', 'saida'], ['webhook']);
  const base = process.env.DJEN_URL || undefined;
  if (flags.ping) return ping(base);
  if (!flags.processo && !(flags.oab && flags.uf)) {
    console.error('Uso: node conectores/djen/consultar.mjs --oab 12345 --uf SP [--dias 7] [--json] [--saida arquivo.json] [--webhook]\n     ou: node conectores/djen/consultar.mjs --processo <número CNJ>');
    return 2;
  }
  const dias = Math.min(Math.max(Number(flags.dias ?? 7) || 7, 1), 30);
  const inicio = flags.inicio ? validarData(flags.inicio) : diaBrasilia(dias);
  const fim = flags.fim ? validarData(flags.fim) : diaBrasilia(0);
  if (!inicio || !fim) {
    console.error('datas inválidas: use AAAA-MM-DD');
    return 2;
  }
  let leitura;
  try {
    leitura = await buscarAtualizacoes(
      { oab: flags.oab, uf: flags.uf, processo: flags.processo },
      {
        inicio,
        fim,
        variantes: !flags['sem-variantes'],
        sufixos: flags.sufixos ? String(flags.sufixos).split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : ['A', 'O'],
        pausaMs: Number(process.env.CONECTORES_PAUSA_MS) || 500,
        base,
      },
    );
  } catch (e) {
    if (e instanceof ErroDjen) {
      console.error(`${e.codigo}: ${e.message}`);
      return 1;
    }
    throw e;
  }
  const cabecalho = [`${leitura.referencia}  de ${inicio} a ${fim}  (${leitura.consultas} consulta(s), ${leitura.ms} ms, ${leitura.eventos.length} comunicação(ões))`];
  const r = await entregar({ conector: 'djen', referencia: leitura.referencia, eventos: leitura.eventos, pastaDoConector: PASTA, flags, cabecalho });
  return r.codigo;
}

// process.exitCode e não process.exit(): no Windows, sair na marra com conexão fechando derruba o Node com código estranho.
principal().then(
  (codigo) => { process.exitCode = codigo; },
  (e) => {
    console.error(`erro inesperado: ${e?.message ?? e}`);
    process.exitCode = 1;
  },
);
