# Plano de implementação

Quatro fases, da mais curta para a mais completa. Cada fase entrega algo que já funciona sozinho: se você parar depois
da Fase 0, já tem o escritório organizado e os andamentos chegando ao CRM.

Os custos de dinheiro são o que costuma custar. Os de IA são **estimativas**: meça na primeira semana (a tela de gasto
do seu CRM ou o painel do provedor) e ajuste.

| Fase | Quando | Entrega | Custo de dinheiro | Consumo de IA (estimativa) |
|---|---|---|---|---|
| 0 | Na call, 2 horas | CRM com o pacote do segmento, conector rodando em um processo real, primeiro andamento no CRM e primeira mensagem ao cliente | R$ 0 | Uma sessão de instalação com agente, de 80 a 150 respostas |
| 1 | Semana 1 | Banco do portal e portal com login por código | De R$ 0 a R$ 60 por mês de servidor | Uma a duas sessões de construção |
| 2 | Semana 2 | Atendimento receptivo com IA no WhatsApp | R$ 0 de ferramenta, mais IA por conversa | De R$ 20 a R$ 60 por mês de IA, com 10 a 30 conversas por dia |
| 3 | Semana 3 | Envio ativo automático, resumo semanal e painel de prazos | R$ 0 | Quase zero: o resumo é mensagem pronta, e a IA só traduz o andamento novo |

## Fase 0: na call (2 horas)

Objetivo: sair da call com o seu CRM adaptado ao seu tipo de negócio e **um andamento real** de **um processo real**
chegando ao CRM e virando mensagem para um cliente.

