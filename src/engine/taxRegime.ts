// Motor puro de simulação tributária brasileira: Simples Nacional (LC 123/2006) vs. Lucro Presumido.
// Modela faixas reais de RBT12, Fator R (Anexo III vs. V), INSS patronal (CPP), créditos de ICMS,
// vencimento mensal do DAS e picos trimestrais de IRPJ/CSLL no fluxo de caixa.

import type { Company } from "@/config/game";
import { realCompanyById } from "@/config/realCompanies";
import { clamp } from "./util";

export type TaxRegimeId = "simples" | "presumido";
export type TaxHorizonMonths = 3 | 6 | 12;

export const SIMPLES_ANNUAL_CAP = 4_800_000;
export const PRESUMIDO_ANNUAL_CAP = 78_000_000;
export const FATOR_R_THRESHOLD = 0.28;

/** Encargo patronal aproximado fora do Simples (CPP 20% + RAT/Terceiros 5,8%). */
export const PRESUMIDO_PAYROLL_TAX_RATE = 0.258;
const PIS_RATE = 0.0065;
const COFINS_RATE = 0.03;
const IRPJ_RATE = 0.15;
const IRPJ_ADDITIONAL_RATE = 0.1;
const IRPJ_ADDITIONAL_MONTHLY_THRESHOLD = 20_000;
const CSLL_RATE = 0.09;

type SimplesBracket = {
  upTo: number;
  nominalRate: number;
  deduction: number;
};

/** Anexo I — Comércio (Varejo / Alimentação). */
const ANEXO_I: SimplesBracket[] = [
  { upTo: 180_000, nominalRate: 0.04, deduction: 0 },
  { upTo: 360_000, nominalRate: 0.073, deduction: 5_940 },
  { upTo: 720_000, nominalRate: 0.095, deduction: 13_860 },
  { upTo: 1_800_000, nominalRate: 0.107, deduction: 22_500 },
  { upTo: 3_600_000, nominalRate: 0.143, deduction: 87_300 },
  { upTo: 4_800_000, nominalRate: 0.19, deduction: 378_000 },
];

/** Anexo II — Indústria. */
const ANEXO_II: SimplesBracket[] = [
  { upTo: 180_000, nominalRate: 0.045, deduction: 0 },
  { upTo: 360_000, nominalRate: 0.078, deduction: 5_940 },
  { upTo: 720_000, nominalRate: 0.1, deduction: 13_860 },
  { upTo: 1_800_000, nominalRate: 0.112, deduction: 22_500 },
  { upTo: 3_600_000, nominalRate: 0.147, deduction: 85_500 },
  { upTo: 4_800_000, nominalRate: 0.3, deduction: 720_000 },
];

/** Anexo III — Serviços (Tecnologia com Fator R ≥ 28%). */
const ANEXO_III: SimplesBracket[] = [
  { upTo: 180_000, nominalRate: 0.06, deduction: 0 },
  { upTo: 360_000, nominalRate: 0.112, deduction: 9_360 },
  { upTo: 720_000, nominalRate: 0.135, deduction: 17_640 },
  { upTo: 1_800_000, nominalRate: 0.16, deduction: 35_640 },
  { upTo: 3_600_000, nominalRate: 0.21, deduction: 125_640 },
  { upTo: 4_800_000, nominalRate: 0.33, deduction: 648_000 },
];

/** Anexo V — Serviços (Tecnologia com Fator R < 28%). */
const ANEXO_V: SimplesBracket[] = [
  { upTo: 180_000, nominalRate: 0.155, deduction: 0 },
  { upTo: 360_000, nominalRate: 0.18, deduction: 4_500 },
  { upTo: 720_000, nominalRate: 0.195, deduction: 9_900 },
  { upTo: 1_800_000, nominalRate: 0.205, deduction: 17_100 },
  { upTo: 3_600_000, nominalRate: 0.23, deduction: 62_100 },
  { upTo: 4_800_000, nominalRate: 0.305, deduction: 540_000 },
];

