# Instalar

Um prompt só. Você cola no **Claude Code** ou no **Codex**, e o agente instala e adapta a camada ao CRM que você já
tem. Ele só pergunta o que é decisão sua.

## Antes de começar

1. Tenha o **CRM** que você usa aberto como projeto no computador (a pasta do código), ou a documentação da API dele
   à mão (um link, um PDF ou o texto). Se o CRM é de nuvem fechada, a documentação da API basta.
2. Tenha **Node 18 ou mais novo** (`node --version`). Não precisa instalar mais nada.
3. Tenha o número de **um processo seu** (ou o identificador que o seu segmento usa), para testar o conector.
4. Clone este repositório **ao lado** da pasta do CRM:

```bash
git clone https://github.com/viniciuscamp0s/portal-do-cliente.git
```

5. Abra o Claude Code (ou o Codex) **dentro da pasta do portal-do-cliente** e cole o prompt abaixo.

## O prompt

```text
Instale e adapte a camada "portal do cliente" ao CRM que eu já uso. Leia README.md e docs/06-plano-de-implementacao.md
(Fase 0) antes de começar. As skills estão em .claude/skills/ (no Codex, leia os mesmos arquivos em skills/).

Regras que valem do começo ao fim:
- Nunca me mostre segredo (chave, senha, token). Gere os segredos sozinho e escreva direto no .env.
- Não mande mensagem a nenhum cliente real nesta sessão, a não ser a "primeira atualização" do passo 9, que eu aprovo.
- Pergunte só o que for decisão minha. Acesso, permissão, pasta e comando você resolve sozinho.
- Fale comigo em português simples, sem termo técnico que eu não conheça. Ao final de cada passo, uma linha dizendo o que ficou pronto.

1. LEIA O MEU CRM PRIMEIRO. Não instale nada ainda.
   - Se a pasta do CRM está acessível, explore: a linguagem e o framework, o banco de dados e suas migrações, as rotas de API,
     os webhooks, a integração de WhatsApp e o login.
   - Se só tenho a documentação da API, leia ela.
   - Descubra e me conte, em 6 linhas: (a) onde ficam os contatos, (b) onde ficam os funis e as etapas, (c) se o CRM aceita
     campos personalizados e etiquetas (e como criar), (d) como o WhatsApp está ligado e como o CRM envia mensagem,
     (e) como o login funciona, (f) se ele recebe webhook de entrada (ou tem automação que chama um endereço).
   - Grave isso em adaptadores/<nome-do-meu-crm>/LEIA.md (crie a pasta), para a próxima sessão não ter de descobrir de novo.
   - Se eu NÃO tiver CRM, diga isso e sugira o OPEN-CRM (github.com/viniciuscamp0s/open-crm): clone, instale pela skill
     "instalar" dele, e siga com adaptadores/open-crm/. Só sugira o OPEN-CRM nesse caso.

2. ESCOLHA O CAMINHO pelo que o CRM permite e me diga em uma frase qual é:
   - CRM com tela ou API para criar funil, campos e etiquetas: use isso para aplicar o pacote do segmento.
   - CRM de código aberto ou código meu, com banco acessível: crie as tabelas do portal (docs/02-modelo-de-dados.md,
     SQL genérico; se for o OPEN-CRM, adaptadores/open-crm/migrations/ copiadas para custom/migrations/ dele).
   - CRM de nuvem fechado, sem tabela própria: as tabelas do portal vão para um Postgres pequeno à parte (docs/02, tabela
     "Como encaixar no seu CRM") e o CRM conversa com o portal por API e webhook.

3. PERGUNTE SÓ AS DECISÕES (todas de uma vez, em uma mensagem): o nome do escritório ou da empresa; o segmento
   (advocacia, ou outro: nesse caso use pacotes/_modelo e monte o pacote comigo); o número do WhatsApp que atende os
   clientes; os horários de atendimento (a regra padrão é segunda a sexta, 08h às 18h, sábado 09h às 12h, domingo nunca);
   quem é o responsável por cada tipo de caso.

4. APLIQUE O PACOTE DO SEGMENTO no meu CRM, lendo pacotes/<segmento>/LEIA.md: o funil com as etapas na ordem, os campos
   do caso (os internos marcados como internos), as etiquetas e as mensagens-modelo. Use a skill organizar-caso para
   cadastrar os casos. Diga-me o que criou e o que o CRM não conseguiu criar.

5. PREPARE OS CONECTORES: confirme o Node, rode "npm test" (tem de passar tudo), copie .env.example para .env, gere
   WEBHOOK_SEGREDO sozinho (32 bytes aleatórios em hexadecimal) e peça que eu cole a chave pública do DataJud, que está em
   https://datajud-wiki.cnj.jus.br/api-publica/acesso (explique onde clicar). Depois rode
   "node conectores/datajud/consultar.mjs --ping" e "node conectores/djen/consultar.mjs --ping". Se o DJEN der 403, estou
   fora do Brasil ou atrás de uma VPN: me diga. Se o DataJud demorar, é normal (veja docs/05, "Medições").

6. LIGUE A ENTREGA AO CRM: crie no CRM (ou na ferramenta de automação dele) um endereço que receba o POST dos conectores,
   conferindo a assinatura X-Portal-Assinatura (modelo: conectores/webhook/receber.mjs e docs/05, seção "O webhook").
   Cada evento recebido vira uma tarefa "revisar andamento" no contato do caso, ou uma nota na linha do tempo dele.
   Ponha o endereço em WEBHOOK_URL no .env. Teste com um evento de mentira e me mostre que chegou.

7. RODE O CONECTOR EM UM PROCESSO REAL: peça o número de um processo meu e rode a skill atualizar-casos. A primeira
   leitura guarda o ponto de partida e não entrega nada; depois use --tudo uma vez para eu ver o histórico chegar ao CRM.
   Rode também o DJEN com a minha OAB (peça o número e a UF) e me diga se o número puro, ou a variante com A ou O, trouxe resultado.

8. REGRAS DO MEU CONSELHO DE CLASSE: leia pacotes/<segmento>/regras-do-conselho.md, me mostre o quadro, e me diga o que eu
   preciso conferir com o meu conselho antes de ligar qualquer envio ativo. Não dê parecer: só organize a conferência.
   Anote o que eu responder.

9. PRIMEIRA ATUALIZAÇÃO: com a skill explicar-ao-cliente, escreva o texto de "novidade do caso" para um andamento real, me
   mostre, e só envie pelo WhatsApp do CRM se eu aprovar, e só em horário comercial. Primeiro, mande para o meu próprio
   número, em modo teste.

10. FECHE: me diga, em português simples, o que foi instalado, onde está o .env (e que ele nunca vai para o git), como
    agendar os conectores (docs/05, "Como agendar"), o que ficou pendente e o que é a Semana 1 (docs/06).
    Rode "node ferramentas/varredura.mjs" para conferir que nenhum dado meu foi parar em arquivo que sobe para o git.
```

## O que o agente vai te perguntar

Só decisões suas: nome do escritório, segmento, número do WhatsApp, horários, responsáveis, um processo seu para testar,
a sua OAB (se for advocacia) e se aprova a primeira mensagem. O resto ele resolve.

## Se algo der errado

| Sintoma | O que fazer |
|---|---|
| `npm test` falha | Confira `node --version` (precisa de 18 ou mais). Se passar disso, mande a saída para o agente |
| DJEN responde `403` | A API só aceita IP do Brasil. Desligue a VPN ou rode de uma máquina no Brasil |
| DataJud responde `401` | O CNJ trocou a chave pública. Pegue a nova em <https://datajud-wiki.cnj.jus.br/api-publica/acesso> |
| DataJud responde `504` ou demora | A API pública oscila. Espere uns minutos e rode de novo, um processo por vez |
| O agente não sabe criar funil no seu CRM | Mande o link da documentação da API dele. Se o CRM não tiver API, crie o funil à mão seguindo `pacotes/<segmento>/LEIA.md` |
