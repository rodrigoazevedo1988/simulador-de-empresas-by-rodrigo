import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Minus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import {
  aggregateQuarters,
  buildDreCsv,
  computeDelta,
  dreAllocation,
  normalizeStatements,
  statementToDrePeriod,
  type DeltaValue,
  type DrePeriod,
  type QuarterDre,
} from "@/engine/dre";
import {
  buildExecutiveReportData,
  buildExecutiveReportHtml,
  buildExecutiveReportMarkdown,
  executiveReportSlug,
} from "@/engine/dreReport";
import { rulesFor } from "@/engine/economy";
import { companyValuation, debtFor } from "@/engine/finance";
import { projectedDre, type GameState } from "@/store/game";
import { percent } from "./format";

type DreTab = "monthly" | "quarterly" | "report";

type DreRowSpec = {
  id: string;
  label: string;
  kind: "item" | "deduction" | "subtotal" | "total" | "memo";
  /** Se true, aumento representa pior desempenho (custos/despesas). */
  isExpense?: boolean;
  pick: (period: {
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
  }) => number;
  /** Exibe o valor com sinal negativo na coluna (custos/deduções). */
  negateDisplay?: boolean;
  /** Oculta a linha se for zero em todos os períodos exibidos. */
  hideIfAllZero?: boolean;
};

const MONTHLY_ROWS: DreRowSpec[] = [
  { id: "revenue", label: "Receita bruta operacional", kind: "item", pick: (p) => p.revenue },
  {
    id: "variableCosts",
    label: "(−) Custos variáveis (CMV / CSP)",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.variableCosts,
  },
  { id: "grossProfit", label: "(=) Lucro bruto", kind: "subtotal", pick: (p) => p.grossProfit },
  {
    id: "payroll",
    label: "(−) Folha de pagamento",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.payroll,
  },
  {
    id: "rent",
    label: "(−) Aluguel e filiais",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.rent,
  },
  {
    id: "utilities",
    label: "(−) Contas e utilidades",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.utilities,
  },
  {
    id: "overhead",
    label: "(−) Outras despesas operacionais",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    hideIfAllZero: true,
    pick: (p) => p.overhead,
  },
  {
    id: "ebit",
    label: "(=) Resultado operacional (EBIT)",
    kind: "subtotal",
    pick: (p) => p.ebit,
  },
  {
    id: "taxes",
    label: "(−) Impostos sobre faturamento",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.taxes,
  },
  {
    id: "interest",
    label: "(−) Despesas financeiras (juros)",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.interest,
  },
  {
    id: "netResult",
    label: "(=) Resultado líquido do exercício",
    kind: "total",
    pick: (p) => p.netResult,
  },
];

const MEMO_ROWS: DreRowSpec[] = [
  {
    id: "principal",
    label: "(−) Amortização de principal de dívidas",
    kind: "memo",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.principal,
  },
  {
    id: "cashGeneration",
    label: "(=) Geração líquida de caixa no fechamento",
    kind: "memo",
    pick: (p) => p.cashGeneration,
  },
  {
    id: "cashAfter",
    label: "Caixa final após fechamento",
    kind: "memo",
    pick: (p) => p.cashAfter,
  },
];

const QUARTERLY_ROWS: DreRowSpec[] = [
  { id: "revenue", label: "Receita bruta", kind: "item", pick: (p) => p.revenue },
  {
    id: "variableCosts",
    label: "(−) Custos variáveis",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.variableCosts,
  },
  { id: "grossProfit", label: "(=) Lucro bruto", kind: "subtotal", pick: (p) => p.grossProfit },
  {
    id: "payroll",
    label: "(−) Folha de pagamento",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.payroll,
  },
  {
    id: "structure",
    label: "(−) Aluguel, contas e OpEx",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.rent + p.utilities + p.overhead,
  },
  {
    id: "ebit",
    label: "(=) Resultado operacional (EBIT)",
    kind: "subtotal",
    pick: (p) => p.ebit,
  },
  {
    id: "taxes",
    label: "(−) Impostos",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.taxes,
  },
  {
    id: "interest",
    label: "(−) Juros",
    kind: "deduction",
    isExpense: true,
    negateDisplay: true,
    pick: (p) => p.interest,
  },
  {
    id: "netResult",
    label: "(=) Resultado líquido",
    kind: "total",
    pick: (p) => p.netResult,
  },
];

function formatAmount(value: number, useCompact: boolean): string {
  if (useCompact && Math.abs(value) >= 1_000_000) return compactMoney(value);
  return money(value);
}

function formatLineAmount(value: number, negateDisplay: boolean | undefined, useCompact: boolean) {
  if (negateDisplay) {
    if (Math.abs(value) < 0.01) return formatAmount(0, useCompact);
    return `−${formatAmount(Math.abs(value), useCompact)}`;
  }
  return formatAmount(value, useCompact);
}

