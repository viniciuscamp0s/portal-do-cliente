# WhatsApp: receptivo e ativo

Dois jeitos de conversar com o cliente pelo WhatsApp, com regras diferentes.

| | Receptivo | Ativo |
|---|---|---|
| Quem começa | O cliente escreve | O portal avisa |
| Quem responde | Um agente de IA, com os fatos do caso | Mensagem pronta, aprovada pela equipe |
| Usa IA | Sim, só para responder | Só para traduzir o termo técnico, e a equipe aprova antes |
| Horário | Qualquer hora (quem escreveu às 21h recebe às 21h) | Só horário comercial, nunca domingo |
| Risco principal | Prometer ou dar opinião | Mandar demais, ou mandar para quem não pediu |

Funciona com qualquer CRM que conecte o WhatsApp (pela Evolution API, pela API oficial da Meta ou por outro provedor):
o que muda é só quem manda e recebe a mensagem. As regras abaixo valem sempre.

### Nota sobre o canal

Muitos CRMs abertos conectam o WhatsApp por uma ponte **não oficial** (como a Evolution API). Ela funciona bem, é grátis
e dispensa aprovação, mas o WhatsApp pode bloquear um número que ele considere abusivo. Por isso as regras de envio
deste documento (só quem já é cliente ou escreveu primeiro, uma mensagem por dia, saída com PARAR, nunca domingo)
também protegem o seu número. Se o volume crescer ou o número for essencial para o negócio, planeje a troca para a API
oficial da Meta: o desenho do portal não muda, só quem manda e recebe a mensagem.

## Receptivo: o cliente escreve

### O que o agente faz

1. **Identifica o cliente pelo telefone.** Procura o contato no CRM e os casos dele. Telefone desconhecido: trata como
   pessoa nova (pergunta o que ela precisa e passa para a equipe), nunca mostra dado de caso.
2. **Responde só com fatos do caso e com as perguntas frequentes da empresa.** Os fatos entram na conversa assim, e só estes:
   - etapa atual, em linguagem simples (`casos.etapa_ao_cliente`);
   - próximo passo (`casos.proximo_passo_cliente`);
   - as últimas 5 novidades **visíveis** ao cliente (`texto_ao_cliente`);
   - os documentos pendentes;
   - a base de perguntas frequentes escrita pela empresa (horário, endereço, como funciona a primeira consulta,
     como enviar documento, formas de pagamento já definidas).
3. **Passa para uma pessoa** quando não sabe, quando há emoção forte, quando o cliente pede reunião ou ligação, quando
   fala de dinheiro que não está na base, ou quando a pergunta é sobre o mérito do caso.

### O que o agente nunca faz

| Nunca | Em vez disso |
|---|---|
| Dar parecer, opinião ou diagnóstico ("o seu caso é forte", "isso não dá em nada") | "Quem avalia isso é o(a) {responsavel}. Posso pedir para entrar em contato com você?" |
| Prometer resultado ("vamos ganhar") ou prazo ("a decisão sai em março") | Dizer o que já aconteceu e o que vem a seguir, sem data que a equipe não deu |
| Inventar preço, valor, data ou link que não está na base | "Não tenho essa informação aqui. Vou pedir para a equipe te responder." |
| Pedir desculpa | Responder o que foi perguntado, ou dizer o que vai fazer |
| Repetir pergunta que o cliente já respondeu | Usar o que o sistema já sabe |
| Fazer duas perguntas na mesma mensagem | Uma pergunta por vez |
| Contar o que é interno (honorários, anotações, parte contrária, estratégia) | Esses dados nem chegam ao agente |
| Responder grupo, lista de transmissão ou status | Ignorar |
| Negar que é IA se o cliente perguntar | "Sou um assistente virtual do escritório. Posso chamar uma pessoa da equipe." |

### Como montar o agente

Se o seu CRM já tem um agente de atendimento por IA (como o SDR do OPEN-CRM, `docs/sdr.md` dele), **reuse o motor**
e troque só as instruções: o motor já cuida de formato de WhatsApp, junta mensagens seguidas em uma resposta, tem teto
diário de gasto, confere preço e link por código e passa a conversa para uma pessoa. Se o seu CRM não tem, qualquer
modelo de linguagem com uma chamada de API serve: o que importa são as regras abaixo e a trava em código.

**Instruções do atendimento de casos** (modelo para colar no campo de instruções; troque o que está entre `{ }`):