export type TaxLevers = {
  /** Variação percentual sobre a receita mensal base (-40 a +250). */
  revenueChangePct: number;
  /** Variação percentual sobre a folha salarial base (-30 a +100). */
  payrollChangePct: number;
  /** Variação percentual sobre os custos variáveis/insumos (-25 a +25). */
  variableCostChangePct: number;
  /** Horizonte de análise do fluxo de caixa (3, 6 ou 12 meses). */
  horizonMonths: TaxHorizonMonths;
};

export const DEFAULT_TAX_LEVERS: TaxLevers = {
  revenueChangePct: 0,
  payrollChangePct: 0,
  variableCostChangePct: 0,
  horizonMonths: 12,
};

export type TaxPreset = {
  id: string;
  label: string;
  levers: TaxLevers;
};

export const TAX_PRESETS: TaxPreset[] = [
  {
    id: "atual",
    label: "Operação atual",
    levers: {
      revenueChangePct: 0,
      payrollChangePct: 0,
      variableCostChangePct: 0,
      horizonMonths: 12,
    },
  },
  {
    id: "crescimento",
    label: "Expansão +60%",
    levers: {
      revenueChangePct: 60,
      payrollChangePct: 20,
      variableCostChangePct: 0,
      horizonMonths: 12,
    },
  },
  {
    id: "fator-r",
    label: "Reforço de folha +45%",
    levers: {
      revenueChangePct: 0,
      payrollChangePct: 45,
      variableCostChangePct: 0,
      horizonMonths: 12,
    },
  },
  {
    id: "enxuta",
    label: "Operação enxuta",
    levers: {
      revenueChangePct: 25,
      payrollChangePct: -20,
      variableCostChangePct: -10,
      horizonMonths: 12,
    },
  },
  {
    id: "escala",
    label: "Salto de escala +180%",
    levers: {
      revenueChangePct: 180,
      payrollChangePct: 40,
      variableCostChangePct: -5,
      horizonMonths: 12,
    },
  },
];

export type TaxSimulationInput = {
  sector: string;
  /** Receita mensal projetada da operação atual. */
  monthlyRevenue: number;
  /** Custos variáveis mensais (CMV / CSP). */
  monthlyVariableCosts: number;
  /** Folha de pagamento mensal. */
  monthlyPayroll: number;
  /** Outras despesas fixas mensais (aluguel, utilidades, overhead). */
  monthlyOtherFixed: number;
  /** Serviço mensal de dívida (juros + principal). */
  monthlyDebtService: number;
  /** Caixa inicial disponível hoje. */
  startingCash: number;
  /** Fator tributário regional ponderado (padrão 1,0). */
  regionTaxFactor?: number | undefined;
  /** Regime ativo atual na empresa. */
  currentRegime: TaxRegimeId;
  levers: TaxLevers;
};

export type TaxComponentItem = {
  id: string;
  label: string;
  cadence: "Mensal" | "Trimestral";
  monthlyEquivalent: number;
  horizonTotal: number;
  pctOfRevenue: number;
};

export type SimplesRegimeDetail = {
  regime: "simples";
  eligible: boolean;
  ineligibleReason: string | null;
  anexoLabel: string;
  bracketIndex: number;
  nominalRatePct: number;
  effectiveRatePct: number;
  fatorRPct: number;
  fatorRApplies: boolean;
  fatorRQualified: boolean;
  monthlyDas: number;
  monthlyPayrollTax: number;
  totalHorizonTaxes: number;
  averageMonthlyTax: number;
  endingCash: number;
  lowestCash: number;
  netCashGeneration: number;
  components: TaxComponentItem[];
};

