# Conectores

Um conector é um programa pequeno que vai buscar andamentos em uma fonte (um tribunal, um diário oficial, um sistema
externo, uma planilha) e entrega só o que é novo. Todos falam a mesma língua, então o seu CRM recebe tudo do mesmo jeito.

Os conectores rodam sozinhos, em Node 18 ou mais novo, **sem instalar nada** (sem `npm install`). Você não precisa de
banco de dados para usá-los.

| Conector | Fonte | Chave | Estado |
|---|---|---|---|
| `datajud` | Processos de todos os tribunais, pela API pública do CNJ | Chave pública do CNJ (grátis) | Pronto e testado ao vivo |
| `djen` | Intimações e comunicações do Diário de Justiça Eletrônico Nacional, por OAB ou por processo | Nenhuma | Pronto e testado ao vivo |
| `webhook` | Qualquer sistema externo que mande evento por POST (e receptor de referência) | Segredo seu | Pronto e testado |
| `manual` | Planilha CSV de andamentos lançados à mão | Nenhuma | Pronto e testado |

## O contrato

Todo conector oferece a mesma função:

```
buscarAtualizacoes(referencia) -> eventos[]
```

e cada **evento** tem sempre este formato:

```json
{
  "id": "a3f9c1d2e4b5a6c7d8e9",
  "conector": "datajud",
  "referencia": "0000000-00.2025.8.13.0000",
  "processo": "0000000-00.2025.8.13.0000",
  "data": "2026-11-07T00:00:00.000Z",
  "titulo": "Decurso de Prazo",
  "detalhe": "Órgão: 1ª Vara\nGrau: G1",
  "origem": "conector"
}
```

| Campo | O que é |
|---|---|
| `id` | Estável: o mesmo fato lido duas vezes tem o mesmo id. É o que impede repetição |
| `conector` | `datajud`, `djen`, `webhook` ou `manual` |
| `referencia` | O que foi consultado (número do processo, `OAB-12345-SP`, nome do caso) |
| `processo` | O caso a que o fato se refere, quando a fonte informa. No DJEN por OAB, é o processo de cada comunicação |
| `data` | Quando o fato aconteceu, em ISO 8601 |
| `titulo` | O termo como a fonte escreve. Pode ser técnico. Quem traduz é a skill `explicar-ao-cliente` |
| `detalhe` | Texto puro, sem HTML |
| `origem` | Sempre `conector` (no portal, a coluna `caso_eventos.origem`) |

Um conector novo (o Diário Oficial do seu município, o sistema da sua câmara de mediação) só precisa devolver eventos
nesse formato. O resto (estado, diferença, saída em JSON, webhook) já está pronto em `conectores/comum.mjs` e
`conectores/saida.mjs`.

## Como o "só o novo" funciona

1. A primeira leitura de uma referência **guarda tudo como ponto de partida e não entrega nada** como novo. Senão o
   cliente receberia, de uma vez, os anos de histórico do processo.
2. Cada leitura seguinte compara o `id` de cada evento com os já vistos (`conectores/<nome>/estado/`, fora do git) e
   entrega só os que faltam.
3. **O estado só avança depois que a entrega deu certo.** Se o webhook estiver fora do ar, o conector avisa, sai com
   erro e o estado fica onde estava: a leitura seguinte entrega de novo. Nenhum andamento se perde.
4. Para carregar o histórico no CRM de propósito (ao cadastrar um caso antigo), use `--tudo`.

## Opções comuns a todos os conectores

| Opção | O que faz |
|---|---|
| `--json` | Escreve um evento novo por linha, em JSON, na tela. Serve para skills e scripts |
| `--saida arquivo.json` | Grava o resultado em um arquivo JSON (o mesmo corpo que vai ao webhook) |
| `--webhook [endereço]` | Entrega no webhook. Sem endereço, usa `WEBHOOK_URL`. Com `WEBHOOK_URL` definida, a entrega liga sozinha |
| `--webhook-sempre` | Entrega mesmo sem novidade (confirma que o conector está vivo) |
| `--tudo` | Entrega todos os eventos lidos, não só os novos |
| `--sem-estado` | Consulta avulsa: não lê nem grava o estado |

Códigos de saída: `0` leu (com ou sem novidade), `1` erro, `2` uso errado.

### O webhook

O conector faz um `POST` com o corpo abaixo em `WEBHOOK_URL`:

```json
{
  "versao": 1,
  "tipo": "caso.eventos",
  "conector": "datajud",
  "referencia": "0000000-00.2025.8.13.0000",
  "lido_em": "2026-12-03T15:00:00.000Z",
  "primeira_leitura": false,
  "eventos": [ { "id": "…", "titulo": "…", "data": "…" } ]
}
```

| Cabeçalho | Para que serve |
|---|---|
| `X-Portal-Evento` | Sempre `caso.eventos` |
| `X-Portal-Entrega` | Id estável da entrega: o mesmo conjunto de eventos tem o mesmo id, então o receptor ignora repetição |
| `X-Portal-Assinatura` | `sha256=` mais o HMAC-SHA256 do corpo cru com `WEBHOOK_SEGREDO`, em hexadecimal |

