import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { branchRents } from "@/engine/branches";
import { economyFor } from "@/engine/economy";
import {
  DEFAULT_WHAT_IF_LEVERS,
  simulateWhatIf,
  WHAT_IF_PRESETS,
  type WhatIfLevers,
} from "@/engine/whatIf";
import { capacityNow, isOver, operationMultipliers, type GameState } from "@/store/game";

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

const VERDICT_LABEL = {
  positivo: "Cenário favorável",
  negativo: "Risco na margem",
  neutro: "Leitura de cenário",
} as const;

export function WhatIfSimulator({ state, company }: { state: GameState; company: Company }) {
  const [levers, setLevers] = useState<WhatIfLevers>(DEFAULT_WHAT_IF_LEVERS);
  const [appliedNote, setAppliedNote] = useState<string | null>(null);

  const config = economyFor(company.sector, company.realCompanyId);
  const multipliers = operationMultipliers(state);
  const cap = capacityNow(state);
  const branchRent = branchRents(company, state.branches, state.macro.index);
  const blocked = state.summary || isOver(state);

  const result = useMemo(
    () =>
      simulateWhatIf({
        company,
        product: state.product,
        reputation: state.reputation,
        day: state.day,
        loans: state.loans,
        team: state.team,
        macro: state.macro,
        branchRent,
        demandMultiplier: multipliers.demandMultiplier,
        costMultiplier: multipliers.costMultiplier,
        qualityBonus: multipliers.qualityBonus,
        capacityOverride: cap,
        levers,
      }),
    [
      company,
      state.product,
      state.reputation,
      state.day,
      state.loans,
      state.team,
      state.macro,
      branchRent,
      multipliers.demandMultiplier,
      multipliers.costMultiplier,
      multipliers.qualityBonus,
      cap,
      levers,
    ],
  );

  const useCompact = Boolean(
    company.realCompanyId ||
    Math.abs(result.baseline.monthlyRevenue) >= 1_000_000 ||
    Math.abs(result.scenario.monthlyRevenue) >= 1_000_000,
  );
  const fmtMoney = (value: number) =>
    useCompact && Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);

  const fmtSignedMoney = (value: number) => {
    const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${prefix}${fmtMoney(Math.abs(value))}`;
  };

  const isDirty =
    levers.priceChangePct !== 0 || levers.variableCostCutPct !== 0 || levers.fixedCostCutPct !== 0;

  const minAllowedPrice = Math.max(1, Math.round(config.referencePrice * 0.4));
  const maxAllowedPrice = Math.max(minAllowedPrice, Math.round(config.referencePrice * 2));
  const applicablePrice = Math.max(
    minAllowedPrice,
    Math.min(maxAllowedPrice, result.scenario.price),
  );
  const canApplyPrice =
    !blocked && levers.priceChangePct !== 0 && applicablePrice !== state.product.price;

  const updateLevers = (patch: Partial<WhatIfLevers>) => {
    setAppliedNote(null);
    setLevers((prev) => ({ ...prev, ...patch }));
  };

  const applyPreset = (nextLevers: WhatIfLevers) => {
    setAppliedNote(null);
    setLevers(nextLevers);
  };

  const isPresetActive = (presetLevers: WhatIfLevers) =>
    presetLevers.priceChangePct === levers.priceChangePct &&
    presetLevers.variableCostCutPct === levers.variableCostCutPct &&
    presetLevers.fixedCostCutPct === levers.fixedCostCutPct;

  const handleApplyPrice = () => {
    if (!canApplyPrice) return;
    state.setPrice(applicablePrice);
    setLevers((prev) => ({ ...prev, priceChangePct: 0 }));
    setAppliedNote(`Preço atualizado para ${money(applicablePrice)}.`);
  };

  return (
    <section
      className="window-panel whatif-panel"
      aria-label="Projeção financeira What-If"
      data-testid="what-if-simulator"
    >
      <div className="whatif-head">
        <div className="whatif-title-block">
          <h3>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Simulador What-If · Margem líquida
          </h3>
          <p className="whatif-meta">
            <span>Base atual: {money(state.product.price)}/un.</span>
            <span aria-hidden="true">·</span>
            <span>Projeção de 30 dias</span>
            <span aria-hidden="true">·</span>
            <span>Com elasticidade real de demanda</span>
          </p>
        </div>

        <button
          type="button"
          className="whatif-reset-btn"
          disabled={!isDirty}
          onClick={() => applyPreset(DEFAULT_WHAT_IF_LEVERS)}
        >
          <RotateCcw size={12} aria-hidden="true" />
          Restaurar base
        </button>
      </div>

      <div className="whatif-presets" role="group" aria-label="Cenários rápidos What-If">
        {WHAT_IF_PRESETS.map((preset) => (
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

      <div className="whatif-grid">
        <div className="whatif-controls-col">
          <div className="whatif-slider-block">
            <div className="whatif-slider-head">
              <label htmlFor="whatif-price-slider">Ajuste de preço de venda</label>
              <strong
                className={
                  levers.priceChangePct > 0
                    ? "positive"
                    : levers.priceChangePct < 0
                      ? "negative"
                      : ""
                }
              >
                {formatSignedIntPct(levers.priceChangePct)} · {money(result.scenario.price)}/un.
              </strong>
            </div>
            <Slider
              id="whatif-price-slider"
              aria-label="Ajuste percentual de preço"
              min={-30}
              max={40}
              step={1}
              value={[levers.priceChangePct]}
              onValueChange={(values) =>
                updateLevers({ priceChangePct: values[0] ?? levers.priceChangePct })
              }
            />
            <div className="whatif-slider-foot">
              <span>−30%</span>
              <span>
                {result.salesDeltaPct === null || result.salesDeltaPct === 0
                  ? `${result.scenario.dailySales.toLocaleString("pt-BR")} ${config.unit}/dia (volume estável)`
                  : `Volume: ${formatPct(result.salesDeltaPct, true)} (${result.scenario.dailySales.toLocaleString("pt-BR")}/dia)`}
              </span>
              <span>+40%</span>
            </div>
          </div>

          <div className="whatif-slider-block">
            <div className="whatif-slider-head">
              <label htmlFor="whatif-var-slider">Corte em custos variáveis (CMV)</label>
              <strong className={levers.variableCostCutPct > 0 ? "positive" : ""}>
                {levers.variableCostCutPct > 0 ? `−${levers.variableCostCutPct}%` : "0%"}
              </strong>
            </div>
            <Slider
              id="whatif-var-slider"
              aria-label="Corte percentual em custos variáveis"
              min={0}
              max={30}
              step={1}
              value={[levers.variableCostCutPct]}
              onValueChange={(values) =>
                updateLevers({ variableCostCutPct: values[0] ?? levers.variableCostCutPct })
              }
            />
            <div className="whatif-slider-foot">
              <span>0%</span>
              <span>Renegociação com fornecedores e ganho de escala</span>
              <span>−30%</span>
            </div>
          </div>

          <div className="whatif-slider-block">
            <div className="whatif-slider-head">
              <label htmlFor="whatif-fixed-slider">Corte em despesas fixas (OpEx)</label>
              <strong className={levers.fixedCostCutPct > 0 ? "positive" : ""}>
                {levers.fixedCostCutPct > 0 ? `−${levers.fixedCostCutPct}%` : "0%"}
              </strong>
            </div>
            <Slider
              id="whatif-fixed-slider"
              aria-label="Corte percentual em despesas fixas"
              min={0}
              max={30}
              step={1}
              value={[levers.fixedCostCutPct]}
              onValueChange={(values) =>
                updateLevers({ fixedCostCutPct: values[0] ?? levers.fixedCostCutPct })
              }
            />
            <div className="whatif-slider-foot">
              <span>0%</span>
              <span>Estrutura mensal: {fmtMoney(result.scenario.monthlyFixedCosts)}</span>
              <span>−30%</span>
            </div>
          </div>

          <div className="whatif-apply-bar">
            {canApplyPrice ? (
              <button
                type="button"
                className="secondary-button full-button whatif-apply-btn"
                onClick={handleApplyPrice}
              >
                Aplicar preço de {money(applicablePrice)} na operação
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <p className="whatif-apply-hint">
                {appliedNote ??
                  "Simulação sem alterar o caixa. Ajuste o preço para aplicar direto na operação."}
              </p>
            )}
          </div>
        </div>

        <div className="whatif-results-col">
          <div className="whatif-hero-kpis">
            <div className="whatif-hero-kpi">
              <span>Margem líquida projetada</span>
              <div className="whatif-hero-value">
                <strong className={result.scenario.netMarginPct < 0 ? "negative" : "positive"}>
                  {formatPct(result.scenario.netMarginPct)}
                </strong>
                <small
                  className={
                    result.netMarginDeltaPp > 0
                      ? "positive"
                      : result.netMarginDeltaPp < 0
                        ? "negative"
                        : ""
                  }
                >
                  {formatPp(result.netMarginDeltaPp)}
                </small>
              </div>
              <span className="whatif-hero-sub">
                Base atual: {formatPct(result.baseline.netMarginPct)}
              </span>
            </div>

            <div className="whatif-hero-kpi">
              <span>Resultado líquido / mês</span>
              <div className="whatif-hero-value">
                <strong className={result.scenario.netResult < 0 ? "negative" : "positive"}>
                  {fmtMoney(result.scenario.netResult)}
                </strong>
                <small
                  className={
                    result.netResultDelta > 0
                      ? "positive"
                      : result.netResultDelta < 0
                        ? "negative"
                        : ""
                  }
                >
                  {fmtSignedMoney(result.netResultDelta)}
                </small>
              </div>
              <span className="whatif-hero-sub">
                Base atual: {fmtMoney(result.baseline.netResult)}
              </span>
            </div>
          </div>

          <div className="whatif-bridge" aria-label="Decomposição da margem líquida">
            <div className="whatif-subhead">Decomposição da variação na margem líquida</div>
            <div className="whatif-rows">
              <div>
                <span>Margem líquida base</span>
                <b>{formatPct(result.bridge.baseMarginPct)}</b>
              </div>
              <div>
                <span>Efeito de preço e elasticidade</span>
                <b
                  className={
                    result.bridge.priceEffectPp > 0
                      ? "positive"
                      : result.bridge.priceEffectPp < 0
                        ? "negative"
                        : ""
                  }
                >
                  {formatPp(result.bridge.priceEffectPp)}
                </b>
              </div>
              <div>
                <span>Efeito de corte em custos variáveis</span>
                <b className={result.bridge.variableCutEffectPp > 0 ? "positive" : ""}>
                  {formatPp(result.bridge.variableCutEffectPp)}
                </b>
              </div>
              <div>
                <span>Efeito de corte em despesas fixas</span>
                <b className={result.bridge.fixedCutEffectPp > 0 ? "positive" : ""}>
                  {formatPp(result.bridge.fixedCutEffectPp)}
                </b>
              </div>
            </div>
          </div>

          <div className="whatif-comparison">
            <div className="whatif-subhead">Comparativo mensal projetado (Base → Cenário)</div>
            <div className="whatif-rows">
              <div>
                <span>Receita mensal</span>
                <b>
                  {fmtMoney(result.baseline.monthlyRevenue)} →{" "}
                  {fmtMoney(result.scenario.monthlyRevenue)}
                  {result.revenueDeltaPct !== null && result.revenueDeltaPct !== 0 && (
                    <em className={result.revenueDeltaPct > 0 ? "positive" : "negative"}>
                      {" "}
                      ({formatPct(result.revenueDeltaPct, true)})
                    </em>
                  )}
                </b>
              </div>
              <div>
                <span>EBITDA mensal</span>
                <b>
                  {fmtMoney(result.baseline.ebitda)} → {fmtMoney(result.scenario.ebitda)}
                  <em className={result.ebitdaMarginDeltaPp >= 0 ? "positive" : "negative"}>
                    {" "}
                    ({formatPct(result.scenario.ebitdaMarginPct)})
                  </em>
                </b>
              </div>
              <div>
                <span>Ponto de equilíbrio (Break-even)</span>
                <b>
                  {result.baseline.breakEvenRevenue !== null
                    ? fmtMoney(result.baseline.breakEvenRevenue)
                    : "—"}
                  {" → "}
                  {result.scenario.breakEvenRevenue !== null
                    ? fmtMoney(result.scenario.breakEvenRevenue)
                    : "—"}
                </b>
              </div>
            </div>
          </div>

          <div className={`whatif-verdict whatif-verdict-${result.verdictTone}`}>
            <strong>{VERDICT_LABEL[result.verdictTone]}:</strong> {result.verdictText}
          </div>
        </div>
      </div>
    </section>
  );
}
