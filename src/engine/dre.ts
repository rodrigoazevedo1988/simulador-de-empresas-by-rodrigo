import type { Company } from "@/config/game";
import { economyFor, rulesFor } from "./economy";
import {
  overheadFor,
  payrollFor,
  rentFor,
  type Loan,
  type MonthStatement,
  type MonthTotals,
} from "./finance";
import { defaultMacro, type MacroState } from "./macro";
import { defaultTeam, type TeamState } from "./people";
import { DAYS_PER_MONTH, FIRST_YEAR, MONTHS_PER_YEAR, dayOfMonth, monthIndexOf } from "./time";

const SHORT_MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

const LONG_MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export type StatementCalendar = {
  monthIndex: number;
  monthInYear: number;
  year: number;
  quarter: 1 | 2 | 3 | 4;
  shortLabel: string;
  longLabel: string;
  quarterKey: string;
  quarterLabel: string;
};

export function statementCalendar(monthIndex: number): StatementCalendar {
  const safe = Math.max(1, Math.floor(monthIndex));
  const zero = safe - 1;
  const monthInYear = (zero % MONTHS_PER_YEAR) + 1;
  const year = FIRST_YEAR + Math.floor(zero / MONTHS_PER_YEAR);
  const quarter = (Math.floor((monthInYear - 1) / 3) + 1) as 1 | 2 | 3 | 4;
  const shortYear = String(year).slice(-2);
  const shortMonth = SHORT_MONTHS[monthInYear - 1] ?? "Jan";
  const longMonth = LONG_MONTHS[monthInYear - 1] ?? "Janeiro";
  return {
    monthIndex: safe,
    monthInYear,
    year,
    quarter,
    shortLabel: `${shortMonth}/${shortYear}`,
    longLabel: `${longMonth} de ${year}`,
    quarterKey: `${year}-T${quarter}`,
    quarterLabel: `T${quarter} ${year}`,
  };
}

export type DreMetrics = {
  revenue: number;
  variableCosts: number;
  grossProfit: number;
  payroll: number;
  rent: number;
  utilities: number;
  overhead: number;
  opex: number;
  ebit: number;
  taxes: number;
  interest: number;
  netResult: number;
  principal: number;
  cashGeneration: number;
  cashAfter: number;
  grossMargin: number;
  ebitMargin: number;
  netMargin: number;
};

export type DrePeriod = DreMetrics & {
  id: string;
  month: number;
  shortLabel: string;
  longLabel: string;
  quarterKey: string;
  quarterLabel: string;
  isEstimate: boolean;
  daysElapsed?: number | undefined;
};

export type QuarterDre = DreMetrics & {
  key: string;
  label: string;
  year: number;
  quarter: 1 | 2 | 3 | 4;
  months: number[];
  closedCount: number;
  includesEstimate: boolean;
  isComplete: boolean;
};

export type DeltaValue = {
  abs: number;
  pct: number | null;
};

export function safeMargin(value: number, revenue: number): number {
  if (revenue <= 0.01) return 0;
  return value / revenue;
}

export function computeDelta(current: number, previous: number | null): DeltaValue | null {
  if (previous === null) return null;
  const abs = current - previous;
  const pct = Math.abs(previous) > 0.01 ? abs / Math.abs(previous) : null;
  return { abs, pct };
}

