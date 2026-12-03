# Modelo de pacote de segmento

Pasta vazia e comentada para criar o pacote de um segmento novo (contabilidade, clínica, agência, instaladora ou outro). Siga o formato do pacote `advocacia`, que é o exemplo completo.

Os campos `_comentario` dos JSON explicam cada propriedade. Apague-os antes de importar, se o seu CRM recusar campos extras.

## Como criar um pacote novo, em 6 passos

1. **Copie esta pasta.** Copie `_modelo/` para `pacotes/<nome-do-segmento>/`, com nome minúsculo e sem espaço.
2. **Desenhe o funil.** Em `funil.json`, liste as etapas na ordem real do atendimento. Para cada uma, diga quando entra, quando sai, se o cliente vê e como ele lê o nome dela.
3. **Defina campos e etiquetas.** Em `campos.json`, só os campos que a equipe usa de verdade, cada um com o porquê na `ajuda`. Marque `interno: true` em tudo que o cliente não pode ver. Em `etiquetas.json`, as marcas do dia a dia.
4. **Monte os checklists.** Um arquivo por tipo de serviço em `checklists/`. Marque `obrigatorio` só o que é pedido quase sempre e diga "depende do caso" no resto.
5. **Escreva as mensagens.** Em `mensagens.json`, uma para cada etapa que o cliente vê, mais os lembretes. Português simples, até 4 linhas, sem emoji, sem promessa, terminando com o próximo passo.
6. **Feche triagem e regras.** Preencha `triagem.md` e `regras-do-conselho.md` (ou escreva "não se aplica" se a profissão não é regulada). Atualize `pacote.json` com a lista de arquivos e valide cada JSON antes de publicar.

## Arquivos

| Arquivo | O que é |
|---|---|
| `pacote.json` | Manifesto do pacote |
| `funil.json` | Etapas do atendimento (3 de exemplo) |
| `campos.json` | Os campos do registro (2 de exemplo) |
| `etiquetas.json` | Etiquetas (3 de exemplo) |
| `checklists/exemplo.json` | Lista de documentos de um tipo de serviço |
| `mensagens.json` | Mensagens do WhatsApp (3 de exemplo) |
| `triagem.md` | Esqueleto do roteiro do primeiro atendimento |
| `regras-do-conselho.md` | Esqueleto do quadro de regras da profissão |

> Todo texto de pacote é modelo. A equipe do negócio revisa antes de usar.