export type PresumidoRegimeDetail = {
  regime: "presumido";
  eligible: boolean;
  ineligibleReason: string | null;
  presumedIrpjBasePct: number;
  presumedCsllBasePct: number;
  effectiveRatePct: number;
  monthlyPisCofins: number;
  monthlyIssOrIcms: number;
  issOrIcmsLabel: string;
  monthlyPayrollTax: number;
  monthlyIrpjProvision: number;
  monthlyCsllProvision: number;
  quarterlyIrpjCsllOutflow: number;
  regularMonthlyOutflow: number;
  quarterEndMonthOutflow: number;
  totalHorizonTaxes: number;
  averageMonthlyTax: number;
  endingCash: number;
  lowestCash: number;
  netCashGeneration: number;
  components: TaxComponentItem[];
};

export type TaxCashFlowPoint = {
  month: number;
  label: string;
  fullLabel: string;
  isQuarterEnd: boolean;
  simplesTaxOutflow: number;
  presumidoTaxOutflow: number;
  presumidoRegularTax: number;
  presumidoQuarterlyTax: number;
  simplesNetCashFlow: number;
  presumidoNetCashFlow: number;
  simplesEndingCash: number;
  presumidoEndingCash: number;
  /** Diferença acumulada de caixa (Lucro Presumido − Simples Nacional). */
  presumidoCashAdvantage: number;
};

export type TaxSimulationResult = {
  horizonMonths: TaxHorizonMonths;
  simulatedMonthlyRevenue: number;
  simulatedAnnualRevenue: number;
  simulatedMonthlyVariableCosts: number;
  simulatedMonthlyPayroll: number;
  operatingCashBeforeTax: number;
  simplesCapUsagePct: number;
  simples: SimplesRegimeDetail;
  presumido: PresumidoRegimeDetail;
  cashFlow: TaxCashFlowPoint[];
  recommendedRegime: TaxRegimeId;
  /** Economia tributária total do regime recomendado sobre o alternativo no horizonte. */
  recommendedSavings: number;
  /** Economia média mensal equivalente do regime recomendado. */
  recommendedMonthlySavings: number;
  /** Diferença de caixa final (Lucro Presumido − Simples Nacional). */
  presumidoVsSimplesCashDelta: number;
  /** Diferença de carga efetiva em pontos percentuais (Presumido − Simples). */
  effectiveRateDiffPp: number;
  /** Alerta se o pico trimestral do Presumido pressionar a liquidez do caixa. */
  quarterlyLiquidityWarning: string | null;
  verdictTone: "positivo" | "alerta" | "neutro";
  verdictTitle: string;
  verdictText: string;
};

export function regimeLabel(regime: TaxRegimeId): string {
  return regime === "simples" ? "Simples Nacional" : "Lucro Presumido";
}

export function defaultTaxRegimeFor(company: Company | null): TaxRegimeId {
  if (!company) return "simples";
  const real = realCompanyById(company.realCompanyId);
  if (real && real.annualRevenue > SIMPLES_ANNUAL_CAP) return "presumido";
  return "simples";
}

function resolveSimplesTable(
  sector: string,
  fatorR: number,
): {
  brackets: SimplesBracket[];
  anexoLabel: string;
  fatorRApplies: boolean;
  fatorRQualified: boolean;
} {
  if (sector === "tech") {
    const qualified = fatorR >= FATOR_R_THRESHOLD;
    return {
      brackets: qualified ? ANEXO_III : ANEXO_V,
      anexoLabel: qualified ? "Anexo III (Fator R ≥ 28%)" : "Anexo V (Fator R < 28%)",
      fatorRApplies: true,
      fatorRQualified: qualified,
    };
  }
  if (sector === "industry") {
    return {
      brackets: ANEXO_II,
      anexoLabel: "Anexo II (Indústria)",
      fatorRApplies: false,
      fatorRQualified: false,
    };
  }
  return {
    brackets: ANEXO_I,
    anexoLabel: sector === "food" ? "Anexo I (Alimentação / Comércio)" : "Anexo I (Comércio)",
    fatorRApplies: false,
    fatorRQualified: false,
  };
}