export function statementToDrePeriod(
  statement: MonthStatement,
  options?: { isEstimate?: boolean; daysElapsed?: number },
): DrePeriod {
  const cal = statementCalendar(statement.month);
  const overhead = statement.overhead ?? 0;
  const opex = statement.payroll + statement.rent + statement.utilities + overhead;
  const ebit = statement.grossProfit - opex;
  const cashGeneration = statement.netResult - statement.principal;
  const isEstimate = options?.isEstimate ?? false;
  return {
    id: isEstimate ? `est-${statement.month}` : `m-${statement.month}`,
    month: statement.month,
    shortLabel: isEstimate ? `${cal.shortLabel} (Proj.)` : cal.shortLabel,
    longLabel: isEstimate ? `${cal.longLabel} (Projeção)` : cal.longLabel,
    quarterKey: cal.quarterKey,
    quarterLabel: cal.quarterLabel,
    isEstimate,
    daysElapsed: options?.daysElapsed,
    revenue: statement.revenue,
    variableCosts: statement.variableCosts,
    grossProfit: statement.grossProfit,
    payroll: statement.payroll,
    rent: statement.rent,
    utilities: statement.utilities,
    overhead,
    opex,
    ebit,
    taxes: statement.taxes,
    interest: statement.interest,
    netResult: statement.netResult,
    principal: statement.principal,
    cashGeneration,
    cashAfter: statement.cashAfter,
    grossMargin: safeMargin(statement.grossProfit, statement.revenue),
    ebitMargin: safeMargin(ebit, statement.revenue),
    netMargin: safeMargin(statement.netResult, statement.revenue),
  };
}

/** Constrói a projeção completa do DRE do mês em andamento usando a mesma base do fechamento mensal. */
export function buildCurrentMonthProjection(input: {
  company: Company;
  day: number;
  cash: number;
  loans: Loan[];
  month: MonthTotals;
  history: Array<{ revenue: number; variableCosts: number }>;
  today?: { revenue: number; variableCosts: number };
  team?: TeamState;
  macro?: MacroState;
  branchRent?: number;
  taxMultiplier?: number;
}): DrePeriod {
  const { company, day, cash, loans, month } = input;
  const rules = rulesFor(company.difficulty);
  const team = input.team ?? defaultTeam(company);
  const macro = input.macro ?? defaultMacro;
  const taxRate = rules.taxRate * (input.taxMultiplier ?? 1);
  const recent = input.history.slice(-10);
  const count = Math.max(1, recent.length);
  const avgRevenue =
    recent.length > 0
      ? recent.reduce((total, item) => total + item.revenue, 0) / count
      : (input.today?.revenue ?? 0);
  const avgCost =
    recent.length > 0
      ? recent.reduce((total, item) => total + item.variableCosts, 0) / count
      : (input.today?.variableCosts ?? 0);
  const elapsed = dayOfMonth(day);
  const daysLeft = Math.max(0, DAYS_PER_MONTH - elapsed);
  const revenue = month.revenue + avgRevenue * daysLeft;
  const variableCosts = month.variableCosts + avgCost * daysLeft;
  const payroll = payrollFor(company, team, macro.index);
  const rent = Math.round(rentFor(company) * macro.index + (input.branchRent ?? 0));
  const utilities = Math.round(
    economyFor(company.sector, company.realCompanyId).utilities * macro.index,
  );
  const taxes = Math.max(0, revenue * taxRate);
  const overhead = Math.round(overheadFor(company, revenue, payroll + rent + utilities, taxRate));
  const interest = loans.reduce(
    (total, loan) => total + (loan.remaining * loan.annualRate) / 12,
    0,
  );
  const principal = loans.reduce(
    (total, loan) => total + Math.min(loan.monthlyPrincipal, loan.remaining),
    0,
  );
  const grossProfit = revenue - variableCosts;
  const netResult = grossProfit - payroll - rent - utilities - overhead - taxes - interest;
  const cashAfter =
    cash +
    avgRevenue * daysLeft -
    avgCost * daysLeft -
    payroll -
    rent -
    utilities -
    overhead -
    taxes -
    interest -
    principal;

  const statement: MonthStatement = {
    month: monthIndexOf(day),
    revenue,
    variableCosts,
    grossProfit,
    payroll,
    rent,
    utilities,
    overhead,
    taxes,
    interest,
    principal,
    netResult,
    cashAfter,
  };
  return statementToDrePeriod(statement, { isEstimate: true, daysElapsed: elapsed });
}

