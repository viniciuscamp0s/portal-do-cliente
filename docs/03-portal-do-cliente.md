# Portal do cliente

Uma página simples onde o cliente entra pelo celular, vê em que pé está o caso dele e envia ou baixa documentos, sem
ligar nem mandar mensagem para perguntar. Este documento descreve as telas, as regras e o contrato de API para você
construir o portal dentro do seu CRM ou ao lado dele.

## O que o portal resolve

| Hoje | Com o portal |
|---|---|
| O cliente liga ou escreve para saber "como está o meu caso" | Ele abre o link e vê a etapa, o último andamento e o próximo passo |
| A equipe responde a mesma pergunta várias vezes por semana | A resposta já está na tela, em linguagem simples |
| Documento chega por foto no WhatsApp, em dez mensagens | Cada documento do checklist tem um botão de enviar |
| Ninguém sabe o que falta para o caso andar | O checklist mostra o que já chegou e o que falta |

Métrica para saber se funciona: **perguntas de "como está o meu caso" por semana** (conte as mensagens e ligações
com esse assunto antes e 30 dias depois) e **% de documentos recebidos até o dia combinado**.

## As telas

São quatro. Nenhuma tem mais que o necessário.

### 1. Entrar

```
+----------------------------------+
|  [Logo do escritório]            |
|                                  |
|  Acompanhe o seu caso            |
|                                  |
|  Seu celular com DDD             |
|  [ (  )          ]               |
|                                  |
|  [ Receber código no WhatsApp ]  |
|                                  |
|  Prefere por e-mail? Toque aqui. |
+----------------------------------+
```

Depois de pedir o código, a tela muda para um campo só: "Digite o código de 6 dígitos que enviamos para
******8888". Três regras de conforto: o campo abre o teclado numérico, aceita colar, e o botão "Receber outro código"
só libera depois de 60 segundos.

Quem prefere e-mail recebe um link mágico (vale uma vez, expira em 15 minutos).

### 2. Meu caso

```
+----------------------------------+
|  Olá, Ana                        |
|  Caso: Revisão de benefício      |
|                                  |
|  ETAPA ATUAL                     |
|  Seu caso está em andamento      |
|  Estamos acompanhando o processo |
|  e avisamos quando houver novidade|
|                                  |
|  PRÓXIMO PASSO                   |
|  Enviar o comprovante de endereço|
|  [ Enviar agora ]                |
|                                  |
|  ULTIMAS NOVIDADES               |
|  30/11  O juiz pediu um documento|
|  12/11  Seu processo foi enviado |
|         ao tribunal              |
|  [ Ver todas ]                   |
|                                  |
|  [ Documentos ]  [ Falar com a equipe ]
+----------------------------------+
```

O que aparece, de onde vem:

| Bloco | Fonte | Observação |
|---|---|---|
| Nome do caso | `casos.titulo` | Título que a equipe escreve pensando no cliente |
| Etapa atual | `casos.etapa_ao_cliente` | O nome da etapa em linguagem simples (vem do pacote de segmento: `nome_ao_cliente`) |
| Próximo passo | `casos.proximo_passo_cliente` | Uma frase só. Se for algo que o cliente faz, mostra o botão |
| Novidades | `caso_eventos` com `visivel_ao_cliente` | Só o `texto_ao_cliente`. Nunca o título interno |

Cliente com mais de um caso vê uma lista antes (um cartão por caso) e toca no que quer abrir.

### 3. Linha do tempo

A lista completa de novidades, da mais nova para a mais velha: data, uma frase, e nada mais. Sem termo técnico, sem
número de movimentação, sem nome de órgão. Se a equipe quiser explicar melhor, escreve no `texto_ao_cliente`.

### 4. Documentos

```
+----------------------------------+
|  Documentos do seu caso          |
|                                  |
|  Já recebemos (3)                |
|   RG e CPF                  ok   |
|   Comprovante de endereço   ok   |
|                                  |
|  Falta enviar (2)                |
|   Carteira de trabalho           |
|   O que é: o documento azul...   |
|   [ Enviar foto ou arquivo ]     |
|                                  |
|  Para baixar (1)                 |
|   Contrato assinado     [Baixar] |
+----------------------------------+
```

Cada item do checklist mostra uma frase de ajuda ("o que é e onde conseguir"), que vem do pacote
(`ajuda_ao_cliente`). Documento recusado mostra o motivo, escrito pela equipe, e o botão de enviar de novo.

Falar com a equipe abre um campo de texto curto. O envio cria uma tarefa no CRM para a pessoa responsável e uma
mensagem na conversa do cliente. Não é chat em tempo real e a tela diz isso: "Respondemos em horário comercial".

## Regras que valem sempre