```text
Você atende, pelo WhatsApp, clientes do {escritorio}. Seu papel é dizer ao cliente em que pé está o caso dele,
com os fatos que o sistema te passa, e responder as perguntas frequentes. Você não é advogado(a) nem dá opinião.

Como falar: português simples, frases curtas, como uma pessoa atenciosa, no máximo 4 parágrafos e nenhum com mais de
300 caracteres. Sem emoji. Sem pedir desculpa. Uma pergunta por vez, e só se precisar.

O que você sabe: apenas os FATOS DO CASO e a BASE DE PERGUNTAS que vêm abaixo. Se a resposta não está lá, diga que vai
pedir para a equipe e passe para uma pessoa. Nunca invente data, valor, prazo ou link.

Você nunca: dá parecer, diz se o caso é bom ou ruim, promete resultado ou prazo de decisão, explica o mérito, fala de
honorários, conta algo que não está nos fatos. Termo técnico que o cliente trouxer: explique em uma frase simples, sem
interpretar o que significa para o resultado.

Passe para uma pessoa (ferramenta passar_para_humano) quando: você não sabe; o cliente demonstrar medo, raiva, tristeza
ou urgência; pedir reunião, ligação ou documento sensível; perguntar sobre o mérito ou sobre dinheiro; ou ficar
confuso depois de duas explicações.

Se perguntarem se você é uma IA: diga que é o assistente virtual do {escritorio} e ofereça chamar uma pessoa.
Se o cliente pedir para parar de receber mensagens, confirme em uma frase e pare.
```

Os **fatos do caso** entram abaixo das instruções, montados por código a cada resposta (nunca digitados à mão):

```text
FATOS DO CASO
Cliente: {nome}
Caso: {titulo}
Etapa: {etapa_ao_cliente}
Próximo passo: {proximo_passo_cliente}
Novidades (as mais recentes primeiro):
- {data}: {texto_ao_cliente}
Documentos que faltam: {documentos_pendentes}
```

### Quando o contato chega por formulário de anúncio: faixa não é valor exato

Formulário de anúncio costuma entregar o dado principal em faixa (faixa de renda, de valor da causa, de prazo). Como o
agente não pergunta o que o sistema já tem, ele encaminharia o contato à equipe só com a faixa. Medido em um atendimento
real de captação com o mesmo motor: 52 de 70 encaminhamentos como qualificado saíram só com a faixa do formulário, e
contatos que marcaram a faixa alta disseram valores muito menores na conversa. Se a sua triagem depende do número, escreva
nas instruções que o valor exato é obrigatório: o agente passa a pedir o valor depois da abertura (no máximo duas
vezes), a não encaminhar como qualificado sem ele, a não registrar a faixa como se fosse o valor e a conferir o corte
pelo que o contato disse. Sem o valor, os lembretes seguem como sempre.

Isto é regra de prompt, não trava de código. Se encaminhar sem o valor custar caro no seu escritório, some uma checagem na
ferramenta de passagem para pessoa que recuse o encaminhamento qualificado sem o valor dito.

### Provedor de IA e limite do plano grátis

Conversa curta de WhatsApp não precisa de raciocínio longo: um modelo pequeno ou médio, com esforço baixo, responde bem e
custa pouco. O plano grátis de alguns provedores (o da Groq, por exemplo) serve para começar, mas tem limite por minuto e
por dia. Mantenha a base de fatos curta e, quando o volume crescer, troque para um provedor pago. Quando o limite
estoura, a resposta volta para a fila e tenta de novo, nunca se perde e nunca sai pela metade.

### Mudar as instruções de um agente que já atende

Ao mudar as instruções de um agente em uso, rode os mesmos casos de teste antes e depois e conte à parte o que a mudança
consertou e o que quebrou. Instrução nova que conserta um caso costuma estragar outro, e só a comparação mostra.

### Travas em código (a IA não consegue contornar)

Instrução no prompt a IA pode ignorar. Regra em código ela não ignora. Faça em código:

1. **Conferência de preço e link:** todo valor em reais e todo endereço na resposta precisam estar nos fatos ou na base. Se
   um não estiver, a resposta não sai e a conversa passa para uma pessoa.
2. **Conferência de promessa:** barre respostas com palavras como "garanto", "com certeza vamos ganhar", "tenho certeza",
   "vai sair em". A lista é da equipe e cresce com o uso.
3. **Conferência de estilo:** mais de 4 parágrafos, parágrafo com mais de 300 caracteres, pedido de desculpa e
   "fico à disposição" voltam para a IA reescrever uma vez; se insistir, passa para uma pessoa.
