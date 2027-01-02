import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanyById } from "@/config/realCompanies";
import {
  DEFAULT_TAX_LEVERS,
  defaultTaxRegimeFor,
  SIMPLES_ANNUAL_CAP,
  simulateTaxRegimes,
  taxRegimeMultiplier,
} from "./taxRegime";
import { migrateSave, SAVE_APP_ID, SAVE_VERSION } from "@/store/save";
import { projectedCash, useGame } from "@/store/game";

describe("Motor fiscal: Simples Nacional vs. Lucro Presumido", () => {
  it("aplica Fator R (Anexo III vs Anexo V) em tecnologia e calcula economia no caixa", () => {
    const highPayroll = simulateTaxRegimes({
      sector: "tech",
      monthlyRevenue: 100_000,
      monthlyVariableCosts: 20_000,
      monthlyPayroll: 32_000, // Fator R = 32% (>= 28% -> Anexo III)
      monthlyOtherFixed: 8_000,
      monthlyDebtService: 0,
      startingCash: 50_000,
      currentRegime: "simples",
      levers: DEFAULT_TAX_LEVERS,
    });

    const lowPayroll = simulateTaxRegimes({
      sector: "tech",
      monthlyRevenue: 100_000,
      monthlyVariableCosts: 20_000,
      monthlyPayroll: 10_000, // Fator R = 10% (< 28% -> Anexo V)
      monthlyOtherFixed: 8_000,
      monthlyDebtService: 0,
      startingCash: 50_000,
      currentRegime: "simples",
      levers: DEFAULT_TAX_LEVERS,
    });

    expect(highPayroll.simples.fatorRQualified).toBe(true);
    expect(highPayroll.simples.anexoLabel).toContain("Anexo III");
    expect(lowPayroll.simples.fatorRQualified).toBe(false);
    expect(lowPayroll.simples.anexoLabel).toContain("Anexo V");
    expect(highPayroll.simples.effectiveRatePct).toBeLessThan(lowPayroll.simples.effectiveRatePct);
    expect(highPayroll.recommendedRegime).toBe("simples");
    expect(lowPayroll.recommendedRegime).toBe("presumido");
  });

  it("reflete picos trimestrais de IRPJ e CSLL nos meses 3, 6, 9 e 12 no Lucro Presumido", () => {
    const result = simulateTaxRegimes({
      sector: "retail",
      monthlyRevenue: 180_000,
      monthlyVariableCosts: 105_000,
      monthlyPayroll: 20_000,
      monthlyOtherFixed: 10_000,
      monthlyDebtService: 2_000,
      startingCash: 80_000,
      currentRegime: "simples",
      levers: { ...DEFAULT_TAX_LEVERS, horizonMonths: 12 },
    });

    expect(result.cashFlow).toHaveLength(12);
    const m1 = result.cashFlow[0]!;
    const m3 = result.cashFlow[2]!;
    const m6 = result.cashFlow[5]!;

    expect(m1.isQuarterEnd).toBe(false);
    expect(m1.presumidoQuarterlyTax).toBe(0);
    expect(m3.isQuarterEnd).toBe(true);
    expect(m3.presumidoQuarterlyTax).toBeGreaterThan(0);
    expect(m3.presumidoTaxOutflow).toBeGreaterThan(m1.presumidoTaxOutflow);
    expect(m6.presumidoTaxOutflow).toBe(m3.presumidoTaxOutflow);
    // DAS no Simples é linear mês a mês
    expect(m3.simplesTaxOutflow).toBe(m1.simplesTaxOutflow);
    expect(result.cashFlow[11]!.simplesEndingCash).toBe(result.simples.endingCash);
    expect(result.cashFlow[11]!.presumidoEndingCash).toBe(result.presumido.endingCash);
  });

  it("desenquadra automaticamente do Simples acima de R$ 4,8 milhões/ano", () => {
    const overCap = simulateTaxRegimes({
      sector: "tech",
      monthlyRevenue: 450_000, // R$ 5,4M/ano > R$ 4,8M
      monthlyVariableCosts: 80_000,
      monthlyPayroll: 140_000,
      monthlyOtherFixed: 30_000,
      monthlyDebtService: 0,
      startingCash: 300_000,
      currentRegime: "simples",
      levers: DEFAULT_TAX_LEVERS,
    });

    expect(overCap.simulatedAnnualRevenue).toBeGreaterThan(SIMPLES_ANNUAL_CAP);
    expect(overCap.simples.eligible).toBe(false);
    expect(overCap.simples.ineligibleReason).toContain("4,8 milhões");
    expect(overCap.recommendedRegime).toBe("presumido");
  });

  it("escolhe regime inicial por porte, migra save v9 → v10 e altera projeção de caixa ao trocar regime", () => {
    const startup = { ...defaultCompany, name: "Startup Fiscal", sector: "tech" };
    expect(defaultTaxRegimeFor(startup)).toBe("simples");

    const serasa = realCompanyById("serasa");
    expect(serasa).toBeDefined();
    expect(defaultTaxRegimeFor(companyFromReal(serasa!))).toBe("presumido");

    useGame.getState().start(startup);
    useGame.getState().finish();
    useGame.getState().next();
    const stateBefore = useGame.getState();
    expect(stateBefore.taxRegime).toBe("simples");
    const cashSimples = projectedCash(stateBefore);

    const multPresumido = taxRegimeMultiplier({
      company: startup,
      activeRegime: "presumido",
      monthlyRevenue: 120_000,
      monthlyVariableCosts: 30_000,
      monthlyPayroll: 15_000,
      regionTaxFactor: 1,
    });
    expect(multPresumido).not.toBe(1);

    useGame.getState().setTaxRegime("presumido");
    const stateAfter = useGame.getState();
    expect(stateAfter.taxRegime).toBe("presumido");
    expect(stateAfter.logs.some((log) => log.text.includes("Lucro Presumido"))).toBe(true);
    expect(projectedCash(stateAfter)).not.toBe(cashSimples);

    // Migração v9 → v10 preenche taxRegime automaticamente
    const v9Save = {
      app: SAVE_APP_ID,
      version: 9,
      savedAt: Date.now(),
      state: { company: startup },
    };
    const migrated = migrateSave(v9Save) as {
      version: number;
      state: { taxRegime?: string };
    };
    expect(migrated.version).toBe(SAVE_VERSION);
    expect(migrated.state.taxRegime).toBe("simples");
  });
});