function pickBracket(
  annualRevenue: number,
  brackets: SimplesBracket[],
): {
  index: number;
  bracket: SimplesBracket;
} {
  const safeAnnual = Math.max(1, annualRevenue);
  for (let i = 0; i < brackets.length; i += 1) {
    const candidate = brackets[i]!;
    if (safeAnnual <= candidate.upTo) {
      return { index: i + 1, bracket: candidate };
    }
  }
  return { index: brackets.length, bracket: brackets[brackets.length - 1]! };
}

function computeSimplesDetail(params: {
  sector: string;
  monthlyRevenue: number;
  monthlyPayroll: number;
  regionTaxFactor: number;
  horizonMonths: TaxHorizonMonths;
  startingCash: number;
  operatingCashBeforeTax: number;
}): SimplesRegimeDetail {
  const annualRevenue = Math.max(0, params.monthlyRevenue * 12);
  const fatorR = params.monthlyRevenue > 0 ? params.monthlyPayroll / params.monthlyRevenue : 0;
  const { brackets, anexoLabel, fatorRApplies, fatorRQualified } = resolveSimplesTable(
    params.sector,
    fatorR,
  );
  const eligible = annualRevenue <= SIMPLES_ANNUAL_CAP;
  const { index, bracket } = pickBracket(annualRevenue, brackets);

  const rawEffective =
    annualRevenue > 0
      ? (annualRevenue * bracket.nominalRate - bracket.deduction) / annualRevenue
      : bracket.nominalRate;
  // O fator fiscal regional afeta ligeiramente a parcela de ISS/ICMS dentro do DAS (~30% da guia).
  const regionalAdjustment = 1 + (params.regionTaxFactor - 1) * 0.3;
  const effectiveRate = clamp(rawEffective * regionalAdjustment, 0.035, 0.34);

  const monthlyDas = Math.max(0, Math.round(params.monthlyRevenue * effectiveRate));
  const totalHorizonTaxes = monthlyDas * params.horizonMonths;
  const netMonthlyCash = params.operatingCashBeforeTax - monthlyDas;

  let cash = params.startingCash;
  let lowestCash = cash;
  for (let m = 1; m <= params.horizonMonths; m += 1) {
    cash += netMonthlyCash;
    if (cash < lowestCash) lowestCash = cash;
  }

  const pctOfRevenue =
    params.monthlyRevenue > 0 ? (monthlyDas / params.monthlyRevenue) * 100 : effectiveRate * 100;

  return {
    regime: "simples",
    eligible,
    ineligibleReason: eligible
      ? null
      : `Faturamento anualizado acima do teto legal de R$ 4,8 milhões do Simples Nacional.`,
    anexoLabel,
    bracketIndex: index,
    nominalRatePct: bracket.nominalRate * 100,
    effectiveRatePct: pctOfRevenue,
    fatorRPct: fatorR * 100,
    fatorRApplies,
    fatorRQualified,
    monthlyDas,
    monthlyPayrollTax: 0,
    totalHorizonTaxes,
    averageMonthlyTax: monthlyDas,
    endingCash: Math.round(cash),
    lowestCash: Math.round(lowestCash),
    netCashGeneration: Math.round(cash - params.startingCash),
    components: [
      {
        id: "das",
        label: `Guia única DAS (${anexoLabel} · Faixa ${index})`,
        cadence: "Mensal",
        monthlyEquivalent: monthlyDas,
        horizonTotal: totalHorizonTaxes,
        pctOfRevenue,
      },
      {
        id: "cpp-simples",
        label: "INSS Patronal (CPP embutida no DAS)",
        cadence: "Mensal",
        monthlyEquivalent: 0,
        horizonTotal: 0,
        pctOfRevenue: 0,
      },
    ],
  };
}

