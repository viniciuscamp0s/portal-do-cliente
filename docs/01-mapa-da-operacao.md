# Mapa da operação

A jornada inteira do cliente de um negócio de serviço, do primeiro contato até a indicação.

**O CRM que você já tem cobre prospecção, venda e fechamento. Este repositório cobre onboarding, operação, entrega e pós-venda.**

O portal não troca o seu CRM. Ele liga no CRM que você usa (por API ou webhook) e assume a parte que quase nenhum CRM faz bem: o cliente que já fechou e agora quer saber como está o caso dele.

## O mapa em uma tabela

| Etapa | Quem faz | Peça | Métrica |
|---|---|---|---|
| 1. Atração | Pessoa (marketing) | Anúncio, site, redes | Custo por contato recebido |
| 2. Prospecção | Agente de IA + pessoa | Seu CRM | Tempo até a primeira resposta |
| 3. Qualificação | Agente de IA | Seu CRM | Taxa de consulta marcada |
| 4. Proposta | Pessoa | Seu CRM | % de propostas enviadas em até 24 h após a consulta |
| 5. Fechamento | Pessoa | Seu CRM + assinatura digital | % de contratos assinados em 48 h |
| 6. Onboarding | Agente de IA + pessoa | Este portal | % de documentos recebidos até o dia combinado |
| 7. Operação do caso | Pessoa | Este portal | % de casos sem tarefa atrasada |
| 8. Atualizações ao cliente | Agente de IA | Este portal + WhatsApp | % de casos com atualização nos últimos 15 dias |
| 9. Entrega | Pessoa | Este portal | % de entregas no prazo combinado |
| 10. Pós-venda | Agente de IA + pessoa | Este portal | Nota de satisfação |
| 11. Indicação | Agente de IA | Este portal + seu CRM | Indicações por cliente |

---

## 1. Atração

**O que acontece.** A pessoa ainda não conhece você. Ela vê um anúncio, acha o site ou recebe uma recomendação, e decide chamar no WhatsApp ou preencher um formulário.

**Exemplo.** Um escritório de advocacia trabalhista anuncia para quem foi demitido nos últimos dois anos.

**Quem faz.** Pessoa: quem cuida do marketing, da agência ou do próprio dono.

**Que peça cobre.** Ferramenta externa: plataforma de anúncios, site, redes sociais. O contato que chega já entra no seu CRM.

**Métrica que mostra se funciona.** Custo por contato recebido. Como medir: gasto do mês em anúncio dividido pelo número de contatos novos que entraram no CRM no mesmo mês.

## 2. Prospecção

**O que acontece.** O contato chegou e precisa de resposta rápida. Quem demora perde para o concorrente que respondeu primeiro.

**Exemplo.** Um escritório de contabilidade recebe a mensagem "quanto custa abrir uma empresa?" às 19h e responde em um minuto.

**Quem faz.** Agente de IA responde na hora. Pessoa assume quando o caso pede.

**Que peça cobre.** Seu CRM atual, com o atendimento automático dele (ou um agente ligado a ele).

**Métrica que mostra se funciona.** Tempo até a primeira resposta. Como medir: diferença entre a hora da primeira mensagem do contato e a hora da primeira mensagem nossa, pela mediana do mês.

## 3. Qualificação

**O que acontece.** Descobrir se a pessoa tem o problema que você resolve, se está no lugar que você atende e se está pronta para conversar. Quem está pronto ganha uma consulta marcada.

**Exemplo.** Uma clínica confirma o tipo de tratamento, o bairro e o melhor turno, e já oferece dois horários.

**Quem faz.** Agente de IA, com uma pergunta por vez. Pessoa só entra se o caso for fora do padrão.

**Que peça cobre.** Seu CRM atual. A agenda pode ser ferramenta externa ligada ao CRM.

**Métrica que mostra se funciona.** Taxa de consulta marcada. Como medir: contatos com consulta marcada dividido por contatos que responderam pelo menos uma vez, no mês.

## 4. Proposta

**O que acontece.** Depois da consulta, o cliente recebe o que vai ser feito, o prazo estimado e o preço, por escrito.

**Exemplo.** Uma agência manda a proposta de gestão de redes com escopo, entregas do mês e valor.

**Quem faz.** Pessoa. A IA pode lembrar a pessoa de mandar, nunca monta preço sozinha.

**Que peça cobre.** Seu CRM atual (modelo de proposta, etapa do funil).

**Métrica que mostra se funciona.** % de propostas enviadas em até 24 h após a consulta. Como medir: propostas com data de envio até 24 h depois da consulta, dividido por consultas realizadas.

## 5. Fechamento

**O que acontece.** O cliente aceita, o contrato é gerado e assinado digitalmente, e o primeiro pagamento é combinado.

**Exemplo.** Uma instaladora gera o contrato do sistema, manda o link de assinatura e o boleto da entrada.

**Quem faz.** Pessoa.

**Que peça cobre.** Seu CRM atual marca o negócio como ganho. Ferramenta externa para assinatura digital e para cobrança. Quando o negócio vira ganho, o CRM avisa o portal e o caso nasce aqui.

**Métrica que mostra se funciona.** % de contratos assinados em 48 h. Como medir: contratos assinados até 48 h depois do envio, dividido por contratos enviados.

## 6. Onboarding

