import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { createProduct } from "./economy";
import { DEFAULT_WHAT_IF_LEVERS, simulateWhatIf } from "./whatIf";

describe("Motor de projeção financeira What-If", () => {
  const company = { ...defaultCompany, name: "Aurora Tech", sector: "tech" as const };
  const product = createProduct("tech");

  it("mantém base e cenário idênticos quando todas as alavancas estão zeradas", () => {
    const result = simulateWhatIf({
      company,
      product,
      reputation: 55,
      day: 10,
      loans: [],
      levers: DEFAULT_WHAT_IF_LEVERS,
    });

    expect(result.revenueDelta).toBe(0);
    expect(result.netResultDelta).toBe(0);
    expect(result.netMarginDeltaPp).toBe(0);
    expect(result.bridge.priceEffectPp).toBe(0);
    expect(result.bridge.variableCutEffectPp).toBe(0);
    expect(result.bridge.fixedCutEffectPp).toBe(0);
    expect(result.verdictTone).toBe("neutro");
  });

  it("expande margem líquida, lucro líquido e reduz break-even ao cortar custos variáveis e fixos", () => {
    const result = simulateWhatIf({
      company,
      product,
      reputation: 60,
      day: 15,
      loans: [],
      levers: {
        priceChangePct: 0,
        variableCostCutPct: 15,
        fixedCostCutPct: 20,
      },
    });

    expect(result.scenario.monthlyVariableCosts).toBeLessThan(result.baseline.monthlyVariableCosts);
    expect(result.scenario.monthlyFixedCosts).toBeLessThan(result.baseline.monthlyFixedCosts);
    expect(result.scenario.netResult).toBeGreaterThan(result.baseline.netResult);
    expect(result.netMarginDeltaPp).toBeGreaterThan(0);
    expect(result.bridge.variableCutEffectPp).toBeGreaterThan(0);
    expect(result.bridge.fixedCutEffectPp).toBeGreaterThan(0);
    expect(result.verdictTone).toBe("positivo");
    if (result.baseline.breakEvenRevenue && result.scenario.breakEvenRevenue) {
      expect(result.scenario.breakEvenRevenue).toBeLessThan(result.baseline.breakEvenRevenue);
    }
  });

  it("modela elasticidade real ao aumentar preço e reconcilia a ponte de margem", () => {
    const result = simulateWhatIf({
      company,
      product,
      reputation: 55,
      day: 12,
      loans: [],
      levers: {
        priceChangePct: 15,
        variableCostCutPct: 10,
        fixedCostCutPct: 10,
      },
    });

    expect(result.scenario.price).toBeGreaterThan(result.baseline.price);
    expect(result.scenario.dailyDemand).toBeLessThan(result.baseline.dailyDemand);

    // A soma das parcelas da ponte de margem reconcilia com a variação total da margem líquida
    const sumBridge =
      result.bridge.baseMarginPct +
      result.bridge.priceEffectPp +
      result.bridge.variableCutEffectPp +
      result.bridge.fixedCutEffectPp;
    expect(sumBridge).toBeCloseTo(result.bridge.finalMarginPct, 0);
  });
});
