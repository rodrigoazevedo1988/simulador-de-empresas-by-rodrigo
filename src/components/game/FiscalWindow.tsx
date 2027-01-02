import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Check, ReceiptText, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { branchRents } from "@/engine/branches";
import { economyFor, projectDay, rulesFor } from "@/engine/economy";
import { overheadFor, payrollFor, rentFor } from "@/engine/finance";
import {
  DEFAULT_TAX_LEVERS,
  FATOR_R_THRESHOLD,
  regimeLabel,
  SIMPLES_ANNUAL_CAP,
  simulateTaxRegimes,
  TAX_PRESETS,
  type TaxCashFlowPoint,
  type TaxHorizonMonths,
  type TaxLevers,
  type TaxRegimeId,
} from "@/engine/taxRegime";
import { DAYS_PER_MONTH } from "@/engine/time";
import {
  capacityNow,
  isOver,
  operationMultipliers,
  regionTaxMultiplierFor,
  type GameState,
} from "@/store/game";
import { Metric, WindowFrame } from "./WindowFrame";

type FiscalChartMode = "cash" | "outflow";

const COLOR_SIMPLES = "#58b88a";
const COLOR_PRESUMIDO = "#d6b26e";
const COLOR_GRID = "rgba(255, 255, 255, 0.08)";
const COLOR_ZERO = "rgba(255, 255, 255, 0.18)";
const COLOR_TICK = "#9ba0aa";

const HORIZONS: TaxHorizonMonths[] = [3, 6, 12];

function formatAxisBrl(value: number): string {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${sign}R$${(abs / 1_000_000_000).toFixed(1).replace(".", ",")}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}R$${(abs / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}R$${k >= 100 ? Math.round(k) : k.toFixed(0)}k`;
  }
  return `${sign}R$${Math.round(abs)}`;
}

function formatPct(value: number, signed = false): string {
  const prefix = signed && value > 0 ? "+" : value < 0 ? "−" : "";
  return `${prefix}${Math.abs(value).toFixed(1).replace(".", ",")}%`;
}

function formatPp(value: number): string {
  const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${prefix}${Math.abs(value).toFixed(1).replace(".", ",")} p.p.`;
}

