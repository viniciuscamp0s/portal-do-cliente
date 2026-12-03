#!/usr/bin/env node
// Conector "manual": transforma uma planilha (CSV) de andamentos em eventos no formato comum e os entrega como os outros.
// Para quem acompanha o caso à mão (sistema sem API, andamento que chegou por e-mail, audiência marcada na agenda).
//
// USO
//   node conectores/manual/importar.mjs andamentos.csv --referencia "caso-0001"   [--json] [--saida arquivo.json] [--webhook] [--tudo]
//
// CSV: primeira linha é o cabeçalho  data;titulo;detalhe   (vírgula ou ponto e vírgula; aspas duplas para texto com separador).
//   data     AAAA-MM-DD, AAAA-MM-DD HH:MM ou DD/MM/AAAA
//   titulo   o que aconteceu, curto
//   detalhe  opcional
// Linha repetida (mesma data, título e detalhe) vira o mesmo evento: importar a planilha de novo não duplica.
// Diferente dos conectores de fonte externa, aqui a primeira importação entrega tudo: cada linha é novidade de verdade.
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv, criarEvento, lerArgumentos, ordenarPorData } from '../comum.mjs';
import { entregar } from '../saida.mjs';

const PASTA = dirname(fileURLToPath(import.meta.url));

/** Divide uma linha de CSV respeitando aspas duplas ("" dentro das aspas vale uma aspa). */
export function dividirLinha(linha, sep) {
  const campos = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { campos.push(atual); atual = ''; }
    else atual += c;
  }
  campos.push(atual);
  return campos.map((x) => x.trim());
}

/** Lê o texto do CSV e devolve { eventos, erros }. Cada erro diz a linha e o motivo. */
export function lerPlanilha(texto, referencia) {
  const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return { eventos: [], erros: ['planilha vazia'] };
  const sep = (linhas[0].match(/;/g) ?? []).length >= (linhas[0].match(/,/g) ?? []).length ? ';' : ',';
  const cab = dividirLinha(linhas[0], sep).map((c) => c.toLowerCase());
  const col = { data: cab.indexOf('data'), titulo: cab.indexOf('titulo'), detalhe: cab.indexOf('detalhe') };
  if (col.data < 0 || col.titulo < 0) return { eventos: [], erros: ['o cabeçalho precisa ter as colunas data e titulo'] };
  const eventos = [];
  const erros = [];
  linhas.slice(1).forEach((linha, i) => {
    const c = dividirLinha(linha, sep);
    const data = c[col.data];
    const titulo = c[col.titulo];
    const detalhe = col.detalhe >= 0 ? c[col.detalhe] ?? '' : '';
    const e = criarEvento({ conector: 'manual', referencia, processo: referencia, data: /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(data) ? data.replace(' ', 'T') + ':00Z' : data, titulo, detalhe, chave: `${data}|${titulo}|${detalhe}` });
    if (!titulo) erros.push(`linha ${i + 2}: título vazio`);
    else if (!e.data) erros.push(`linha ${i + 2}: data inválida ("${data}")`);
    else eventos.push(e);
  });
  return { eventos: ordenarPorData(eventos), erros };
}

async function principal() {
  carregarEnv();
  const { flags, posicionais } = lerArgumentos(process.argv.slice(2), ['referencia', 'saida'], ['webhook']);
  if (!posicionais[0] || !flags.referencia) {
    console.error('Uso: node conectores/manual/importar.mjs andamentos.csv --referencia "caso-0001" [--json] [--saida arquivo.json] [--webhook] [--tudo]');
    return 2;
  }
  const { eventos, erros } = lerPlanilha(readFileSync(posicionais[0], 'utf8'), flags.referencia);
  if (erros.length) for (const e of erros) console.error(`aviso: ${e}`);
  if (!eventos.length) { console.error('nenhum andamento válido na planilha'); return 1; }
  const r = await entregar({ conector: 'manual', referencia: flags.referencia, eventos, pastaDoConector: PASTA, flags, baseNaPrimeira: false, cabecalho: [`${flags.referencia}  (${eventos.length} andamento(s) na planilha)`] });
  return r.codigo;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal().then((c) => { process.exitCode = c; }, (e) => { console.error(`erro inesperado: ${e?.message ?? e}`); process.exitCode = 1; });
}