function computePresumidoDetail(params: {
  sector: string;
  monthlyRevenue: number;
  monthlyVariableCosts: number;
  monthlyPayroll: number;
  regionTaxFactor: number;
  horizonMonths: TaxHorizonMonths;
  startingCash: number;
  operatingCashBeforeTax: number;
}): PresumidoRegimeDetail {
  const annualRevenue = Math.max(0, params.monthlyRevenue * 12);
  const eligible = annualRevenue <= PRESUMIDO_ANNUAL_CAP;
  const isService = params.sector === "tech";

  const presumedIrpjRate = isService ? 0.32 : 0.08;
  const presumedCsllRate = isService ? 0.32 : 0.12;

  const monthlyPisCofins = Math.round(params.monthlyRevenue * (PIS_RATE + COFINS_RATE));

  // ISS sobre receita para serviços; ICMS líquido de créditos de CMV para comércio/indústria/alimentação.
  let monthlyIssOrIcms = 0;
  let issOrIcmsLabel = "ISS municipal";
  if (isService) {
    const issRate = clamp(0.035 * params.regionTaxFactor, 0.02, 0.05);
    monthlyIssOrIcms = Math.round(params.monthlyRevenue * issRate);
    issOrIcmsLabel = `ISS municipal (${(issRate * 100).toFixed(1).replace(".", ",")}%)`;
  } else {
    const icmsRate = clamp(0.14 * params.regionTaxFactor, 0.07, 0.19);
    const creditableInputs = params.monthlyVariableCosts * 0.85;
    const valueAdded = Math.max(0, params.monthlyRevenue - creditableInputs);
    monthlyIssOrIcms = Math.round(valueAdded * icmsRate);
    issOrIcmsLabel = "ICMS líquido (após créditos de insumos)";
  }

  const monthlyPayrollTax = Math.round(params.monthlyPayroll * PRESUMIDO_PAYROLL_TAX_RATE);

  const presumedIrpjBase = params.monthlyRevenue * presumedIrpjRate;
  const presumedCsllBase = params.monthlyRevenue * presumedCsllRate;
  const irpjNormal = presumedIrpjBase * IRPJ_RATE;
  const irpjAdditional =
    Math.max(0, presumedIrpjBase - IRPJ_ADDITIONAL_MONTHLY_THRESHOLD) * IRPJ_ADDITIONAL_RATE;
  const monthlyIrpjProvision = Math.round(irpjNormal + irpjAdditional);
  const monthlyCsllProvision = Math.round(presumedCsllBase * CSLL_RATE);

  const regularMonthlyOutflow = monthlyPisCofins + monthlyIssOrIcms + monthlyPayrollTax;
  const quarterlyIrpjCsllOutflow = (monthlyIrpjProvision + monthlyCsllProvision) * 3;
  const quarterEndMonthOutflow = regularMonthlyOutflow + quarterlyIrpjCsllOutflow;

  let cash = params.startingCash;
  let lowestCash = cash;
  let totalHorizonTaxes = 0;
  for (let m = 1; m <= params.horizonMonths; m += 1) {
    const quarterlyPayment = m % 3 === 0 ? quarterlyIrpjCsllOutflow : 0;
    const outflow = regularMonthlyOutflow + quarterlyPayment;
    totalHorizonTaxes += outflow;
    cash += params.operatingCashBeforeTax - outflow;
    if (cash < lowestCash) lowestCash = cash;
  }

  const averageMonthlyTax = Math.round(totalHorizonTaxes / params.horizonMonths);
  const effectiveRatePct =
    params.monthlyRevenue > 0 ? (averageMonthlyTax / params.monthlyRevenue) * 100 : 0;
  const quarters = Math.floor(params.horizonMonths / 3);
  const revBase = Math.max(1, params.monthlyRevenue);

  return {
    regime: "presumido",
    eligible,
    ineligibleReason: eligible
      ? null
      : "Faturamento anualizado acima de R$ 78 milhões exige migração para o Lucro Real na legislação brasileira.",
    presumedIrpjBasePct: presumedIrpjRate * 100,
    presumedCsllBasePct: presumedCsllRate * 100,
    effectiveRatePct,
    monthlyPisCofins,
    monthlyIssOrIcms,
    issOrIcmsLabel,
    monthlyPayrollTax,
    monthlyIrpjProvision,
    monthlyCsllProvision,
    quarterlyIrpjCsllOutflow,
    regularMonthlyOutflow,
    quarterEndMonthOutflow,
    totalHorizonTaxes,
    averageMonthlyTax,
    endingCash: Math.round(cash),
    lowestCash: Math.round(lowestCash),
    netCashGeneration: Math.round(cash - params.startingCash),
    components: [
      {
        id: "pis-cofins",
        label: "PIS (0,65%) + COFINS (3,0%)",
        cadence: "Mensal",
        monthlyEquivalent: monthlyPisCofins,
        horizonTotal: monthlyPisCofins * params.horizonMonths,
        pctOfRevenue: (monthlyPisCofins / revBase) * 100,
      },
      {
        id: "iss-icms",
        label: issOrIcmsLabel,
        cadence: "Mensal",
        monthlyEquivalent: monthlyIssOrIcms,
        horizonTotal: monthlyIssOrIcms * params.horizonMonths,
        pctOfRevenue: (monthlyIssOrIcms / revBase) * 100,
      },
      {
        id: "cpp-presumido",
        label: "INSS Patronal (CPP + RAT/Terceiros · 25,8% da folha)",
        cadence: "Mensal",
        monthlyEquivalent: monthlyPayrollTax,
        horizonTotal: monthlyPayrollTax * params.horizonMonths,
        pctOfRevenue: (monthlyPayrollTax / revBase) * 100,
      },
      {
        id: "irpj-csll",
        label: `IRPJ (15% + adic.) + CSLL (9%) · presunção ${Math.round(presumedIrpjRate * 100)}%/${Math.round(presumedCsllRate * 100)}%`,
        cadence: "Trimestral",
        monthlyEquivalent: monthlyIrpjProvision + monthlyCsllProvision,
        horizonTotal: quarterlyIrpjCsllOutflow * quarters,
        pctOfRevenue: ((monthlyIrpjProvision + monthlyCsllProvision) / revBase) * 100,
      },
    ],
  };
}

