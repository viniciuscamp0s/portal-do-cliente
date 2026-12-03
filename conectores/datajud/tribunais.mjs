// Número único do CNJ (Resolução CNJ 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO
//   J  = segmento da Justiça (1 a 9)
//   TR = tribunal dentro do segmento (dois dígitos)
// Daqui sai o alias do índice da API pública do DataJud: api_publica_<alias>.
// Lista conferida contra https://datajud-wiki.cnj.jus.br/api-publica/endpoints

// Ordem fixa dos códigos 01 a 27 (Justiça Estadual e Eleitoral): ordem alfabética das siglas das UFs.
export const UF_POR_CODIGO = [
  null, 'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SE', 'SP', 'TO',
];

export const SEGMENTOS = {
  1: 'Supremo Tribunal Federal',
  2: 'Conselho Nacional de Justiça',
  3: 'Superior Tribunal de Justiça',
  4: 'Justiça Federal',
  5: 'Justiça do Trabalho',
  6: 'Justiça Eleitoral',
  7: 'Justiça Militar da União',
  8: 'Justiça Estadual',
  9: 'Justiça Militar Estadual',
};

const MILITAR_ESTADUAL = { 13: ['tjmmg', 'TJMMG'], 21: ['tjmrs', 'TJMRS'], 26: ['tjmsp', 'TJMSP'] };

/**
 * Descobre o tribunal pelo segmento (J) e pelo código do tribunal (TR).
 * Devolve { alias, sigla, nome } ou { alias: null, motivo } quando a API pública não cobre.
 */
export function tribunalPorCodigo(j, tr) {
  const J = Number(j);
  const TR = Number(tr);
  const seg = SEGMENTOS[J];
  if (!seg) return { alias: null, motivo: `segmento de Justiça desconhecido (${j})` };

  if (J === 1) return { alias: null, motivo: 'o STF não está na API pública do DataJud' };
  if (J === 2) return { alias: null, motivo: 'processos do CNJ não estão na API pública do DataJud' };
  if (J === 3) return { alias: 'stj', sigla: 'STJ', nome: seg };
  if (J === 7) return TR === 0 ? { alias: 'stm', sigla: 'STM', nome: seg } : { alias: null, motivo: 'código de tribunal inválido para a Justiça Militar da União' };

  if (J === 4) {
    if (TR >= 1 && TR <= 6) return { alias: `trf${TR}`, sigla: `TRF${TR}`, nome: `Tribunal Regional Federal da ${TR}ª Região` };
    return { alias: null, motivo: `código de TRF inválido (${tr})` };
  }
  if (J === 5) {
    if (TR === 0) return { alias: 'tst', sigla: 'TST', nome: 'Tribunal Superior do Trabalho' };
    if (TR >= 1 && TR <= 24) return { alias: `trt${TR}`, sigla: `TRT${TR}`, nome: `Tribunal Regional do Trabalho da ${TR}ª Região` };
    return { alias: null, motivo: `código de TRT inválido (${tr})` };
  }
  if (J === 6) {
    if (TR === 0) return { alias: 'tse', sigla: 'TSE', nome: 'Tribunal Superior Eleitoral' };
    const uf = UF_POR_CODIGO[TR];
    if (uf) return { alias: `tre-${uf.toLowerCase()}`, sigla: `TRE-${uf}`, nome: `Tribunal Regional Eleitoral (${uf})` };
    return { alias: null, motivo: `código de TRE inválido (${tr})` };
  }
  if (J === 8) {
    const uf = UF_POR_CODIGO[TR];
    if (!uf) return { alias: null, motivo: `código de Tribunal de Justiça inválido (${tr})` };
    const alias = uf === 'DF' ? 'tjdft' : `tj${uf.toLowerCase()}`;
    return { alias, sigla: uf === 'DF' ? 'TJDFT' : `TJ${uf}`, nome: `Tribunal de Justiça (${uf})` };
  }
  // J === 9
  const m = MILITAR_ESTADUAL[TR];
  if (m) return { alias: m[0], sigla: m[1], nome: `Tribunal de Justiça Militar (${UF_POR_CODIGO[TR]})` };
  return { alias: null, motivo: `a Justiça Militar Estadual só tem tribunal em MG, RS e SP (código ${tr})` };
}

/** Todos os aliases que a API pública atende (usado nos testes e no doc). */
export function todosOsAliases() {
  const saida = new Set(['stj', 'stm', 'tst', 'tse']);
  for (let i = 1; i <= 6; i++) saida.add(`trf${i}`);
  for (let i = 1; i <= 24; i++) saida.add(`trt${i}`);
  for (let i = 1; i <= 27; i++) {
    saida.add(tribunalPorCodigo(6, i).alias);
    saida.add(tribunalPorCodigo(8, i).alias);
  }
  for (const [alias] of Object.values(MILITAR_ESTADUAL)) saida.add(alias);
  return [...saida].sort();
}