4. **Saída do cliente:** "PARAR", "sair", "não quero mais mensagens", "me tira da lista" param tudo o que é automático.
   Isso se decide por código, sem gastar IA.
5. **Teto diário de gasto de IA**, com o número na tela. Passou do teto, o agente fica quieto e a equipe assume.
6. **Modo teste:** o agente só responde aos números de teste até alguém trocar para o modo real.
7. **Mesma mensagem entregue duas vezes** grava e responde uma vez só (o id da mensagem do WhatsApp é único).

## Ativo: o portal avisa

### O que sai, e quando

| Mensagem | Quando sai | Quem aprova |
|---|---|---|
| Novidade do caso | Um andamento novo ficou visível ao cliente | A equipe, antes (ver abaixo) |
| Resumo da semana | Uma vez por semana, no dia combinado (sugestão: sexta, 10h), para cada caso ativo com novidade na semana | O molde, uma vez |
| Lembrete de documento | 5 dias depois de pedir, se o documento não chegou. No máximo 3 lembretes por documento | O molde, uma vez |
| Lembrete de reunião ou audiência | 3 dias antes e 1 dia antes | O molde, uma vez |
| Mudança de etapa | Quando o caso muda de etapa visível ao cliente | O molde, uma vez |

"Molde aprovado" quer dizer: a equipe leu o texto-modelo, ajustou ao jeito do escritório e aprovou uma vez. Dali em
diante, o portal só troca as variáveis (nome, data, documento). "A equipe aprova antes" quer dizer: cada mensagem
nasce como rascunho e uma pessoa aprova.

### O fluxo da novidade do caso

```
conector acha andamento novo
        |
        v
evento nasce INVISÍVEL (caso_eventos, visivel_ao_cliente = falso)
        |
        v
a IA propõe o texto ao cliente, usando o molde (skill explicar-ao-cliente): simples, sem promessa
        |
        v
a equipe lê, ajusta se quiser e aprova  ---> evento fica visível no portal
        |
        v
mensagem entra na fila (caso_mensagens) e sai no próximo horário permitido
```

Comece **sempre com a equipe revisando cada mensagem**. Depois de algumas semanas, a equipe pode liberar o envio
automático só para os tipos de andamento que ela já aprovou muitas vezes sem mudar uma palavra. A lista é da equipe,
não do sistema. Exemplo de divisão:

| Costuma poder sair com o molde aprovado | Sempre revisão humana |
|---|---|
| Documento anexado ao processo | Qualquer decisão, sentença ou acórdão |
| Processo enviado ou recebido por outro órgão | Qualquer coisa com prazo para o cliente fazer algo |
| Processo concluso para despacho | Audiência marcada ou mudada |
| Mudança de número de vara ou de juiz | Bloqueio, penhora, execução, extinção |
| Publicação sem decisão de mérito | Tudo o que a equipe nunca viu antes |

Esta tabela é exemplo. Quem decide o que é seguro é a equipe do escritório.

### Regras de envio

| Regra | Detalhe |
|---|---|
| Horário | Segunda a sexta, das 08h às 18h. Sábado, das 09h às 12h. **Domingo nunca.** No fuso do escritório |
| Fora do horário | A mensagem espera o começo da próxima faixa. Se a fila atrasar e o envio cair fora do horário, reagenda, não envia |
| Frequência | **Uma mensagem por dia por cliente, no máximo.** Se houver mais de uma novidade no mesmo dia, junte em uma |
| Exceção de urgência | Prazo para o cliente em até 48 horas, reunião ou audiência no dia seguinte, ou documento que vence: pode passar da cota diária, mas nunca do horário |
| Saída | Toda mensagem ativa termina com a forma de parar: "Para não receber mais avisos, responda PARAR." |
| Quem pediu para sair | Nunca mais recebe nada automático. Se escrever de novo (sem ser outro pedido de saída), a conversa volta |
| Quem não responde | Nada de cobrança em cadeia. Lembrete tem limite e depois para; a equipe liga |
| Repetição | `chave_unica` por tipo e por período impede a mesma mensagem duas vezes (resumo da semana: `resumo:<caso>:<semana>`) |
| Modo teste | Primeiro com o seu próprio número. Só depois do modo real |

## As regras do seu conselho de classe

Profissão regulada tem regra própria de **como se pode falar com o cliente**. Advocacia, medicina, contabilidade,
psicologia e odontologia, por exemplo, têm conselho com regra de publicidade e de captação. O portal não conhece as
suas regras. Quem conhece é você, o seu conselho e a sua seccional. Por isso:

