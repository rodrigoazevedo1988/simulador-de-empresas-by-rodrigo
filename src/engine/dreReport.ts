import { money, sectors, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import {
  computeDelta,
  dreAllocation,
  safeMargin,
  type DeltaValue,
  type DreAllocationSegment,
  type DrePeriod,
  type QuarterDre,
} from "./dre";
import { gameDate } from "./time";

export type ExecutiveInsight = {
  title: string;
  detail: string;
  tone: "positive" | "neutral" | "warning";
};

export type ExecutiveReportInput = {
  company: Company;
  day: number;
  cash: number;
  debt: number;
  valuation: number;
  equity: number;
  reputation: number;
  selic: number;
  spread: number;
  selectedMonth: DrePeriod;
  previousMonth: DrePeriod | null;
  allMonths: DrePeriod[];
  quarters: QuarterDre[];
  focusQuarter: QuarterDre | null;
  previousQuarter: QuarterDre | null;
};

export type ExecutiveReportData = {
  companyName: string;
  symbol: string;
  sectorName: string;
  city: string;
  difficulty: string;
  day: number;
  dateLabel: string;
  useCompact: boolean;
  cash: number;
  debt: number;
  valuation: number;
  equity: number;
  reputation: number;
  selic: number;
  spread: number;
  closedMonthsCount: number;
  closedQuartersCount: number;
  selectedMonth: DrePeriod;
  previousMonth: DrePeriod | null;
  allMonths: DrePeriod[];
  quarters: QuarterDre[];
  focusQuarter: QuarterDre | null;
  previousQuarter: QuarterDre | null;
  allocation: DreAllocationSegment[];
  headline: string;
  executiveSummary: string;
  verdictTone: "positive" | "neutral" | "warning";
  highlights: ExecutiveInsight[];
  recommendations: ExecutiveInsight[];
};

const pct = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")}%`;

function formatCurrency(value: number, useCompact: boolean): string {
  if (useCompact && Math.abs(value) >= 1_000_000) return compactMoney(value);
  return money(value);
}

function formatSignedLine(value: number, negate: boolean, useCompact: boolean): string {
  if (negate) {
    if (Math.abs(value) < 0.01) return formatCurrency(0, useCompact);
    return `−${formatCurrency(Math.abs(value), useCompact)}`;
  }
  return formatCurrency(value, useCompact);
}

function formatDeltaText(delta: DeltaValue | null): string {
  if (!delta) return "—";
  if (delta.pct === null) return "Novo";
  if (Math.abs(delta.pct) < 0.001) return "0,0%";
  const sign = delta.pct > 0 ? "+" : "−";
  return `${sign}${Math.abs(delta.pct * 100)
    .toFixed(1)
    .replace(".", ",")}%`;
}

function formatPpDelta(current: number, previous: number | null): string {
  if (previous === null) return "—";
  const diff = (current - previous) * 100;
  if (Math.abs(diff) < 0.05) return "0,0 p.p.";
  const sign = diff > 0 ? "+" : "−";
  return `${sign}${Math.abs(diff).toFixed(1).replace(".", ",")} p.p.`;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function executiveReportSlug(companyName: string): string {
  return (
    companyName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "empresa"
  );
}

/** Sintetiza narrativa executiva, destaques quantitativos e recomendações a partir dos demonstrativos reais. */
export function buildExecutiveReportData(input: ExecutiveReportInput): ExecutiveReportData {
  const {
    company,
    day,
    cash,
    debt,
    valuation,
    equity,
    reputation,
    selic,
    spread,
    selectedMonth,
    previousMonth,
    allMonths,
    quarters,
    focusQuarter,
    previousQuarter,
  } = input;

  const sectorName = sectors.find((item) => item.id === company.sector)?.name ?? company.sector;
  const closedMonthsCount = allMonths.filter((m) => !m.isEstimate).length;
  const closedQuartersCount = quarters.filter((q) => q.isComplete).length;
  const useCompact = Boolean(
    company.realCompanyId ||
    Math.abs(selectedMonth.revenue) >= 10_000_000 ||
    quarters.some((q) => Math.abs(q.revenue) >= 10_000_000),
  );
  const fmt = (value: number) => formatCurrency(value, useCompact);

  const revMoM = computeDelta(selectedMonth.revenue, previousMonth?.revenue ?? null);
  const netMoM = computeDelta(selectedMonth.netResult, previousMonth?.netResult ?? null);
  const qoqRev =
    focusQuarter && previousQuarter
      ? computeDelta(focusQuarter.revenue, previousQuarter.revenue)
      : null;

  let headline = "Operação em consolidação financeira";
  let verdictTone: "positive" | "neutral" | "warning" = "neutral";
  if (selectedMonth.netResult > 0 && selectedMonth.netMargin >= 0.15 && cash >= 0) {
    headline =
      revMoM && revMoM.pct !== null && revMoM.pct > 0.03
        ? "Expansão sustentável com forte geração de margem"
        : "Rentabilidade sólida e disciplina de capital";
    verdictTone = "positive";
  } else if (selectedMonth.netResult > 0 && cash >= 0) {
    headline = "Resultado positivo com espaço para ganho de eficiência";
    verdictTone = "positive";
  } else if (selectedMonth.netResult < 0 && cash < 0) {
    headline = "Pressão simultânea de margem e liquidez de caixa";
    verdictTone = "warning";
  } else if (selectedMonth.netResult < 0) {
    headline = "Operação em déficit mensal — revisão de custos recomendada";
    verdictTone = "warning";
  }

  const periodDescriptor = selectedMonth.isEstimate
    ? `projeção de ${selectedMonth.longLabel.replace(" (Projeção)", "")} (dia ${selectedMonth.daysElapsed ?? 1}/30)`
    : `fechamento de ${selectedMonth.longLabel}`;

  const qoqClause =
    focusQuarter && previousQuarter && qoqRev?.pct !== null
      ? ` No recorte trimestral, ${focusQuarter.label} registra variação de ${formatDeltaText(qoqRev)} em receita frente a ${previousQuarter.label}.`
      : focusQuarter
        ? ` O trimestre ${focusQuarter.label} acumula ${fmt(focusQuarter.revenue)} em receita bruta.`
        : "";

  const executiveSummary = `Na ${periodDescriptor}, a ${company.name} apurou receita bruta de ${fmt(selectedMonth.revenue)}, lucro bruto de ${fmt(selectedMonth.grossProfit)} (${pct(selectedMonth.grossMargin)}) e resultado líquido de ${fmt(selectedMonth.netResult)} (${pct(selectedMonth.netMargin)}). O caixa disponível encontra-se em ${fmt(cash)}, com endividamento total de ${fmt(debt)} e valuation estimado em ${fmt(valuation)}.${qoqClause}`;

  const highlights: ExecutiveInsight[] = [];

  highlights.push({
    title: "Desempenho de receita",
    detail:
      previousMonth && revMoM?.pct !== null
        ? `Faturamento de ${fmt(selectedMonth.revenue)} (${formatDeltaText(revMoM)} frente a ${previousMonth.shortLabel}).`
        : `Faturamento consolidado de ${fmt(selectedMonth.revenue)} no período de referência (${selectedMonth.shortLabel}).`,
    tone:
      revMoM?.pct !== null && revMoM !== null
        ? revMoM.pct >= 0
          ? "positive"
          : "warning"
        : "neutral",
  });

  const costDrivers = [
    { label: "custos variáveis", value: selectedMonth.variableCosts },
    { label: "folha de pagamento", value: selectedMonth.payroll },
    {
      label: "estrutura e despesas operacionais",
      value: selectedMonth.rent + selectedMonth.utilities + selectedMonth.overhead,
    },
    { label: "impostos", value: selectedMonth.taxes },
  ].sort((a, b) => b.value - a.value);
  const topDriver = costDrivers[0]!;
  highlights.push({
    title: "Estrutura de custos e margem operacional",
    detail: `Margem bruta de ${pct(selectedMonth.grossMargin)} e EBIT de ${fmt(selectedMonth.ebit)} (${pct(selectedMonth.ebitMargin)}). Principal vetor de custo: ${topDriver.label} (${pct(safeMargin(topDriver.value, selectedMonth.revenue))} da receita).`,
    tone: selectedMonth.ebit > 0 ? "positive" : "warning",
  });

  highlights.push({
    title: "Resultado líquido e conversão em caixa",
    detail: `Resultado líquido de ${fmt(selectedMonth.netResult)}${previousMonth && netMoM?.pct !== null ? ` (${formatDeltaText(netMoM)} vs. ${previousMonth.shortLabel})` : ""}, com amortização de principal de ${fmt(selectedMonth.principal)} e caixa final de ${fmt(selectedMonth.cashAfter)}.`,
    tone: selectedMonth.netResult >= 0 ? "positive" : "warning",
  });

  if (quarters.length >= 2) {
    const bestQuarter = [...quarters].sort((a, b) => b.netResult - a.netResult)[0]!;
    const totalQRevenue = quarters.reduce((sum, q) => sum + q.revenue, 0);
    const marginShift =
      focusQuarter && previousQuarter
        ? formatPpDelta(focusQuarter.netMargin, previousQuarter.netMargin)
        : "—";
    highlights.push({
      title: "Trajetória histórica trimestral",
      detail: `${quarters.length} trimestres registrados somam ${fmt(totalQRevenue)} em receita. Melhor resultado líquido em ${bestQuarter.label} (${fmt(bestQuarter.netResult)}); variação de margem líquida QoQ: ${marginShift}.`,
      tone:
        focusQuarter && previousQuarter && focusQuarter.netMargin >= previousQuarter.netMargin
          ? "positive"
          : "neutral",
    });
  }

  const recommendations: ExecutiveInsight[] = [];
  const payrollShare = safeMargin(selectedMonth.payroll, selectedMonth.revenue);
  const interestShare = safeMargin(selectedMonth.interest, selectedMonth.revenue);
  const variableShare = safeMargin(selectedMonth.variableCosts, selectedMonth.revenue);

  if (cash < 0) {
    recommendations.push({
      title: "Recomposição imediata de liquidez",
      detail: `Caixa negativo (${fmt(cash)}). Priorize preservação de margem, revisão de despesas fixas e controle de capital de giro antes de novos investimentos.`,
      tone: "warning",
    });
  }
  if (selectedMonth.netResult < 0) {
    recommendations.push({
      title: "Plano de reversão do déficit operacional",
      detail: `O período registra prejuízo líquido de ${fmt(Math.abs(selectedMonth.netResult))}. Avalie ajuste de precificação, renegociação de fornecedor ou adequação do quadro.`,
      tone: "warning",
    });
  }
  if (payrollShare > 0.32) {
    recommendations.push({
      title: "Peso elevado da folha sobre a receita",
      detail: `A folha consome ${pct(payrollShare)} do faturamento. Acompanhe produtividade por setor e ritmo de contratações até o crescimento da receita absorver o custo fixo.`,
      tone: "warning",
    });
  }
  if (interestShare > 0.045 || (debt > 0 && debt > selectedMonth.revenue * 4)) {
    recommendations.push({
      title: "Monitoramento do custo da dívida",
      detail: `Juros representam ${pct(interestShare)} da receita sob Selic de ${pct(selic)} + spread de ${pct(spread)}. Evite nova alavancagem até reduzir o saldo devedor (${fmt(debt)}).`,
      tone: "warning",
    });
  }
  if (variableShare > 0.55) {
    recommendations.push({
      title: "Compressão de margem bruta",
      detail: `Custos variáveis em ${pct(variableShare)} da receita limitam a geração de caixa. Considere reprecificação gradual ou fornecedor mais competitivo.`,
      tone: "neutral",
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      title: "Alocação disciplinada para crescimento",
      detail: `Com margem líquida de ${pct(selectedMonth.netMargin)} e caixa saudável (${fmt(cash)}), a empresa tem espaço para investir em capacidade, qualidade ou expansão regional.`,
      tone: "positive",
    });
  }

  return {
    companyName: company.name,
    symbol: company.symbol,
    sectorName,
    city: company.city,
    difficulty: company.difficulty,
    day,
    dateLabel: gameDate(day),
    useCompact,
    cash,
    debt,
    valuation,
    equity,
    reputation,
    selic,
    spread,
    closedMonthsCount,
    closedQuartersCount,
    selectedMonth,
    previousMonth,
    allMonths,
    quarters,
    focusQuarter,
    previousQuarter,
    allocation: dreAllocation(selectedMonth),
    headline,
    executiveSummary,
    verdictTone,
    highlights,
    recommendations,
  };
}

/** Gera relatório executivo formatado em Markdown (ideal para Notion, Docs, e-mail e atas de conselho). */
export function buildExecutiveReportMarkdown(report: ExecutiveReportData): string {
  const fmt = (value: number) => formatCurrency(value, report.useCompact);
  const m = report.selectedMonth;
  const prev = report.previousMonth;
  const lines: string[] = [];

  lines.push(`# Relatório Executivo Financeiro — ${report.companyName}`);
  lines.push("");
  lines.push(
    `**Setor:** ${report.sectorName} · **Sede:** ${report.city} · **Modo:** ${report.difficulty} · **Referência:** Dia ${report.day} (${report.dateLabel})`,
  );
  lines.push("");
  lines.push(`## Síntese Executiva — ${report.headline}`);
  lines.push("");
  lines.push(report.executiveSummary);
  lines.push("");
  lines.push("### Indicadores-Chave");
  lines.push("");
  lines.push("| Indicador | Valor | Referência |");
  lines.push("| :--- | ---: | :--- |");
  lines.push(
    `| Receita Bruta (${m.shortLabel}) | ${fmt(m.revenue)} | ${prev ? `${formatDeltaText(computeDelta(m.revenue, prev.revenue))} vs. ${prev.shortLabel}` : "Período base"} |`,
  );
  lines.push(`| Lucro Bruto | ${fmt(m.grossProfit)} | Margem bruta ${pct(m.grossMargin)} |`);
  lines.push(
    `| Resultado Operacional (EBIT) | ${fmt(m.ebit)} | Margem EBIT ${pct(m.ebitMargin)} |`,
  );
  lines.push(`| Resultado Líquido | ${fmt(m.netResult)} | Margem líquida ${pct(m.netMargin)} |`);
  lines.push(`| Caixa Disponível | ${fmt(report.cash)} | Dívida total: ${fmt(report.debt)} |`);
  lines.push(
    `| Valuation Estimado | ${fmt(report.valuation)} | Reputação ${Math.round(report.reputation)}/100 · Sócios ${report.equity}% |`,
  );
  lines.push("");

  lines.push("### Principais Destaques");
  lines.push("");
  for (const item of report.highlights) {
    lines.push(`- **${item.title}:** ${item.detail}`);
  }
  lines.push("");

  lines.push("### Pontos de Atenção e Recomendações");
  lines.push("");
  for (const item of report.recommendations) {
    lines.push(`- **${item.title}:** ${item.detail}`);
  }
  lines.push("");

  lines.push(`## DRE Mensal Detalhado — ${m.longLabel}`);
  lines.push("");
  if (prev) {
    lines.push(`| Conta Contábil | ${m.shortLabel} | AV % | ${prev.shortLabel} | Var. (AH %) |`);
    lines.push("| :--- | ---: | ---: | ---: | ---: |");
  } else {
    lines.push(`| Conta Contábil | ${m.shortLabel} | AV % |`);
    lines.push("| :--- | ---: | ---: |");
  }

  const dreRows: Array<{ label: string; value: number; prevVal: number | null; negate?: boolean }> =
    [
      { label: "Receita Bruta Operacional", value: m.revenue, prevVal: prev?.revenue ?? null },
      {
        label: "(−) Custos Variáveis (CMV / CSP)",
        value: m.variableCosts,
        prevVal: prev?.variableCosts ?? null,
        negate: true,
      },
      { label: "**(=) Lucro Bruto**", value: m.grossProfit, prevVal: prev?.grossProfit ?? null },
      {
        label: "(−) Folha de Pagamento",
        value: m.payroll,
        prevVal: prev?.payroll ?? null,
        negate: true,
      },
      {
        label: "(−) Aluguel e Filiais",
        value: m.rent,
        prevVal: prev?.rent ?? null,
        negate: true,
      },
      {
        label: "(−) Contas e Utilidades",
        value: m.utilities,
        prevVal: prev?.utilities ?? null,
        negate: true,
      },
      ...(m.overhead > 0.01 || (prev?.overhead ?? 0) > 0.01
        ? [
            {
              label: "(−) Outras Despesas Operacionais",
              value: m.overhead,
              prevVal: prev?.overhead ?? null,
              negate: true,
            },
          ]
        : []),
      {
        label: "**(=) Resultado Operacional (EBIT)**",
        value: m.ebit,
        prevVal: prev?.ebit ?? null,
      },
      {
        label: "(−) Impostos sobre Faturamento",
        value: m.taxes,
        prevVal: prev?.taxes ?? null,
        negate: true,
      },
      {
        label: "(−) Despesas Financeiras (Juros)",
        value: m.interest,
        prevVal: prev?.interest ?? null,
        negate: true,
      },
      {
        label: "**(=) Resultado Líquido do Exercício**",
        value: m.netResult,
        prevVal: prev?.netResult ?? null,
      },
    ];

  for (const row of dreRows) {
    const av = m.revenue > 0.01 ? pct(row.value / m.revenue) : "0,0%";
    const valStr = formatSignedLine(row.value, Boolean(row.negate), report.useCompact);
    if (prev) {
      const prevStr =
        row.prevVal !== null
          ? formatSignedLine(row.prevVal, Boolean(row.negate), report.useCompact)
          : "—";
      const deltaStr = formatDeltaText(computeDelta(row.value, row.prevVal));
      lines.push(`| ${row.label} | ${valStr} | ${av} | ${prevStr} | ${deltaStr} |`);
    } else {
      lines.push(`| ${row.label} | ${valStr} | ${av} |`);
    }
  }
  lines.push("");
  lines.push(
    `_Conciliação de caixa:_ Amortização de principal ${fmt(m.principal)} · Geração líquida no fechamento ${fmt(m.cashGeneration)} · Caixa final ${fmt(m.cashAfter)}.`,
  );
  lines.push("");

  const recentQuarters = report.quarters.slice(-6);
  if (recentQuarters.length > 0) {
    lines.push("## Comparativo Histórico Trimestral");
    lines.push("");
    const headerCols = [
      "Linha do DRE",
      ...recentQuarters.map((q) => (q.isComplete ? q.label : `${q.label} (${q.closedCount}/3)`)),
      "Var. QoQ",
    ];
    lines.push(`| ${headerCols.join(" | ")} |`);
    lines.push(`| :--- | ${recentQuarters.map(() => "---:").join(" | ")} | ---: |`);

    const qRows: Array<{
      label: string;
      pick: (q: QuarterDre) => number;
      negate?: boolean;
      isMargin?: boolean;
    }> = [
      { label: "Receita Bruta", pick: (q) => q.revenue },
      { label: "(−) Custos Variáveis", pick: (q) => q.variableCosts, negate: true },
      { label: "**(=) Lucro Bruto**", pick: (q) => q.grossProfit },
      { label: "(−) Despesas Operacionais (OpEx)", pick: (q) => q.opex, negate: true },
      { label: "**(=) EBIT**", pick: (q) => q.ebit },
      { label: "(−) Impostos", pick: (q) => q.taxes, negate: true },
      { label: "(−) Juros", pick: (q) => q.interest, negate: true },
      { label: "**(=) Resultado Líquido**", pick: (q) => q.netResult },
      { label: "Margem Bruta", pick: (q) => q.grossMargin, isMargin: true },
      { label: "Margem EBIT", pick: (q) => q.ebitMargin, isMargin: true },
      { label: "Margem Líquida", pick: (q) => q.netMargin, isMargin: true },
      { label: "Caixa no Encerramento", pick: (q) => q.cashAfter },
    ];

    for (const row of qRows) {
      const cells = recentQuarters.map((q) => {
        const val = row.pick(q);
        return row.isMargin
          ? pct(val)
          : formatSignedLine(val, Boolean(row.negate), report.useCompact);
      });
      const focusVal = report.focusQuarter ? row.pick(report.focusQuarter) : null;
      const prevVal = report.previousQuarter ? row.pick(report.previousQuarter) : null;
      const deltaCell =
        focusVal !== null && prevVal !== null
          ? row.isMargin
            ? formatPpDelta(focusVal, prevVal)
            : formatDeltaText(computeDelta(focusVal, prevVal))
          : "—";
      lines.push(`| ${row.label} | ${cells.join(" | ")} | ${deltaCell} |`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push(
    `_Relatório gerado no Dia ${report.day} (${report.dateLabel}) · Selic ${pct(report.selic)} a.a. + spread ${pct(report.spread)} · ${report.closedMonthsCount} meses fechados / ${report.closedQuartersCount} trimestres fechados._`,
  );

  return lines.join("\n");
}

const ALLOC_COLORS: Record<DreAllocationSegment["id"], string> = {
  variableCosts: "#b45309",
  payroll: "#1d4ed8",
  structure: "#6d28d9",
  taxes: "#b91c1c",
  interest: "#991b1b",
  netProfit: "#15803d",
};

/** Gera documento HTML5 autônomo e imprimível (A4 / PDF) em estética editorial institucional. */
export function buildExecutiveReportHtml(report: ExecutiveReportData): string {
  const e = escapeHtml;
  const fmt = (value: number) => formatCurrency(value, report.useCompact);
  const m = report.selectedMonth;
  const prev = report.previousMonth;
  const recentQuarters = report.quarters.slice(-6);

  const monthlyRows: Array<{
    label: string;
    value: number;
    prevVal: number | null;
    kind: "item" | "deduction" | "subtotal" | "total";
    negate?: boolean;
    isExpense?: boolean;
  }> = [
    {
      label: "Receita bruta operacional",
      value: m.revenue,
      prevVal: prev?.revenue ?? null,
      kind: "item",
    },
    {
      label: "(−) Custos variáveis (CMV / CSP)",
      value: m.variableCosts,
      prevVal: prev?.variableCosts ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    {
      label: "(=) Lucro bruto",
      value: m.grossProfit,
      prevVal: prev?.grossProfit ?? null,
      kind: "subtotal",
    },
    {
      label: "(−) Folha de pagamento",
      value: m.payroll,
      prevVal: prev?.payroll ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    {
      label: "(−) Aluguel e filiais",
      value: m.rent,
      prevVal: prev?.rent ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    {
      label: "(−) Contas e utilidades",
      value: m.utilities,
      prevVal: prev?.utilities ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    ...(m.overhead > 0.01 || (prev?.overhead ?? 0) > 0.01
      ? [
          {
            label: "(−) Outras despesas operacionais",
            value: m.overhead,
            prevVal: prev?.overhead ?? null,
            kind: "deduction" as const,
            negate: true,
            isExpense: true,
          },
        ]
      : []),
    {
      label: "(=) Resultado operacional (EBIT)",
      value: m.ebit,
      prevVal: prev?.ebit ?? null,
      kind: "subtotal",
    },
    {
      label: "(−) Impostos sobre faturamento",
      value: m.taxes,
      prevVal: prev?.taxes ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    {
      label: "(−) Despesas financeiras (juros)",
      value: m.interest,
      prevVal: prev?.interest ?? null,
      kind: "deduction",
      negate: true,
      isExpense: true,
    },
    {
      label: "(=) Resultado líquido do exercício",
      value: m.netResult,
      prevVal: prev?.netResult ?? null,
      kind: "total",
    },
  ];

  const deltaClass = (delta: DeltaValue | null, isExpense = false) => {
    if (!delta || delta.pct === null || Math.abs(delta.pct) < 0.001) return "tone-neutral";
    const favorable = isExpense ? delta.pct < 0 : delta.pct > 0;
    return favorable ? "tone-pos" : "tone-neg";
  };

  const monthlyTableRowsHtml = monthlyRows
    .map((row) => {
      const av = m.revenue > 0.01 ? pct(row.value / m.revenue) : "0,0%";
      const valStr = formatSignedLine(row.value, Boolean(row.negate), report.useCompact);
      const valTone =
        row.kind === "total"
          ? row.value < 0
            ? "tone-neg"
            : "tone-pos"
          : row.kind === "subtotal" && row.value < 0
            ? "tone-neg"
            : "";
      const prevCells = prev
        ? `<td class="num muted">${e(
            row.prevVal !== null
              ? formatSignedLine(row.prevVal, Boolean(row.negate), report.useCompact)
              : "—",
          )}</td><td class="num ${deltaClass(computeDelta(row.value, row.prevVal), row.isExpense)}">${e(
            formatDeltaText(computeDelta(row.value, row.prevVal)),
          )}</td>`
        : "";
      return `<tr class="row-${row.kind}">
        <td class="account">${e(row.label)}</td>
        <td class="num ${valTone}">${e(valStr)}</td>
        <td class="num muted">${e(av)}</td>
        ${prevCells}
      </tr>`;
    })
    .join("");

  const qRowsSpec: Array<{
    label: string;
    kind: "item" | "deduction" | "subtotal" | "total" | "memo";
    pick: (q: QuarterDre) => number;
    negate?: boolean;
    isExpense?: boolean;
    isMargin?: boolean;
  }> = [
    { label: "Receita bruta", kind: "item", pick: (q) => q.revenue },
    {
      label: "(−) Custos variáveis",
      kind: "deduction",
      pick: (q) => q.variableCosts,
      negate: true,
      isExpense: true,
    },
    { label: "(=) Lucro bruto", kind: "subtotal", pick: (q) => q.grossProfit },
    {
      label: "(−) Folha de pagamento",
      kind: "deduction",
      pick: (q) => q.payroll,
      negate: true,
      isExpense: true,
    },
    {
      label: "(−) Aluguel, contas e OpEx",
      kind: "deduction",
      pick: (q) => q.rent + q.utilities + q.overhead,
      negate: true,
      isExpense: true,
    },
    { label: "(=) Resultado operacional (EBIT)", kind: "subtotal", pick: (q) => q.ebit },
    {
      label: "(−) Impostos",
      kind: "deduction",
      pick: (q) => q.taxes,
      negate: true,
      isExpense: true,
    },
    {
      label: "(−) Juros",
      kind: "deduction",
      pick: (q) => q.interest,
      negate: true,
      isExpense: true,
    },
    { label: "(=) Resultado líquido", kind: "total", pick: (q) => q.netResult },
    { label: "Margem bruta", kind: "memo", pick: (q) => q.grossMargin, isMargin: true },
    { label: "Margem EBIT", kind: "memo", pick: (q) => q.ebitMargin, isMargin: true },
    { label: "Margem líquida", kind: "memo", pick: (q) => q.netMargin, isMargin: true },
    { label: "Caixa no encerramento", kind: "memo", pick: (q) => q.cashAfter },
  ];

  const quarterlySectionHtml =
    recentQuarters.length > 0
      ? `<section class="section page-break">
          <div class="section-kicker">03. Série histórica comparada</div>
          <h2>Comparativo de Trimestres Históricos</h2>
          <p class="section-note">Consolidação trimestral dos demonstrativos fechados${recentQuarters.some((q) => q.includesEstimate) ? " (incluindo projeção do mês em andamento)" : ""}. Variação QoQ calculada ${report.focusQuarter && report.previousQuarter ? `entre ${e(report.focusQuarter.label)} e ${e(report.previousQuarter.label)}` : "quando houver trimestre anterior"}.</p>
          <table>
            <thead>
              <tr>
                <th>Conta / Indicador</th>
                ${recentQuarters
                  .map(
                    (q) =>
                      `<th class="num">${e(q.label)}<span class="th-sub">${e(q.isComplete ? "3/3 meses" : `${q.closedCount}/3${q.includesEstimate ? " + proj." : ""}`)}</span></th>`,
                  )
                  .join("")}
                <th class="num">Var. QoQ</th>
              </tr>
            </thead>
            <tbody>
              ${qRowsSpec
                .map((row) => {
                  const cells = recentQuarters
                    .map((q) => {
                      const val = row.pick(q);
                      const text = row.isMargin
                        ? pct(val)
                        : formatSignedLine(val, Boolean(row.negate), report.useCompact);
                      const tone = row.kind === "total" ? (val < 0 ? "tone-neg" : "tone-pos") : "";
                      return `<td class="num ${tone}">${e(text)}</td>`;
                    })
                    .join("");
                  const curVal = report.focusQuarter ? row.pick(report.focusQuarter) : null;
                  const prevVal = report.previousQuarter ? row.pick(report.previousQuarter) : null;
                  let deltaText = "—";
                  let dClass = "tone-neutral";
                  if (curVal !== null && prevVal !== null) {
                    if (row.isMargin) {
                      deltaText = formatPpDelta(curVal, prevVal);
                      const diff = curVal - prevVal;
                      dClass =
                        Math.abs(diff) < 0.0005
                          ? "tone-neutral"
                          : diff > 0
                            ? "tone-pos"
                            : "tone-neg";
                    } else {
                      const d = computeDelta(curVal, prevVal);
                      deltaText = formatDeltaText(d);
                      dClass = deltaClass(d, row.isExpense);
                    }
                  }
                  return `<tr class="row-${row.kind}">
                    <td class="account">${e(row.label)}</td>
                    ${cells}
                    <td class="num ${dClass}">${e(deltaText)}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </section>`
      : "";

  const allocationHtml =
    report.allocation.length > 0
      ? `<div class="allocation-box">
          <div class="allocation-head">
            <span>Composição de cada R$ 1,00 de receita em ${e(m.shortLabel)}</span>
            <span class="muted">${m.netResult < 0 ? `Déficit de ${e(fmt(Math.abs(m.netResult)))}` : `Margem líquida retida: ${e(pct(m.netMargin))}`}</span>
          </div>
          <div class="alloc-bar">
            ${report.allocation
              .map(
                (seg) =>
                  `<div class="alloc-seg" style="width:${Math.max(1.5, seg.pct * 100).toFixed(2)}%;background:${ALLOC_COLORS[seg.id]}"></div>`,
              )
              .join("")}
          </div>
          <div class="alloc-legend">
            ${report.allocation
              .map(
                (seg) =>
                  `<span><i style="background:${ALLOC_COLORS[seg.id]}"></i>${e(seg.label)} <b>${e(pct(seg.pct))}</b></span>`,
              )
              .join("")}
          </div>
        </div>`
      : "";

  const highlightsHtml = report.highlights
    .map((item) => `<li><strong>${e(item.title)}.</strong> ${e(item.detail)}</li>`)
    .join("");

  const recommendationsHtml = report.recommendations
    .map((item) => `<li><strong>${e(item.title)}.</strong> ${e(item.detail)}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Relatório Executivo Financeiro — ${e(report.companyName)}</title>
  <style>
    @page { size: A4; margin: 15mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 44px;
      background: #efeae0;
      color: #1c1917;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
      font-size: 13px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .sheet {
      max-width: 920px;
      margin: 0 auto;
      background: #fbf9f5;
      border: 1px solid #d6cebe;
      padding: 40px 44px 36px;
    }
    .toolbar {
      max-width: 920px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 12px;
      color: #57534e;
    }
    .print-btn {
      appearance: none;
      border: 1px solid #292524;
      background: #1c1917;
      color: #fbf9f5;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .print-btn:hover { background: #292524; }
    .masthead {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      padding-bottom: 18px;
      border-bottom: 2px solid #1c1917;
    }
    .kicker {
      font-size: 11px;
      letter-spacing: 0.08em;
      color: #78350f;
      font-weight: 600;
      margin-bottom: 6px;
    }
    h1 {
      margin: 0;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 28px;
      font-weight: 600;
      letter-spacing: -0.02em;
      line-height: 1.15;
    }
    .meta-strip {
      margin-top: 8px;
      font-size: 12px;
      color: #57534e;
    }
    .stamp {
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: #57534e;
      white-space: nowrap;
    }
    .stamp strong {
      display: block;
      font-size: 14px;
      color: #1c1917;
      margin-bottom: 2px;
    }
    .verdict {
      margin: 22px 0 20px;
      padding: 16px 0;
      border-bottom: 1px solid #d6cebe;
    }
    .verdict-title {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 19px;
      font-weight: 600;
      margin: 0 0 8px;
      color: #1c1917;
    }
    .verdict p {
      margin: 0;
      max-width: 72ch;
      color: #292524;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border: 1px solid #d6cebe;
      margin: 18px 0 26px;
    }
    .kpi {
      padding: 13px 15px;
      border-right: 1px solid #d6cebe;
      background: #f7f4ee;
    }
    .kpi:last-child { border-right: 0; }
    .kpi small {
      display: block;
      font-size: 11px;
      color: #57534e;
      margin-bottom: 4px;
    }
    .kpi strong {
      display: block;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 16px;
      font-variant-numeric: tabular-nums;
      color: #1c1917;
    }
    .kpi span {
      display: block;
      font-size: 11px;
      color: #57534e;
      margin-top: 3px;
      font-variant-numeric: tabular-nums;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 28px;
      margin-bottom: 26px;
      padding-bottom: 20px;
      border-bottom: 1px solid #d6cebe;
    }
    .section { margin-top: 24px; }
    .section-kicker {
      font-size: 11px;
      color: #78350f;
      font-weight: 600;
      margin-bottom: 4px;
    }
    h2 {
      margin: 0 0 6px;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 18px;
      font-weight: 600;
      color: #1c1917;
    }
    h3 {
      margin: 0 0 10px;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 15px;
      font-weight: 600;
      color: #1c1917;
    }
    .section-note {
      margin: 0 0 12px;
      font-size: 12px;
      color: #57534e;
    }
    ul.brief-list {
      margin: 0;
      padding-left: 16px;
    }
    ul.brief-list li {
      margin-bottom: 8px;
      color: #292524;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    thead th {
      text-align: left;
      padding: 9px 10px;
      border-top: 1.5px solid #1c1917;
      border-bottom: 1px solid #1c1917;
      font-size: 11px;
      font-weight: 700;
      color: #292524;
      background: #f5f1e8;
    }
    thead th.num, tbody td.num {
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .th-sub {
      display: block;
      font-size: 10px;
      font-weight: 400;
      color: #57534e;
    }
    tbody td {
      padding: 7px 10px;
      border-bottom: 1px solid #e7e1d5;
    }
    tr.row-deduction td.account { padding-left: 22px; color: #57534e; }
    tr.row-subtotal td {
      font-weight: 700;
      background: #f7f4ee;
      border-top: 1px solid #c7beae;
      border-bottom: 1px solid #c7beae;
    }
    tr.row-total td {
      font-weight: 700;
      font-size: 12.5px;
      background: #efeae0;
      border-top: 1.5px solid #1c1917;
      border-bottom: 1.5px solid #1c1917;
    }
    tr.row-memo td { color: #57534e; font-size: 11.5px; }
    .muted { color: #57534e; }
    .tone-pos { color: #14532d !important; font-weight: 600; }
    .tone-neg { color: #991b1b !important; font-weight: 600; }
    .tone-neutral { color: #57534e !important; }
    .cash-memo {
      margin-top: 10px;
      font-size: 11.5px;
      color: #57534e;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
    }
    .allocation-box {
      margin-top: 16px;
      padding: 12px 14px;
      border: 1px solid #d6cebe;
      background: #f7f4ee;
    }
    .allocation-head {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      font-size: 11.5px;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .alloc-bar {
      display: flex;
      height: 10px;
      gap: 1px;
      background: #e7e1d5;
      overflow: hidden;
    }
    .alloc-seg { height: 100%; }
    .alloc-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      margin-top: 8px;
      font-size: 11px;
      color: #57534e;
    }
    .alloc-legend span { display: inline-flex; align-items: center; gap: 5px; }
    .alloc-legend i { display: inline-block; width: 8px; height: 8px; }
    .alloc-legend b {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #1c1917;
    }
    .report-footer {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px solid #d6cebe;
      display: flex;
      justify-content: space-between;
      gap: 16px;
      font-size: 11px;
      color: #57534e;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .no-print { display: none !important; }
      .sheet { border: 0; padding: 0; max-width: none; background: #ffffff; }
      .page-break { break-before: auto; page-break-inside: avoid; }
    }
    @media (max-width: 720px) {
      .sheet { padding: 22px 18px; }
      .masthead { flex-direction: column; align-items: flex-start; }
      .stamp { text-align: left; }
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .two-col { grid-template-columns: 1fr; gap: 16px; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span>Relatório Executivo Financeiro · Pronto para impressão ou exportação em PDF</span>
    <button type="button" class="print-btn" onclick="window.print()">Imprimir / Salvar PDF</button>
  </div>
  <article class="sheet">
    <header class="masthead">
      <div>
        <div class="kicker">RELATÓRIO EXECUTIVO FINANCEIRO · DRE &amp; SÉRIE TRIMESTRAL</div>
        <h1>${e(report.companyName)}</h1>
        <div class="meta-strip">
          ${e(report.sectorName)} · ${e(report.city)} · Modo ${e(report.difficulty)} · ${e(report.dateLabel)} (Dia ${report.day})
        </div>
      </div>
      <div class="stamp">
        <strong>${e(m.shortLabel)}</strong>
        <span>${report.closedMonthsCount} meses fechados · ${report.closedQuartersCount} trimestres</span>
      </div>
    </header>

    <section class="verdict">
      <div class="section-kicker">01. Síntese para o conselho</div>
      <div class="verdict-title">${e(report.headline)}</div>
      <p>${e(report.executiveSummary)}</p>
    </section>

    <section class="kpi-grid">
      <div class="kpi">
        <small>Receita bruta (${e(m.shortLabel)})</small>
        <strong>${e(fmt(m.revenue))}</strong>
        <span>${prev ? `${e(formatDeltaText(computeDelta(m.revenue, prev.revenue)))} vs. ${e(prev.shortLabel)}` : "Período base"}</span>
      </div>
      <div class="kpi">
        <small>Resultado operacional (EBIT)</small>
        <strong class="${m.ebit < 0 ? "tone-neg" : "tone-pos"}">${e(fmt(m.ebit))}</strong>
        <span>Margem EBIT ${e(pct(m.ebitMargin))}</span>
      </div>
      <div class="kpi">
        <small>Resultado líquido</small>
        <strong class="${m.netResult < 0 ? "tone-neg" : "tone-pos"}">${e(fmt(m.netResult))}</strong>
        <span>Margem líquida ${e(pct(m.netMargin))}</span>
      </div>
      <div class="kpi">
        <small>Caixa &amp; Valuation</small>
        <strong class="${report.cash < 0 ? "tone-neg" : ""}">${e(fmt(report.cash))}</strong>
        <span>Valuation ${e(fmt(report.valuation))}</span>
      </div>
    </section>

    <section class="two-col">
      <div>
        <h3>Destaques quantitativos</h3>
        <ul class="brief-list">${highlightsHtml}</ul>
      </div>
      <div>
        <h3>Pontos de atenção e recomendações</h3>
        <ul class="brief-list">${recommendationsHtml}</ul>
      </div>
    </section>

    <section class="section">
      <div class="section-kicker">02. Demonstrativo de resultados</div>
      <h2>DRE Mensal Detalhado — ${e(m.longLabel)}</h2>
      <p class="section-note">Análise vertical (AV%) sobre a receita bruta operacional${prev ? ` e análise horizontal (AH%) comparada a ${e(prev.longLabel)}` : ""}.</p>
      <table>
        <thead>
          <tr>
            <th>Conta contábil</th>
            <th class="num">${e(m.shortLabel)}</th>
            <th class="num">AV %</th>
            ${prev ? `<th class="num">${e(prev.shortLabel)}</th><th class="num">Var. (AH %)</th>` : ""}
          </tr>
        </thead>
        <tbody>${monthlyTableRowsHtml}</tbody>
      </table>
      <div class="cash-memo">
        Amortização de principal: ${e(fmt(m.principal))} · Geração líquida de caixa no fechamento: ${e(fmt(m.cashGeneration))} · Caixa final após fechamento: ${e(fmt(m.cashAfter))}
      </div>
      ${allocationHtml}
    </section>

    ${quarterlySectionHtml}

    <footer class="report-footer">
      <span>Posição de crédito: dívida total ${e(fmt(report.debt))} · Selic ${e(pct(report.selic))} a.a. + spread ${e(pct(report.spread))} · Sócios ${report.equity}%</span>
      <span>Reputação ${Math.round(report.reputation)}/100 · Dia ${report.day}</span>
    </footer>
  </article>
</body>
</html>`;
}
