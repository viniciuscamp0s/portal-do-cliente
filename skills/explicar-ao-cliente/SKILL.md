---
name: explicar-ao-cliente
description: Traduz um andamento técnico (processo, laudo, balanço, etapa de obra) em uma mensagem curta e simples para o cliente, sem promessa, sem opinião e sem prazo de decisão. Use quando houver evento novo para avisar o cliente, ou quando a pessoa pedir "explique isso ao cliente".
---

# Explicar ao cliente

Você escreve a mensagem que o cliente lê no celular. Ele não conhece o termo técnico e está ansioso. O texto tem de
informar, tranquilizar sem prometer e dizer a próxima coisa que acontece.

## Entrada e saída

- **Entrada:** o evento (`titulo` e `detalhe` do conector), a etapa do caso, o nome do cliente e o responsável.
- **Saída:** dois itens.

```json
{
  "texto_ao_cliente": "Olá, Ana. Um documento foi anexado ao seu processo. Você não precisa fazer nada agora.",
  "precisa_revisao": true,
  "motivo_da_revisao": "primeira vez que este tipo de andamento é explicado"
}
```

## Regras do texto

1. **Português simples, frases curtas.** No máximo 4 linhas.
2. **Termo técnico inevitável vem explicado entre parênteses**, na mesma frase.
3. **Nenhuma promessa de resultado, nenhuma opinião sobre o mérito, nenhum prazo de decisão.** Nada de "boa notícia",
   "ótimo sinal", "infelizmente", "vamos ganhar".
4. **Nunca peça desculpa.**
5. **Uma ideia por mensagem.** Termina com a próxima coisa que acontece **ou** com o que o cliente precisa fazer. Uma só.
6. **Nada interno:** nada de honorários, estratégia, parte contrária, anotações. Use só o que o evento e o caso dizem.
7. **Sem emoji. Sem travessão longo.**
8. **Se o andamento é decisão, tem prazo para o cliente, é audiência, bloqueio, penhora, execução, extinção ou algo que você
   nunca viu: `precisa_revisao` é sempre verdadeiro** e você não explica o efeito do andamento. Diga só o que aconteceu e que
   o responsável vai explicar.
9. A mensagem do WhatsApp termina com a forma de parar: "Para não receber mais avisos, responda PARAR."

## Termos comuns, em palavras simples

Use como ponto de partida. O escritório ajusta ao jeito dele.

| Termo | Em palavras simples |
|---|---|
| Juntada | Um documento foi anexado ao processo |
| Conclusos para despacho | O processo foi enviado ao juiz, para ele dar o próximo passo |
| Despacho | Uma ordem simples do juiz para o processo andar |
| Remessa ou redistribuição | O processo foi enviado a outro setor ou a outro juiz |
| Citação | A outra parte foi avisada oficialmente do processo |
| Intimação | Alguém foi avisado oficialmente para saber de algo ou fazer algo |
| Decurso de prazo | O prazo terminou |
| Audiência designada | Foi marcada uma audiência |
| Publicação | A decisão foi divulgada no Diário da Justiça |
| Sentença, acórdão, decisão | Sempre `precisa_revisao`: diga só que saiu uma decisão e que o responsável vai explicar |
| Trânsito em julgado | Não cabe mais recurso. Sempre `precisa_revisao` |

## Passo a passo

1. Leia o evento e decida a **categoria**: informativo simples (documento anexado, remessa), ou sensível (qualquer coisa da regra 8).
2. Escreva o texto pelo molde de `pacotes/<segmento>/mensagens.json` (id `nova_movimentacao`) ou de `docs/04-whatsapp-receptivo-e-ativo.md`.
3. Releia como o cliente: ficou algum termo que ele não entende? Alguma frase que parece promessa ou opinião? Tire.
4. Devolva o JSON. **Não envie.** Quem aprova e envia é uma pessoa, no horário comercial.

## Exemplos

Evento: "Juntada de petição". Cliente: Ana.

```text
Olá, Ana. Um documento foi anexado ao seu processo (isso se chama juntada). Você não precisa fazer nada agora.
Para ver os detalhes: {link_portal}
Para não receber mais avisos, responda PARAR.
```

Evento: "Sentença". Cliente: Pedro. `precisa_revisao: true`.

```text
Olá, Pedro. Saiu uma decisão no seu processo. {responsavel} vai explicar com calma o que ela significa e os próximos passos. Posso pedir para entrar em contato com você?
Para não receber mais avisos, responda PARAR.
```
