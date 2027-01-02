import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FileSpreadsheet } from "lucide-react";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import {
  buildProfitabilitySeries,
  normalizeStatements,
  profitabilitySummary,
  type ProfitabilityGranularity,
  type ProfitabilityPoint,
} from "@/engine/dre";
import { projectedDre, type GameState } from "@/store/game";

const COLOR_EBITDA_POS = "#d6b26e";
const COLOR_EBITDA_NEG = "#d95f52";
const COLOR_MARGIN = "#58b88a";
const COLOR_GRID = "rgba(255, 255, 255, 0.08)";
const COLOR_ZERO = "rgba(255, 255, 255, 0.18)";
const COLOR_TICK = "#9ba0aa";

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
    const text = k >= 100 ? Math.round(k).toString() : k.toFixed(0);
    return `${sign}R$${text}k`;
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

type TooltipPayloadItem = {
  payload?: ProfitabilityPoint;
};

function ProfitabilityTooltip({
  active,
  payload,
  formatMoney,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  formatMoney: (value: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="prof-tooltip" role="status">
      <div className="prof-tooltip-head">
        <strong>{point.fullLabel}</strong>
        {point.isEstimate && <span className="prof-tooltip-note">Projeção</span>}
      </div>
      <div className="prof-tooltip-rows">
        <div>
          <span>
            <i className="prof-swatch prof-swatch-ebitda" aria-hidden="true" />
            EBITDA
          </span>
          <b className={point.ebitda < 0 ? "negative" : "positive"}>
            {formatMoney(point.ebitda)} ({formatPct(point.ebitdaMarginPct)})
          </b>
        </div>
        <div>
          <span>
            <i className="prof-swatch prof-swatch-margin" aria-hidden="true" />
            Margem líquida
          </span>
          <b className={point.netMarginPct < 0 ? "negative" : "positive"}>
            {formatPct(point.netMarginPct)}
          </b>
        </div>
        <div>
          <span>Resultado líquido</span>
          <b className={point.netResult < 0 ? "negative" : "positive"}>
            {formatMoney(point.netResult)}
          </b>
        </div>
        <div className="prof-tooltip-divider">
          <span>Receita bruta</span>
          <b>{formatMoney(point.revenue)}</b>
        </div>
      </div>
    </div>
  );
}

export function ProfitabilityMiniChart({
  state,
  company,
  onOpenDre,
}: {
  state: GameState;
  company: Company;
  onOpenDre?: () => void;
}) {
  const [granularity, setGranularity] = useState<ProfitabilityGranularity>("monthly");
  const [showEbitda, setShowEbitda] = useState(true);
  const [showMargin, setShowMargin] = useState(true);

  const closedStatements = useMemo(
    () =>
      normalizeStatements(state.statements, {
        history: state.history,
        lastStatement: state.lastStatement,
      }),
    [state.statements, state.history, state.lastStatement],
  );

  const currentProjection = useMemo(() => projectedDre(state), [state]);

  const series = useMemo(
    () => buildProfitabilitySeries(closedStatements, currentProjection, granularity, 6),
    [closedStatements, currentProjection, granularity],
  );

  const summary = useMemo(() => profitabilitySummary(series), [series]);
  const latest = summary.latest;

  const useCompact = useMemo(() => {
    if (company.realCompanyId) return true;
    return series.some((item) => Math.abs(item.ebitda) >= 1_000_000 || item.revenue >= 1_000_000);
  }, [company.realCompanyId, series]);

  const formatMoney = (value: number) =>
    useCompact && Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const toggleEbitda = () => {
    if (showEbitda && !showMargin) {
      setShowMargin(true);
      return;
    }
    setShowEbitda((prev) => !prev);
  };

  const toggleMargin = () => {
    if (showMargin && !showEbitda) {
      setShowEbitda(true);
      return;
    }
    setShowMargin((prev) => !prev);
  };

  const closedCount = closedStatements.length;
  const hasProjection = series.some((item) => item.isEstimate);
  const hasNegativeEbitda = series.some((item) => item.ebitda < 0);
  const hasNegativeMargin = series.some((item) => item.netMarginPct < 0);

  return (
    <section
      className="window-panel profitability-panel"
      aria-label="Margem líquida e EBITDA"
      data-testid="profitability-mini-chart"
    >
      <div className="prof-header">
        <div className="prof-title-block">
          <h3>Margem líquida e EBITDA</h3>
          <p className="prof-meta">
            <span>
              {closedCount > 0
                ? `${closedCount} ${closedCount === 1 ? "mês fechado" : "meses fechados"}`
                : "Mês 1 em andamento"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{granularity === "monthly" ? "Série mensal" : "Série trimestral"}</span>
            {hasProjection && (
              <>
                <span aria-hidden="true">·</span>
                <span>Projeção ao vivo (*)</span>
              </>
            )}
          </p>
        </div>

        <div className="prof-controls">
          <div className="prof-series-toggles" role="group" aria-label="Séries visíveis">
            <button
              type="button"
              className={`prof-toggle-btn ${showEbitda ? "active" : ""}`}
              aria-pressed={showEbitda}
              onClick={toggleEbitda}
            >
              <span className="prof-swatch prof-swatch-ebitda" aria-hidden="true" />
              EBITDA
            </button>
            <button
              type="button"
              className={`prof-toggle-btn ${showMargin ? "active" : ""}`}
              aria-pressed={showMargin}
              onClick={toggleMargin}
            >
              <span className="prof-swatch prof-swatch-margin" aria-hidden="true" />
              Margem líquida
            </button>
          </div>

          <div className="prof-segmented" role="tablist" aria-label="Periodicidade do gráfico">
            <button
              type="button"
              role="tab"
              aria-selected={granularity === "monthly"}
              className={`prof-seg-btn ${granularity === "monthly" ? "active" : ""}`}
              onClick={() => setGranularity("monthly")}
            >
              Mensal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={granularity === "quarterly"}
              className={`prof-seg-btn ${granularity === "quarterly" ? "active" : ""}`}
              onClick={() => setGranularity("quarterly")}
            >
              Trimestral
            </button>
          </div>
        </div>
      </div>

      {latest && (
        <div className="prof-kpi-strip">
          <div className="prof-kpi">
            <span className="prof-kpi-label">
              EBITDA ({latest.isEstimate ? "projeção" : latest.label})
            </span>
            <div className="prof-kpi-value-row">
              <strong className={latest.ebitda < 0 ? "negative" : "positive"}>
                {formatMoney(latest.ebitda)}
              </strong>
              {summary.ebitdaDelta?.pct !== null && summary.ebitdaDelta !== undefined && (
                <small
                  className={
                    summary.ebitdaDelta.abs > 0
                      ? "positive"
                      : summary.ebitdaDelta.abs < 0
                        ? "negative"
                        : ""
                  }
                >
                  {formatPct(summary.ebitdaDelta.pct * 100, true)} vs. anterior
                </small>
              )}
            </div>
          </div>

          <div className="prof-kpi">
            <span className="prof-kpi-label">Margem EBITDA</span>
            <div className="prof-kpi-value-row">
              <strong className={latest.ebitdaMarginPct < 0 ? "negative" : ""}>
                {formatPct(latest.ebitdaMarginPct)}
              </strong>
              <small>Operacional sobre receita</small>
            </div>
          </div>

          <div className="prof-kpi">
            <span className="prof-kpi-label">Margem líquida</span>
            <div className="prof-kpi-value-row">
              <strong className={latest.netMarginPct < 0 ? "negative" : "positive"}>
                {formatPct(latest.netMarginPct)}
              </strong>
              {summary.netMarginDeltaPp !== null && (
                <small
                  className={
                    summary.netMarginDeltaPp > 0
                      ? "positive"
                      : summary.netMarginDeltaPp < 0
                        ? "negative"
                        : ""
                  }
                >
                  {formatPp(summary.netMarginDeltaPp)} vs. anterior
                </small>
              )}
            </div>
          </div>

          {onOpenDre && (
            <div className="prof-kpi-action">
              <button type="button" className="exec-inline-link" onClick={onOpenDre}>
                <FileSpreadsheet size={13} aria-hidden="true" />
                Detalhar DRE
              </button>
            </div>
          )}
        </div>
      )}

      {series.length > 0 ? (
        <div className="prof-chart-box">
          <ResponsiveContainer width="100%" height={172}>
            <ComposedChart
              data={series}
              margin={{ top: 8, right: 6, left: 0, bottom: 2 }}
              barCategoryGap="30%"
            >
              <CartesianGrid stroke={COLOR_GRID} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={{ stroke: COLOR_GRID }}
                tickLine={false}
                tick={{ fill: COLOR_TICK, fontSize: 10, fontFamily: "var(--font-mono)" }}
                dy={4}
              />
              {showEbitda && (
                <YAxis
                  yAxisId="ebitda"
                  orientation="left"
                  width={62}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatAxisBrl}
                  tick={{ fill: COLOR_TICK, fontSize: 10, fontFamily: "var(--font-mono)" }}
                />
              )}
              {showMargin && (
                <YAxis
                  yAxisId="margin"
                  orientation="right"
                  width={44}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value: number) => `${Math.round(value)}%`}
                  tick={{ fill: COLOR_TICK, fontSize: 10, fontFamily: "var(--font-mono)" }}
                />
              )}
              {showEbitda && hasNegativeEbitda && (
                <ReferenceLine yAxisId="ebitda" y={0} stroke={COLOR_ZERO} strokeDasharray="2 2" />
              )}
              {!showEbitda && showMargin && hasNegativeMargin && (
                <ReferenceLine yAxisId="margin" y={0} stroke={COLOR_ZERO} strokeDasharray="2 2" />
              )}
              <Tooltip
                cursor={{ fill: "rgba(255, 255, 255, 0.04)" }}
                content={<ProfitabilityTooltip formatMoney={formatMoney} />}
              />
              {showEbitda && (
                <Bar
                  yAxisId="ebitda"
                  dataKey="ebitda"
                  name="EBITDA"
                  maxBarSize={28}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={!reducedMotion}
                  animationDuration={220}
                >
                  {series.map((entry) => {
                    const fill = entry.ebitda < 0 ? COLOR_EBITDA_NEG : COLOR_EBITDA_POS;
                    return (
                      <Cell
                        key={entry.id}
                        fill={fill}
                        fillOpacity={entry.isEstimate ? 0.45 : 0.88}
                        stroke={entry.isEstimate ? fill : "none"}
                        {...(entry.isEstimate ? { strokeDasharray: "3 2" } : {})}
                      />
                    );
                  })}
                </Bar>
              )}
              {showMargin && (
                <Line
                  yAxisId="margin"
                  type="monotone"
                  dataKey="netMarginPct"
                  name="Margem líquida"
                  stroke={COLOR_MARGIN}
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: COLOR_MARGIN, stroke: "#181a20", strokeWidth: 1.5 }}
                  activeDot={{ r: 5.5, fill: COLOR_MARGIN, stroke: "#f3efe6", strokeWidth: 1.5 }}
                  isAnimationActive={!reducedMotion}
                  animationDuration={220}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="empty-copy">
          O gráfico de margem líquida e EBITDA será preenchido assim que as primeiras vendas forem
          registradas.
        </p>
      )}

      <div className="prof-footer">
        <span>
          EBITDA calculado como resultado operacional antes de impostos e juros. Passe o cursor nas
          barras para inspecionar cada período.
        </span>
        {hasProjection && (
          <span className="prof-footer-note">* Inclui projeção ao vivo do mês em andamento</span>
        )}
      </div>
    </section>
  );
}