**O que acontece.** O cliente recebe o acesso ao portal, entende o que vai acontecer e manda os documentos que faltam. Cada documento tem um dia combinado.

**Exemplo.** Um escritório de advocacia pede carteira de trabalho, holerites e termo de rescisão, cada um com um botão de envio no portal.

**Quem faz.** Agente de IA manda a lista e os lembretes prontos. Pessoa confere se o documento está certo.

**Que peça cobre.** Este portal: lista de documentos, envio seguro, lembretes.

**Métrica que mostra se funciona.** % de documentos recebidos até o dia combinado. Como medir: documentos enviados até a data limite, dividido por documentos pedidos, no mês.

## 7. Operação do caso

**O que acontece.** O trabalho de fato. O caso anda por etapas, cada uma com responsável e prazo.

**Exemplo.** Um escritório de contabilidade passa o caso de "documentos recebidos" para "registro na junta" e depois para "CNPJ emitido".

**Quem faz.** Pessoa. A IA não opina sobre o trabalho, só registra e avisa.

**Que peça cobre.** Este portal: etapas do caso, tarefas internas, prazos.

**Métrica que mostra se funciona.** % de casos sem tarefa atrasada. Como medir: casos abertos sem nenhuma tarefa vencida, dividido por casos abertos, conferido toda segunda.

## 8. Atualizações ao cliente

**O que acontece.** O cliente fica sabendo como está o caso sem precisar perguntar. Cada mudança de etapa vira um aviso curto.

**Exemplo.** Uma clínica avisa "seu exame chegou, a médica vai ver na próxima consulta" assim que o resultado entra.

**Quem faz.** Agente de IA manda o aviso pronto ligado a cada etapa. Pessoa escreve quando o assunto é delicado.

**Que peça cobre.** Este portal, com aviso pelo WhatsApp.

**Métrica que mostra se funciona.** % de casos com atualização nos últimos 15 dias. Como medir: casos abertos com pelo menos um aviso ao cliente nos últimos 15 dias, dividido por casos abertos.

## 9. Entrega

**O que acontece.** O trabalho termina, o cliente recebe o resultado e confirma que recebeu.

**Exemplo.** Uma agência entrega o site no ar, com o acesso e um vídeo curto de como editar.

**Quem faz.** Pessoa.

**Que peça cobre.** Este portal: arquivo de entrega, confirmação de recebimento, encerramento do caso.

**Métrica que mostra se funciona.** % de entregas no prazo combinado. Como medir: casos encerrados até a data prometida no contrato, dividido por casos encerrados no mês.

## 10. Pós-venda

**O que acontece.** Alguns dias depois da entrega, o cliente responde como foi. Problema que aparece aqui é resolvido antes de virar reclamação pública.

**Exemplo.** Uma instaladora pergunta, uma semana depois da instalação, se o sistema está funcionando e de 0 a 10 quanto recomendaria.

**Quem faz.** Agente de IA manda a pesquisa pronta. Pessoa liga para quem deu nota baixa.

**Que peça cobre.** Este portal. Cobrança recorrente, quando houver, segue na ferramenta externa.

**Métrica que mostra se funciona.** Nota de satisfação. Como medir: média das notas de 0 a 10 recebidas no mês, junto com quantos responderam.

## 11. Indicação

**O que acontece.** O cliente satisfeito indica alguém. A indicação volta para o seu CRM como contato novo, com a origem marcada.

**Exemplo.** Um escritório de advocacia pede, a quem deu nota 9 ou 10, o contato de alguém que passa pela mesma situação.

**Quem faz.** Agente de IA faz o pedido pronto. Pessoa agradece quem indicou.

**Que peça cobre.** Este portal faz o pedido e manda o contato indicado para o seu CRM, onde a jornada recomeça.

**Métrica que mostra se funciona.** Indicações por cliente. Como medir: contatos novos com origem "indicação" no mês, dividido por casos entregues nos três meses anteriores.

---

## Onde costuma travar

1. **A passagem do fechamento para o onboarding.** O CRM marca "ganho" e ninguém avisa o cliente do próximo passo. Por isso o caso nasce no portal pelo próprio aviso do CRM, sem ninguém precisar lembrar.
2. **Documento que não chega.** Pedir tudo de uma vez numa mensagem longa não funciona. Um item por vez, com dia combinado e lembrete pronto.
3. **Silêncio durante a operação.** O caso anda, mas o cliente não sabe e começa a ligar. Cada mudança de etapa precisa gerar aviso.
4. **IA falando do mérito do caso.** O cliente pergunta "vou ganhar?" e a IA tenta responder. Ela nunca dá parecer: passa para a pessoa.
5. **Pós-venda esquecido.** Ninguém pergunta como foi, e a indicação nunca é pedida. Tem que ser automático, com dia certo depois da entrega.

## Por onde começar

1. **Ligue o portal no seu CRM.** Configure o aviso de "negócio ganho" para criar o caso aqui. Teste com um cliente seu fictício.
2. **Escreva as etapas e os avisos do seu serviço.** Cada etapa do caso com um texto curto para o cliente. Comece com no máximo seis etapas.
3. **Ligue em modo teste com o seu número.** Percorra o caminho inteiro como se fosse o cliente. Só depois passe para clientes reais, seguindo a lista do arquivo `07-erros-que-ja-cometemos.md`.
