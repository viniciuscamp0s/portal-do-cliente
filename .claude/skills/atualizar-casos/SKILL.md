---
name: atualizar-casos
description: Roda os conectores (DataJud, DJEN, webhook, planilha) sobre os casos monitorados, cria os eventos novos na linha do tempo (invisíveis ao cliente) e abre a tarefa de revisão. Use quando a pessoa pedir para atualizar, conferir ou buscar andamentos dos casos.
---

# Atualizar os casos

Você roda os conectores, junta o que é novo e deixa tudo pronto para uma pessoa revisar. Você **não** publica nada ao
cliente e **não** manda mensagem.

## Antes de começar

1. Confira que `.env` tem `DATAJUD_API_KEY` (e `WEBHOOK_URL` e `WEBHOOK_SEGREDO`, se a entrega for por webhook). Nunca mostre os valores.
2. Liste os casos monitorados (tabela `caso_monitoramentos`, ou o que o CRM guarda de "número do processo"). Pegue só os ativos.

## Passos

1. **Um caso por vez, nunca em paralelo.** A API do DataJud oscila e rajada piora. Espere 5 segundos entre um caso e outro.
2. Para cada processo:
   ```bash
   node conectores/datajud/consultar.mjs "<número do processo>" --json
   ```
   Com entrega por webhook, acrescente `--webhook`. A primeira leitura de um processo só guarda o ponto de partida
   (nada é entregue): isso é esperado. Para carregar o histórico de um caso antigo, uma vez, use `--tudo`.
3. Para as intimações do dia, rode o DJEN por OAB (uma vez por advogado, não por caso):
   ```bash
   node conectores/djen/consultar.mjs --oab <número> --uf <UF> --json
   ```
   Cada evento traz `processo`: ligue-o ao caso pelo número.
4. Para cada evento novo, **crie na linha do tempo** com `visivel_ao_cliente = falso`, `origem = conector`, o `conector`
   e o `id_externo` (o `id` do evento). Se o banco recusar por repetição, é normal: ignore.
5. **Abra a tarefa "revisar andamento"** para o responsável do caso, com o título do evento e o link do caso. Se o
   evento tiver prazo, intimação, decisão ou audiência, marque a tarefa como **urgente** e atualize `proximo_prazo`
   só se a data estiver escrita no evento (nunca calcule prazo por conta própria).
6. **Atualize o monitoramento** (`ultima_leitura_em`, `ultimo_erro`, `erros_seguidos`).
7. **Devolva um resumo**: quantos casos lidos, quantos eventos novos por caso, o que deu erro e o que ficou para tentar de novo.

## Quando der erro

| Sinal | O que fazer |
|---|---|
| `http_504` ou `resposta_incompleta` no DataJud | Não repita na hora. Marque o caso para a próxima rodada e siga. A mensagem **não** quer dizer que o processo não existe |
| `http_429` | O conector já repetiu. Espere alguns minutos |
| `http_401` | A chave pública do CNJ mudou: avise a pessoa para pegar a nova em datajud-wiki.cnj.jus.br/api-publica/acesso |
| `http_403` no DJEN | IP de fora do Brasil ou VPN: avise a pessoa |
| `nao_encontrado` | Pode ser processo muito novo, em segredo de justiça ou fora do DataJud. Não conclua que sumiu. Avise a equipe |
| `tribunal_fora_da_api` | Use o conector manual e avise a equipe |
| 5 erros seguidos no mesmo caso | Avise a equipe: alguém precisa olhar o número do processo |
| Webhook fora do ar | O conector não gasta o estado. Rode de novo mais tarde |

## Regras

- Nunca marque um evento como visível ao cliente. Quem faz isso é uma pessoa, depois de revisar o texto.
- Nunca interprete o que um andamento significa para o resultado. Quem interpreta é o advogado ou o responsável.
- Nunca calcule prazo. Use só a data que o evento traz.
- A base do DataJud atrasa de 24 a 48 horas. Se a pessoa perguntar por um andamento de hoje, diga isso e sugira o DJEN para intimações.
