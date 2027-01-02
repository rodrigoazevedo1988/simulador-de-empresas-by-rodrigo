import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { createProduct } from "@/engine/economy";
import {
  computeCustomerSatisfaction,
  satisfactionTargetFor,
  settleBoardQuarter,
} from "./boardGoals";
import { migrateSave, SAVE_APP_ID, SAVE_VERSION } from "@/store/save";
import { useGame } from "@/store/game";

describe("Metas trimestrais do Conselho (EBITDA e Satisfação)", () => {
  it("calcula Satisfação dos Clientes (CSAT) por reputação, qualidade e atendimento sem ruptura", () => {
    const product = createProduct("tech");
    const smooth = computeCustomerSatisfaction({
      reputation: 75,
      product,
      recentHistory: [
        { demand: 30, unmet: 0 },
        { demand: 32, unmet: 0 },
      ],
    });
    const congested = computeCustomerSatisfaction({
      reputation: 75,
      product,
      recentHistory: [
        { demand: 30, unmet: 15 },
        { demand: 30, unmet: 15 },
      ],
    });

    expect(smooth.fulfillmentPct).toBe(100);
    expect(congested.fulfillmentPct).toBe(50);
    expect(smooth.score).toBeGreaterThan(congested.score);
    expect(satisfactionTargetFor("grande", "Hardcore")).toBeGreaterThan(
      satisfactionTargetFor("garagem", "Arcade"),
    );
  });

  it("aplica bônus automáticos (incluindo superação ≥ 120%) e penalidades ao falhar metas", () => {
    const stretch = settleBoardQuarter({
      quarter: 1,
      day: 90,
      ebitdaActual: 65_000,
      ebitdaTarget: 50_000,
      satisfactionActual: 78,
      satisfactionTarget: 65,
      quarterRevenue: 240_000,
      outcome: "aprovado",
    });

    expect(stretch.ebitdaMet).toBe(true);
    expect(stretch.ebitdaStretch).toBe(true);
    expect(stretch.satisfactionMet).toBe(true);
    expect(stretch.totalBonus).toBeGreaterThan(0);
    expect(stretch.totalPenalty).toBe(0);
    expect(stretch.netCashAdjustment).toBe(stretch.totalBonus);
    expect(stretch.reputationDelta).toBeGreaterThan(0);
    expect(stretch.moraleDelta).toBeGreaterThan(0);

    const missed = settleBoardQuarter({
      quarter: 2,
      day: 180,
      ebitdaActual: 12_000,
      ebitdaTarget: 50_000,
      satisfactionActual: 48,
      satisfactionTarget: 65,
      quarterRevenue: 150_000,
      outcome: "advertencia",
    });

    expect(missed.ebitdaMet).toBe(false);
    expect(missed.satisfactionMet).toBe(false);
    expect(missed.totalBonus).toBe(0);
    expect(missed.totalPenalty).toBeGreaterThan(0);
    expect(missed.netCashAdjustment).toBe(-missed.totalPenalty);
    expect(missed.reputationDelta).toBeLessThan(0);
    expect(missed.moraleDelta).toBeLessThan(0);
  });

  it("liquida automaticamente bônus/penalidades no Dia 90, registra histórico e migra save v10 → v11", () => {
    const company = { ...defaultCompany, name: "Conselho S.A.", sector: "tech" };
    useGame.getState().start(company);

    // Cenário abaixo das metas no dia 90 → penalidade automática no caixa e registro no histórico
    useGame.setState({
      day: 90,
      cash: 25_000,
      reputation: 30,
      morale: 60,
      quarterRevenue: 40_000,
      previousQuarterRevenue: 80_000,
      quarterProfit: -10_000,
    });
    useGame.getState().finish();
    const afterMiss = useGame.getState();

    expect(afterMiss.board.history).toHaveLength(1);
    const rec = afterMiss.board.history[0]!;
    expect(rec.quarter).toBe(1);
    expect(rec.day).toBe(90);
    expect(rec.ebitdaMet).toBe(false);
    expect(rec.satisfactionMet).toBe(false);
    expect(rec.ebitdaPenalty + rec.satisfactionPenalty).toBeGreaterThan(0);
    expect(rec.netCashAdjustment).toBeLessThan(0);
    expect(afterMiss.boardMeeting?.penalty).toBeGreaterThan(0);

    // Migração v10 → v11 adiciona board.history vazio
    const v10Save = {
      app: SAVE_APP_ID,
      version: 10,
      savedAt: Date.now(),
      state: {
        company,
        board: { warnings: 1, dismissed: false, lastMeetingDay: 90, lastOutcome: "cobranca" },
      },
    };
    const migrated = migrateSave(v10Save) as {
      version: number;
      state: { board?: { history?: unknown[]; warnings?: number } };
    };
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.state.board?.warnings).toBe(1);
    expect(Array.isArray(migrated.state.board?.history)).toBe(true);
  });
});
