// Motor puro de simulação financeira "What-If" (Análise de Sensibilidade de Margem Líquida).
// Utiliza a mesma elasticidade de preço, custos unitários e estrutura de DRE da simulação principal.

import type { Company } from "@/config/game";
import { economyFor, projectDay, rulesFor, type ProductState } from "./economy";
import { overheadFor, payrollFor, rentFor, type Loan } from "./finance";
import { defaultMacro, type MacroState } from "./macro";
import { defaultTeam, type TeamState } from "./people";
import { DAYS_PER_MONTH } from "./time";

export type WhatIfLevers = {
  /** Variação percentual no preço de venda (-30 a +40). */
  priceChangePct: number;
  /** Redução percentual nos custos variáveis unitários (0 a 30). */
  variableCostCutPct: number;
  /** Redução percentual nas despesas fixas mensais — folha, aluguel, contas e OpEx (0 a 30). */
  fixedCostCutPct: number;
};

export type WhatIfInput = {
  company: Company;
  product: ProductState;
  reputation: number;
  day: number;
  loans: Loan[];
  team?: TeamState | undefined;
  macro?: MacroState | undefined;
  branchRent?: number | undefined;
  taxMultiplier?: number | undefined;
  demandMultiplier?: number | undefined;
  costMultiplier?: number | undefined;
  qualityBonus?: number | undefined;
  capacityOverride?: number | undefined;
  levers: WhatIfLevers;
};

export type WhatIfMetrics = {
  price: number;
  dailySales: number;
  dailyDemand: number;
  dailyUnmet: number;
  monthlyRevenue: number;
  monthlyVariableCosts: number;
  grossProfit: number;
  monthlyFixedCosts: number;
  ebitda: number;
  taxes: number;
  interest: number;
  netResult: number;
  grossMarginPct: number;
  ebitdaMarginPct: number;
  netMarginPct: number;
  breakEvenRevenue: number | null;
};

export type WhatIfBridge = {
  baseMarginPct: number;
  priceEffectPp: number;
  variableCutEffectPp: number;
  fixedCutEffectPp: number;
  finalMarginPct: number;
};

export type WhatIfResult = {
  baseline: WhatIfMetrics;
  scenario: WhatIfMetrics;
  revenueDelta: number;
  revenueDeltaPct: number | null;
  ebitdaDelta: number;
  ebitdaDeltaPct: number | null;
  netResultDelta: number;
  netResultDeltaPct: number | null;
  netMarginDeltaPp: number;
  ebitdaMarginDeltaPp: number;
  salesDeltaPct: number | null;
  bridge: WhatIfBridge;
  verdictTone: "positivo" | "negativo" | "neutro";
  verdictText: string;
};

export const DEFAULT_WHAT_IF_LEVERS: WhatIfLevers = {
  priceChangePct: 0,
  variableCostCutPct: 0,
  fixedCostCutPct: 0,
};

export type WhatIfPreset = {
  id: string;
  label: string;
  levers: WhatIfLevers;
};

export const WHAT_IF_PRESETS: WhatIfPreset[] = [
  {
    id: "base",
    label: "Cenário atual",
    levers: { priceChangePct: 0, variableCostCutPct: 0, fixedCostCutPct: 0 },
  },
  {
    id: "reajuste",
    label: "Reajuste +10%",
    levers: { priceChangePct: 10, variableCostCutPct: 0, fixedCostCutPct: 0 },
  },
  {
    id: "enxugamento",
    label: "Corte de custos",
    levers: { priceChangePct: 0, variableCostCutPct: 10, fixedCostCutPct: 15 },
  },
  {
    id: "choque",
    label: "Choque de margem",
    levers: { priceChangePct: 12, variableCostCutPct: 10, fixedCostCutPct: 12 },
  },
  {
    id: "volume",
    label: "Ganho de volume",
    levers: { priceChangePct: -10, variableCostCutPct: 8, fixedCostCutPct: 0 },
  },
];

const round1 = (value: number) => Math.round(value * 10) / 10;