Você precisa ter: o CRM já instalado (qualquer um, com API ou webhook), o WhatsApp dele conectado, um número de
processo real e o número da OAB (ou o identificador do seu segmento), e a chave pública do DataJud
(<https://datajud-wiki.cnj.jus.br/api-publica/acesso>).

| Minuto | O que fazer | Quem |
|---|---|---|
| 0 a 10 | Colar o prompt do `INSTALAR.md` no Claude Code ou no Codex, dentro da pasta do CRM. O agente lê o CRM e diz onde ficam contatos, funil, campos, WhatsApp e login | O agente |
| 10 a 25 | Responder só as decisões: nome do escritório, número do WhatsApp, horários, quem é o responsável | Você |
| 25 a 55 | Aplicar o pacote do segmento: o funil com as etapas, os campos do caso, as etiquetas | O agente |
| 55 a 65 | Pôr a chave do DataJud no `.env` e rodar `node conectores/datajud/consultar.mjs --ping` | Você e o agente |
| 65 a 85 | Rodar o conector em **1 processo real** (DataJud) e uma consulta no DJEN com a OAB. Conferir os andamentos na tela | O agente, você confere |
| 85 a 105 | Ligar a entrega ao CRM: o conector faz `POST` no webhook, e o CRM cria uma tarefa "revisar andamento" no contato (ou uma nota na linha do tempo dele) | O agente |
| 105 a 120 | Cadastrar **3 casos reais**, mandar a **primeira atualização manual** (o modelo "novidade do caso", aprovada por você) e anotar as regras do seu conselho | Você |

Checklist:

- [ ] O agente leu o CRM e devolveu um mapa: onde ficam contatos, funil, campos personalizados, WhatsApp e login.
- [ ] Funil do segmento criado com as etapas, na ordem.
- [ ] Os campos do caso foram criados (os internos marcados como internos).
- [ ] Etiquetas criadas.
- [ ] `DATAJUD_API_KEY` no `.env` e `--ping` respondendo `ok`.
- [ ] 1 processo real lido pelo DataJud; a primeira leitura guardou o ponto de partida.
- [ ] 1 consulta do DJEN pela OAB feita (anotar se o número puro ou a variante `A` ou `O` trouxe resultado).
- [ ] `WEBHOOK_URL` e `WEBHOOK_SEGREDO` no `.env`; um andamento de teste chegou ao CRM.
- [ ] 3 casos reais cadastrados, cada um na etapa certa.
- [ ] Primeira mensagem de novidade enviada a um cliente real, aprovada por uma pessoa, em horário comercial.
- [ ] Regras do conselho de classe anotadas (norma, link e data) em `regras-do-conselho.md`.

**Pronto quando:** um andamento de um processo real apareceu no CRM sem ninguém digitar, e um cliente real recebeu a
mensagem que a equipe aprovou.

Custo: R$ 0 de software. A API do DataJud e a do DJEN são públicas e grátis. A sessão com o agente gasta a sua
assinatura de IA (estimativa: de 80 a 150 respostas, o que cabe em uma sessão).

## Fase 1: semana 1. Banco e portal com login por código

Objetivo: o cliente entra pelo celular e vê o caso dele.

1. Criar as seis tabelas (`docs/02-modelo-de-dados.md`, ou `adaptadores/open-crm/migrations/` se for o OPEN-CRM).
2. Criar um receptor do webhook dos conectores que grava em `caso_eventos` (invisível ao cliente) e abre a tarefa de revisão.
3. Construir as quatro telas e as rotas (`docs/03-portal-do-cliente.md`): entrar, meu caso, linha do tempo, documentos.
4. Login por código de 6 dígitos no WhatsApp, com as dez regras de segurança do documento.
5. Cadastrar o monitoramento de cada caso (`caso_monitoramentos`) e agendar os conectores (`docs/05-conectores.md`).

Checklist:

- [ ] Tabelas criadas e isoladas por escritório.
- [ ] Receptor do webhook grava sem duplicar e recusa assinatura errada.
- [ ] As quatro telas abrem no celular sem rolar para o lado.
- [ ] Login por código: errou 5 vezes, o código morreu. Telefone desconhecido recebe a mesma resposta.
- [ ] Nenhum campo interno aparece na resposta do servidor.
- [ ] Conectores agendados (DJEN de manhã, DataJud de madrugada).
- [ ] A conferência do fim de `docs/03-portal-do-cliente.md` toda marcada.

**Pronto quando:** você entrou no portal com o seu telefone, viu um caso seu, e um andamento revisado por você apareceu
na linha do tempo.

Custo: servidor pequeno, de R$ 0 (plano grátis do Supabase ou de um serviço parecido) a R$ 60 por mês (estimativa de
uma máquina pequena). IA: uma ou duas sessões de construção com agente.

## Fase 2: semana 2. Receptivo com IA no WhatsApp

Objetivo: o cliente pergunta "como está o meu caso?" e recebe a resposta certa, sem a equipe.

1. Escrever a base de perguntas frequentes do escritório (horário, endereço, como funciona a primeira consulta, como
   enviar documento, formas de pagamento já definidas).
2. Configurar o agente com as instruções de `docs/04-whatsapp-receptivo-e-ativo.md` e os fatos do caso montados por código.
3. Ligar as sete travas em código (preço e link, promessa, estilo, saída, teto de gasto, modo teste, repetição).
4. **Modo teste** com o seu número por 3 dias: tente fazer o agente prometer, dar parecer, inventar prazo. Cada falha vira uma regra.
5. Só então o modo real, para um cliente de cada vez.

Checklist:

- [ ] Base de perguntas escrita e revisada pela equipe.
- [ ] O agente só vê os fatos visíveis ao cliente (conferido na montagem do pedido).
- [ ] Pedi parecer, promessa, prazo e valor inventado: ele recusou e passou para uma pessoa.
- [ ] "PARAR" para tudo o que é automático, sem gastar IA.
- [ ] Teto diário de IA configurado e visível.
- [ ] Passagem para pessoa avisa a equipe (tarefa no CRM).
- [ ] Todas as respostas do modo teste foram lidas pela equipe.

**Pronto quando:** em uma semana de modo teste, nenhuma resposta do agente prometeu, opinou sobre o mérito ou inventou
dado, e a equipe aprovou o tom.

Custo: IA por conversa. Estimativa: cerca de 6 mil tokens por conversa (as instruções e os fatos ficam em cache), de
R$ 20 a R$ 60 por mês com 10 a 30 conversas por dia e um modelo de porte médio. Meça na primeira semana.

## Fase 3: semana 3. Envio ativo, resumo semanal e painel de prazos

Objetivo: o cliente é avisado sem pedir, e a equipe não perde prazo.

1. Fila de mensagens (`caso_mensagens`) com as regras de envio: horário comercial, uma por dia por cliente, saída com PARAR.
2. Fluxo da novidade: evento invisível, a IA propõe o texto com o molde, a equipe aprova, a mensagem sai no horário certo.
3. Resumo semanal (sexta, 10h) para os casos ativos com novidade na semana.
4. Lembretes de documento pendente (5 dias, no máximo 3) e de reunião ou audiência (3 dias e 1 dia antes).
5. **Painel de prazos:** uma lista dos `proximo_prazo` por data, com cores (vencido, hoje, até 3 dias, até 7 dias), e
   uma tarefa criada todo dia útil às 08h para cada prazo dos próximos 3 dias.
6. Conferir as regras do seu conselho de classe (`docs/04-whatsapp-receptivo-e-ativo.md`) **antes** de ligar o envio.

Checklist:

- [ ] Nenhuma mensagem sai antes das 08h, depois das 18h (sábado, depois das 12h) nem no domingo.
- [ ] Dois andamentos no mesmo dia viram uma mensagem só.
- [ ] Toda mensagem termina com a forma de parar. "PARAR" funciona.
- [ ] O resumo da semana não sai duas vezes (chave única).
- [ ] O painel de prazos mostra os prazos corretos e a equipe confirmou três deles com a agenda.
- [ ] A norma do conselho foi conferida e anotada com a data.

**Pronto quando:** durante uma semana inteira, nenhum cliente recebeu mensagem fora do horário, nenhuma foi repetida e
nenhum prazo escapou do painel.

Custo: R$ 0 de ferramenta. IA quase zero: o resumo e os lembretes são mensagens prontas; a IA só traduz o andamento novo
(estimativa: poucas centenas de tokens por andamento).

## Depois da semana 3

| Passo | Quando fazer |
|---|---|
| Liberar envio automático só para os tipos de andamento que a equipe já aprovou muitas vezes sem mudar | Depois de um mês de revisão manual |
| Segundo conector (um diário oficial local, o sistema de outro órgão) | Quando um conector novo economizar mais de 1 hora por semana da equipe |
| Pesquisa de satisfação ao encerrar o caso e pedido de indicação (pós-venda) | Depois que o envio ativo estiver estável |
| Backup do banco e teste de restauração | Antes de abrir para o segundo escritório |
