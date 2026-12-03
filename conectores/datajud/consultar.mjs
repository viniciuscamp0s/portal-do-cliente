#!/usr/bin/env node
// Consulta um processo no DataJud (API pública do CNJ) e entrega só o que é novo desde a última leitura.
//
// USO
//   node conectores/datajud/consultar.mjs <número do processo>        com ou sem pontos e traço
//   node conectores/datajud/consultar.mjs <número> --json             uma linha JSON por andamento novo
//   node conectores/datajud/consultar.mjs <número> --saida novos.json grava o resultado em JSON
//   node conectores/datajud/consultar.mjs <número> --webhook          entrega no WEBHOOK_URL (qualquer CRM recebe)
//   node conectores/datajud/consultar.mjs <número> --tudo             todos os andamentos, não só os novos
//   node conectores/datajud/consultar.mjs <número> --sem-estado       consulta avulsa: não lê nem grava o estado
//   node conectores/datajud/consultar.mjs --ping [alias]              teste de rede e de chave (padrão trf1), mede o tempo
//   (as opções --json, --saida, --webhook, --tudo, --sem-estado valem para todos os conectores: conectores/saida.mjs)
//
// CHAVE: variável DATAJUD_API_KEY (ambiente ou arquivo .env na raiz). É a chave pública que o CNJ divulga em
//   https://datajud-wiki.cnj.jus.br/api-publica/acesso . Nunca fica gravada neste repositório.
//
// ESTADO: conectores/datajud/estado/<processo>.json (fora do git). Na primeira leitura de um processo o
//   conector guarda tudo como ponto de partida e NÃO entrega nada como novo, para o cliente não receber o
//   histórico inteiro de uma vez. Dali em diante, só o que apareceu depois. Para carregar o histórico no CRM, use --tudo.
//
// SAÍDA: código 0 leu (com ou sem novidade); 1 erro; 2 uso errado.
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv, lerArgumentos } from '../comum.mjs';
import { entregar } from '../saida.mjs';
import { buscarAtualizacoes, ErroDataJud, pesquisar } from './lib.mjs';

const PASTA = dirname(fileURLToPath(import.meta.url));

async function ping(alias) {
  const t0 = Date.now();
  try {
    const { status, ms, json, parcial } = await pesquisar(alias, { size: 1, query: { match_all: {} } }, { chave: process.env.DATAJUD_API_KEY });
    const t = json?.hits?.total;
    const total = t ? `${t.relation === 'gte' ? 'mais de ' : ''}${t.value}` : '?';
    console.log(`ok: api_publica_${alias} respondeu ${status} em ${ms} ms (${total} processos no índice${parcial ? '; resposta parcial: parte do índice falhou, a API está sobrecarregada' : ''})`);
    return 0;
  } catch (e) {
    console.error(`falhou: api_publica_${alias}: ${e.message} (após ${Date.now() - t0} ms)`);
    return 1;
  }
}

async function principal() {
  carregarEnv();
  const { flags, posicionais } = lerArgumentos(process.argv.slice(2), ['saida'], ['webhook', 'ping']);
  if (flags.ping !== undefined) return ping(typeof flags.ping === 'string' ? flags.ping : 'trf1');
  const numero = posicionais[0];
  if (!numero) {
    console.error('Uso: node conectores/datajud/consultar.mjs <número do processo> [--json] [--saida arquivo.json] [--webhook] [--tudo] [--sem-estado]');
    return 2;
  }
  let leitura;
  try {
    leitura = await buscarAtualizacoes(numero, { chave: process.env.DATAJUD_API_KEY });
  } catch (e) {
    if (e instanceof ErroDataJud) {
      console.error(`${e.codigo}: ${e.message}`);
      return 1;
    }
    throw e;
  }
  const p = leitura.processos[0];
  const cabecalho = [
    `${leitura.numero}  ${leitura.tribunal.sigla}  (${leitura.ms} ms${leitura.parcial ? ', resposta parcial' : ''})`,
    `${p.classe || 'classe não informada'}${p.orgaoJulgador ? ` | ${p.orgaoJulgador}` : ''}${p.ajuizadoEm ? ` | ajuizado em ${p.ajuizadoEm.slice(0, 10)}` : ''}`,
  ];
  const r = await entregar({ conector: 'datajud', referencia: leitura.numero, eventos: leitura.eventos, pastaDoConector: PASTA, flags, cabecalho });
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
