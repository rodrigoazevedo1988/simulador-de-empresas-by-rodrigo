import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Check,
  ClipboardCheck,
  HeartHandshake,
  ShieldAlert,
  TrendingUp,
  X,
} from "lucide-react";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { assessBoardQuarter, DAYS_PER_QUARTER } from "@/engine/boardGoals";
import { branchRents } from "@/engine/branches";
import type { BoardOutcome } from "@/engine/cycles";
import { operationMultipliers, type GameState } from "@/store/game";
import type { WindowId } from "./Computer";
import { Metric, WindowFrame } from "./WindowFrame";

const OUTCOME_LABEL: Record<BoardOutcome, string> = {
  aprovado: "Aprovado",
  cobranca: "Em cobrança",
  advertencia: "Advertência",
};

function fmtSignedInt(value: number, suffix = ""): string {
  const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${prefix}${Math.abs(Math.round(value))}${suffix}`;
}

export function BoardWindow({
  state,
  company,
  onOpenWindow,
}: {
  state: GameState;
  company: Company;
  onOpenWindow?: (id: WindowId) => void;
}) {
  const multipliers = operationMultipliers(state);
  const branchRent = branchRents(company, state.branches, state.macro.index);

  const assessment = useMemo(
    () =>
      assessBoardQuarter({
        company,
        day: state.day,
        phase: state.phase,
        cash: state.cash,
        reputation: state.reputation,
        product: state.product,
        qualityBonus: multipliers.qualityBonus,
        quarterRevenue: state.quarterRevenue,
        previousQuarterRevenue: state.previousQuarterRevenue,
        quarterProfit: state.quarterProfit,
        statements: state.statements,
        recentHistory: state.history,
        today: state.today,
        team: state.team,
        macro: state.macro,
        branchRent,
        boardHistory: state.board.history,
      }),
    [
      company,
      state.day,
      state.phase,
      state.cash,
      state.reputation,
      state.product,
      multipliers.qualityBonus,
      state.quarterRevenue,
      state.previousQuarterRevenue,
      state.quarterProfit,
      state.statements,
      state.history,
      state.today,
      state.team,
      state.macro,
      branchRent,
      state.board.history,
    ],
  );

  const useCompact = Boolean(
    company.realCompanyId ||
    Math.abs(assessment.ebitdaTarget) >= 1_000_000 ||
    Math.abs(assessment.ebitdaProjected) >= 1_000_000 ||
    Math.abs(state.cash) >= 1_000_000,
  );
  const fmtMoney = (value: number) =>
    useCompact && Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);

  const fmtSignedMoney = (value: number) => {
    const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${prefix}${fmtMoney(Math.abs(value))}`;
  };

  const ebitdaBarPct = Math.max(0, Math.min(100, assessment.ebitdaProjectedRatioPct));
  const csatBarPct = Math.max(0, Math.min(100, assessment.satisfaction.score));
  const nextCloseDay = assessment.quarter * DAYS_PER_QUARTER;

  return (
    <WindowFrame
      eyebrow={`CONSELHO ADMINISTRATIVO · TRIMESTRE T${assessment.quarter}`}
      title="Metas trimestrais, bônus e penalidades"
      description="O Conselho avalia EBITDA trimestral e satisfação dos clientes a cada 90 dias. Bônus e penalidades são liquidados automaticamente no fechamento."
    >
      <div className="computer-metrics four">
        <Metric
          label="VEREDITO PROJETADO"
          value={OUTCOME_LABEL[assessment.projectedOutcome]}
          tone={
            assessment.projectedOutcome === "aprovado"
              ? "positive"
              : assessment.projectedOutcome === "advertencia"
                ? "negative"
                : ""
          }
          detail={`${assessment.metCount}/4 pilares · fecha no dia ${nextCloseDay}`}
        />
        <Metric
          label="EBITDA PROJETADO"
          value={fmtMoney(assessment.ebitdaProjected)}
          tone={assessment.ebitdaProjectedMet ? "positive" : "negative"}
          detail={`Meta ${fmtMoney(assessment.ebitdaTarget)} (${assessment.ebitdaProjectedRatioPct}%)`}
        />
        <Metric
          label="SATISFAÇÃO (CSAT)"
          value={`${assessment.satisfaction.score}/100`}
          tone={assessment.satisfactionMet ? "positive" : "negative"}
          detail={`Meta ${assessment.satisfactionTarget}/100 (${fmtSignedInt(assessment.satisfactionGap, " pts")})`}
        />
        <Metric
          label="IMPACTO LÍQUIDO NO CAIXA"
          value={fmtSignedMoney(assessment.projectedNetCash)}
          tone={
            assessment.projectedNetCash > 0
              ? "positive"
              : assessment.projectedNetCash < 0
                ? "negative"
                : ""
          }
          detail={`Bônus +${fmtMoney(assessment.projectedBonus)} · Multas −${fmtMoney(assessment.projectedPenalty)}`}
        />
      </div>

      <section className="window-panel board-cycle-bar" aria-label="Andamento do trimestre">
        <div className="board-cycle-head">
          <div>
            <strong>
              Ciclo T{assessment.quarter} · Dia {assessment.dayInQuarter} de {DAYS_PER_QUARTER}
            </strong>
            <span>
              {assessment.daysRemaining === 0
                ? "Fechamento e liquidação automática hoje"
                : `Faltam ${assessment.daysRemaining} ${assessment.daysRemaining === 1 ? "dia" : "dias"} para a reunião do Conselho (Dia ${nextCloseDay})`}
            </span>
          </div>
          <div className="board-cycle-meta">
            <span>Progresso {assessment.quarterProgressPct}%</span>
            <span aria-hidden="true">·</span>
            <span>
              Advertências: {state.board.warnings}
              {company.difficulty === "Hardcore" ? "/2 (Hardcore)" : ""}
            </span>
          </div>
        </div>
        <div className="progress-track">
          <span style={{ width: `${assessment.quarterProgressPct}%` }} />
        </div>
      </section>

      <div className="board-kpi-grid" data-testid="board-quarterly-goals">
        <section className="window-panel board-kpi-card" aria-label="Meta trimestral de EBITDA">
          <div className="board-kpi-head">
            <div>
              <h3>
                <TrendingUp size={14} aria-hidden="true" />
                Meta 1 · EBITDA trimestral
              </h3>
              <p>Geração operacional de caixa antes de impostos e juros</p>
            </div>
            <span
              className={`board-status-label ${assessment.ebitdaProjectedMet ? "positive" : "negative"}`}
            >
              {assessment.ebitdaStretchMet ? (
                <>
                  <Award size={13} aria-hidden="true" /> Superação (≥120%)
                </>
              ) : assessment.ebitdaProjectedMet ? (
                <>
                  <Check size={13} aria-hidden="true" /> No ritmo da meta
                </>
              ) : (
                <>
                  <AlertTriangle size={13} aria-hidden="true" /> Abaixo da meta
                </>
              )}
            </span>
          </div>

          <div className="board-kpi-hero">
            <strong className={assessment.ebitdaProjectedMet ? "positive" : "negative"}>
              {fmtMoney(assessment.ebitdaProjected)}
            </strong>
            <span>projetado · meta {fmtMoney(assessment.ebitdaTarget)}</span>
          </div>

          <div className="progress-track board-progress-track">
            <span
              className={assessment.ebitdaProjectedMet ? "board-fill-ok" : "board-fill-risk"}
              style={{ width: `${ebitdaBarPct}%` }}
            />
          </div>

          <div className="whatif-rows">
            <div>
              <span>EBITDA acumulado até hoje</span>
              <b className={assessment.ebitdaActual < 0 ? "negative" : ""}>
                {fmtMoney(assessment.ebitdaActual)} ({assessment.ebitdaRatioPct}%)
              </b>
            </div>
            <div>
              <span>Bônus automático (atingir 100%)</span>
              <b className="positive">+{fmtMoney(assessment.ebitdaBonusValue)} · +2 moral</b>
            </div>
            <div>
              <span>Bônus de superação (≥ 120% da meta)</span>
              <b className="positive">
                +{fmtMoney(assessment.ebitdaStretchBonusValue)} extra · +1 moral
              </b>
            </div>
            <div>
              <span>Penalidade automática (abaixo da meta)</span>
              <b className="negative">−{fmtMoney(assessment.ebitdaPenaltyValue)} · −3 moral</b>
            </div>
          </div>

          {onOpenWindow && (
            <div className="board-kpi-foot">
              <button
                type="button"
                className="exec-inline-link"
                onClick={() => onOpenWindow("finance")}
              >
                Abrir Finanças &amp; What-If
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        <section
          className="window-panel board-kpi-card"
          aria-label="Meta trimestral de satisfação dos clientes"
        >
          <div className="board-kpi-head">
            <div>
              <h3>
                <HeartHandshake size={14} aria-hidden="true" />
                Meta 2 · Satisfação dos clientes (CSAT)
              </h3>
              <p>Índice composto por marca (55%), produto (30%) e entrega (15%)</p>
            </div>
            <span
              className={`board-status-label ${assessment.satisfactionMet ? "positive" : "negative"}`}
            >
              {assessment.satisfactionMet ? (
                <>
                  <Check size={13} aria-hidden="true" /> Acima da meta
                </>
              ) : (
                <>
                  <AlertTriangle size={13} aria-hidden="true" /> Abaixo da meta
                </>
              )}
            </span>
          </div>

          <div className="board-kpi-hero">
            <strong className={assessment.satisfactionMet ? "positive" : "negative"}>
              {assessment.satisfaction.score}/100
            </strong>
            <span>meta {assessment.satisfactionTarget}/100</span>
          </div>

          <div className="progress-track board-progress-track">
            <span
              className={assessment.satisfactionMet ? "board-fill-ok" : "board-fill-risk"}
              style={{ width: `${csatBarPct}%` }}
            />
          </div>

          <div className="whatif-rows">
            <div>
              <span>Reputação da marca (55%)</span>
              <b>
                {Math.round(state.reputation)}/100 →{" "}
                {assessment.satisfaction.reputationComponent.toFixed(1).replace(".", ",")} pts
              </b>
            </div>
            <div>
              <span>Qualidade do produto (30%)</span>
              <b>
                {assessment.satisfaction.effectiveQuality}/100 →{" "}
                {assessment.satisfaction.qualityComponent.toFixed(1).replace(".", ",")} pts
              </b>
            </div>
            <div>
              <span>Atendimento sem ruptura (15%)</span>
              <b>
                {assessment.satisfaction.fulfillmentPct}% →{" "}
                {assessment.satisfaction.fulfillmentComponent.toFixed(1).replace(".", ",")} pts
              </b>
            </div>
            <div>
              <span>Bônus automático (atingir meta)</span>
              <b className="positive">
                +{fmtMoney(assessment.satisfactionBonusValue)} · +3 rep · +2 moral
              </b>
            </div>
            <div>
              <span>Penalidade automática (abaixo da meta)</span>
              <b className="negative">
                −{fmtMoney(assessment.satisfactionPenaltyValue)} · −4 rep · −2 moral
              </b>
            </div>
          </div>

          {onOpenWindow && (
            <div className="board-kpi-foot">
              <button
                type="button"
                className="exec-inline-link"
                onClick={() => onOpenWindow("product")}
              >
                Ajustar Produto
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="exec-inline-link"
                onClick={() => onOpenWindow("marketing")}
              >
                Campanhas de Marca
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="window-panel board-settlement-panel" aria-label="Prévia da liquidação">
        <div className="panel-heading">
          <div>
            <h3>
              <ClipboardCheck size={14} aria-hidden="true" /> Pilares do Conselho e prévia da
              liquidação (Dia {nextCloseDay})
            </h3>
            <p>
              3 ou 4 pilares aprovam o trimestre; 2 geram cobrança; 0 ou 1 registram advertência
              formal.
            </p>
          </div>
          <span>{assessment.metCount}/4 PILARES NO RITMO</span>
        </div>

        <div className="board-pillars-grid">
          <div className="board-pillars-list">
            <div className={assessment.ebitdaProjectedMet ? "met" : "missed"}>
              {assessment.ebitdaProjectedMet ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <X size={14} aria-hidden="true" />
              )}
              <span>EBITDA trimestral ≥ {fmtMoney(assessment.ebitdaTarget)}</span>
              <b>{fmtMoney(assessment.ebitdaProjected)}</b>
            </div>
            <div className={assessment.satisfactionMet ? "met" : "missed"}>
              {assessment.satisfactionMet ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <X size={14} aria-hidden="true" />
              )}
              <span>Satisfação dos clientes ≥ {assessment.satisfactionTarget}/100</span>
              <b>{assessment.satisfaction.score}/100</b>
            </div>
            <div className={assessment.revenueMet ? "met" : "missed"}>
              {assessment.revenueMet ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <X size={14} aria-hidden="true" />
              )}
              <span>Receita ≥ trimestre anterior</span>
              <b>
                {assessment.previousQuarterRevenue > 0
                  ? `${fmtMoney(assessment.revenueActual)} vs ${fmtMoney(assessment.previousQuarterRevenue)}`
                  : "1º trimestre"}
              </b>
            </div>
            <div className={assessment.cashMet ? "met" : "missed"}>
              {assessment.cashMet ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <X size={14} aria-hidden="true" />
              )}
              <span>Caixa positivo no fechamento</span>
              <b>{fmtMoney(assessment.cashActual)}</b>
            </div>
          </div>

          <div className="board-preview-ledger">
            <div className="whatif-subhead">Efeito automático projetado no dia {nextCloseDay}</div>
            <div className="whatif-rows">
              <div>
                <span>Total de bônus previstos</span>
                <b className="positive">+{fmtMoney(assessment.projectedBonus)}</b>
              </div>
              <div>
                <span>Total de penalidades previstas</span>
                <b className={assessment.projectedPenalty > 0 ? "negative" : ""}>
                  {assessment.projectedPenalty > 0
                    ? `−${fmtMoney(assessment.projectedPenalty)}`
                    : money(0)}
                </b>
              </div>
              <div>
                <span>Ajuste líquido no caixa</span>
                <b
                  className={
                    assessment.projectedNetCash > 0
                      ? "positive"
                      : assessment.projectedNetCash < 0
                        ? "negative"
                        : ""
                  }
                >
                  {fmtSignedMoney(assessment.projectedNetCash)}
                </b>
              </div>
              <div>
                <span>Reputação e moral da equipe</span>
                <b>
                  {fmtSignedInt(assessment.projectedReputationDelta, " rep")} ·{" "}
                  {fmtSignedInt(assessment.projectedMoraleDelta, " moral")}
                </b>
              </div>
            </div>
          </div>
        </div>

        <div className="board-advisors-grid">
          {assessment.advisorNotes.map((note) => (
            <div className="board-advisor-note" key={note.member}>
              <div className="board-advisor-head">
                <strong>{note.member}</strong>
                <span>{note.role}</span>
              </div>
              <p>{note.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="window-panel fiscal-matrix-panel" aria-label="Histórico do Conselho">
        <div className="panel-heading">
          <div>
            <h3>
              <ShieldAlert size={14} aria-hidden="true" /> Histórico de fechamentos trimestrais
            </h3>
            <p>Bônus e penalidades já liquidados automaticamente pelo Conselho Administrativo.</p>
          </div>
          <span>{state.board.history.length} TRIMESTRES</span>
        </div>

        {state.board.history.length === 0 ? (
          <p className="empty-copy">
            Nenhum trimestre encerrado ainda. O primeiro fechamento automático do Conselho acontece
            ao final do Dia 90, liquidando bônus e penalidades de EBITDA e Satisfação.
          </p>
        ) : (
          <div className="fiscal-table-wrap">
            <table className="fiscal-table">
              <thead>
                <tr>
                  <th>Trimestre</th>
                  <th>EBITDA (Real / Meta)</th>
                  <th>CSAT (Real / Meta)</th>
                  <th>Bônus</th>
                  <th>Penalidades</th>
                  <th>Líquido</th>
                  <th>Veredito</th>
                </tr>
              </thead>
              <tbody>
                {[...state.board.history].reverse().map((row) => (
                  <tr key={`${row.quarter}-${row.day}`}>
                    <td>
                      T{row.quarter} (Dia {row.day})
                    </td>
                    <td className={row.ebitdaMet ? "positive" : "negative"}>
                      {fmtMoney(row.ebitdaActual)} / {fmtMoney(row.ebitdaTarget)}
                    </td>
                    <td className={row.satisfactionMet ? "positive" : "negative"}>
                      {row.satisfactionActual} / {row.satisfactionTarget}
                    </td>
                    <td className="positive">
                      {row.ebitdaBonus + row.satisfactionBonus > 0
                        ? `+${fmtMoney(row.ebitdaBonus + row.satisfactionBonus)}`
                        : "—"}
                    </td>
                    <td className="negative">
                      {row.ebitdaPenalty + row.satisfactionPenalty > 0
                        ? `−${fmtMoney(row.ebitdaPenalty + row.satisfactionPenalty)}`
                        : "—"}
                    </td>
                    <td
                      className={
                        row.netCashAdjustment > 0
                          ? "positive"
                          : row.netCashAdjustment < 0
                            ? "negative"
                            : ""
                      }
                    >
                      {fmtSignedMoney(row.netCashAdjustment)}
                    </td>
                    <td
                      className={
                        row.outcome === "aprovado"
                          ? "positive"
                          : row.outcome === "advertencia"
                            ? "negative"
                            : ""
                      }
                    >
                      {OUTCOME_LABEL[row.outcome]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </WindowFrame>
  );
}