| Regra | Por quê |
|---|---|
| O cliente vê **só o próprio caso**. O servidor filtra pelo contato logado, nunca pelo que a tela pede | Um número trocado na URL não pode abrir o caso de outra pessoa |
| Só aparece evento marcado como visível, e só o texto ao cliente | Andamento técnico sem tradução assusta e gera ligação |
| Nada interno sai do servidor: título interno, detalhe interno, honorários, parte contrária, anotações | Campo interno que chega ao navegador é campo vazado, mesmo que a tela não mostre |
| Entrada por código no WhatsApp ou link por e-mail. Não há senha para esquecer | Senha é a primeira causa de suporte. Se o seu CRM exigir senha, a regra mínima é de no máximo 8 caracteres |
| Funciona no celular: sem rolagem lateral, texto legível sem zoom, alvos de toque de 44 px ou mais | A maior parte dos clientes entra pelo telefone |
| Contraste de texto suficiente e rótulo em todo campo | Acessibilidade faz parte de estar pronto |
| Nunca promete resultado nem prazo de decisão em nenhum texto fixo da tela | A promessa mora na cabeça do cliente, não no sistema |
| Toda ação do cliente (entrou, viu, enviou documento) deixa um registro | Para a equipe saber, e para provar depois |

## Segurança do login

O login é por código, então ele precisa ser difícil de adivinhar e de abusar.

1. **Código de 6 dígitos**, gerado com gerador seguro (`crypto.randomInt`), validade de 10 minutos, uso único.
2. **Só o hash vai para o banco** (`sha256(código + segredo do servidor)`). Quem lê a tabela não entra como o cliente.
3. **No máximo 5 tentativas** por código. Passou disso, o código morre.
4. **Limite de pedidos:** no máximo 3 códigos por telefone a cada 15 minutos e 10 por IP a cada 15 minutos.
5. **A resposta é a mesma** para telefone que existe e telefone que não existe ("Se este número tem um caso, enviamos
   um código"). Assim ninguém descobre quem é cliente.
6. **Comparação em tempo constante** do hash (`timingSafeEqual`).
7. **Cookie de sessão** com `HttpOnly`, `Secure`, `SameSite=Lax`, validade de 12 horas, assinado.
8. **Link mágico** de uso único, 15 minutos, guardado também só como hash.
9. **Envio de documento:** tamanho máximo de 50 MB, só PDF, imagem e documento de texto, nome do arquivo trocado por um
   id seu, e o arquivo guardado fora da pasta pública. O download usa link que expira em poucos minutos.
10. **Nada de dado do caso na URL.** O id do caso na URL só abre se o contato logado for o dono dele.

## Contrato de API (para quem constrói)

Todas as rotas respondem JSON. As que não são de entrada pedem o cookie de sessão. Os nomes são sugestão: troque pelos
do seu CRM, mantendo o formato das respostas.

| Rota | O que faz |
|---|---|
| `POST /portal/entrar` | Recebe `{ telefone }`. Cria o código e manda pelo WhatsApp. Responde sempre igual |
| `POST /portal/verificar` | Recebe `{ telefone, codigo }`. Acertou: abre a sessão |
| `GET /portal/casos` | Lista os casos do contato logado (id, título, etapa ao cliente) |
| `GET /portal/casos/:id` | O caso com próximo passo e as últimas novidades visíveis |
| `GET /portal/casos/:id/linha-do-tempo` | Todas as novidades visíveis |
| `GET /portal/casos/:id/documentos` | Checklist e arquivos visíveis |
| `POST /portal/casos/:id/documentos/:item` | Envia o arquivo daquele item do checklist |
| `GET /portal/documentos/:id/baixar` | Devolve um link que expira em minutos |
| `POST /portal/casos/:id/mensagens` | "Falar com a equipe": cria a tarefa e a mensagem no CRM |
| `POST /portal/sair` | Encerra a sessão |

Resposta de `GET /portal/casos/:id` (só estes campos; nenhum interno):

```json
{
  "id": "…",
  "titulo": "Revisão de benefício",
  "etapa": "Seu caso está em andamento",
  "proximo_passo": "Enviar o comprovante de endereço",
  "novidades": [
    { "em": "2026-11-30", "texto": "O juiz pediu um documento. A equipe já está cuidando." }
  ]
}
```

## Como construir, do mais simples ao mais completo

| Caminho | Quando | O que você faz |
|---|---|---|
| Página dentro do CRM | O CRM deixa criar páginas ou módulos | Telas e rotas acima, lendo as tabelas do portal |
| Pequeno app ao lado | CRM fechado, mas com API | Um app (Next.js, por exemplo) que lê o CRM por API e as tabelas do portal. O pacote `docs/06` traz o passo a passo |
| Sem código, só para começar | Primeiras semanas | Mensagem de WhatsApp manual com o resumo do caso (`skill explicar-ao-cliente`) e uma pasta compartilhada para documentos. Serve para validar o texto antes de construir a tela |

Escolha o caminho pelo que o seu CRM permite. O contrato de API e o modelo de dados são os mesmos nos três.

## Conferência antes de abrir para clientes

- [ ] Entrei com um telefone que não tem caso: a resposta é igual à de quem tem.
- [ ] Errei o código 6 vezes: na quinta o código morreu.
- [ ] Troquei o id do caso na URL pelo de outro cliente: recebi erro, não o caso.
- [ ] Olhei a resposta do servidor no navegador: nenhum campo interno aparece.
- [ ] Abri no celular e passei por todas as telas sem rolar para o lado.
- [ ] Enviei um arquivo de 60 MB e um `.exe`: os dois foram recusados.
- [ ] Marquei um evento como visível sem texto ao cliente: o sistema recusou.
- [ ] A equipe leu todos os textos fixos da tela e nenhum promete resultado ou prazo.