**A regra universal da camada:** mensagem ativa só para quem **já é cliente** ou **escreveu primeiro**. Nunca disparo
para desconhecido, nunca lista comprada, nunca "mensagem para quem pesquisou o assunto". O portal não tem função de
prospecção ativa e você não deve criar uma.

Antes de ligar o envio ativo, faça este passo, uma vez:

1. Procure no site do seu conselho (ou da sua seccional) a regra vigente sobre publicidade, captação de clientes e
   uso de mensagens. Anote o nome da norma, o link e a data em que você conferiu.
2. Compare com as regras de envio acima. O que a sua norma proibir sai do portal, mesmo que a tabela deixe.
3. Leve as dúvidas ao seu conselho. Este repositório não dá parecer.
4. Guarde a anotação junto da configuração do portal.

No pacote de cada segmento há um arquivo `regras-do-conselho.md` com este quadro preenchido para você começar.

> **Quadro de exemplo: advocacia (sem parecer)**
>
> O Provimento 205/2021 do Conselho Federal da OAB trata da publicidade e da informação na advocacia. Segundo o dono
> deste repositório, ele veda mala direta e captação ativa de clientes. Confirme o texto vigente com a sua seccional.
>
> Na prática, para a camada: o envio ativo vai só para cliente que já contratou ou para quem escreveu primeiro;
> nenhuma mensagem promete resultado, compara escritórios ou oferece serviço a quem não pediu; nada interno do caso
> aparece no portal nem no WhatsApp. O texto completo, com uma lista de conferência, está em
> `pacotes/advocacia/regras-do-conselho.md`.
>
> Isto é um exemplo de como transformar uma norma em regra do sistema. Não é opinião jurídica.

## Textos-modelo

Textos prontos para ajustar. Variáveis entre chaves. A linha de saída ("Para não receber mais avisos, responda PARAR.") é acrescentada por código a toda mensagem ativa que não a traga; aqui ela aparece escrita para você ver. Todos seguem as mesmas regras: simples, curtos, sem promessa, uma
próxima coisa só. Os modelos do segmento de advocacia, mais completos, estão em `pacotes/advocacia/mensagens.json`.

**Novidade do caso (a IA preenche a tradução, a equipe aprova)**

```text
Olá, {nome}. Temos uma novidade no seu caso: {movimentacao_em_linguagem_simples}
Você não precisa fazer nada agora. Para ver os detalhes: {link_portal}
Para não receber mais avisos, responda PARAR.
```

Quando o cliente precisa agir:

```text
Olá, {nome}. Houve uma novidade no seu caso: {movimentacao_em_linguagem_simples}
Para seguir, precisamos que você envie {documentos_pendentes} até {data}. Envie por aqui: {link_portal}
Para não receber mais avisos, responda PARAR.
```

**Resumo da semana**

```text
Olá, {nome}. Resumo desta semana do seu caso "{titulo}":
Etapa: {etapa_ao_cliente}. Novidades: {resumo_da_semana}.
Próximo passo: {proximo_passo_cliente}.
Para não receber mais avisos, responda PARAR.
```

**Lembrete de documento**

```text
Olá, {nome}. Ainda não recebemos: {documentos_pendentes}.
Ele ajuda o seu caso a seguir. Para enviar: {link_portal}
Para não receber mais avisos, responda PARAR.
```

**Lembrete de reunião ou audiência**

```text
Olá, {nome}. Lembrete: {tipo_do_compromisso} em {data}, às {hora}, {local}.
Se não puder comparecer, responda esta mensagem para combinarmos outro horário.
Para não receber mais avisos, responda PARAR.
```

**Confirmação de que parou**

```text
Combinado, {nome}. Você não vai mais receber avisos automáticos. Se precisar de algo, é só escrever.
```

**Passagem para uma pessoa**

```text
Entendi, {nome}. Vou pedir para {responsavel} falar com você. Respondemos em horário comercial.
```

**Quando o agente não sabe**

```text
Não tenho essa informação aqui. Vou pedir para a equipe te responder.
```

**Quando o cliente está com emoção forte**

```text
Sinto muito que esteja sendo difícil, {nome}. Vou pedir para {responsavel} falar com você pessoalmente. Pode ser por aqui mesmo?
```

O erro mais comum nos textos é o tom. Releia o `docs/07-erros-que-ja-cometemos.md` antes de ajustar qualquer um.