**O receptor do seu lado** deve: conferir a assinatura **antes** de ler o JSON (tempo constante); recusar corpo acima de
1 MB; responder `200` se recebeu (inclusive repetição) e `4xx` se o corpo é inválido; e guardar por `eventos[].id` para
não duplicar. Se responder `5xx`, o conector repete 3 vezes (2 s, 4 s, 8 s) e, se não passar, deixa o estado como estava.

O arquivo `conectores/webhook/receber.mjs` é um receptor de referência completo. Ele serve de modelo para o receptor
do seu CRM e, sozinho, para testar a entrega de ponta a ponta:

```bash
WEBHOOK_SEGREDO=troque-por-um-segredo node conectores/webhook/receber.mjs 8787
# em outro terminal
WEBHOOK_URL=http://127.0.0.1:8787/ WEBHOOK_SEGREDO=troque-por-um-segredo node conectores/djen/consultar.mjs --processo <número> --tudo
```

Serviços como n8n, Make e Zapier recebem esse POST sem código. Eles não conferem a assinatura sozinhos: se usar um
deles, proteja com um endereço secreto e longo, ou confira o cabeçalho em um passo de código.

## DataJud

A base de dados pública de processos do CNJ. Traz a capa e os andamentos (movimentos) de processos de quase todos os
tribunais.

```bash
node conectores/datajud/consultar.mjs 0000000-00.2025.8.13.0000
```

### Chave

A API pede uma chave, mas ela é **pública**: o próprio CNJ a divulga para todo mundo em
<https://datajud-wiki.cnj.jus.br/api-publica/acesso>. Copie de lá para `DATAJUD_API_KEY` no `.env`. **O CNJ pode
trocar a chave sem aviso.** Se aparecer `http_401`, pegue a chave nova na mesma página. Por isso ela fica no ambiente
e não no código.

### O que o conector faz sozinho

1. Aceita o número com ou sem pontos e traço, e **confere o dígito verificador** (módulo 97). Número digitado errado é
   recusado antes de chamar a rede.
2. **Descobre o tribunal** pelo próprio número: o trecho `J.TR` (segmento da Justiça e tribunal). `8.26` é o TJSP, `8.13`
   é o TJMG, `4.01` é o TRF1, `5.02` é o TRT2, e assim por diante (91 índices, todos em `conectores/datajud/tribunais.mjs`).
3. Monta o endereço `api_publica_<tribunal>` e faz `POST /_search` com `{"query":{"match":{"numeroProcesso":"<20 dígitos>"}}}`
   e o cabeçalho `Authorization: APIKey <chave>`.
4. **Normaliza** os movimentos (data, nome, complementos, órgão, grau) e junta o andamento registrado duas vezes.
5. Compara com o estado e imprime só o novo.

### O que a API pública não faz (e o conector avisa)

| Limite | O que acontece |
|---|---|
| Atraso de 24 a 48 horas entre o fato no tribunal e a base | Andamento de hoje pode só aparecer depois de amanhã. Combine isso com o cliente |
| Não traz as partes (nomes de autor e réu) | Use o cadastro do seu CRM |
| Não traz processo em segredo de justiça | O conector diz `nao_encontrado` e lista as causas possíveis |
| O STF e o CNJ não estão na API pública | O conector diz que o tribunal está fora e sugere o conector manual |
| Curinga (`api_publica_*`) responde 504 | O conector recusa o curinga |
| `200` com `_shards.failed` maior que zero e nenhum resultado **parece** processo inexistente | O conector trata como erro (`resposta_incompleta`), nunca como "não existe" |
| `429` (sobrecarga) pode ser repetido | O conector repete até 3 vezes, esperando 2 s, 4 s e 8 s |
| `504` demora cerca de 60 s e **não** deve ser repetido na hora | O conector não repete e diz para tentar mais tarde |

### Teste de rede e de chave

```bash
node conectores/datajud/consultar.mjs --ping            # api_publica_trf1
node conectores/datajud/consultar.mjs --ping tjsp       # outro tribunal
```

## DJEN

O Diário de Justiça Eletrônico Nacional publica as comunicações e intimações dos tribunais. A consulta é pública, pela
API do Comunica PJe (`https://comunicaapi.pje.jus.br/api/v1/comunicacao`), e **não precisa de chave**.

```bash
node conectores/djen/consultar.mjs --oab 12345 --uf SP              # últimos 7 dias
node conectores/djen/consultar.mjs --oab 12345 --uf SP --dias 14
node conectores/djen/consultar.mjs --processo 0000000-00.2025.8.26.0100
```

### O que aprendemos sobre essa API (e o conector já faz)

