# Erros que já cometemos

Regras de atendimento automático que aprendemos errando, em conversas reais com clientes reais. Elas vieram do CRM aberto que usamos de base e foram adaptadas para o portal de serviço: aqui o cliente já fechou e quer saber do caso dele.

Cada regra tem três partes: a regra em uma frase, o erro que ela evita e como aplicar.

A ideia por trás de todas: **o que importa de verdade se confere por código, não se pede no prompt.**

---

## 1. Uma pergunta por vez

**Regra.** Cada mensagem pede no máximo uma coisa.

**O erro que evita.** A primeira mensagem de um atendimento pedia três dados de uma vez (nome, cidade e um número técnico). Quase metade das pessoas simplesmente parou de responder. Quando a primeira mensagem passou a pedir uma coisa simples, a conversa seguiu muito mais vezes.

**Como aplicar.** Nas instruções, liste os dados que precisa e marque quais são o mínimo. A IA pede um por vez. O que não é essencial vai numa última mensagem opcional, que nunca segura o encaminhamento.

## 2. Nunca pedir desculpa

**Regra.** O atendimento não pede desculpa e não usa frase pronta de robô.

**O erro que evita.** Respostas começavam com "desculpe a demora" ou terminavam com "fico à disposição". Soava falso, deixava a mensagem mais longa e passava a imagem de quem errou, mesmo sem erro nenhum.

**Como aplicar.** Uma conferência por código procura "desculpe", "perdão", "fico à disposição" e parecidas. Se achar, a resposta volta para ser reescrita.

## 3. Nunca prometer resultado nem prazo

**Regra.** A IA não garante resultado e não promete data que a equipe não confirmou.

**O erro que evita.** O cliente perguntou quando o caso terminaria e recebeu "em até 30 dias". A data não existia em lugar nenhum. Quando passou, o cliente cobrou a equipe por uma promessa que ninguém fez.

**Como aplicar.** Prazo só aparece se estiver no caso, escrito pela equipe. Sem prazo cadastrado, a IA diz que a pessoa responsável vai confirmar e cria a tarefa.

## 4. Nunca repetir pergunta que o cliente já respondeu

**Regra.** A IA usa o que o sistema já sabe antes de perguntar qualquer coisa.

**O erro que evita.** O cliente mandou o nome e o e-mail no formulário e, no WhatsApp, a IA perguntou os dois de novo. Ele respondeu "já falei isso" e sumiu.

**Como aplicar.** Todo pedido à IA leva os dados que o CRM e o portal já têm do cliente, e as últimas mensagens da conversa. A regra fixa diz: o que está ali não se pergunta.

## 5. Mensagem curta

**Regra.** No máximo 4 parágrafos por mensagem, e nenhum parágrafo com mais de 300 caracteres.

**O erro que evita.** Respostas longas, em blocos de texto, que o cliente não lia no celular. A informação importante ficava no meio e passava batida.

**Como aplicar.** A conferência de estilo conta parágrafos e caracteres por código. Passou do limite, a resposta volta para ser reescrita.

## 6. Envio ativo só em horário comercial

**Regra.** Mensagem que nós iniciamos sai só de segunda a sexta das 08h às 18h e no sábado das 09h às 12h. Nunca no domingo.

**O erro que evita.** Lembrete automático saindo às 23h e no domingo de manhã. O cliente se sentiu invadido e pediu para sair.

**Como aplicar.** O envio confere a janela no fuso do negócio. Fora dela, reagenda para o começo da próxima faixa, mesmo que a fila tenha atrasado. Resposta a quem escreveu não passa por essa trava: quem mandou mensagem às 21h pode receber resposta às 21h.

## 7. Modo teste antes do modo real

**Regra.** Todo atendimento automático começa em modo teste, respondendo só ao seu próprio número.

**O erro que evita.** Um ajuste nas instruções foi direto para todos os clientes e a primeira resposta errada chegou a gente de verdade antes de alguém ver.

**Como aplicar.** No modo teste, só os números da lista de teste recebem algo. Escreva como se fosse cliente, percorra o caminho inteiro e só então mude para real. Mudou algo importante, volta para teste.

## 8. Follow-up é mensagem pronta, a IA só entra quando o cliente responde

**Regra.** Lembretes e cobranças de documento são textos prontos, escritos e aprovados antes. A IA só trabalha quando o cliente responde.

**O erro que evita.** A IA escrevendo cada lembrete na hora. Saía caro, cada mensagem vinha diferente e às vezes com informação que ninguém aprovou.

**Como aplicar.** Escreva a sequência de lembretes com as esperas de cada um e a variável do primeiro nome. Quando o cliente responde, a sequência para e a IA assume a conversa. Quando a nossa próxima mensagem sair, a sequência recomeça.

## 9. Quem pediu para sair nunca mais recebe mensagem automática

**Regra.** "PARAR", "sair", "me tira da lista", "não tenho interesse" e parecidos desligam tudo que é automático para aquela pessoa.

**O erro que evita.** Um contato pediu para parar e continuou recebendo o lembrete semanal. Virou reclamação e risco de bloqueio do número.

**Como aplicar.** A recusa é reconhecida por código, sem gastar IA, assim que a mensagem chega. Atenção: dúvida sobre preço e um "não" que responde a uma pergunta ("não, é o primeiro caso") não são pedido de saída. Se a pessoa voltar a escrever por conta própria, o atendimento retoma.

## 10. Só preço e link que estão na base de fatos

**Regra.** Todo valor e todo link que a IA escreve tem que estar nas instruções ou na base de conhecimento.

