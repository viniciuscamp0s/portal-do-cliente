// O que todo conector faz com o que leu: separar o novo do velho, mostrar, gravar JSON, entregar no webhook.
// Sem dependências (Node 18+). Usado por datajud/consultar.mjs, djen/consultar.mjs e manual/importar.mjs.
//
// Opções comuns (flags de linha de comando):
//   --json              uma linha JSON por evento novo na tela (para skills e scripts)
//   --tudo              entrega todos os eventos lidos, não só os novos (carga inicial do histórico)
//   --sem-estado        consulta avulsa: não lê nem grava o estado
//   --saida <arquivo>   grava o resultado em JSON neste arquivo (o mesmo corpo que vai ao webhook)
//   --webhook [url]     entrega no webhook; sem valor, usa WEBHOOK_URL do ambiente. WEBHOOK_URL sozinha já liga a entrega
//   --webhook-sempre    entrega mesmo sem novidade (confirma que o conector está vivo)
//
// Regra de ouro: o estado só anda depois que a entrega deu certo. Webhook fora do ar não perde andamento.
import { dirname } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { arquivoDeEstado, enviarWebhook, imprimirEventos, montarPayload, prepararLeitura } from './comum.mjs';

export async function entregar({
  conector,
  referencia,
  eventos,
  pastaDoConector,
  flags = {},
  env = process.env,
  cabecalho = [],
  escrever = console.log,
  erro = console.error,
  fetchFn = fetch,
  esperaBaseMs,
  baseNaPrimeira = true, // false: a primeira leitura entrega tudo (planilha manual, onde cada linha é novidade)
}) {
  const semEstado = !!flags['sem-estado'];
  const arquivo = arquivoDeEstado(pastaDoConector, referencia);
  const prep = semEstado
    ? { primeira: false, novos: eventos, total: eventos.length, confirmar() {} }
    : prepararLeitura(arquivo, referencia, eventos, { baseNaPrimeira });
  const mostrar = flags.tudo ? eventos : prep.novos;
  const payload = montarPayload({ conector, referencia, primeira: prep.primeira, eventos: mostrar });

  if (flags.saida) {
    mkdirSync(dirname(flags.saida), { recursive: true });
    writeFileSync(flags.saida, JSON.stringify(payload, null, 2));
  }

  const url = typeof flags.webhook === 'string' ? flags.webhook : env.WEBHOOK_URL;
  const querEntregar = !!url && (typeof flags.webhook === 'string' || flags.webhook === true || !!env.WEBHOOK_URL);
  let entrega = null;
  if (querEntregar && (mostrar.length > 0 || flags['webhook-sempre'])) {
    try {
      entrega = await enviarWebhook(url, payload, { segredo: env.WEBHOOK_SEGREDO ?? '', fetchFn, esperaBaseMs });
    } catch (e) {
      erro(`webhook: ${e.message}. O estado NÃO foi atualizado: a próxima leitura entrega de novo.`);
      return { codigo: 1, mostrar, primeira: prep.primeira, entrega: null };
    }
  } else if (flags.webhook === true && !url) {
    erro('webhook: --webhook sem endereço e WEBHOOK_URL vazia. Defina WEBHOOK_URL (veja .env.example).');
    return { codigo: 1, mostrar, primeira: prep.primeira, entrega: null };
  }
  prep.confirmar();

  if (flags.json) {
    for (const e of mostrar) escrever(JSON.stringify(e));
    return { codigo: 0, mostrar, primeira: prep.primeira, entrega };
  }
  for (const l of cabecalho) escrever(l);
  if (prep.primeira && baseNaPrimeira && !flags.tudo) {
    escrever(`Primeira leitura: ${prep.total} andamento(s) guardados como ponto de partida. Nada disso foi entregue ao CRM nem vai ao cliente. Os 5 mais recentes, para conferência:`);
    imprimirEventos(eventos.slice(-5), escrever);
  } else if (!mostrar.length) {
    escrever('Nenhuma novidade desde a última leitura.');
  } else {
    escrever(flags.tudo ? `Todos os ${mostrar.length} andamento(s):` : `${mostrar.length} andamento(s) novo(s):`);
    imprimirEventos(mostrar, escrever);
  }
  if (entrega) escrever(`Entregue ao webhook (status ${entrega.status}, ${entrega.tentativas} tentativa(s)).`);
  if (flags.saida) escrever(`Resultado gravado em ${flags.saida}`);
  return { codigo: 0, mostrar, primeira: prep.primeira, entrega };
}