/** Deduplica e ordena demonstrativos mensais fechados em ordem cronológica crescente. */
export function normalizeStatements(
  statements: MonthStatement[],
  fallback?: {
    history?: Array<{ monthClose: MonthStatement | null }>;
    lastStatement?: MonthStatement | null;
  },
): MonthStatement[] {
  const map = new Map<number, MonthStatement>();
  for (const item of fallback?.history ?? []) {
    if (item.monthClose) map.set(item.monthClose.month, item.monthClose);
  }
  if (fallback?.lastStatement) {
    map.set(fallback.lastStatement.month, fallback.lastStatement);
  }
  for (const item of statements) {
    map.set(item.month, item);
  }
  return [...map.values()].sort((a, b) => a.month - b.month);
}

/** Agrupa demonstrativos mensais (fechados e, opcionalmente, a projeção do mês atual) em trimestres comparáveis. */
export function aggregateQuarters(
  closedStatements: MonthStatement[],
  currentProjection?: DrePeriod | null,
): QuarterDre[] {
  const closedPeriods = normalizeStatements(closedStatements).map((statement) =>
    statementToDrePeriod(statement),
  );
  const closedMonthSet = new Set(closedPeriods.map((item) => item.month));
  const combined: DrePeriod[] = [...closedPeriods];
  if (currentProjection && !closedMonthSet.has(currentProjection.month)) {
    combined.push(currentProjection);
  }

  const buckets = new Map<string, DrePeriod[]>();
  for (const period of combined) {
    const existing = buckets.get(period.quarterKey) ?? [];
    existing.push(period);
    buckets.set(period.quarterKey, existing);
  }

  const quarters: QuarterDre[] = [];
  for (const [key, periods] of buckets.entries()) {
    const sorted = [...periods].sort((a, b) => a.month - b.month);
    const first = sorted[0]!;
    const last = sorted[sorted.length - 1]!;
    const cal = statementCalendar(first.month);
    const sum = (pick: (p: DrePeriod) => number) => sorted.reduce((acc, p) => acc + pick(p), 0);

    const revenue = sum((p) => p.revenue);
    const variableCosts = sum((p) => p.variableCosts);
    const grossProfit = sum((p) => p.grossProfit);
    const payroll = sum((p) => p.payroll);
    const rent = sum((p) => p.rent);
    const utilities = sum((p) => p.utilities);
    const overhead = sum((p) => p.overhead);
    const opex = sum((p) => p.opex);
    const ebit = sum((p) => p.ebit);
    const taxes = sum((p) => p.taxes);
    const interest = sum((p) => p.interest);
    const netResult = sum((p) => p.netResult);
    const principal = sum((p) => p.principal);
    const cashGeneration = sum((p) => p.cashGeneration);
    const closedCount = sorted.filter((p) => !p.isEstimate).length;
    const includesEstimate = sorted.some((p) => p.isEstimate);

    quarters.push({
      key,
      label: cal.quarterLabel,
      year: cal.year,
      quarter: cal.quarter,
      months: sorted.map((p) => p.month),
      closedCount,
      includesEstimate,
      isComplete: closedCount === 3 && !includesEstimate,
      revenue,
      variableCosts,
      grossProfit,
      payroll,
      rent,
      utilities,
      overhead,
      opex,
      ebit,
      taxes,
      interest,
      netResult,
      principal,
      cashGeneration,
      cashAfter: last.cashAfter,
      grossMargin: safeMargin(grossProfit, revenue),
      ebitMargin: safeMargin(ebit, revenue),
      netMargin: safeMargin(netResult, revenue),
    });
  }

  return quarters.sort((a, b) => (a.year !== b.year ? a.year - b.year : a.quarter - b.quarter));
}

export type ProfitabilityGranularity = "monthly" | "quarterly";

export type ProfitabilityPoint = {
  id: string;
  label: string;
  fullLabel: string;
  revenue: number;
  ebitda: number;
  ebitdaMarginPct: number;
  netResult: number;
  netMarginPct: number;
  isEstimate: boolean;
};

