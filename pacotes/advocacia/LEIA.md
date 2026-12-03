# Pacote de segmento: advocacia

Pacote para escritório de advocacia que atende pessoa física: previdenciário, trabalhista, família, cível e consumidor.

Ele traz pronto o que um CRM precisa para acompanhar o caso do cliente: as etapas do caso, os campos, as etiquetas, a lista de documentos de cada área, as mensagens do WhatsApp, o roteiro do primeiro atendimento e um quadro com as regras do conselho de classe para conferir.

> **Aviso:** todo texto deste pacote é modelo. A equipe do escritório lê, ajusta e aprova antes de usar com qualquer cliente. Nada aqui é parecer jurídico.

## O que tem no pacote

| Arquivo | O que é | Itens |
|---|---|---|
| `pacote.json` | Manifesto: nome, versão, idioma e a lista de arquivos | 13 arquivos |
| `funil.json` | As etapas do caso, do primeiro contato ao pós-venda, com o nome que o cliente lê no portal | 10 etapas |
| `campos.json` | Os campos do caso (área, número do processo, próximo prazo, honorários) | 14 campos |
| `etiquetas.json` | Etiquetas para organizar o dia (urgente, prazo hoje, aguardando documento) | 16 etiquetas |
| `checklists/*.json` | Lista de documentos por área, com uma frase simples para o cliente | 5 áreas |
| `mensagens.json` | Mensagens do WhatsApp para cada etapa e para os lembretes | 15 mensagens |
| `triagem.md` | Roteiro do primeiro atendimento, para a equipe e para o agente | 1 roteiro |
| `regras-do-conselho.md` | Quadro de regras de publicidade e captação para conferir com a seccional | 1 quadro |

## Como importar em qualquer CRM

Funciona em qualquer CRM com funil, campos personalizados e etiquetas. Se o seu CRM tem API ou importação, dá para ler os JSON direto. Se não tem, faça à mão seguindo os passos.

1. **Crie o funil.** Crie um funil chamado "Escritório" e as etapas de `funil.json`, na mesma ordem. Use a `chave` como identificador interno e o `nome` como título da coluna.
2. **Marque o que o cliente vê.** Nas etapas com `visivel_ao_cliente: true`, configure o portal para mostrar o `nome_ao_cliente`. As três primeiras etapas são internas.
3. **Configure os alertas.** Para cada etapa com `prazo_alerta_dias`, crie um aviso para a equipe quando o caso ficar parado mais que esse número de dias.
4. **Crie os campos.** Crie os campos de `campos.json` no registro do caso, com o mesmo `tipo`. Os campos com `interno: true` nunca vão para o portal. Se o CRM permite, torne o campo obrigatório a partir da etapa indicada.
5. **Crie as etiquetas.** Crie as etiquetas de `etiquetas.json`. O campo `uso` explica quando aplicar cada uma.
6. **Ligue os checklists.** Para cada área do campo `area_direito`, crie a lista de documentos do arquivo da área em `checklists/`. O cliente vê o `nome` e a `ajuda_ao_cliente`.
7. **Cole as mensagens.** Crie um modelo de mensagem para cada item de `mensagens.json`. Troque cada variável entre chaves pelo campo do seu CRM (por exemplo, `{nome}` pelo primeiro nome do cliente). O campo `quando` diz o que dispara o envio; `mensagem_ao_mudar` no funil liga a etapa à mensagem.
8. **Revise antes de ligar.** Leia as mensagens com a equipe, ajuste ao jeito do escritório e confira o quadro de `regras-do-conselho.md` antes de ligar qualquer envio automático.

## Variáveis das mensagens

| Variável | O que entra |
|---|---|
| `{nome}` | Primeiro nome do cliente |
| `{escritorio}` | Nome do escritório |
| `{responsavel}` | Nome de quem cuida do caso |
| `{link_portal}` | Link do portal do cliente |
| `{documentos_pendentes}` | Lista do que ainda falta no checklist |
| `{data}`, `{hora}`, `{local}` | Dados de consulta ou audiência |
| `{movimentacao_em_linguagem_simples}` | A novidade do processo, traduzida para o cliente |

## Regras que todo texto segue

- Português simples, frases curtas, sem juridiquês. Termo técnico inevitável vem explicado entre parênteses.
- Nenhuma promessa de resultado, de ganho ou de prazo de decisão.
- Uma ideia por mensagem, no máximo 4 linhas, sem emoji.
- Termina com a próxima coisa que acontece ou com o que o cliente precisa fazer.
- Só vai para quem já é cliente ou escreveu primeiro. Nada de mensagem para desconhecidos.
- Toda mensagem ativa leva no fim a forma de parar: "Para não receber mais avisos, responda PARAR." O envio acrescenta essa linha sozinho (variável `{rodape_parar}`) quando o modelo não a traz.
