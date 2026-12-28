/** Utilitários numéricos compartilhados pelo motor. */

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Arredonda para uma casa decimal (postos de trabalho nos cenários reais). */
export const round1 = (value: number) => Math.round(value * 10) / 10;

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