function DeltaReadout({
  delta,
  isExpense = false,
}: {
  delta: DeltaValue | null;
  isExpense?: boolean;
}) {
  if (!delta) {
    return (
      <span className="dre-delta dre-delta-neutral" aria-label="Sem base anterior">
        <Minus size={11} aria-hidden="true" />—
      </span>
    );
  }
  if (delta.pct === null) {
    return (
      <span className="dre-delta dre-delta-neutral">
        <Minus size={11} aria-hidden="true" />
        Novo
      </span>
    );
  }
  const pct = delta.pct;
  const flat = Math.abs(pct) < 0.001;
  const favorable = isExpense ? pct < 0 : pct > 0;
  const tone = flat ? "dre-delta-neutral" : favorable ? "dre-delta-positive" : "dre-delta-negative";
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
  const Icon = flat ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`dre-delta ${tone}`}>
      <Icon size={11} aria-hidden="true" />
      {sign}
      {Math.abs(pct * 100)
        .toFixed(1)
        .replace(".", ",")}
      %
    </span>
  );
}

export function DreModal({
  open,
  onClose,
  state,
  company,
}: {
  open: boolean;
  onClose: () => void;
  state: GameState;
  company: Company;
}) {
  const [tab, setTab] = useState<DreTab>("monthly");
  const [comparePrevious, setComparePrevious] = useState(true);
  const [includeProjectionInQuarters, setIncludeProjectionInQuarters] = useState(true);
  const [feedback, setFeedback] = useState<"csv" | "html" | "md" | "copy" | null>(null);

  const closedStatements = useMemo(
    () =>
      normalizeStatements(state.statements, {
        history: state.history,
        lastStatement: state.lastStatement,
      }),
    [state.statements, state.history, state.lastStatement],
  );

  const closedPeriods = useMemo(
    () => closedStatements.map((item) => statementToDrePeriod(item)),
    [closedStatements],
  );

  const currentProjection = useMemo(() => projectedDre(state), [state]);

  const allMonths = useMemo<DrePeriod[]>(() => {
    const list = [...closedPeriods];
    if (currentProjection && !closedPeriods.some((m) => m.month === currentProjection.month)) {
      list.push(currentProjection);
    }
    return list;
  }, [closedPeriods, currentProjection]);

  const defaultSelectedId = useMemo(() => {
    if (closedPeriods.length > 0) return closedPeriods[closedPeriods.length - 1]!.id;
    return currentProjection?.id ?? "";
  }, [closedPeriods, currentProjection]);

  const [selectedMonthId, setSelectedMonthId] = useState<string>(defaultSelectedId);

  useEffect(() => {
    if (!open) return;
    if (!allMonths.some((m) => m.id === selectedMonthId)) {
      setSelectedMonthId(defaultSelectedId);
    }
  }, [open, allMonths, selectedMonthId, defaultSelectedId]);

  const selectedIndex = Math.max(
    0,
    allMonths.findIndex((m) => m.id === selectedMonthId),
  );
  const selectedMonth = allMonths[selectedIndex] ?? allMonths[0] ?? null;
  const previousMonth = selectedIndex > 0 ? (allMonths[selectedIndex - 1] ?? null) : null;

  const quarters = useMemo<QuarterDre[]>(() => {
    const withProj = includeProjectionInQuarters || closedStatements.length === 0;
    return aggregateQuarters(closedStatements, withProj ? currentProjection : null);
  }, [closedStatements, currentProjection, includeProjectionInQuarters]);

  const [focusQuarterKey, setFocusQuarterKey] = useState<string>("");

  useEffect(() => {
    if (quarters.length === 0) return;
    if (!quarters.some((q) => q.key === focusQuarterKey)) {
      setFocusQuarterKey(quarters[quarters.length - 1]!.key);
    }
  }, [quarters, focusQuarterKey]);

  const focusQuarterIndex = Math.max(
    0,
    quarters.findIndex((q) => q.key === focusQuarterKey),
  );
  const focusQuarter = quarters[focusQuarterIndex] ?? quarters[quarters.length - 1] ?? null;
  const previousQuarter = focusQuarterIndex > 0 ? (quarters[focusQuarterIndex - 1] ?? null) : null;

  const useCompact = Boolean(
    company.realCompanyId ||
    (selectedMonth && Math.abs(selectedMonth.revenue) >= 10_000_000) ||
    quarters.some((q) => Math.abs(q.revenue) >= 10_000_000),
  );

  const allocation = useMemo(
    () => (selectedMonth ? dreAllocation(selectedMonth) : []),
    [selectedMonth],
  );

  const triggerDownload = (content: string, mime: string, filename: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const flashFeedback = (kind: "csv" | "html" | "md" | "copy") => {
    setFeedback(kind);
    window.setTimeout(() => setFeedback((cur) => (cur === kind ? null : cur)), 2400);
  };

  const executiveReport = useMemo(() => {
    if (!selectedMonth) return null;
    const debt = debtFor(state.loans);
    const valuation = companyValuation({
      company,
      history: state.history,
      today: state.today,
      loans: state.loans,
      reputation: state.reputation,
    });
    const spread = rulesFor(company.difficulty).interestSpread;
    return buildExecutiveReportData({
      company,
      day: state.day,
      cash: state.cash,
      debt,
      valuation,
      equity: state.equity,
      reputation: state.reputation,
      selic: state.macro.selic,
      spread,
      selectedMonth,
      previousMonth,
      allMonths,
      quarters,
      focusQuarter,
      previousQuarter,
    });
  }, [
    selectedMonth,
    previousMonth,
    allMonths,
    quarters,
    focusQuarter,
    previousQuarter,
    company,
    state.day,
    state.cash,
    state.loans,
    state.history,
    state.today,
    state.reputation,
    state.equity,
    state.macro.selic,
  ]);

  const handleExportCsv = () => {
    const csv = buildDreCsv(company.name, allMonths, quarters);
    const slug = executiveReportSlug(company.name);
    triggerDownload(csv, "text/csv;charset=utf-8;", `dre-${slug}-dia-${state.day}.csv`);
    flashFeedback("csv");
  };

  const handleExportReportHtml = () => {
    if (!executiveReport) return;
    const html = buildExecutiveReportHtml(executiveReport);
    const slug = executiveReportSlug(company.name);
    triggerDownload(
      html,
      "text/html;charset=utf-8;",
      `relatorio-executivo-${slug}-dia-${state.day}.html`,
    );
    flashFeedback("html");
  };

  const handleExportReportMarkdown = () => {
    if (!executiveReport) return;
    const md = buildExecutiveReportMarkdown(executiveReport);
    const slug = executiveReportSlug(company.name);
    triggerDownload(
      md,
      "text/markdown;charset=utf-8;",
      `relatorio-executivo-${slug}-dia-${state.day}.md`,
    );
    flashFeedback("md");
  };

  const handleCopyMarkdown = () => {
    if (!executiveReport || !navigator.clipboard?.writeText) return;
    const md = buildExecutiveReportMarkdown(executiveReport);
    void navigator.clipboard.writeText(md).then(() => flashFeedback("copy"));
  };

  const activeSummary = tab === "quarterly" ? focusQuarter : selectedMonth;
  const activePrevSummary = tab === "quarterly" ? previousQuarter : previousMonth;

  const visibleMonthlyRows = useMemo(() => {
    if (!selectedMonth) return MONTHLY_ROWS;
    return MONTHLY_ROWS.filter((row) => {
      if (!row.hideIfAllZero) return true;
      const cur = Math.abs(row.pick(selectedMonth));
      const prev = previousMonth ? Math.abs(row.pick(previousMonth)) : 0;
      return cur > 0.01 || prev > 0.01;
    });
  }, [selectedMonth, previousMonth]);

  const maxQuarterMagnitude = useMemo(() => {
    return Math.max(
      1,
      ...quarters.flatMap((q) => [Math.abs(q.revenue), Math.abs(q.ebit), Math.abs(q.netResult)]),
    );
  }, [quarters]);

  const jumpToQuarterMonth = (quarter: QuarterDre) => {
    const latestMonth = quarter.months[quarter.months.length - 1];
    if (!latestMonth) return;
    const match = allMonths.find((m) => m.month === latestMonth);
    if (match) {
      setSelectedMonthId(match.id);
      setTab("monthly");
    }
  };

  const closedQuarterCount = quarters.filter((q) => q.isComplete).length;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="dre-dialog">
        <div className="dre-shell">
          <header className="dre-header">
            <div className="dre-header-copy">
              <div className="dre-kicker">
                <span>Finanças</span>
                <span aria-hidden="true">·</span>
                <span>Demonstrativo de Resultados (DRE)</span>
              </div>
              <DialogTitle className="dre-title">DRE — {company.name}</DialogTitle>
              <DialogDescription className="dre-subtitle">
                {closedPeriods.length === 0
                  ? `Dia ${state.day} · 1º fechamento mensal no dia 30 (exibindo projeção ao vivo)`
                  : `${closedPeriods.length} ${closedPeriods.length === 1 ? "mês fechado" : "meses fechados"} · ${closedQuarterCount} ${closedQuarterCount === 1 ? "trimestre fechado" : "trimestres fechados"} · Dia ${state.day}`}
              </DialogDescription>
            </div>
            <div className="dre-tabs" role="tablist" aria-label="Modo de visualização do DRE">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "monthly"}
                className={`dre-tab-btn ${tab === "monthly" ? "active" : ""}`}
                onClick={() => setTab("monthly")}
              >
                Detalhamento mensal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "quarterly"}
                className={`dre-tab-btn ${tab === "quarterly" ? "active" : ""}`}
                onClick={() => setTab("quarterly")}
              >
                Comparativo trimestral
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "report"}
                className={`dre-tab-btn ${tab === "report" ? "active" : ""}`}
                onClick={() => setTab("report")}
              >
                Relatório executivo
              </button>
            </div>
          </header>

          {activeSummary && tab !== "report" && (
            <section className="dre-kpi-strip" aria-label="Indicadores do período selecionado">
              <div className="dre-kpi-cell">
                <span className="dre-kpi-label">Receita bruta</span>
                <strong className="dre-kpi-value" title={money(activeSummary.revenue)}>
                  {formatAmount(activeSummary.revenue, useCompact)}
                </strong>
                <div className="dre-kpi-foot">
                  <DeltaReadout
                    delta={computeDelta(
                      activeSummary.revenue,
                      activePrevSummary ? activePrevSummary.revenue : null,
                    )}
                  />
                  <span>
                    {activePrevSummary
                      ? tab === "monthly"
                        ? "vs. mês anterior"
                        : `vs. ${previousQuarter?.label ?? "anterior"}`
                      : "Base inicial"}
                  </span>
                </div>
              </div>
              <div className="dre-kpi-cell">
                <span className="dre-kpi-label">Lucro bruto</span>
                <strong
                  className={`dre-kpi-value ${activeSummary.grossProfit < 0 ? "negative" : ""}`}
                  title={money(activeSummary.grossProfit)}
                >
                  {formatAmount(activeSummary.grossProfit, useCompact)}
                </strong>
                <div className="dre-kpi-foot">
                  <span>Margem bruta {percent(activeSummary.grossMargin)}</span>
                </div>
              </div>
              <div className="dre-kpi-cell">
                <span className="dre-kpi-label">Resultado operacional (EBIT)</span>
                <strong
                  className={`dre-kpi-value ${activeSummary.ebit < 0 ? "negative" : "positive"}`}
                  title={money(activeSummary.ebit)}
                >
                  {formatAmount(activeSummary.ebit, useCompact)}
                </strong>
                <div className="dre-kpi-foot">
                  <span>Margem EBIT {percent(activeSummary.ebitMargin)}</span>
                </div>
              </div>
              <div className="dre-kpi-cell">
                <span className="dre-kpi-label">Resultado líquido</span>
                <strong
                  className={`dre-kpi-value ${activeSummary.netResult < 0 ? "negative" : "positive"}`}
                  title={money(activeSummary.netResult)}
                >
                  {formatAmount(activeSummary.netResult, useCompact)}
                </strong>
                <div className="dre-kpi-foot">
                  <span
                    className={`dre-status-label ${activeSummary.netResult < 0 ? "negative" : "positive"}`}
                  >
                    {activeSummary.netResult < 0 ? (
                      <TrendingDown size={12} aria-hidden="true" />
                    ) : (
                      <TrendingUp size={12} aria-hidden="true" />
                    )}
                    {activeSummary.netResult < 0 ? "Prejuízo" : "Lucro"} ·{" "}
                    {percent(activeSummary.netMargin)}
                  </span>
                </div>
              </div>
            </section>
          )}

          <div className="dre-body">
            {tab === "monthly" && selectedMonth && (
              <div className="dre-view" role="tabpanel" aria-label="Detalhamento mensal do DRE">
                <div className="dre-toolbar">
                  <div className="dre-period-strip" role="group" aria-label="Selecionar mês">
                    {allMonths.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={item.id === selectedMonth.id}
                        className={`dre-period-btn ${item.id === selectedMonth.id ? "active" : ""}`}
                        onClick={() => setSelectedMonthId(item.id)}
                      >
                        {item.shortLabel}
                      </button>
                    ))}
                  </div>
                  <div className="dre-toolbar-right">
                    <span className="dre-meta-line">
                      {selectedMonth.longLabel}
                      <span aria-hidden="true"> · </span>
                      {selectedMonth.quarterLabel}
                      {selectedMonth.isEstimate && selectedMonth.daysElapsed
                        ? ` · Dia ${selectedMonth.daysElapsed}/30`
                        : " · Fechado"}
                    </span>
                    {previousMonth && (
                      <button
                        type="button"
                        aria-pressed={comparePrevious}
                        className={`dre-toggle-btn ${comparePrevious ? "active" : ""}`}
                        onClick={() => setComparePrevious((v) => !v)}
                      >
                        Comparar com {previousMonth.shortLabel}
                      </button>
                    )}
                  </div>
                </div>

                <div className="dre-table-wrap">
                  <table className="dre-table">
                    <thead>
                      <tr>
                        <th scope="col" className="col-account">
                          Conta contábil
                        </th>
                        <th scope="col" className="col-num">
                          {selectedMonth.shortLabel}
                        </th>
                        <th scope="col" className="col-pct">
                          AV %
                        </th>
                        {comparePrevious && previousMonth && (
                          <>
                            <th scope="col" className="col-num">
                              {previousMonth.shortLabel}
                            </th>
                            <th scope="col" className="col-delta">
                              Var. (AH %)
                            </th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleMonthlyRows.map((row) => {
                        const value = row.pick(selectedMonth);
                        const av = selectedMonth.revenue > 0.01 ? value / selectedMonth.revenue : 0;
                        const prevValue = previousMonth ? row.pick(previousMonth) : null;
                        const delta = computeDelta(value, prevValue);
                        const toneClass =
                          row.kind === "total" || row.kind === "subtotal"
                            ? value < 0
                              ? "negative"
                              : row.kind === "total"
                                ? "positive"
                                : ""
                            : row.negateDisplay && value > 0
                              ? "dre-val-muted-neg"
                              : "";
                        return (
                          <tr key={row.id} className={`dre-row-${row.kind}`}>
                            <td className="col-account">{row.label}</td>
                            <td className={`col-num ${toneClass}`} title={money(value)}>
                              {formatLineAmount(value, row.negateDisplay, useCompact)}
                            </td>
                            <td className="col-pct">
                              {row.id === "revenue" ? "100,0%" : percent(av)}
                            </td>
                            {comparePrevious && previousMonth && (
                              <>
                                <td
                                  className="col-num dre-val-prev"
                                  title={prevValue !== null ? money(prevValue) : undefined}
                                >
                                  {prevValue !== null
                                    ? formatLineAmount(prevValue, row.negateDisplay, useCompact)
                                    : "—"}
                                </td>
                                <td className="col-delta">
                                  <DeltaReadout delta={delta} isExpense={Boolean(row.isExpense)} />
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                      <tr className="dre-section-divider">
                        <td colSpan={comparePrevious && previousMonth ? 5 : 3}>
                          Conciliação de caixa no fechamento
                        </td>
                      </tr>
                      {MEMO_ROWS.map((row) => {
                        const value = row.pick(selectedMonth);
                        const prevValue = previousMonth ? row.pick(previousMonth) : null;
                        const delta = computeDelta(value, prevValue);
                        const toneClass =
                          row.id === "cashAfter" || row.id === "cashGeneration"
                            ? value < 0
                              ? "negative"
                              : "positive"
                            : "";
                        return (
                          <tr key={row.id} className="dre-row-memo">
                            <td className="col-account">{row.label}</td>
                            <td className={`col-num ${toneClass}`} title={money(value)}>
                              {formatLineAmount(value, row.negateDisplay, useCompact)}
                            </td>
                            <td className="col-pct">—</td>
                            {comparePrevious && previousMonth && (
                              <>
                                <td
                                  className="col-num dre-val-prev"
                                  title={prevValue !== null ? money(prevValue) : undefined}
                                >
                                  {prevValue !== null
                                    ? formatLineAmount(prevValue, row.negateDisplay, useCompact)
                                    : "—"}
                                </td>
                                <td className="col-delta">
                                  <DeltaReadout delta={delta} isExpense={Boolean(row.isExpense)} />
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {allocation.length > 0 && (
                  <section className="dre-allocation" aria-label="Composição da receita">
                    <div className="dre-allocation-head">
                      <span>Destino da receita no período</span>
                      <span className="dre-meta-line">
                        {selectedMonth.netResult < 0
                          ? `Déficit de ${formatAmount(Math.abs(selectedMonth.netResult), useCompact)} coberto pelo caixa`
                          : `Margem líquida retida: ${percent(selectedMonth.netMargin)}`}
                      </span>
                    </div>
                    <div
                      className="dre-allocation-bar"
                      role="img"
                      aria-label="Barra de composição de custos e lucro"
                    >
                      {allocation.map((seg) => (
                        <div
                          key={seg.id}
                          className={`dre-alloc-seg dre-alloc-${seg.id}`}
                          style={{ width: `${Math.max(1.5, seg.pct * 100)}%` }}
                          title={`${seg.label}: ${money(seg.amount)} (${percent(seg.pct)})`}
                        />
                      ))}
                    </div>
                    <div className="dre-allocation-legend">
                      {allocation.map((seg) => (
                        <span key={seg.id} className="dre-alloc-legend-item">
                          <i
                            className={`dre-alloc-swatch dre-alloc-${seg.id}`}
                            aria-hidden="true"
                          />
                          <span>{seg.label}</span>
                          <b>{percent(seg.pct)}</b>
                        </span>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {tab === "quarterly" && (
              <div
                className="dre-view"
                role="tabpanel"
                aria-label="Comparativo trimestral histórico"
              >
                <div className="dre-toolbar">
                  <div
                    className="dre-period-strip"
                    role="group"
                    aria-label="Trimestre de referência para variação"
                  >
                    {quarters.map((q) => (
                      <button
                        key={q.key}
                        type="button"
                        aria-pressed={q.key === focusQuarter?.key}
                        className={`dre-period-btn ${q.key === focusQuarter?.key ? "active" : ""}`}
                        onClick={() => setFocusQuarterKey(q.key)}
                      >
                        {q.label}
                        {!q.isComplete && <small> · {q.closedCount}/3</small>}
                      </button>
                    ))}
                  </div>
                  <div className="dre-toolbar-right">
                    {closedStatements.length > 0 && currentProjection && (
                      <button
                        type="button"
                        aria-pressed={includeProjectionInQuarters}
                        className={`dre-toggle-btn ${includeProjectionInQuarters ? "active" : ""}`}
                        onClick={() => setIncludeProjectionInQuarters((v) => !v)}
                      >
                        Incluir mês em andamento
                      </button>
                    )}
                  </div>
                </div>

                {closedStatements.length === 0 && (
                  <div className="dre-early-note">
                    <FileSpreadsheet size={16} aria-hidden="true" />
                    <div>
                      <strong>Comparativo trimestral em formação.</strong>
                      <span>
                        Cada fechamento mensal (dias 30, 60, 90...) consolida o trimestre
                        automaticamente. Abaixo você já acompanha a projeção do{" "}
                        {quarters[0]?.label ?? "T1 2026"}.
                      </span>
                    </div>
                  </div>
                )}

                {quarters.length > 0 && (
                  <section className="dre-quarter-chart" aria-label="Evolução trimestral">
                    <div className="dre-allocation-head">
                      <span>Evolução por trimestre</span>
                      <div className="dre-chart-legend">
                        <span>
                          <i className="dre-bar-swatch rev" aria-hidden="true" />
                          Receita
                        </span>
                        <span>
                          <i className="dre-bar-swatch ebit" aria-hidden="true" />
                          EBIT
                        </span>
                        <span>
                          <i className="dre-bar-swatch net" aria-hidden="true" />
                          Lucro líquido
                        </span>
                      </div>
                    </div>
                    <div className="dre-quarter-bars">
                      {quarters.slice(-6).map((q) => {
                        const revH = Math.max(6, (Math.abs(q.revenue) / maxQuarterMagnitude) * 100);
                        const ebitH = Math.max(6, (Math.abs(q.ebit) / maxQuarterMagnitude) * 100);
                        const netH = Math.max(
                          6,
                          (Math.abs(q.netResult) / maxQuarterMagnitude) * 100,
                        );
                        const isFocused = q.key === focusQuarter?.key;
                        return (
                          <button
                            key={q.key}
                            type="button"
                            className={`dre-qbar-group ${isFocused ? "focused" : ""}`}
                            onClick={() => setFocusQuarterKey(q.key)}
                            title={`${q.label}: Receita ${money(q.revenue)} · Lucro líquido ${money(q.netResult)}`}
                          >
                            <div className="dre-qbar-columns">
                              <span className="dre-qbar rev" style={{ height: `${revH}%` }} />
                              <span
                                className={`dre-qbar ebit ${q.ebit < 0 ? "neg" : ""}`}
                                style={{ height: `${ebitH}%` }}
                              />
                              <span
                                className={`dre-qbar net ${q.netResult < 0 ? "neg" : ""}`}
                                style={{ height: `${netH}%` }}
                              />
                            </div>
                            <strong>{q.label}</strong>
                            <small className={q.netResult < 0 ? "negative" : "positive"}>
                              {formatAmount(q.netResult, true)}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <div className="dre-table-wrap">
                  <table className="dre-table dre-table-quarterly">
                    <thead>
                      <tr>
                        <th scope="col" className="col-account">
                          Demonstrativo trimestral
                        </th>
                        {quarters.slice(-6).map((q) => (
                          <th
                            key={q.key}
                            scope="col"
                            className={`col-num ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                          >
                            <button
                              type="button"
                              className="dre-th-jump"
                              onClick={() => jumpToQuarterMonth(q)}
                              title={`Abrir detalhamento mensal de ${q.label}`}
                            >
                              <span>{q.label}</span>
                              <small>
                                {q.isComplete
                                  ? "3/3 meses"
                                  : q.includesEstimate
                                    ? `${q.closedCount}/3 + proj.`
                                    : `${q.closedCount}/3 meses`}
                              </small>
                            </button>
                          </th>
                        ))}
                        <th scope="col" className="col-delta">
                          <span>Var. QoQ</span>
                          <small className="dre-th-sub">
                            {focusQuarter && previousQuarter
                              ? `${focusQuarter.label} vs ${previousQuarter.label}`
                              : "Sem anterior"}
                          </small>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {QUARTERLY_ROWS.map((row) => {
                        const curVal = focusQuarter ? row.pick(focusQuarter) : 0;
                        const prevVal = previousQuarter ? row.pick(previousQuarter) : null;
                        const delta = focusQuarter ? computeDelta(curVal, prevVal) : null;
                        return (
                          <tr key={row.id} className={`dre-row-${row.kind}`}>
                            <td className="col-account">{row.label}</td>
                            {quarters.slice(-6).map((q) => {
                              const value = row.pick(q);
                              const toneClass =
                                row.kind === "total" || row.kind === "subtotal"
                                  ? value < 0
                                    ? "negative"
                                    : row.kind === "total"
                                      ? "positive"
                                      : ""
                                  : row.negateDisplay && value > 0
                                    ? "dre-val-muted-neg"
                                    : "";
                              return (
                                <td
                                  key={q.key}
                                  className={`col-num ${toneClass} ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                                  title={money(value)}
                                >
                                  {formatLineAmount(value, row.negateDisplay, useCompact)}
                                </td>
                              );
                            })}
                            <td className="col-delta">
                              <DeltaReadout delta={delta} isExpense={Boolean(row.isExpense)} />
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="dre-section-divider">
                        <td colSpan={quarters.slice(-6).length + 2}>Margens e posição de caixa</td>
                      </tr>
                      <tr className="dre-row-memo">
                        <td className="col-account">Margem bruta</td>
                        {quarters.slice(-6).map((q) => (
                          <td
                            key={q.key}
                            className={`col-num ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                          >
                            {percent(q.grossMargin)}
                          </td>
                        ))}
                        <td className="col-delta">
                          {focusQuarter && previousQuarter ? (
                            <MarginPointsDelta
                              current={focusQuarter.grossMargin}
                              previous={previousQuarter.grossMargin}
                            />
                          ) : (
                            <span className="dre-delta dre-delta-neutral">—</span>
                          )}
                        </td>
                      </tr>
                      <tr className="dre-row-memo">
                        <td className="col-account">Margem operacional (EBIT)</td>
                        {quarters.slice(-6).map((q) => (
                          <td
                            key={q.key}
                            className={`col-num ${q.ebitMargin < 0 ? "negative" : ""} ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                          >
                            {percent(q.ebitMargin)}
                          </td>
                        ))}
                        <td className="col-delta">
                          {focusQuarter && previousQuarter ? (
                            <MarginPointsDelta
                              current={focusQuarter.ebitMargin}
                              previous={previousQuarter.ebitMargin}
                            />
                          ) : (
                            <span className="dre-delta dre-delta-neutral">—</span>
                          )}
                        </td>
                      </tr>
                      <tr className="dre-row-memo">
                        <td className="col-account">Margem líquida</td>
                        {quarters.slice(-6).map((q) => (
                          <td
                            key={q.key}
                            className={`col-num ${q.netMargin < 0 ? "negative" : "positive"} ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                          >
                            {percent(q.netMargin)}
                          </td>
                        ))}
                        <td className="col-delta">
                          {focusQuarter && previousQuarter ? (
                            <MarginPointsDelta
                              current={focusQuarter.netMargin}
                              previous={previousQuarter.netMargin}
                            />
                          ) : (
                            <span className="dre-delta dre-delta-neutral">—</span>
                          )}
                        </td>
                      </tr>
                      <tr className="dre-row-memo">
                        <td className="col-account">Caixa no encerramento</td>
                        {quarters.slice(-6).map((q) => (
                          <td
                            key={q.key}
                            className={`col-num ${q.cashAfter < 0 ? "negative" : "positive"} ${q.key === focusQuarter?.key ? "col-focused" : ""}`}
                            title={money(q.cashAfter)}
                          >
                            {formatAmount(q.cashAfter, useCompact)}
                          </td>
                        ))}
                        <td className="col-delta">
                          <DeltaReadout
                            delta={
                              focusQuarter
                                ? computeDelta(
                                    focusQuarter.cashAfter,
                                    previousQuarter ? previousQuarter.cashAfter : null,
                                  )
                                : null
                            }
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "report" && executiveReport && (
              <div className="dre-view" role="tabpanel" aria-label="Prévia do relatório executivo">
                <div className="dre-toolbar">
                  <span className="dre-meta-line">
                    Prévia do dossiê para conselho · Referência{" "}
                    {executiveReport.selectedMonth.longLabel}
                    {executiveReport.quarters.length > 0
                      ? ` · ${executiveReport.quarters.length} ${executiveReport.quarters.length === 1 ? "trimestre" : "trimestres"}`
                      : ""}
                  </span>
                  <div className="dre-toolbar-right">
                    <button type="button" className="secondary-button" onClick={handleCopyMarkdown}>
                      {feedback === "copy" ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Copy size={14} aria-hidden="true" />
                      )}
                      {feedback === "copy" ? "Resumo copiado" : "Copiar resumo"}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleExportReportMarkdown}
                    >
                      {feedback === "md" ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <FileText size={14} aria-hidden="true" />
                      )}
                      {feedback === "md" ? "Markdown baixado" : "Baixar Markdown"}
                    </button>
                    <button
                      type="button"
                      className="dre-primary-btn"
                      onClick={handleExportReportHtml}
                    >
                      {feedback === "html" ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Download size={14} aria-hidden="true" />
                      )}
                      {feedback === "html" ? "Relatório baixado" : "Exportar HTML / PDF"}
                    </button>
                  </div>
                </div>

                <article className="dre-report-sheet" aria-label="Relatório executivo formatado">
                  <header className="dre-report-masthead">
                    <div>
                      <span className="dre-report-kicker">
                        Relatório executivo financeiro · DRE e série trimestral
                      </span>
                      <h3 className="dre-report-company">{executiveReport.companyName}</h3>
                      <p className="dre-report-meta">
                        {executiveReport.sectorName} · {executiveReport.city} · Modo{" "}
                        {executiveReport.difficulty} · {executiveReport.dateLabel} (Dia{" "}
                        {executiveReport.day})
                      </p>
                    </div>
                    <div className="dre-report-stamp">
                      <strong>{executiveReport.selectedMonth.shortLabel}</strong>
                      <span>
                        {executiveReport.closedMonthsCount} meses ·{" "}
                        {executiveReport.closedQuartersCount} trimestres
                      </span>
                    </div>
                  </header>

                  <section className="dre-report-verdict">
                    <span className="dre-report-section-index">01. Síntese para o conselho</span>
                    <h4>{executiveReport.headline}</h4>
                    <p>{executiveReport.executiveSummary}</p>
                  </section>

                  <section className="dre-report-kpis">
                    <div>
                      <small>Receita ({executiveReport.selectedMonth.shortLabel})</small>
                      <strong>
                        {formatAmount(executiveReport.selectedMonth.revenue, useCompact)}
                      </strong>
                      <span>Margem bruta {percent(executiveReport.selectedMonth.grossMargin)}</span>
                    </div>
                    <div>
                      <small>Resultado operacional (EBIT)</small>
                      <strong
                        className={executiveReport.selectedMonth.ebit < 0 ? "rep-neg" : "rep-pos"}
                      >
                        {formatAmount(executiveReport.selectedMonth.ebit, useCompact)}
                      </strong>
                      <span>Margem EBIT {percent(executiveReport.selectedMonth.ebitMargin)}</span>
                    </div>
                    <div>
                      <small>Resultado líquido</small>
                      <strong
                        className={
                          executiveReport.selectedMonth.netResult < 0 ? "rep-neg" : "rep-pos"
                        }
                      >
                        {formatAmount(executiveReport.selectedMonth.netResult, useCompact)}
                      </strong>
                      <span>Margem líquida {percent(executiveReport.selectedMonth.netMargin)}</span>
                    </div>
                    <div>
                      <small>Caixa &amp; Valuation</small>
                      <strong className={executiveReport.cash < 0 ? "rep-neg" : ""}>
                        {formatAmount(executiveReport.cash, useCompact)}
                      </strong>
                      <span>Valuation {formatAmount(executiveReport.valuation, useCompact)}</span>
                    </div>
                  </section>

                  <section className="dre-report-columns">
                    <div>
                      <h5>Destaques quantitativos</h5>
                      <ul>
                        {executiveReport.highlights.map((item) => (
                          <li key={item.title}>
                            <strong>{item.title}.</strong> {item.detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h5>Pontos de atenção e recomendações</h5>
                      <ul>
                        {executiveReport.recommendations.map((item) => (
                          <li key={item.title}>
                            <strong>{item.title}.</strong> {item.detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </section>

                  <section className="dre-report-tables-preview">
                    <span className="dre-report-section-index">
                      02. Demonstrativos incluídos na exportação
                    </span>
                    <div className="dre-report-included">
                      <div>
                        <strong>DRE Mensal ({executiveReport.selectedMonth.longLabel})</strong>
                        <span>
                          Receita, CMV, Lucro Bruto, OpEx detalhado, EBIT, Impostos, Juros,
                          Resultado Líquido, AV%
                          {executiveReport.previousMonth
                            ? ` e AH% vs. ${executiveReport.previousMonth.shortLabel}`
                            : ""}
                          .
                        </span>
                      </div>
                      <div>
                        <strong>
                          Comparativo Trimestral ({executiveReport.quarters.slice(-6).length}{" "}
                          {executiveReport.quarters.slice(-6).length === 1
                            ? "trimestre"
                            : "trimestres"}
                          )
                        </strong>
                        <span>
                          Série histórica de{" "}
                          {executiveReport.quarters
                            .slice(-6)
                            .map((q) => q.label)
                            .join(" · ")}{" "}
                          com variação QoQ, margens e caixa no encerramento.
                        </span>
                      </div>
                    </div>
                  </section>

                  <footer className="dre-report-sheet-footer">
                    <span>
                      Dívida total {formatAmount(executiveReport.debt, useCompact)} · Selic{" "}
                      {percent(executiveReport.selic)} a.a. + spread{" "}
                      {percent(executiveReport.spread)} · Sócios {executiveReport.equity}%
                    </span>
                    <span>Reputação {Math.round(executiveReport.reputation)}/100</span>
                  </footer>
                </article>
              </div>
            )}
          </div>

          <footer className="dre-footer">
            <span className="dre-footer-note">
              {tab === "report"
                ? "O arquivo HTML exportado abre pronto para impressão em A4 ou salvamento em PDF."
                : "Valores reconciliados com o fechamento mensal do motor financeiro · Clique em um trimestre na tabela para abrir seu mês."}
            </span>
            <div className="dre-footer-actions">
              <button type="button" className="secondary-button" onClick={handleExportCsv}>
                {feedback === "csv" ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <FileSpreadsheet size={14} aria-hidden="true" />
                )}
                {feedback === "csv" ? "CSV exportado" : "Exportar CSV"}
              </button>
              <button
                type="button"
                className="dre-primary-btn"
                onClick={handleExportReportHtml}
                disabled={!executiveReport}
              >
                {feedback === "html" ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Download size={14} aria-hidden="true" />
                )}
                {feedback === "html" ? "Relatório baixado" : "Exportar relatório"}
              </button>
              <button type="button" className="secondary-button" onClick={onClose}>
                Fechar
              </button>
            </div>
          </footer>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MarginPointsDelta({ current, previous }: { current: number; previous: number }) {
  const diffPp = (current - previous) * 100;
  const flat = Math.abs(diffPp) < 0.05;
  const tone = flat
    ? "dre-delta-neutral"
    : diffPp > 0
      ? "dre-delta-positive"
      : "dre-delta-negative";
  const sign = diffPp > 0 ? "+" : diffPp < 0 ? "−" : "";
  return (
    <span className={`dre-delta ${tone}`}>
      {sign}
      {Math.abs(diffPp).toFixed(1).replace(".", ",")} p.p.
    </span>
  );
}
