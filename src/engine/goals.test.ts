import { describe, expect, it } from "vitest";
import { defaultCompany, type Company } from "@/config/game";
import { emptyGoalState, goalProgress, goalThresholds, stepGoalCounters } from "./goals";

const company = (goal: string): Company => ({ ...defaultCompany, goal });

describe("Metas de longo prazo", () => {
  it("escala: fases e receita sustentada por três meses", () => {
    const goalState = {
      ...emptyGoalState(),
      counters: { leaderMonths: 0, marginMonths: 0, revenueMonths: 2, daysWithoutBankruptcy: 400 },
    };
    const input = {
      company: company("Crescimento de escala"),
      goalState,
      phase: "pme" as const,
      annualRevenue: 5_200_000,
      position: 2,
      share: 0.3,
      margin: 0.1,
    };
    const progress = goalProgress(input);
    expect(progress.id).toBe("escala");
    expect(progress.targets.map((target) => target.reached)).toEqual([true, false, false]);
    expect(progress.targets[1]?.progress).toBeCloseTo(2 / 3);
    const done = goalProgress({
      ...input,
      phase: "grande",
      goalState: {
        ...goalState,
        reached: ["escala-pme", "escala-receita", "escala-grande"],
        counters: { ...goalState.counters, revenueMonths: 3 },
      },
    });
    expect(done.targets.every((target) => target.reached)).toBe(true);
    expect(done.reached).toBe(true);
  });

  it("sobrevivência: três anos sem falir", () => {
    const input = {
      company: company("Sobrevivência"),
      phase: "startup" as const,
      annualRevenue: 500_000,
      position: 3,
      share: 0.1,
      margin: 0.05,
    };
    const partial = goalProgress({
      ...input,
      goalState: {
        ...emptyGoalState(),
        counters: {
          leaderMonths: 0,
          marginMonths: 0,
          revenueMonths: 0,
          daysWithoutBankruptcy: 540,
        },
      },
    });
    expect(partial.targets[0]?.progress).toBeCloseTo(0.5);
    expect(partial.targets[0]?.reached).toBe(false);
    const done = goalProgress({
      ...input,
      goalState: {
        ...emptyGoalState(),
        counters: {
          leaderMonths: 0,
          marginMonths: 0,
          revenueMonths: 0,
          daysWithoutBankruptcy: 1080,
        },
      },
    });
    expect(done.targets[0]?.reached).toBe(true);
    expect(done.reached).toBe(false);
  });

  it("domínio: liderança e participação sustentada", () => {
    const progress = goalProgress({
      company: company("Domínio de mercado"),
      goalState: {
        ...emptyGoalState(),
        reached: ["dominio-lider", "dominio-participacao"],
        counters: { leaderMonths: 3, marginMonths: 0, revenueMonths: 0, daysWithoutBankruptcy: 10 },
      },
      phase: "garagem",
      annualRevenue: 300_000,
      position: 1,
      share: 0.42,
      margin: null,
    });
    expect(progress.targets[0]?.reached).toBe(true);
    expect(progress.targets[1]?.reached).toBe(true);
    expect(progress.reached).toBe(true);
  });

  it("eficiência: margem sustentada e receita anual", () => {
    const progress = goalProgress({
      company: company("Otimização e eficiência"),
      goalState: {
        ...emptyGoalState(),
        counters: { leaderMonths: 0, marginMonths: 4, revenueMonths: 0, daysWithoutBankruptcy: 10 },
      },
      phase: "startup",
      annualRevenue: 750_000,
      position: 2,
      share: 0.3,
      margin: 0.16,
    });
    expect(progress.targets.map((target) => target.reached)).toEqual([false, false]);
    expect(progress.targets[0]?.progress).toBeCloseTo(4 / 6);
    expect(progress.targets[1]?.progress).toBeCloseTo(0.75);
  });

  it("cenários reais: metas de receita relativas à escala inicial", () => {
    const real = company("Crescimento de escala");
    real.realCompanyId = "itau";
    const goalState = emptyGoalState(100_000_000);
    expect(goalThresholds(real, goalState).revenue).toBe(125_000_000);
    const progress = goalProgress({
      company: real,
      goalState,
      phase: "grande",
      annualRevenue: 105_000_000,
      position: 1,
      share: 0.5,
      margin: 0.21,
    });
    expect(progress.targets.map((target) => target.id)).toEqual([
      "escala-crescimento",
      "escala-receita",
    ]);
    expect(progress.targets[0]?.reached).toBe(false);
    expect(progress.targets[0]?.progress).toBeCloseTo(105 / 110);
    expect(progress.targets[1]?.reached).toBe(false);
  });

  it("contadores: sequências reiniciam quando a meta falha", () => {
    const thresholds = goalThresholds(company("Domínio de mercado"), emptyGoalState());
    let counters = emptyGoalState().counters;
    counters = stepGoalCounters(counters, {
      monthClosed: true,
      position: 1,
      share: 0.45,
      margin: 0.1,
      annualRevenue: 1000,
      thresholds,
    });
    counters = stepGoalCounters(counters, {
      monthClosed: true,
      position: 1,
      share: 0.41,
      margin: 0.1,
      annualRevenue: 1000,
      thresholds,
    });
    expect(counters.leaderMonths).toBe(2);
    counters = stepGoalCounters(counters, {
      monthClosed: false,
      position: 1,
      share: 0.1,
      margin: 0.1,
      annualRevenue: 1000,
      thresholds,
    });
    expect(counters.leaderMonths).toBe(2);
    expect(counters.daysWithoutBankruptcy).toBe(3);
    counters = stepGoalCounters(counters, {
      monthClosed: true,
      position: 1,
      share: 0.2,
      margin: 0.1,
      annualRevenue: 1000,
      thresholds,
    });
    expect(counters.leaderMonths).toBe(0);
    counters = stepGoalCounters(counters, {
      monthClosed: true,
      position: 2,
      share: 0.6,
      margin: 0.1,
      annualRevenue: 1000,
      thresholds,
    });
    expect(counters.leaderMonths).toBe(0);
  });
});