/** Executa a simulação comparativa de fluxo de caixa entre Simples Nacional e Lucro Presumido. */
export function simulateTaxRegimes(input: TaxSimulationInput): TaxSimulationResult {
  const revFactor = Math.max(0.2, 1 + input.levers.revenueChangePct / 100);
  const payFactor = Math.max(0.2, 1 + input.levers.payrollChangePct / 100);
  const varFactor = Math.max(0.3, 1 + input.levers.variableCostChangePct / 100);
  const horizonMonths = input.levers.horizonMonths;
  const regionTaxFactor = input.regionTaxFactor ?? 1;

  const simulatedMonthlyRevenue = Math.max(0, Math.round(input.monthlyRevenue * revFactor));
  const simulatedAnnualRevenue = simulatedMonthlyRevenue * 12;
  // Custos variáveis acompanham o volume da receita multiplicado pelo ajuste de insumos.
  const simulatedMonthlyVariableCosts = Math.max(
    0,
    Math.round(input.monthlyVariableCosts * revFactor * varFactor),
  );
  const simulatedMonthlyPayroll = Math.max(0, Math.round(input.monthlyPayroll * payFactor));

  const operatingCashBeforeTax =
    simulatedMonthlyRevenue -
    simulatedMonthlyVariableCosts -
    simulatedMonthlyPayroll -
    input.monthlyOtherFixed -
    input.monthlyDebtService;

  const simples = computeSimplesDetail({
    sector: input.sector,
    monthlyRevenue: simulatedMonthlyRevenue,
    monthlyPayroll: simulatedMonthlyPayroll,
    regionTaxFactor,
    horizonMonths,
    startingCash: input.startingCash,
    operatingCashBeforeTax,
  });

  const presumido = computePresumidoDetail({
    sector: input.sector,
    monthlyRevenue: simulatedMonthlyRevenue,
    monthlyVariableCosts: simulatedMonthlyVariableCosts,
    monthlyPayroll: simulatedMonthlyPayroll,
    regionTaxFactor,
    horizonMonths,
    startingCash: input.startingCash,
    operatingCashBeforeTax,
  });

  const cashFlow: TaxCashFlowPoint[] = [];
  let simplesCash = input.startingCash;
  let presumidoCash = input.startingCash;

  for (let m = 1; m <= horizonMonths; m += 1) {
    const isQuarterEnd = m % 3 === 0;
    const simplesTaxOutflow = simples.monthlyDas;
    const presumidoRegularTax = presumido.regularMonthlyOutflow;
    const presumidoQuarterlyTax = isQuarterEnd ? presumido.quarterlyIrpjCsllOutflow : 0;
    const presumidoTaxOutflow = presumidoRegularTax + presumidoQuarterlyTax;

    const simplesNetCashFlow = Math.round(operatingCashBeforeTax - simplesTaxOutflow);
    const presumidoNetCashFlow = Math.round(operatingCashBeforeTax - presumidoTaxOutflow);

    simplesCash += simplesNetCashFlow;
    presumidoCash += presumidoNetCashFlow;

    cashFlow.push({
      month: m,
      label: `M${m}`,
      fullLabel: isQuarterEnd ? `Mês ${m} (Fechamento trimestral)` : `Mês ${m}`,
      isQuarterEnd,
      simplesTaxOutflow,
      presumidoTaxOutflow,
      presumidoRegularTax,
      presumidoQuarterlyTax,
      simplesNetCashFlow,
      presumidoNetCashFlow,
      simplesEndingCash: Math.round(simplesCash),
      presumidoEndingCash: Math.round(presumidoCash),
      presumidoCashAdvantage: Math.round(presumidoCash - simplesCash),
    });
  }

  const presumidoVsSimplesCashDelta = presumido.endingCash - simples.endingCash;
  const effectiveRateDiffPp = presumido.effectiveRatePct - simples.effectiveRatePct;

  let recommendedRegime: TaxRegimeId = "simples";
  if (!simples.eligible) {
    recommendedRegime = "presumido";
  } else if (presumido.totalHorizonTaxes < simples.totalHorizonTaxes) {
    recommendedRegime = "presumido";
  }

  const recommendedSavings = Math.abs(simples.totalHorizonTaxes - presumido.totalHorizonTaxes);
  const recommendedMonthlySavings = Math.round(recommendedSavings / horizonMonths);
  const simplesCapUsagePct = (simulatedAnnualRevenue / SIMPLES_ANNUAL_CAP) * 100;

  let quarterlyLiquidityWarning: string | null = null;
  if (presumido.quarterlyIrpjCsllOutflow > 0) {
    const spikeRatio =
      presumido.regularMonthlyOutflow > 0
        ? presumido.quarterEndMonthOutflow / presumido.regularMonthlyOutflow
        : 1;
    if (presumido.lowestCash < 0 && simples.lowestCash >= 0) {
      quarterlyLiquidityWarning =
        "O vencimento trimestral de IRPJ/CSLL no Lucro Presumido leva o caixa para o negativo; reserve provisão mensal se migrar.";
    } else if (spikeRatio >= 1.35) {
      quarterlyLiquidityWarning = `Nos meses 3, 6, 9 e 12 o desembolso fiscal no Lucro Presumido sobe ${Math.round((spikeRatio - 1) * 100)}% pelo DARF trimestral de IRPJ e CSLL.`;
    }
  }

  let verdictTone: "positivo" | "alerta" | "neutro" = "neutro";
  let verdictTitle = "Regimes equilibrados";
  let verdictText =
    "A diferença tributária entre os dois regimes é estreita neste cenário. Avalie a previsibilidade do DAS mensal frente à reserva para o DARF trimestral.";

  if (!simples.eligible) {
    verdictTone = "alerta";
    verdictTitle = "Desenquadramento obrigatório do Simples";
    verdictText =
      "A receita anualizada supera o teto legal de R$ 4,8 milhões do Simples Nacional. O Lucro Presumido passa a ser o enquadramento necessário para manter regularidade fiscal.";
  } else if (recommendedRegime === "simples") {
    const isCurrentOptimal = input.currentRegime === "simples";
    verdictTone = isCurrentOptimal ? "positivo" : "alerta";
    verdictTitle = isCurrentOptimal
      ? "Simples Nacional preserva mais caixa"
      : "Simples Nacional oferece economia imediata";
    if (simples.fatorRApplies && simples.fatorRQualified) {
      verdictText = `Com Fator R em ${simples.fatorRPct.toFixed(1).replace(".", ",")}% (≥ 28%), a operação se enquadra no Anexo III e evita os 25,8% de encargos patronais sobre a folha cobrados no Lucro Presumido.`;
    } else {
      verdictText = `O DAS unificado inclui a contribuição patronal sobre a folha e mantém saídas lineares todo mês, evitando os picos trimestrais de IRPJ e CSLL no caixa.`;
    }
  } else {
    const isCurrentOptimal = input.currentRegime === "presumido";
    verdictTone = isCurrentOptimal ? "positivo" : "alerta";
    verdictTitle = isCurrentOptimal
      ? "Lucro Presumido otimiza a carga atual"
      : "Lucro Presumido gera mais caixa no período";
    if (simples.fatorRApplies && !simples.fatorRQualified) {
      verdictText = `Com Fator R em ${simples.fatorRPct.toFixed(1).replace(".", ",")}% (< 28%), o Simples cai no Anexo V com alíquota alta. O Lucro Presumido reduz a carga efetiva — basta provisionar os vencimentos trimestrais de IRPJ/CSLL.`;
    } else {
      verdictText = `A faixa elevada de faturamento no Simples e o aproveitamento de créditos de insumos/folha enxuta tornam o Lucro Presumido mais eficiente. Provisione os meses 3, 6, 9 e 12.`;
    }
  }

  return {
    horizonMonths,
    simulatedMonthlyRevenue,
    simulatedAnnualRevenue,
    simulatedMonthlyVariableCosts,
    simulatedMonthlyPayroll,
    operatingCashBeforeTax: Math.round(operatingCashBeforeTax),
    simplesCapUsagePct,
    simples,
    presumido,
    cashFlow,
    recommendedRegime,
    recommendedSavings,
    recommendedMonthlySavings,
    presumidoVsSimplesCashDelta,
    effectiveRateDiffPp,
    quarterlyLiquidityWarning,
    verdictTone,
    verdictTitle,
    verdictText,
  };
}