function formatSignedIntPct(value: number): string {
  const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${prefix}${Math.abs(Math.round(value))}%`;
}

type TooltipPayloadItem = {
  payload?: TaxCashFlowPoint;
};

function FiscalTooltip({
  active,
  payload,
  mode,
  fmtMoney,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  mode: FiscalChartMode;
  fmtMoney: (value: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const cashDelta = point.presumidoEndingCash - point.simplesEndingCash;
  const taxDelta = point.presumidoTaxOutflow - point.simplesTaxOutflow;

  return (
    <div className="prof-tooltip" role="status">
      <div className="prof-tooltip-head">
        <strong>{point.fullLabel}</strong>
        {point.isQuarterEnd && <span className="prof-tooltip-note">DARF trimestral</span>}
      </div>
      {mode === "cash" ? (
        <div className="prof-tooltip-rows">
          <div>
            <span>
              <i className="fiscal-swatch fiscal-swatch-simples" aria-hidden="true" />
              Caixa · Simples Nacional
            </span>
            <b className={point.simplesEndingCash < 0 ? "negative" : "positive"}>
              {fmtMoney(point.simplesEndingCash)}
            </b>
          </div>
          <div>
            <span>
              <i className="fiscal-swatch fiscal-swatch-presumido" aria-hidden="true" />
              Caixa · Lucro Presumido
            </span>
            <b className={point.presumidoEndingCash < 0 ? "negative" : "positive"}>
              {fmtMoney(point.presumidoEndingCash)}
            </b>
          </div>
          <div className="prof-tooltip-divider">
            <span>Diferença (Presumido − Simples)</span>
            <b className={cashDelta > 0 ? "positive" : cashDelta < 0 ? "negative" : ""}>
              {cashDelta > 0 ? "+" : cashDelta < 0 ? "−" : ""}
              {fmtMoney(Math.abs(cashDelta))}
            </b>
          </div>
        </div>
      ) : (
        <div className="prof-tooltip-rows">
          <div>
            <span>
              <i className="fiscal-swatch fiscal-swatch-simples" aria-hidden="true" />
              DAS · Simples Nacional
            </span>
            <b>{fmtMoney(point.simplesTaxOutflow)}</b>
          </div>
          <div>
            <span>
              <i className="fiscal-swatch fiscal-swatch-presumido" aria-hidden="true" />
              Tributos · Lucro Presumido
            </span>
            <b>{fmtMoney(point.presumidoTaxOutflow)}</b>
          </div>
          {point.presumidoQuarterlyTax > 0 && (
            <div>
              <span>Inclui IRPJ + CSLL trimestral</span>
              <b className="negative">{fmtMoney(point.presumidoQuarterlyTax)}</b>
            </div>
          )}
          <div className="prof-tooltip-divider">
            <span>Diferença no mês</span>
            <b className={taxDelta < 0 ? "positive" : taxDelta > 0 ? "negative" : ""}>
              {taxDelta > 0 ? "+" : taxDelta < 0 ? "−" : ""}
              {fmtMoney(Math.abs(taxDelta))}
            </b>
          </div>
        </div>
      )}
    </div>
  );
}

export function FiscalWindow({ state, company }: { state: GameState; company: Company }) {
  const [levers, setLevers] = useState<TaxLevers>(DEFAULT_TAX_LEVERS);
  const [chartMode, setChartMode] = useState<FiscalChartMode>("cash");
  const [switchNote, setSwitchNote] = useState<string | null>(null);

  const multipliers = operationMultipliers(state);
  const cap = capacityNow(state);
  const regionFactor = regionTaxMultiplierFor(state);
  const branchRent = branchRents(company, state.branches, state.macro.index);
  const blocked = state.summary || isOver(state);

  const baseMonthly = useMemo(() => {
    const projectedToday = projectDay(company, state.product, state.reputation, state.day, {
      demandMultiplier: multipliers.demandMultiplier,
      costMultiplier: multipliers.costMultiplier,
      qualityBonus: multipliers.qualityBonus,
      capacity: cap,
    });
    const recent = state.history.slice(-10);
    const avgDailyRevenue =
      recent.length > 0
        ? recent.reduce((sum, item) => sum + item.revenue, 0) / recent.length
        : projectedToday.revenue;
    const avgDailyVariable =
      recent.length > 0
        ? recent.reduce((sum, item) => sum + item.variableCosts, 0) / recent.length
        : projectedToday.variableCosts;

    const monthlyRevenue = Math.max(0, Math.round(avgDailyRevenue * DAYS_PER_MONTH));
    const monthlyVariableCosts = Math.max(0, Math.round(avgDailyVariable * DAYS_PER_MONTH));
    const monthlyPayroll = payrollFor(company, state.team, state.macro.index);
    const rent = Math.round(rentFor(company) * state.macro.index + branchRent);
    const utilities = Math.round(
      economyFor(company.sector, company.realCompanyId).utilities * state.macro.index,
    );
    const baseTaxRate = rulesFor(company.difficulty).taxRate * regionFactor;
    const overhead = Math.round(
      overheadFor(company, monthlyRevenue, monthlyPayroll + rent + utilities, baseTaxRate),
    );
    const interest = state.loans.reduce(
      (sum, loan) => sum + (loan.remaining * loan.annualRate) / 12,
      0,
    );
    const principal = state.loans.reduce(
      (sum, loan) => sum + Math.min(loan.monthlyPrincipal, loan.remaining),
      0,
    );

    return {
      monthlyRevenue,
      monthlyVariableCosts,
      monthlyPayroll,
      monthlyOtherFixed: rent + utilities + overhead,
      monthlyDebtService: Math.round(interest + principal),
    };
  }, [
    company,
    state.product,
    state.reputation,
    state.day,
    state.history,
    state.team,
    state.macro.index,
    state.loans,
    multipliers.demandMultiplier,
    multipliers.costMultiplier,
    multipliers.qualityBonus,
    cap,
    branchRent,
    regionFactor,
  ]);

  const result = useMemo(
    () =>
      simulateTaxRegimes({
        sector: company.sector,
        monthlyRevenue: baseMonthly.monthlyRevenue,
        monthlyVariableCosts: baseMonthly.monthlyVariableCosts,
        monthlyPayroll: baseMonthly.monthlyPayroll,
        monthlyOtherFixed: baseMonthly.monthlyOtherFixed,
        monthlyDebtService: baseMonthly.monthlyDebtService,
        startingCash: state.cash,
        regionTaxFactor: regionFactor,
        currentRegime: state.taxRegime,
        levers,
      }),
    [company.sector, baseMonthly, state.cash, regionFactor, state.taxRegime, levers],
  );

  const useCompact = Boolean(
    company.realCompanyId ||
    Math.abs(result.simulatedAnnualRevenue) >= 1_000_000 ||
    Math.abs(result.simples.endingCash) >= 1_000_000 ||
    Math.abs(result.presumido.endingCash) >= 1_000_000,
  );

  const fmtMoney = (value: number) =>
    useCompact && Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);

  const fmtSignedMoney = (value: number) => {
    const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${prefix}${fmtMoney(Math.abs(value))}`;
  };

  const isDirty =
    levers.revenueChangePct !== 0 ||
    levers.payrollChangePct !== 0 ||
    levers.variableCostChangePct !== 0 ||
    levers.horizonMonths !== DEFAULT_TAX_LEVERS.horizonMonths;

  const activeDetail = state.taxRegime === "simples" ? result.simples : result.presumido;
  const altDetail = state.taxRegime === "simples" ? result.presumido : result.simples;
  const currentAnnualRevenue = baseMonthly.monthlyRevenue * 12;
  const canAdoptSimples = !blocked && currentAnnualRevenue <= SIMPLES_ANNUAL_CAP;

  const updateLevers = (patch: Partial<TaxLevers>) => {
    setSwitchNote(null);
    setLevers((prev) => ({ ...prev, ...patch }));
  };

  const applyPreset = (presetLevers: TaxLevers) => {
    setSwitchNote(null);
    setLevers(presetLevers);
  };

  const isPresetActive = (presetLevers: TaxLevers) =>
    presetLevers.revenueChangePct === levers.revenueChangePct &&
    presetLevers.payrollChangePct === levers.payrollChangePct &&
    presetLevers.variableCostChangePct === levers.variableCostChangePct &&
    presetLevers.horizonMonths === levers.horizonMonths;

  const handleSwitchRegime = (nextRegime: TaxRegimeId) => {
    if (blocked || state.taxRegime === nextRegime) return;
    if (nextRegime === "simples" && !canAdoptSimples) return;
    state.setTaxRegime(nextRegime);
    setSwitchNote(
      `Regime alterado para ${regimeLabel(nextRegime)}. O impacto entra no próximo fechamento mensal.`,
    );
  };

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <WindowFrame
      eyebrow="FISCAL · PLANEJAMENTO TRIBUTÁRIO"
      title="Simples Nacional vs. Lucro Presumido"
      description="Compare a carga efetiva, o peso do INSS patronal e os picos trimestrais de IRPJ/CSLL no fluxo de caixa antes de definir o regime da empresa."
    >
      <div className="computer-metrics four">
        <Metric
          label="REGIME ATIVO"
          value={regimeLabel(state.taxRegime)}
          tone={state.taxRegime === result.recommendedRegime ? "positive" : ""}
          detail={
            state.taxRegime === "simples"
              ? `${result.simples.anexoLabel} · Faixa ${result.simples.bracketIndex}`
              : `Presunção ${Math.round(result.presumido.presumedIrpjBasePct)}% IRPJ / ${Math.round(result.presumido.presumedCsllBasePct)}% CSLL`
          }
        />
        <Metric
          label="CARGA EFETIVA"
          value={formatPct(activeDetail.effectiveRatePct)}
          tone={
            activeDetail.effectiveRatePct <= altDetail.effectiveRatePct ? "positive" : "negative"
          }
          detail={`vs. ${formatPct(altDetail.effectiveRatePct)} no ${regimeLabel(altDetail.regime)}`}
        />
        <Metric
          label={`ECONOMIA (${result.horizonMonths} MESES)`}
          value={
            result.recommendedSavings > 0 ? `+${fmtMoney(result.recommendedSavings)}` : "Empate"
          }
          tone={result.recommendedSavings > 0 ? "positive" : ""}
          detail={
            result.recommendedSavings > 0
              ? `Escolhendo ${regimeLabel(result.recommendedRegime)} (${fmtMoney(result.recommendedMonthlySavings)}/mês)`
              : "Carga equivalente no cenário"
          }
        />
        <Metric
          label="MENOR CAIXA PROJETADO"
          value={fmtMoney(Math.min(result.simples.lowestCash, result.presumido.lowestCash))}
          tone={
            Math.min(result.simples.lowestCash, result.presumido.lowestCash) < 0
              ? "negative"
              : "positive"
          }
          detail={`Simples ${fmtMoney(result.simples.lowestCash)} · Presumido ${fmtMoney(result.presumido.lowestCash)}`}
        />
      </div>

      <section
        className="window-panel fiscal-sim-panel"
        aria-label="Simulador tributário de fluxo de caixa"
        data-testid="tax-regime-simulator"
      >
        <div className="fiscal-head">
          <div className="fiscal-title-block">
            <h3>
              <SlidersHorizontal size={14} aria-hidden="true" />
              Simulador de impacto no fluxo de caixa
            </h3>
            <p className="fiscal-meta">
              <span>RBT12 simulada: {fmtMoney(result.simulatedAnnualRevenue)}/ano</span>
              <span aria-hidden="true">·</span>
              <span>
                Teto Simples ({fmtMoney(SIMPLES_ANNUAL_CAP)}):{" "}
                {Math.round(result.simplesCapUsagePct)}%
              </span>
              {result.simples.fatorRApplies && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Fator R: {formatPct(result.simples.fatorRPct)} (meta{" "}
                    {Math.round(FATOR_R_THRESHOLD * 100)}%)
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="fiscal-head-actions">
            <div className="fiscal-segmented" role="group" aria-label="Horizonte da projeção">
              {HORIZONS.map((months) => (
                <button
                  key={months}
                  type="button"
                  className={levers.horizonMonths === months ? "active" : ""}
                  aria-pressed={levers.horizonMonths === months}
                  onClick={() => updateLevers({ horizonMonths: months })}
                >
                  {months} meses
                </button>
              ))}
            </div>
            <button
              type="button"
              className="whatif-reset-btn"
              disabled={!isDirty}
              onClick={() => applyPreset(DEFAULT_TAX_LEVERS)}
            >
              <RotateCcw size={12} aria-hidden="true" />
              Restaurar base
            </button>
          </div>
        </div>

        <div className="whatif-presets" role="group" aria-label="Cenários rápidos fiscais">
          {TAX_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`whatif-preset-btn ${isPresetActive(preset.levers) ? "active" : ""}`}
              aria-pressed={isPresetActive(preset.levers)}
              onClick={() => applyPreset(preset.levers)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="fiscal-sim-grid">
          <div className="fiscal-controls-col">
            <div className="whatif-slider-block">
              <div className="whatif-slider-head">
                <label htmlFor="fiscal-rev-slider">Faturamento mensal simulado</label>
                <strong
                  className={
                    !result.simples.eligible
                      ? "negative"
                      : levers.revenueChangePct > 0
                        ? "positive"
                        : ""
                  }
                >
                  {formatSignedIntPct(levers.revenueChangePct)} ·{" "}
                  {fmtMoney(result.simulatedMonthlyRevenue)}/mês
                </strong>
              </div>
              <Slider
                id="fiscal-rev-slider"
                aria-label="Variação percentual de faturamento"
                min={-40}
                max={250}
                step={5}
                value={[levers.revenueChangePct]}
                onValueChange={(values) =>
                  updateLevers({ revenueChangePct: values[0] ?? levers.revenueChangePct })
                }
              />
              <div className="whatif-slider-foot">
                <span>−40%</span>
                <span>
                  {result.simples.eligible
                    ? `Faixa ${result.simples.bracketIndex} do Simples (${Math.round(result.simplesCapUsagePct)}% do teto)`
                    : "Acima do teto de R$ 4,8M/ano — Simples inelegível"}
                </span>
                <span>+250%</span>
              </div>
            </div>

            <div className="whatif-slider-block">
              <div className="whatif-slider-head">
                <label htmlFor="fiscal-payroll-slider">Folha de pagamento mensal</label>
                <strong>
                  {formatSignedIntPct(levers.payrollChangePct)} ·{" "}
                  {fmtMoney(result.simulatedMonthlyPayroll)}/mês
                </strong>
              </div>
              <Slider
                id="fiscal-payroll-slider"
                aria-label="Variação percentual da folha salarial"
                min={-30}
                max={100}
                step={5}
                value={[levers.payrollChangePct]}
                onValueChange={(values) =>
                  updateLevers({ payrollChangePct: values[0] ?? levers.payrollChangePct })
                }
              />
              <div className="whatif-slider-foot">
                <span>−30%</span>
                <span>
                  {result.simples.fatorRApplies
                    ? `Fator R ${formatPct(result.simples.fatorRPct)} → ${result.simples.fatorRQualified ? "Anexo III" : "Anexo V"}`
                    : `INSS Patronal no Presumido: ${fmtMoney(result.presumido.monthlyPayrollTax)}/mês`}
                </span>
                <span>+100%</span>
              </div>
            </div>

            <div className="whatif-slider-block">
              <div className="whatif-slider-head">
                <label htmlFor="fiscal-var-slider">Custos variáveis e insumos (CMV)</label>
                <strong>
                  {formatSignedIntPct(levers.variableCostChangePct)} ·{" "}
                  {fmtMoney(result.simulatedMonthlyVariableCosts)}/mês
                </strong>
              </div>
              <Slider
                id="fiscal-var-slider"
                aria-label="Variação percentual de custos variáveis"
                min={-25}
                max={25}
                step={1}
                value={[levers.variableCostChangePct]}
                onValueChange={(values) =>
                  updateLevers({ variableCostChangePct: values[0] ?? levers.variableCostChangePct })
                }
              />
              <div className="whatif-slider-foot">
                <span>−25%</span>
                <span>
                  {company.sector === "tech"
                    ? "Altera a geração de caixa antes dos impostos"
                    : `ICMS líquido após créditos: ${fmtMoney(result.presumido.monthlyIssOrIcms)}/mês`}
                </span>
                <span>+25%</span>
              </div>
            </div>

            <div className="fiscal-switch-box">
              <div className="fiscal-switch-head">
                <span>Enquadramento fiscal na operação</span>
                <small>Ativo: {regimeLabel(state.taxRegime)}</small>
              </div>
              <div className="fiscal-switch-actions">
                <button
                  type="button"
                  className={`secondary-button fiscal-adopt-btn ${state.taxRegime === "simples" ? "active" : ""}`}
                  disabled={blocked || state.taxRegime === "simples" || !canAdoptSimples}
                  onClick={() => handleSwitchRegime("simples")}
                >
                  {state.taxRegime === "simples" && <Check size={13} aria-hidden="true" />}
                  {state.taxRegime === "simples"
                    ? "Simples Nacional (Ativo)"
                    : "Adotar Simples Nacional"}
                </button>
                <button
                  type="button"
                  className={`secondary-button fiscal-adopt-btn ${state.taxRegime === "presumido" ? "active" : ""}`}
                  disabled={blocked || state.taxRegime === "presumido"}
                  onClick={() => handleSwitchRegime("presumido")}
                >
                  {state.taxRegime === "presumido" && <Check size={13} aria-hidden="true" />}
                  {state.taxRegime === "presumido"
                    ? "Lucro Presumido (Ativo)"
                    : "Adotar Lucro Presumido"}
                </button>
              </div>
              <p className="whatif-apply-hint">
                {switchNote ??
                  (!canAdoptSimples
                    ? "Sua receita anual atual supera o teto de R$ 4,8M do Simples Nacional."
                    : "Os controles acima simulam cenários sem mexer no caixa. Use os botões para alterar o regime real da empresa.")}
              </p>
            </div>
          </div>

          <div className="fiscal-chart-col">
            <div className="fiscal-chart-bar">
              <div className="fiscal-chart-legend" aria-label="Legenda do gráfico fiscal">
                <span>
                  <i className="fiscal-swatch fiscal-swatch-simples" aria-hidden="true" />
                  Simples Nacional ({formatPct(result.simples.effectiveRatePct)})
                </span>
                <span>
                  <i className="fiscal-swatch fiscal-swatch-presumido" aria-hidden="true" />
                  Lucro Presumido ({formatPct(result.presumido.effectiveRatePct)})
                </span>
              </div>

              <div className="fiscal-segmented" role="group" aria-label="Visualização do gráfico">
                <button
                  type="button"
                  className={chartMode === "cash" ? "active" : ""}
                  aria-pressed={chartMode === "cash"}
                  onClick={() => setChartMode("cash")}
                >
                  Caixa acumulado
                </button>
                <button
                  type="button"
                  className={chartMode === "outflow" ? "active" : ""}
                  aria-pressed={chartMode === "outflow"}
                  onClick={() => setChartMode("outflow")}
                >
                  Tributos por mês
                </button>
              </div>
            </div>

            <div className="fiscal-chart-stage" data-testid="fiscal-cashflow-chart">
              <ResponsiveContainer width="100%" height={210}>
                {chartMode === "cash" ? (
                  <LineChart
                    data={result.cashFlow}
                    margin={{ top: 8, right: 10, left: 2, bottom: 2 }}
                  >
                    <CartesianGrid stroke={COLOR_GRID} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: COLOR_TICK, fontSize: 10 }}
                      axisLine={{ stroke: COLOR_GRID }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatAxisBrl}
                      tick={{ fill: COLOR_TICK, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <ReferenceLine y={0} stroke={COLOR_ZERO} />
                    <Tooltip content={<FiscalTooltip mode="cash" fmtMoney={fmtMoney} />} />
                    <Line
                      type="monotone"
                      dataKey="simplesEndingCash"
                      name="Simples Nacional"
                      stroke={COLOR_SIMPLES}
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: COLOR_SIMPLES, strokeWidth: 0 }}
                      activeDot={{ r: 4.5, fill: COLOR_SIMPLES, strokeWidth: 0 }}
                      isAnimationActive={!reducedMotion}
                    />
                    <Line
                      type="monotone"
                      dataKey="presumidoEndingCash"
                      name="Lucro Presumido"
                      stroke={COLOR_PRESUMIDO}
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: COLOR_PRESUMIDO, strokeWidth: 0 }}
                      activeDot={{ r: 4.5, fill: COLOR_PRESUMIDO, strokeWidth: 0 }}
                      isAnimationActive={!reducedMotion}
                    />
                  </LineChart>
                ) : (
                  <BarChart
                    data={result.cashFlow}
                    margin={{ top: 8, right: 10, left: 2, bottom: 2 }}
                    barGap={3}
                  >
                    <CartesianGrid stroke={COLOR_GRID} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: COLOR_TICK, fontSize: 10 }}
                      axisLine={{ stroke: COLOR_GRID }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatAxisBrl}
                      tick={{ fill: COLOR_TICK, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip content={<FiscalTooltip mode="outflow" fmtMoney={fmtMoney} />} />
                    <Bar
                      dataKey="simplesTaxOutflow"
                      name="Simples Nacional (DAS)"
                      fill={COLOR_SIMPLES}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={18}
                      isAnimationActive={!reducedMotion}
                    />
                    <Bar
                      dataKey="presumidoTaxOutflow"
                      name="Lucro Presumido"
                      fill={COLOR_PRESUMIDO}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={18}
                      isAnimationActive={!reducedMotion}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>

            {result.quarterlyLiquidityWarning && (
              <div className="fiscal-liquidity-note" role="note">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>{result.quarterlyLiquidityWarning}</span>
              </div>
            )}

            <div
              className={`whatif-verdict whatif-verdict-${result.verdictTone === "alerta" ? "negativo" : result.verdictTone}`}
            >
              <strong>{result.verdictTitle}:</strong> {result.verdictText}
            </div>
          </div>
        </div>
      </section>

      <section className="window-panel fiscal-matrix-panel" aria-label="Comparativo detalhado">
        <div className="panel-heading">
          <div>
            <h3>
              <ReceiptText size={14} aria-hidden="true" /> Comparativo de fluxo de caixa e carga (
              {result.horizonMonths} meses)
            </h3>
            <p>
              Valores projetados sobre receita simulada de{" "}
              {fmtMoney(result.simulatedMonthlyRevenue)}
              /mês e folha de {fmtMoney(result.simulatedMonthlyPayroll)}/mês.
            </p>
          </div>
          <span>BASE CAIXA {fmtMoney(state.cash)}</span>
        </div>

        <div className="fiscal-table-wrap">
          <table className="fiscal-table">
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Simples Nacional</th>
                <th>Lucro Presumido</th>
                <th>Diferença (Presumido − Simples)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Enquadramento</td>
                <td>
                  {result.simples.eligible
                    ? `${result.simples.anexoLabel} · Faixa ${result.simples.bracketIndex}`
                    : "Inelegível (> R$ 4,8M/ano)"}
                </td>
                <td>
                  Presunção {Math.round(result.presumido.presumedIrpjBasePct)}% IRPJ /{" "}
                  {Math.round(result.presumido.presumedCsllBasePct)}% CSLL
                </td>
                <td>{result.simples.eligible ? "Ambos elegíveis" : "Migração obrigatória"}</td>
              </tr>
              <tr>
                <td>Carga tributária efetiva</td>
                <td>{formatPct(result.simples.effectiveRatePct)}</td>
                <td>{formatPct(result.presumido.effectiveRatePct)}</td>
                <td
                  className={
                    result.effectiveRateDiffPp < 0
                      ? "positive"
                      : result.effectiveRateDiffPp > 0
                        ? "negative"
                        : ""
                  }
                >
                  {formatPp(result.effectiveRateDiffPp)}
                </td>
              </tr>
              <tr>
                <td>Saída mensal regular (meses 1 e 2)</td>
                <td>{fmtMoney(result.simples.monthlyDas)}</td>
                <td>{fmtMoney(result.presumido.regularMonthlyOutflow)}</td>
                <td
                  className={
                    result.presumido.regularMonthlyOutflow < result.simples.monthlyDas
                      ? "positive"
                      : result.presumido.regularMonthlyOutflow > result.simples.monthlyDas
                        ? "negative"
                        : ""
                  }
                >
                  {fmtSignedMoney(
                    result.presumido.regularMonthlyOutflow - result.simples.monthlyDas,
                  )}
                </td>
              </tr>
              <tr>
                <td>Saída em mês trimestral (M3, M6, M9, M12)</td>
                <td>{fmtMoney(result.simples.monthlyDas)}</td>
                <td>{fmtMoney(result.presumido.quarterEndMonthOutflow)}</td>
                <td
                  className={
                    result.presumido.quarterEndMonthOutflow < result.simples.monthlyDas
                      ? "positive"
                      : "negative"
                  }
                >
                  {fmtSignedMoney(
                    result.presumido.quarterEndMonthOutflow - result.simples.monthlyDas,
                  )}
                </td>
              </tr>
              <tr>
                <td>INSS Patronal (CPP + RAT/Terceiros)</td>
                <td>Embutido no DAS</td>
                <td>{fmtMoney(result.presumido.monthlyPayrollTax)}/mês</td>
                <td className="negative">+{fmtMoney(result.presumido.monthlyPayrollTax)}/mês</td>
              </tr>
              <tr>
                <td>Total de tributos ({result.horizonMonths} meses)</td>
                <td>{fmtMoney(result.simples.totalHorizonTaxes)}</td>
                <td>{fmtMoney(result.presumido.totalHorizonTaxes)}</td>
                <td
                  className={
                    result.presumido.totalHorizonTaxes < result.simples.totalHorizonTaxes
                      ? "positive"
                      : result.presumido.totalHorizonTaxes > result.simples.totalHorizonTaxes
                        ? "negative"
                        : ""
                  }
                >
                  {fmtSignedMoney(
                    result.presumido.totalHorizonTaxes - result.simples.totalHorizonTaxes,
                  )}
                </td>
              </tr>
              <tr className="fiscal-table-emphasis">
                <td>Caixa final projetado ({result.horizonMonths}º mês)</td>
                <td className={result.simples.endingCash < 0 ? "negative" : "positive"}>
                  {fmtMoney(result.simples.endingCash)}
                </td>
                <td className={result.presumido.endingCash < 0 ? "negative" : "positive"}>
                  {fmtMoney(result.presumido.endingCash)}
                </td>
                <td
                  className={
                    result.presumidoVsSimplesCashDelta > 0
                      ? "positive"
                      : result.presumidoVsSimplesCashDelta < 0
                        ? "negative"
                        : ""
                  }
                >
                  {fmtSignedMoney(result.presumidoVsSimplesCashDelta)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="fiscal-breakdown-grid">
          <div className="fiscal-breakdown-col">
            <div className="whatif-subhead">Composição · Simples Nacional</div>
            <div className="whatif-rows">
              {result.simples.components.map((item) => (
                <div key={item.id}>
                  <span>
                    {item.label} <em className="fiscal-cadence">· {item.cadence}</em>
                  </span>
                  <b>
                    {fmtMoney(item.monthlyEquivalent)}/mês ({formatPct(item.pctOfRevenue)})
                  </b>
                </div>
              ))}
            </div>
          </div>

          <div className="fiscal-breakdown-col">
            <div className="whatif-subhead">Composição · Lucro Presumido</div>
            <div className="whatif-rows">
              {result.presumido.components.map((item) => (
                <div key={item.id}>
                  <span>
                    {item.label} <em className="fiscal-cadence">· {item.cadence}</em>
                  </span>
                  <b>
                    {fmtMoney(item.monthlyEquivalent)}/mês ({formatPct(item.pctOfRevenue)})
                  </b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </WindowFrame>
  );
}