export type ProfitabilitySummary = {
  latest: ProfitabilityPoint | null;
  previous: ProfitabilityPoint | null;
  ebitdaDelta: DeltaValue | null;
  netMarginDeltaPp: number | null;
};

const roundPct = (ratio: number) => Math.round(ratio * 1000) / 10;

/** Constrói a série cronológica de EBITDA e margem líquida (mensal ou trimestral) para gráficos financeiros. */
export function buildProfitabilitySeries(
  closedStatements: MonthStatement[],
  currentProjection: DrePeriod | null,
  granularity: ProfitabilityGranularity = "monthly",
  maxPoints = 6,
): ProfitabilityPoint[] {
  const safeLimit = Math.max(1, maxPoints);
  if (granularity === "quarterly") {
    const quarters = aggregateQuarters(closedStatements, currentProjection);
    return quarters.slice(-safeLimit).map((q) => {
      const statusNote = q.isComplete
        ? "Trimestre fechado"
        : `${q.closedCount}/3 ${q.closedCount === 1 ? "mês fechado" : "meses fechados"}${q.includesEstimate ? " + projeção" : ""}`;
      return {
        id: q.key,
        label: q.includesEstimate ? `${q.label}*` : q.label,
        fullLabel: `${q.label} · ${statusNote}`,
        revenue: q.revenue,
        ebitda: q.ebit,
        ebitdaMarginPct: roundPct(q.ebitMargin),
        netResult: q.netResult,
        netMarginPct: roundPct(q.netMargin),
        isEstimate: q.includesEstimate,
      };
    });
  }

  const closedPeriods = normalizeStatements(closedStatements).map((statement) =>
    statementToDrePeriod(statement),
  );
  const closedMonths = new Set(closedPeriods.map((period) => period.month));
  const combined: DrePeriod[] = [...closedPeriods];
  if (currentProjection && !closedMonths.has(currentProjection.month)) {
    combined.push(currentProjection);
  }

  return combined.slice(-safeLimit).map((period) => ({
    id: period.id,
    label: period.isEstimate ? `${statementCalendar(period.month).shortLabel}*` : period.shortLabel,
    fullLabel: period.longLabel,
    revenue: period.revenue,
    ebitda: period.ebit,
    ebitdaMarginPct: roundPct(period.ebitMargin),
    netResult: period.netResult,
    netMarginPct: roundPct(period.netMargin),
    isEstimate: period.isEstimate,
  }));
}

/** Resume o último ponto de rentabilidade e sua variação frente ao período anterior. */
export function profitabilitySummary(points: ProfitabilityPoint[]): ProfitabilitySummary {
  if (points.length === 0) {
    return { latest: null, previous: null, ebitdaDelta: null, netMarginDeltaPp: null };
  }
  const latest = points[points.length - 1]!;
  const previous = points.length >= 2 ? points[points.length - 2]! : null;
  return {
    latest,
    previous,
    ebitdaDelta: previous ? computeDelta(latest.ebitda, previous.ebitda) : null,
    netMarginDeltaPp: previous
      ? Math.round((latest.netMarginPct - previous.netMarginPct) * 10) / 10
      : null,
  };
}

export type DreAllocationSegment = {
  id: "variableCosts" | "payroll" | "structure" | "taxes" | "interest" | "netProfit";
  label: string;
  amount: number;
  pct: number;
};