/**
 * Fator multiplicador relativo do regime tributário ativo em relação ao regime padrão da empresa.
 * Mantém a calibração base dos modos Arcade/Carreira/Hardcore intacta quando no regime inicial,
 * e aplica o impacto real (economia ou acréscimo) quando o jogador migra de regime tributário.
 */
export function taxRegimeMultiplier(params: {
  company: Company;
  activeRegime: TaxRegimeId;
  monthlyRevenue: number;
  monthlyVariableCosts: number;
  monthlyPayroll: number;
  regionTaxFactor: number;
}): number {
  const baselineRegime = defaultTaxRegimeFor(params.company);
  if (params.activeRegime === baselineRegime) return 1;

  const sim = simulateTaxRegimes({
    sector: params.company.sector,
    monthlyRevenue: Math.max(10_000, params.monthlyRevenue),
    monthlyVariableCosts: Math.max(0, params.monthlyVariableCosts),
    monthlyPayroll: Math.max(0, params.monthlyPayroll),
    monthlyOtherFixed: 0,
    monthlyDebtService: 0,
    startingCash: 0,
    regionTaxFactor: params.regionTaxFactor,
    currentRegime: params.activeRegime,
    levers: DEFAULT_TAX_LEVERS,
  });

  const baseRate =
    baselineRegime === "simples" ? sim.simples.effectiveRatePct : sim.presumido.effectiveRatePct;
  const activeRate =
    params.activeRegime === "simples"
      ? sim.simples.effectiveRatePct
      : sim.presumido.effectiveRatePct;

  if (baseRate <= 0.1) return 1;
  return clamp(activeRate / baseRate, 0.55, 1.85);
}
