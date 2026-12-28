// Macroeconomia do jogo: Selic, inflação e câmbio. A inflação indexa os custos fixos (salários,
// aluguel e contas) mês a mês; o câmbio encarece os insumos importados de cada setor.

import { clamp } from "./util";

export type MacroState = {
  /** Taxa básica anual (0,1075 = 10,75% a.a.). */
  selic: number;
  /** Inflação anual (0,045 = 4,5% a.a.). */
  inflation: number;
  /** Câmbio em R$ por US$. */
  exchange: number;
  /** Índice de preços acumulado; multiplica os custos fixos. */
  index: number;
};

export const BASE_EXCHANGE = 5.4;

export const defaultMacro: MacroState = {
  selic: 0.1075,
  inflation: 0.045,
  exchange: BASE_EXCHANGE,
  index: 1,
};

/** Parte do custo variável que depende de insumos importados, por setor. */
const importShare: Record<string, number> = { tech: 0.15, retail: 0.2, food: 0.1, industry: 0.35 };

export function exchangeCostFactor(sector: string, macro: MacroState): number {
  const share = importShare[sector] ?? 0.15;
  return 1 + share * (macro.exchange / BASE_EXCHANGE - 1);
}

/** Reajusta o índice de preços pela inflação do mês. */
export function stepMacroIndex(macro: MacroState): MacroState {
  return { ...macro, index: macro.index * (1 + macro.inflation / 12) };
}

export function applyMacroChange(
  macro: MacroState,
  change: {
    selic?: number | undefined;
    inflation?: number | undefined;
    exchangePct?: number | undefined;
  },
): MacroState {
  return {
    ...macro,
    selic: clamp(macro.selic + (change.selic ?? 0), 0.02, 0.2),
    inflation: clamp(macro.inflation + (change.inflation ?? 0), 0.01, 0.15),
    exchange: clamp(macro.exchange * (1 + (change.exchangePct ?? 0)), 3.5, 8.5),
  };
}
