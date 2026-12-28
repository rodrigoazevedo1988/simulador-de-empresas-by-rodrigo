import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { makeLoan, type MonthStatement } from "./finance";
import {
  autopsy,
  emptyInsolvency,
  RECOVERY_DAYS,
  recoveryDaysLeft,
  RED_DAYS,
  renegotiateLoans,
  reorganize,
  stepInsolvency,
} from "./insolvency";
import { defaultTeam } from "./people";

describe("Insolvência", () => {
  it("conta os dias de caixa negativo e abre a recuperação no trigésimo", () => {
    let state = emptyInsolvency();
    for (let day = 1; day < RED_DAYS; day += 1) {
      const step = stepInsolvency({ state, day, cash: -1000, projected: -1000 });
      expect(step.event).toBe("nenhuma");
      state = step.state;
    }
    expect(state.level).toBe("vermelho");
    const step = stepInsolvency({ state, day: RED_DAYS, cash: -1000, projected: -1000 });
    expect(step.event).toBe("recuperacao");
    expect(step.state.level).toBe("recuperacao");
    expect(step.state.recoveryDeadline).toBe(RED_DAYS + RECOVERY_DAYS);
    expect(recoveryDaysLeft(step.state, RED_DAYS)).toBe(RECOVERY_DAYS);
    expect(recoveryDaysLeft(step.state, RED_DAYS + RECOVERY_DAYS)).toBe(0);
  });

  it("zera a contagem quando o caixa volta ao azul", () => {
    let state = stepInsolvency({ state: emptyInsolvency(), day: 1, cash: -1, projected: -1 }).state;
    state = stepInsolvency({ state, day: 2, cash: 10, projected: -500 }).state;
    expect(state.level).toBe("amarelo");
    expect(state.negativeDays).toBe(0);
    state = stepInsolvency({ state, day: 3, cash: -1, projected: -1 }).state;
    expect(state.negativeDays).toBe(1);
    expect(
      stepInsolvency({ state: emptyInsolvency(), day: 1, cash: 10, projected: 10 }).state.level,
    ).toBe("estavel");
  });

  it("encerra a recuperação quando o caixa fica positivo dentro do prazo", () => {
    let state = emptyInsolvency();
    for (let day = 1; day <= RED_DAYS; day += 1) {
      state = stepInsolvency({ state, day, cash: -1000, projected: -1000 }).state;
    }
    state = stepInsolvency({ state, day: RED_DAYS + 10, cash: -1000, projected: -1000 }).state;
    expect(state.level).toBe("recuperacao");
    const step = stepInsolvency({ state, day: RED_DAYS + 11, cash: 5, projected: 5 });
    expect(step.event).toBe("recuperada");
    expect(step.state.level).toBe("estavel");
    expect(step.state.recoveries).toBe(1);
    expect(step.state.recoveryDeadline).toBeNull();
  });

  it("decreta a falência no fim do prazo e não muda mais", () => {
    let state = emptyInsolvency();
    for (let day = 1; day <= RED_DAYS; day += 1) {
      state = stepInsolvency({ state, day, cash: -1000, projected: -1000 }).state;
    }
    let event = "nenhuma";
    for (let day = RED_DAYS + 1; day <= RED_DAYS + RECOVERY_DAYS; day += 1) {
      const step = stepInsolvency({ state, day, cash: -1000, projected: -1000 });
      event = step.event;
      state = step.state;
    }
    expect(event).toBe("falencia");
    expect(state.level).toBe("falencia");
    expect(state.bankruptDay).toBe(RED_DAYS + RECOVERY_DAYS);
    const after = stepInsolvency({ state, day: 200, cash: 5000, projected: 5000 });
    expect(after.event).toBe("nenhuma");
    expect(after.state).toBe(state);
  });

  it("dobra o prazo dos empréstimos na renegociação, com 2 p.p. a mais", () => {
    const loans = [makeLoan("a", 24000, 12, 0.14, 1), makeLoan("b", 50000, 3, 0.14, 1)];
    const next = renegotiateLoans(loans);
    expect(next[0]?.monthsLeft).toBe(24);
    expect(next[0]?.monthlyPrincipal).toBeCloseTo(1000, 6);
    expect(next[0]?.annualRate).toBeCloseTo(0.16, 6);
    expect(next[1]?.monthsLeft).toBe(12);
    expect(next[1]?.monthlyPrincipal).toBeCloseTo(50000 / 12, 6);
  });

  it("reorganiza: equipe pela metade, marca e moral abaladas, fase recalculada", () => {
    const company = { ...defaultCompany, city: "Campinas" };
    const team = {
      ...defaultTeam(company),
      headcount: { dev: 1, comercial: 1, operacoes: 4, atendimento: 2 },
    };
    const result = reorganize({
      company,
      cash: -80000,
      team,
      reputation: 50,
      morale: 70,
      product: {
        price: 100,
        quality: 60,
        qualityLevel: 1,
        capacityLevel: 10,
        supplier: "balanced",
      },
      cumulativeRevenue: 500_000,
    });
    expect(result.cash).toBe(0);
    expect(result.team.headcount).toEqual({ dev: 1, comercial: 1, operacoes: 2, atendimento: 1 });
    expect(result.reputation).toBe(20);
    expect(result.morale).toBe(55);
    expect(result.phase).toBe("startup");
    expect(result.product.capacityLevel).toBe(8);
  });

  it("monta a autópsia com causas e lições", () => {
    const statement: MonthStatement = {
      month: 3,
      revenue: 100000,
      variableCosts: 60000,
      grossProfit: 40000,
      payroll: 50000,
      rent: 2600,
      utilities: 800,
      taxes: 2000,
      interest: 700,
      principal: 2000,
      netResult: -18100,
      cashAfter: -30000,
    };
    const report = autopsy({
      day: 95,
      cash: -30000,
      loans: [makeLoan("a", 50000, 24, 0.15, 1)],
      monthly: [
        { month: 1, revenue: 90000, result: -5000 },
        { month: 2, revenue: 95000, result: -8000 },
        { month: 3, revenue: 100000, result: -18100 },
      ],
      statement,
      cumulativeRevenue: 285000,
      reputation: 30,
      morale: 60,
      branches: 1,
      negativeDays: 90,
      recoveries: 0,
    });
    expect(report.monthsInRed).toBe(3);
    expect(report.debt).toBe(50000);
    expect(report.causes.map((cause) => cause.title)).toEqual([
      "Caixa negativo há 90 dias",
      "Meses seguidos no vermelho",
      "Custos fixos acima do lucro bruto",
      "Dívida de R$ 50 mil",
      "Filiais abertas",
      "Marca fraca",
    ]);
    expect(report.lessons.length).toBeGreaterThan(0);
    expect(report.lessons.length).toBeLessThanOrEqual(3);
  });
});