function safePctRatio(numerator: number, denominator: number): number {
  if (denominator <= 0.01) return 0;
  return round1((numerator / denominator) * 100);
}

function safeDeltaPct(current: number, base: number): number | null {
  if (Math.abs(base) <= 0.01) return null;
  return round1(((current - base) / Math.abs(base)) * 100);
}

function evaluateMonthlyRunRate(input: WhatIfInput, levers: WhatIfLevers): WhatIfMetrics {
  const { company, product, reputation, day, loans } = input;
  const rules = rulesFor(company.difficulty);
  const team = input.team ?? defaultTeam(company);
  const macro = input.macro ?? defaultMacro;
  const taxRate = rules.taxRate * (input.taxMultiplier ?? 1);

  const clampedPricePct = Math.max(-40, Math.min(60, levers.priceChangePct));
  const clampedVarCut = Math.max(0, Math.min(45, levers.variableCostCutPct));
  const clampedFixedCut = Math.max(0, Math.min(45, levers.fixedCostCutPct));

  const simulatedPrice = Math.max(1, Math.round(product.price * (1 + clampedPricePct / 100)));
  const simulatedProduct: ProductState = { ...product, price: simulatedPrice };
  const effectiveCostMultiplier = (input.costMultiplier ?? 1) * (1 - clampedVarCut / 100);

  const projected = projectDay(company, simulatedProduct, reputation, day, {
    demandMultiplier: input.demandMultiplier,
    costMultiplier: effectiveCostMultiplier,
    qualityBonus: input.qualityBonus,
    capacity: input.capacityOverride,
  });

  const monthlyRevenue = projected.revenue * DAYS_PER_MONTH;
  const monthlyVariableCosts = projected.variableCosts * DAYS_PER_MONTH;
  const grossProfit = monthlyRevenue - monthlyVariableCosts;

  const basePayroll = payrollFor(company, team, macro.index);
  const baseRent = Math.round(rentFor(company) * macro.index + (input.branchRent ?? 0));
  const baseUtilities = Math.round(
    economyFor(company.sector, company.realCompanyId).utilities * macro.index,
  );
  const baseOverhead = Math.round(
    overheadFor(company, monthlyRevenue, basePayroll + baseRent + baseUtilities, taxRate),
  );
  const monthlyFixedCosts = Math.round(
    (basePayroll + baseRent + baseUtilities + baseOverhead) * (1 - clampedFixedCut / 100),
  );

  const ebitda = grossProfit - monthlyFixedCosts;
  const taxes = Math.max(0, monthlyRevenue * taxRate);
  const interest = loans.reduce(
    (total, loan) => total + (loan.remaining * loan.annualRate) / 12,
    0,
  );
  const netResult = ebitda - taxes - interest;

  const contributionRatio =
    monthlyRevenue > 0.01 ? (monthlyRevenue - monthlyVariableCosts - taxes) / monthlyRevenue : 0;
  const breakEvenRevenue =
    contributionRatio > 0.01
      ? Math.round((monthlyFixedCosts + interest) / contributionRatio)
      : null;

  return {
    price: simulatedPrice,
    dailySales: projected.sales,
    dailyDemand: projected.demand,
    dailyUnmet: projected.unmet,
    monthlyRevenue,
    monthlyVariableCosts,
    grossProfit,
    monthlyFixedCosts,
    ebitda,
    taxes,
    interest,
    netResult,
    grossMarginPct: safePctRatio(grossProfit, monthlyRevenue),
    ebitdaMarginPct: safePctRatio(ebitda, monthlyRevenue),
    netMarginPct: safePctRatio(netResult, monthlyRevenue),
    breakEvenRevenue,
  };
}

