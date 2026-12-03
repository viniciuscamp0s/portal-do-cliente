---
name: organizar-caso
description: Monta o registro de um caso (título, área, número do processo, etapa, próximo prazo, documentos pendentes) a partir dos documentos que a pessoa tem, e cadastra no CRM. Use quando a pessoa pedir para cadastrar, organizar ou abrir um caso novo, ou entregar contrato, procuração, petição ou comprovantes para virar caso.
---

# Organizar o caso

Você transforma papel solto em um caso bem cadastrado. Não invente: campo que o documento não diz fica vazio e vai para
a lista de dúvidas.

## Antes de começar

1. Leia o mapa do CRM em `adaptadores/<nome-do-crm>/LEIA.md` (onde ficam contatos, funil e campos).
2. Leia o pacote do segmento em `pacotes/<segmento>/` (`funil.json`, `campos.json`, `checklists/`). Os campos e as
   etapas que você usa são os do pacote, com as mesmas chaves.

## Passos

1. **Leia os documentos** que a pessoa der (contrato, procuração, petição, comprovantes, mensagens). Extraia só o que está escrito.
2. **Preencha os campos do caso**, com as chaves de `campos.json`: título (pense no cliente: "Revisão de benefício", não
   "Processo 123"), área ou tipo, número do processo, tribunal, vara, responsável, próximo prazo, e os internos
   (parte contrária, honorários).
3. **Valide o número do processo**, se houver:
   ```bash
   node -e "import('./conectores/datajud/lib.mjs').then(m => console.log(JSON.stringify(m.validarNumero(process.argv[1]))))" "<número>"
   ```
   Se o dígito verificador não bater, **não corrija sozinho**: peça que a pessoa confira o número.
4. **Escolha a etapa** do funil pelo que o caso já tem (contrato assinado? documentos recebidos? já tem número de processo?).
5. **Monte o checklist de documentos**: pegue `checklists/<área>.json`, marque como recebido o que está nos documentos
   da pessoa e deixe pendente o resto.
6. **Escreva `etapa_ao_cliente` e `proximo_passo_cliente`** em linguagem simples, uma frase cada, sem termo técnico, sem
   promessa e sem prazo de decisão.
7. **Cadastre** no CRM (ou nas tabelas do portal) e **ative o monitoramento** do conector, se houver número de processo.
8. **Devolva um resumo** para a pessoa conferir antes de dar o caso por cadastrado:

| Campo | Valor | De onde veio | Confiança |
|---|---|---|---|
| (um por linha) | | documento e página | alta, média ou "a conferir" |

   E uma lista curta de **dúvidas** (o que faltou e quem pode responder).

## Regras

- Dado que você inferiu e não está escrito em documento é "a conferir", nunca "alta".
- Campo interno (honorários, parte contrária, estratégia) nunca vai para `etapa_ao_cliente`, `proximo_passo_cliente` nem
  para nenhum texto que o cliente lê.
- Não cole texto bruto de documento em campo que o cliente enxerga.
- Documento com dado sensível (saúde, família, dados de terceiros): extraia o mínimo e não repita na conversa além do necessário.
- Caso que já existe (mesmo número de processo): atualize, não duplique, e avise.
- Nunca mande mensagem ao cliente por esta skill. Para isso, use `explicar-ao-cliente`.
