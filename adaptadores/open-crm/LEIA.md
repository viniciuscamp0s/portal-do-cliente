# Adaptador: OPEN-CRM

Exemplo pronto de como esta camada se encaixa em um CRM. O [OPEN-CRM](https://github.com/viniciuscamp0s/open-crm) é o
nosso CRM aberto, em português, com contatos, funis, WhatsApp, agente de IA, follow-up, automações, API e webhooks. Se
você já tem outro CRM, use este adaptador como modelo do que o seu agente deve fazer.

## O que o OPEN-CRM já cobre (não refaça)

| Preciso de | O OPEN-CRM já tem | Onde |
|---|---|---|
| Contatos, empresas, etiquetas | Sim | `docs/banco.md` dele |
| Funil com etapas editáveis | Sim, com vários funis | skill `criar-campo-e-funil` dele |
| Campos personalizados (texto, data, moeda, seleção) | Sim, por etapa se quiser | skill `criar-campo-e-funil` dele |
| WhatsApp (Evolution API) e caixa de entrada | Sim | `docs/canais.md` e skill `ligar-whatsapp` |
| Agente de IA com regras fixas, teto de gasto e passagem para pessoa | Sim (o SDR) | `docs/sdr.md` e skill `prompt-do-sdr` |
| Follow-up com mensagem pronta, só em horário comercial | Sim | `docs/follow-up.md` |
| Automações e webhooks de saída | Sim | `docs/automacoes.md` e `docs/api.md` |
| API v1 (contatos, negócios, tarefas) | Sim | `docs/api.md` |

O que ele **não** tem, e esta camada acrescenta: o caso e a linha do tempo dele, os documentos, o login do cliente, os
conectores com os tribunais e a fila de avisos ao cliente.

## Como ligar

1. **Instale o OPEN-CRM** pela skill `instalar` dele (se ainda não tiver).
2. **Copie as migrações** para a pasta de quem instala:
   ```bash
   cp adaptadores/open-crm/migrations/*.sql ../open-crm/custom/migrations/
   ```
   Elas seguem o padrão do `custom/LEIA-ME.md` dele (faixa 9000 a 9999, `workspace_id`, chave composta e
   `open_crm_proteger`). Ao subir, o servidor migra sozinho. As duas foram aplicadas sobre as migrações oficiais 0001 a
   0007 e conferidas: a isolação entre espaços vale (um espaço não enxerga o caso de outro), e o banco recusa evento
   de conector visível sem revisão, mensagem agendada sem aprovação e documento recebido sem arquivo.
3. **Crie o funil e os campos** do pacote (`pacotes/advocacia/`) pela skill `criar-campo-e-funil` dele. O mapa é:

| No pacote | No OPEN-CRM |
|---|---|
| `funil.json` | Um funil com as etapas, na ordem. O `prazo_alerta_dias` vira o prazo em dias da etapa |
| `campos.json` (entidade `caso`) | Campos personalizados do **negócio**, com o mesmo tipo |
| `etiquetas.json` | Etiquetas do contato |
| `mensagens.json` | Passos de follow-up, textos da automação "mudou de etapa, enviar WhatsApp" e a base do SDR |
| `triagem.md` | Instruções do SDR para o primeiro atendimento (skill `prompt-do-sdr`) |

4. **Ligue o WhatsApp** pela skill `ligar-whatsapp` dele.
5. **Receba os andamentos.** Os conectores entregam por webhook (`docs/05-conectores.md`). O OPEN-CRM não tem uma rota
   pronta para esse corpo, então há dois caminhos:
   - **Sem código novo:** um receptor pequeno (modelo em `conectores/webhook/receber.mjs`) que, para cada evento, chama a
     API v1 dele e cria a tarefa de revisão:
     ```bash
     curl -X POST "$OPEN_CRM_URL/api/v1/tarefas" \
       -H "Authorization: Bearer $OPEN_CRM_CHAVE" -H "Content-Type: application/json" \
       -d '{"titulo":"Revisar andamento: Juntada de documento","contatoId":"<id do contato>","negocioId":"<id do negócio>"}'
     ```
     O `contatoId` e o `negocioId` saem do caso (pelo número do processo, guardado em um campo personalizado).
   - **Completo:** uma rota em `custom/` do OPEN-CRM que valida a assinatura, grava em `caso_eventos` e abre a tarefa
     (Fase 1 do plano, `docs/06-plano-de-implementacao.md`).
6. **Avisos ao cliente** pelo próprio WhatsApp e pelo mecanismo de envio dele, sempre no horário permitido: a janela
   (segunda a sexta 08h às 18h, sábado 09h às 12h, nunca domingo) já é a regra dele.

## O atendimento receptivo

O SDR do OPEN-CRM já responde quem escreveu, com regras fixas, conferência de preço e link por código, teto de gasto e
passagem para uma pessoa. Para o atendimento de casos, **reuse o motor e troque só as instruções** pelas de
`docs/04-whatsapp-receptivo-e-ativo.md`. O SDR lê o cadastro do contato; para ele ler os fatos do caso (etapa, próximo
passo, novidades visíveis), a Fase 2 do plano acrescenta esses fatos ao pedido que o motor monta.