/** Executa a simulação What-If comparando o ritmo mensal atual com o cenário ajustado. */
export function simulateWhatIf(input: WhatIfInput): WhatIfResult {
  const baseline = evaluateMonthlyRunRate(input, DEFAULT_WHAT_IF_LEVERS);
  const afterPrice = evaluateMonthlyRunRate(input, {
    priceChangePct: input.levers.priceChangePct,
    variableCostCutPct: 0,
    fixedCostCutPct: 0,
  });
  const afterVariable = evaluateMonthlyRunRate(input, {
    priceChangePct: input.levers.priceChangePct,
    variableCostCutPct: input.levers.variableCostCutPct,
    fixedCostCutPct: 0,
  });
  const scenario = evaluateMonthlyRunRate(input, input.levers);

  const revenueDelta = scenario.monthlyRevenue - baseline.monthlyRevenue;
  const ebitdaDelta = scenario.ebitda - baseline.ebitda;
  const netResultDelta = scenario.netResult - baseline.netResult;
  const netMarginDeltaPp = round1(scenario.netMarginPct - baseline.netMarginPct);
  const ebitdaMarginDeltaPp = round1(scenario.ebitdaMarginPct - baseline.ebitdaMarginPct);
  const salesDeltaPct = safeDeltaPct(scenario.dailySales, baseline.dailySales);

  const bridge: WhatIfBridge = {
    baseMarginPct: baseline.netMarginPct,
    priceEffectPp: round1(afterPrice.netMarginPct - baseline.netMarginPct),
    variableCutEffectPp: round1(afterVariable.netMarginPct - afterPrice.netMarginPct),
    fixedCutEffectPp: round1(scenario.netMarginPct - afterVariable.netMarginPct),
    finalMarginPct: scenario.netMarginPct,
  };

  const isUnchanged =
    input.levers.priceChangePct === 0 &&
    input.levers.variableCostCutPct === 0 &&
    input.levers.fixedCostCutPct === 0;

  let verdictTone: "positivo" | "negativo" | "neutro" = "neutro";
  let verdictText =
    "Mova os controles de preço e custos ou escolha um cenário pronto para projetar o efeito na margem líquida.";

  if (!isUnchanged) {
    if (netResultDelta > 0 && netMarginDeltaPp >= 0) {
      verdictTone = "positivo";
      if (
        input.levers.priceChangePct > 0 &&
        baseline.dailyUnmet > 0 &&
        (salesDeltaPct === null || salesDeltaPct >= -2)
      ) {
        verdictText =
          "O reajuste captura demanda reprimida sem perder volume relevante — expansão direta de margem líquida e lucro.";
      } else if (input.levers.priceChangePct < 0 && (salesDeltaPct ?? 0) > 0) {
        verdictText =
          "O desconto acelera o giro e dilui despesas fixas, elevando o resultado líquido mensal.";
      } else {
        verdictText =
          "O cenário expande a margem líquida e gera mais lucro mensal com melhor eficiência operacional.";
      }
    } else if (netResultDelta < 0 && netMarginDeltaPp > 0) {
      verdictTone = "neutro";
      verdictText =
        "A margem percentual sobe, mas a queda de volume pela elasticidade reduz o lucro total em reais.";
    } else if (netResultDelta > 0 && netMarginDeltaPp < 0) {
      verdictTone = "positivo";
      verdictText =
        "A margem percentual encolhe levemente, mas o ganho de volume eleva o lucro líquido total em reais.";
    } else {
      verdictTone = "negativo";
      verdictText =
        input.levers.priceChangePct > 0
          ? "O aumento de preço supera a elasticidade do mercado, comprimindo demanda e resultado líquido."
          : "A redução de preço comprime a contribuição unitária mais rápido do que o ganho de volume compensa.";
    }
  }

  return {
    baseline,
    scenario,
    revenueDelta,
    revenueDeltaPct: safeDeltaPct(scenario.monthlyRevenue, baseline.monthlyRevenue),
    ebitdaDelta,
    ebitdaDeltaPct: safeDeltaPct(scenario.ebitda, baseline.ebitda),
    netResultDelta,
    netResultDeltaPct: safeDeltaPct(scenario.netResult, baseline.netResult),
    netMarginDeltaPp,
    ebitdaMarginDeltaPp,
    salesDeltaPct,
    bridge,
    verdictTone,
    verdictText,
  };
}