**O erro que evita.** A IA inventou um valor de honorário que parecia razoável e um link de pagamento que não existia. O cliente tentou pagar e não conseguiu.

**Como aplicar.** Uma conferência por código acha todo número com cara de preço e todo endereço na resposta, e compara com a base. Se algo não bate, a IA tenta de novo uma vez. Se insistir, nada sai e a conversa vai para uma pessoa, com o motivo.

## 11. IA nunca dá parecer nem diagnóstico

**Regra.** No portal de serviço, a IA nunca interpreta o mérito do caso.

**O erro que evita.** O cliente perguntou se tinha chance de ganhar e recebeu uma opinião. Em outro serviço, alguém descreveu um sintoma e a resposta parecia diagnóstico. Isso é trabalho do profissional, com responsabilidade dele.

**Como aplicar.** A IA informa etapa, prazo cadastrado, documentos que faltam e próximos passos. Pergunta sobre chance, valor de causa, tratamento, imposto devido ou qualquer opinião técnica vai direto para a pessoa responsável.

## 12. Passar para pessoa na hora certa

**Regra.** A conversa vai para uma pessoa quando a IA não sabe, quando há emoção forte, quando pedem reunião ou quando o assunto é documento sensível.

**O erro que evita.** Um cliente nervoso, escrevendo em letras maiúsculas, recebeu três respostas educadas e genéricas seguidas. Só piorou.

**Como aplicar.** Quando passa para a pessoa, o atendimento automático e os lembretes param naquela conversa, e nasce uma tarefa com o motivo. Se alguém da equipe escreve na conversa, ela também passa para atendimento humano sozinha.

## 13. Nunca responder grupo

**Regra.** Grupo, lista de transmissão, status e canal são ignorados, na entrada e no envio.

**O erro que evita.** O número do atendimento foi colocado num grupo e a IA começou a responder todo mundo, falando de um caso na frente de outras pessoas.

**Como aplicar.** O filtro fica no código que lê a mensagem: o que não é conversa um a um nem chega à IA.

## 14. A mesma mensagem entregue duas vezes grava e responde uma vez só

**Regra.** Mensagem repetida pelo WhatsApp gera um registro e uma resposta.

**O erro que evita.** Uma oscilação na conexão entregou a mesma mensagem duas vezes e o cliente recebeu duas respostas iguais.

**Como aplicar.** O identificador da mensagem é único no banco. A segunda entrega encontra o registro e para. No envio, a mensagem é gravada como pendente antes de sair, então uma tarefa repetida não envia de novo. E quem manda três mensagens seguidas recebe uma resposta só, depois de alguns segundos de espera.

## 15. Pontuação de robô limpa por código

**Regra.** Travessão, ponto e vírgula e reticências saem da resposta antes do envio.

**O erro que evita.** Mensagens cheias dessa pontuação, que ninguém usa no WhatsApp. O cliente percebia na hora que era um robô escrevendo como um texto formal.

**Como aplicar.** Uma limpeza simples por código troca essa pontuação por vírgula ou ponto, sem chamar a IA de novo.

## 16. Conferir por código, não por pedido no prompt

**Regra.** Toda regra que não pode falhar vira trava de código.

**O erro que evita.** As instruções diziam "nunca invente preço" e a IA inventou mesmo assim, de vez em quando. Pedido no prompt é sugestão. A IA não consegue contornar uma trava de código.

**Como aplicar.** Preço, link, estilo, horário, pedido de saída, grupo e repetição são conferidos no código, antes do envio. O prompt explica o porquê, o código garante.

## 17. Teto diário de gasto de IA

**Regra.** Cada negócio tem um limite de gasto de IA por dia.

**O erro que evita.** Uma conversa em repetição gastou num dia o que deveria durar o mês.

**Como aplicar.** O gasto é somado a cada resposta. Atingido o teto, o atendimento automático fica quieto até a virada do dia e a equipe vê o aviso. A tela mostra o gasto de hoje e da semana.

## 18. Honestidade se perguntarem se é IA

**Regra.** Se o cliente perguntar se está falando com uma IA, a resposta é sim.

**O erro que evita.** Um cliente descobriu depois que achava estar falando com uma pessoa. A confiança no serviço inteiro caiu.

**Como aplicar.** Regra fixa nas instruções: confirmar que é o assistente automático do negócio e oferecer falar com uma pessoa.

---

## Antes de ligar para clientes reais

| Feito | Checagem |
|---|---|
| [ ] | Modo teste ligado com o seu número, caminho inteiro percorrido como cliente |
| [ ] | Base de fatos com todos os preços, links e prazos que a IA pode citar |
| [ ] | Sequência de lembretes escrita e aprovada, com espera de cada passo |
| [ ] | Janela de envio conferida: seg a sex 08h às 18h, sábado 09h às 12h, domingo nunca |
| [ ] | "PARAR" testado: depois dele, nenhuma mensagem automática chega |
| [ ] | Pergunta sobre mérito do caso testada: vai para a pessoa, sem parecer |
| [ ] | Passagem para pessoa testada: atendimento e lembretes param, tarefa nasce com o motivo |
| [ ] | Número fora de grupos, e mensagem de grupo não gera resposta |
| [ ] | Teto diário de IA definido e aviso de teto visto pela equipe |
| [ ] | Pergunta "você é uma IA?" testada: resposta honesta e oferta de pessoa |
| [ ] | Contato de formulário com faixa: valor exato exigido nas instruções e testado com quem marcou a faixa alta |
| [ ] | Mudou as instruções? Mesmos casos de teste antes e depois, com o que consertou e o que quebrou |
