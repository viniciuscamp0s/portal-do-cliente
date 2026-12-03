# Portal do cliente

Portal do cliente, acompanhamento do caso e suporte no WhatsApp para qualquer negócio de serviço: escritório de
advocacia, contabilidade, clínica, agência, instaladora. É uma camada que **liga em qualquer CRM** que tenha API ou
webhook. Código aberto, em português, sem mensalidade, licença MIT.

Criado por [viniciuscamp0s_](https://github.com/viniciuscamp0s).

> **Estado:** versão 0.1. Os conectores (DataJud, DJEN, webhook e planilha), o modelo de dados e o pacote de advocacia
> estão prontos e testados. As telas do portal e o agente do WhatsApp estão **descritos e especificados** (documentos 03
> e 04) para o seu agente de código construir dentro do seu CRM, seguindo o plano de 3 semanas. Detalhes em "O que está
> pronto" mais abaixo.

## Para quem é

Quem presta um serviço que dura semanas ou meses, e cujo cliente vive perguntando "e o meu caso, como está?".

| Segmento | O "caso" é |
|---|---|
| Advocacia | Um processo ou um atendimento jurídico |
| Contabilidade | Uma abertura de empresa, um balanço, uma declaração |
| Clínica | Um tratamento com várias etapas |
| Agência | Uma campanha ou um projeto |
| Instaladora | Um projeto de instalação, do contrato à ligação |

## O que resolve

| Hoje | Com este repositório |
|---|---|
| O cliente liga e escreve para saber como está | Ele entra no portal pelo celular e vê a etapa, as novidades e o próximo passo |
| A equipe responde a mesma pergunta todo dia | Um agente responde no WhatsApp com os fatos do caso, e passa para uma pessoa quando não sabe |
| Andamento novo chega e ninguém avisa o cliente | O andamento chega sozinho ao CRM, a IA traduz para linguagem simples, a equipe aprova e a mensagem sai no horário certo |
| Documento chega por foto, em dez mensagens | Cada documento do checklist tem o botão de enviar |
| Prazo escapa porque estava na cabeça de alguém | Painel de prazos e tarefa diária no CRM |

## Onde ele entra na sua operação

O seu CRM cuida de **prospecção, venda e fechamento**. Este repositório cuida do que vem depois: **onboarding,
operação, entrega e pós-venda**.

```
 atração -> prospecção -> qualificação -> proposta -> fechamento     onboarding -> operação -> entrega -> pós-venda
 |_______________ o seu CRM ____________________________________|   |__________ este repositório _____________|
```

A jornada inteira, etapa por etapa, com quem faz, que peça cobre e a métrica: `docs/01-mapa-da-operacao.md`.

## Funciona com o seu CRM

Não importa qual CRM você já tem. A camada só precisa de duas coisas dele: **uma forma de criar funil, campos e
etiquetas** (pela tela ou por API) e **uma forma de receber um webhook** (ou um passo de automação que chame um
endereço). O resto roda ao lado.

| Seu caso | O caminho |
|---|---|
| Você já tem um CRM | Cole o prompt do `INSTALAR.md`. O agente lê o seu CRM, descobre onde ficam contatos, funil, campos, WhatsApp e login, e aplica a camada lá dentro |
| Você não tem CRM | O prompt sugere o [OPEN-CRM](https://github.com/viniciuscamp0s/open-crm), nosso CRM aberto, e instala junto. Ele já vem com contatos, funis, WhatsApp, agente de IA e automações |
| Você usa o OPEN-CRM | `adaptadores/open-crm/` tem as migrações no padrão dele, validadas contra o schema real |

## O que está pronto

| Peça | Estado | Onde |
|---|---|---|
| Conector DataJud (processos de todos os tribunais) | Pronto, 79 testes, testado ao vivo | `conectores/datajud/` |
| Conector DJEN (intimações por OAB ou processo) | Pronto, testado ao vivo | `conectores/djen/` |
| Conector webhook (receptor de referência e entrega assinada) | Pronto, testado | `conectores/webhook/` |
| Conector manual (planilha CSV) | Pronto, testado | `conectores/manual/` |
| Modelo de dados (Postgres genérico) | Pronto, aplicado e conferido regra por regra | `docs/02-modelo-de-dados.md` |
| Versão para o OPEN-CRM | Pronta, aplicada sobre as migrações oficiais | `adaptadores/open-crm/migrations/` |
| Pacote de advocacia (funil, campos, checklists, mensagens, triagem) | Pronto, revisão da equipe do escritório pendente | `pacotes/advocacia/` |
| Molde para outros segmentos | Pronto | `pacotes/_modelo/` |
| Skills para o agente de código | Prontas | `skills/` e `.claude/skills/` |
| Telas do portal e login por código | Especificadas (contrato de API, segurança, conferência) | `docs/03-portal-do-cliente.md` |
| Agente do WhatsApp receptivo e envio ativo | Especificados (instruções, travas em código, textos) | `docs/04-whatsapp-receptivo-e-ativo.md` |

As duas últimas linhas são construídas dentro do seu CRM, na semana 1 e nas semanas 2 e 3 do plano. Dependem do que o seu
CRM permite, por isso o repositório entrega o contrato e a conferência, e o seu agente de código escreve a parte do CRM.

## Em 2 minutos: veja um conector funcionando

Precisa só de Node 18 ou mais novo. Sem `npm install`.

```bash
git clone https://github.com/viniciuscamp0s/portal-do-cliente.git
cd portal-do-cliente
npm test                                           # 79 testes, sem rede
cp .env.example .env                               # e cole a chave pública do DataJud (veja docs/05)
node conectores/djen/consultar.mjs --ping          # testa a rede (só funciona com IP do Brasil)
node conectores/datajud/consultar.mjs --ping       # testa a chave
node conectores/datajud/consultar.mjs 0000000-00.2025.8.13.0000   # troque pelo número de um processo seu
```

A primeira leitura de um processo guarda o ponto de partida. Da segunda em diante, só aparece o que é novo.

## Os documentos

| Documento | Para quê |
|---|---|
| `INSTALAR.md` | **Comece aqui.** Um prompt para colar no Claude Code ou no Codex |
| `docs/01-mapa-da-operacao.md` | A jornada do cliente, etapa por etapa |
| `docs/02-modelo-de-dados.md` | As seis tabelas, em SQL genérico |
| `docs/03-portal-do-cliente.md` | As telas, as regras e o contrato de API |
| `docs/04-whatsapp-receptivo-e-ativo.md` | Como o WhatsApp responde e como avisa, mais as regras do seu conselho de classe |
| `docs/05-conectores.md` | DataJud, DJEN, webhook e planilha |
| `docs/06-plano-de-implementacao.md` | Fase 0 na call (2 horas) e três semanas |
| `docs/07-erros-que-ja-cometemos.md` | As regras de atendimento automático que aprendemos errando |
| `pacotes/` | O que muda de um segmento para outro, em JSON e Markdown |
| `skills/` | Quatro skills para o agente: organizar o caso, atualizar casos, explicar ao cliente, responder o cliente |
| `CREDITOS.md` | O que usamos e de quem é |

## Companheiros

Dois repositórios abertos combinam bem com este, e não são copiados aqui:

| Repositório | Para quê |
|---|---|
| [advocacia-aberta](https://github.com/emidio-trancoso/advocacia-aberta) | Protocolos para organizar o caso, pesquisar jurisprudência, redigir e revisar peças. Este repositório cuida do acompanhamento e do contato com o cliente; o dele cuida do trabalho jurídico em si |
| [skills-datajud-djen](https://github.com/rvsanches/skills-datajud-djen) | Skills para consultar o DataJud e o DJEN. Foi a fonte das pegadinhas dessas APIs que os nossos conectores já tratam |

## Cuidados que valem sempre

- **Envio ativo só para quem já é cliente ou escreveu primeiro.** Nunca para desconhecido. Cada profissão regulada tem
  regra própria de publicidade e captação: confira a do seu conselho antes de ligar (`docs/04`, seção "As regras do seu
  conselho de classe"). Este repositório não dá parecer.
- **A IA nunca dá parecer, nunca promete resultado nem prazo.** Isso é conferido por código, não só pedido no texto.
- **Nada sai para o cliente sem uma pessoa ter aprovado o texto** (cada mensagem, ou o molde dela).
- **Modo teste antes do real**, com o seu próprio número.
- **Dado do cliente é sigiloso.** Nada interno sai no portal, e o login é por código, sem senha.

## Licença

MIT. Veja `LICENSE`.