| Fato | O que o conector faz |
|---|---|
| `itensPorPagina` vai até 50. Acima disso a API falha **calada** (devolve vazio ou erro estranho) | O teto é 50 e ele pagina até a última página |
| Chamadas em rajada derrubam a API com erro `500` | Espera 500 ms entre uma chamada e outra e repete `500` com espera crescente |
| IP de fora do Brasil recebe `403` | A mensagem de erro diz isso. Rode de um computador ou servidor no Brasil |
| O número da OAB pode estar cadastrado com sufixo (`A`, `O`) conforme o tribunal | Tenta o número puro e as variantes `12345A` e `12345O`, e junta o resultado sem duplicar (`--sem-variantes` desliga; `--sufixos A,O` troca a lista) |
| O campo `texto` vem em HTML | Sanitiza e entrega texto puro |
| A mesma comunicação aparece em janelas que se sobrepõem | O `id` da API é a chave: não repete |

A janela padrão é de 7 dias e se sobrepõe de propósito entre uma rodada e outra. Isso garante que nada se perde se uma
rodada falhar, e o `id` impede repetição.

O DJEN dá o que o DataJud não dá: a **intimação em si** (o texto e o prazo), no dia em que é publicada, sem o atraso de
24 a 48 horas. Use os dois juntos: o DJEN para avisar da intimação, o DataJud para o andamento do processo.

## Manual (planilha)

Para sistema sem API, andamento que chegou por e-mail, audiência marcada na agenda.

```bash
node conectores/manual/importar.mjs andamentos.csv --referencia "caso-0001"
```

A planilha tem o cabeçalho `data;titulo;detalhe`. Datas em `AAAA-MM-DD`, `AAAA-MM-DD HH:MM` ou `DD/MM/AAAA`. Linha repetida
não duplica. Diferente dos outros conectores, a primeira importação **entrega tudo**: cada linha é novidade de verdade.

## Medições feitas ao vivo (03/12/2026)

Testes reais, de um computador no Brasil, com a chave pública. O que se vê aqui é o que esperar na prática.

| O que | Resultado |
|---|---|
| DJEN, consulta de amostra (TJSP, 5 comunicações) | 192 a 390 ms |
| DJEN, leitura por número de processo, ponta a ponta | 325 a 632 ms |
| DJEN, entrega no webhook de referência, repetição e receptor desligado | Entregou, não duplicou e, com o receptor fora do ar, saiu com erro sem gastar o estado |
| DataJud, `match_all` de 1 documento no `api_publica_trf1` | `200` em 26,5 s e em 45,9 s, com `_shards.failed` maior que zero (resposta parcial) |
| DataJud, consulta por número no TRF1 | `504` depois de 60 s, duas vezes seguidas |
| DataJud, consulta por número no TJMG | `200`, 164 andamentos, primeira leitura em cerca de 26 s no total |
| DataJud, leituras seguintes no TJMG | 11 a 23 s; só o andamento que faltava no estado apareceu como novo |
| Número que a própria API devolveu | Passou no nosso validador de dígito verificador |

**A API do DataJud é lenta e instável nas horas de movimento.** Um tribunal responde enquanto outro dá `504` no mesmo
minuto. Por isso:

- O tempo limite do conector é de 70 s.
- Rode **um processo por vez**, com pausa de alguns segundos entre eles, nunca em paralelo.
- Agende para a noite ou de madrugada. Um andamento novo pode esperar até o dia seguinte sem prejuízo, porque a base
  já atrasa de 24 a 48 horas.
- Para a intimação do dia, use o DJEN, que responde em menos de 1 segundo.

## Como agendar

Uma rodada por dia basta. Sugestão: DJEN às 07h e DataJud às 03h.

**Linux ou Mac (cron):**

```bash
0 7 * * *  cd /caminho/portal-do-cliente && node --env-file=.env conectores/djen/consultar.mjs --oab 12345 --uf SP --webhook
0 3 * * *  cd /caminho/portal-do-cliente && node --env-file=.env conectores/datajud/consultar.mjs 0000000-00.2025.8.13.0000 --webhook
```

(`--env-file` existe a partir do Node 20.6. Em versões mais antigas, o conector lê o `.env` sozinho e você pode tirar essa opção.)

**Windows (Agendador de Tarefas):** crie uma tarefa diária que execute `node` com os argumentos acima, na pasta do
repositório. Pelo PowerShell:

```powershell
$acao = New-ScheduledTaskAction -Execute "node" -Argument "conectores\djen\consultar.mjs --oab 12345 --uf SP --webhook" -WorkingDirectory "C:\caminho\portal-do-cliente"
Register-ScheduledTask -TaskName "Portal DJEN" -Action $acao -Trigger (New-ScheduledTaskTrigger -Daily -At 7am)
```

**Vários processos:** um laço que espera entre um e outro.

```bash
while read n; do node conectores/datajud/consultar.mjs "$n" --webhook; sleep 5; done < processos.txt
```

Se uma rodada sair com código `1`, o estado não andou: a próxima entrega o que faltou.

## Testes

```bash
npm test
```

Roda 79 testes automáticos sem rede: validação do número, mapa de tribunais, diferença de estado, regras de erro
de cada API (`429`, `504`, `500`, `403`, `_shards.failed`), paginação, assinatura do webhook e entrega de ponta a ponta
contra um receptor local. A chamada ao vivo é feita à mão, com `--ping`.
