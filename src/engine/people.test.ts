import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanies } from "@/config/realCompanies";
import { cityFor } from "./economy";
import {
  addHeadcount,
  areaSalary,
  defaultTeam,
  moraleTarget,
  payrollFor,
  staffingFor,
  stepTurnover,
  totalPeople,
  turnoverChance,
} from "./people";

const product = {
  price: 160,
  quality: 72,
  qualityLevel: 1,
  capacityLevel: 1,
  supplier: "balanced" as const,
};

describe("Equipe", () => {
  it("começa com uma pessoa por área na empresa fundada", () => {
    const team = defaultTeam(defaultCompany);
    expect(team.headcount).toEqual({ dev: 1, comercial: 1, operacoes: 1, atendimento: 1 });
    expect(team.unit).toBe(1);
    expect(totalPeople(team)).toBe(4);
  });

  it("mantém a folha dos cenários reais dentro de 1% da calibração original", () => {
    for (const scenario of realCompanies) {
      const company = companyFromReal(scenario);
      const team = defaultTeam(company);
      const expected = Math.round(scenario.employees * cityFor(company.city).salary * 0.85);
      expect(Math.abs(payrollFor(company, team) - expected) / expected).toBeLessThan(0.01);
      expect(totalPeople(team)).toBeGreaterThan(0);
    }
  });

  it("a folha cresce com contratações, nível salarial e inflação", () => {
    const company = { ...defaultCompany, city: "São Paulo" };
    const team = defaultTeam(company);
    const base = payrollFor(company, team);
    expect(base).toBe(Math.round(4800 * (1.15 + 1 + 0.9 + 0.85)));
    expect(payrollFor(company, addHeadcount(team, "operacoes", 1))).toBe(
      base + Math.round(4800 * 0.9),
    );
    expect(payrollFor(company, { ...team, wageLevel: 1.1 })).toBe(Math.round(base * 1.1));
    expect(payrollFor(company, team, 1.05)).toBe(Math.round(base * 1.05));
    expect(areaSalary(company, team, "dev")).toBe(4800 * 1.15);
  });

  it("sem gente em Operações a capacidade instalada não é entregue", () => {
    const team = defaultTeam(defaultCompany);
    expect(staffingFor(product, team, 80)).toMatchObject({
      delivery: 1,
      reach: 1,
      qualityBonus: 0,
      service: 1,
      productivity: 1,
    });
    const understaffed = staffingFor({ ...product, capacityLevel: 4 }, team, 80);
    expect(understaffed.opsNeeded).toBeCloseTo(2.05, 5);
    expect(understaffed.delivery).toBeLessThan(0.9);
    const staffed = staffingFor(
      { ...product, capacityLevel: 4 },
      addHeadcount(team, "operacoes", 2),
      80,
    );
    expect(staffed.delivery).toBeGreaterThan(1);
    expect(staffed.delivery).toBeLessThanOrEqual(1.15);
    const empty = staffingFor(
      product,
      { ...team, headcount: { ...team.headcount, operacoes: 0 } },
      80,
    );
    expect(empty.delivery).toBeCloseTo(0.55, 5);
  });

  it("comercial amplia o alcance, desenvolvimento sustenta a qualidade e a moral move a produtividade", () => {
    const team = defaultTeam(defaultCompany);
    expect(
      staffingFor(product, { ...team, headcount: { ...team.headcount, comercial: 0 } }, 80).reach,
    ).toBe(0.8);
    expect(staffingFor(product, addHeadcount(team, "comercial", 2), 80).reach).toBe(1.2);
    expect(staffingFor(product, addHeadcount(team, "dev", 1), 80).qualityBonus).toBe(3);
    expect(
      staffingFor(product, { ...team, headcount: { ...team.headcount, dev: 0 } }, 80).qualityBonus,
    ).toBe(-6);
    expect(staffingFor(product, team, 100).productivity).toBeCloseTo(1.07, 5);
    expect(staffingFor(product, team, 20).productivity).toBeCloseTo(0.79, 5);
  });

  it("a moral tende a um alvo que depende de salário, reputação e carga", () => {
    const team = defaultTeam(defaultCompany);
    expect(moraleTarget({ team, reputation: 50, utilization: 1 })).toBe(72);
    expect(
      moraleTarget({ team: { ...team, wageLevel: 1.2 }, reputation: 50, utilization: 1 }),
    ).toBe(80);
    expect(moraleTarget({ team, reputation: 80, utilization: 1 })).toBeCloseTo(75.6, 5);
    expect(moraleTarget({ team, reputation: 50, utilization: 2 })).toBe(60);
  });

  it("só há risco de saída com moral baixa, e a saída reduz a área", () => {
    expect(turnoverChance(80)).toBe(0);
    expect(turnoverChance(45)).toBe(0);
    expect(turnoverChance(20)).toBeGreaterThan(0);
    expect(turnoverChance(20, 1.5)).toBeGreaterThan(turnoverChance(20));
    const team = defaultTeam(defaultCompany);
    const safe = stepTurnover({ team, morale: 80, multiplier: 1, rng: 7 });
    expect(safe.left).toBeNull();
    let rng = 1;
    let left = null;
    for (let i = 0; i < 200 && !left; i += 1) {
      const step = stepTurnover({ team, morale: 10, multiplier: 1, rng });
      rng = step.rng;
      left = step.left;
      if (left) expect(step.team.headcount[left]).toBe(team.headcount[left] - 1);
    }
    expect(left).not.toBeNull();
  });
});