/** Calcula a composição proporcional da receita (para a barra visual de alocação do DRE). */
export function dreAllocation(period: DreMetrics): DreAllocationSegment[] {
  const base = Math.max(
    period.revenue,
    period.variableCosts +
      period.payroll +
      period.rent +
      period.utilities +
      period.overhead +
      period.taxes +
      period.interest +
      Math.max(0, period.netResult),
  );
  if (base <= 0.01) return [];
  const structure = period.rent + period.utilities + period.overhead;
  const segments: DreAllocationSegment[] = [
    {
      id: "variableCosts",
      label: "Custos variáveis",
      amount: period.variableCosts,
      pct: period.variableCosts / base,
    },
    {
      id: "payroll",
      label: "Folha",
      amount: period.payroll,
      pct: period.payroll / base,
    },
    {
      id: "structure",
      label: "Estrutura & OpEx",
      amount: structure,
      pct: structure / base,
    },
    {
      id: "taxes",
      label: "Impostos",
      amount: period.taxes,
      pct: period.taxes / base,
    },
    {
      id: "interest",
      label: "Juros",
      amount: period.interest,
      pct: period.interest / base,
    },
  ];
  if (period.netResult > 0) {
    segments.push({
      id: "netProfit",
      label: "Lucro líquido",
      amount: period.netResult,
      pct: period.netResult / base,
    });
  }
  return segments.filter((seg) => seg.amount > 0.01);
}

const csvNumber = (value: number) => value.toFixed(2).replace(".", ",");
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

/** Gera CSV UTF-8 com separador ponto-e-vírgula (padrão Excel PT-BR) com DRE mensal e comparativo trimestral. */
export function buildDreCsv(
  companyName: string,
  months: DrePeriod[],
  quarters: QuarterDre[],
): string {
  const lines: string[] = [];
  lines.push(csvCell(`DRE — ${companyName}`));
  lines.push("");
  lines.push(csvCell("DETALHAMENTO MENSAL"));
  lines.push(
    [
      "Período",
      "Status",
      "Receita Bruta",
      "Custos Variáveis",
      "Lucro Bruto",
      "Folha",
      "Aluguel",
      "Contas",
      "Despesas Operacionais",
      "EBIT",
      "Impostos",
      "Juros",
      "Resultado Líquido",
      "Margem Líquida (%)",
      "Principal Pago",
      "Caixa Final",
    ]
      .map(csvCell)
      .join(";"),
  );
  for (const m of months) {
    lines.push(
      [
        csvCell(m.longLabel),
        csvCell(m.isEstimate ? "Projeção" : "Fechado"),
        csvNumber(m.revenue),
        csvNumber(-m.variableCosts),
        csvNumber(m.grossProfit),
        csvNumber(-m.payroll),
        csvNumber(-m.rent),
        csvNumber(-m.utilities),
        csvNumber(-m.overhead),
        csvNumber(m.ebit),
        csvNumber(-m.taxes),
        csvNumber(-m.interest),
        csvNumber(m.netResult),
        csvNumber(m.netMargin * 100),
        csvNumber(-m.principal),
        csvNumber(m.cashAfter),
      ].join(";"),
    );
  }
  lines.push("");
  lines.push(csvCell("COMPARATIVO TRIMESTRAL"));
  lines.push(
    [
      "Trimestre",
      "Meses Fechados",
      "Receita Bruta",
      "Custos Variáveis",
      "Lucro Bruto",
      "Despesas Operacionais",
      "EBIT",
      "Impostos",
      "Juros",
      "Resultado Líquido",
      "Margem Bruta (%)",
      "Margem EBIT (%)",
      "Margem Líquida (%)",
      "Caixa no Encerramento",
    ]
      .map(csvCell)
      .join(";"),
  );
  for (const q of quarters) {
    lines.push(
      [
        csvCell(q.label),
        csvCell(q.isComplete ? "3/3" : `${q.closedCount}/3${q.includesEstimate ? " + Proj." : ""}`),
        csvNumber(q.revenue),
        csvNumber(-q.variableCosts),
        csvNumber(q.grossProfit),
        csvNumber(-q.opex),
        csvNumber(q.ebit),
        csvNumber(-q.taxes),
        csvNumber(-q.interest),
        csvNumber(q.netResult),
        csvNumber(q.grossMargin * 100),
        csvNumber(q.ebitMargin * 100),
        csvNumber(q.netMargin * 100),
        csvNumber(q.cashAfter),
      ].join(";"),
    );
  }
  return `\uFEFF${lines.join("\n")}`;
}
