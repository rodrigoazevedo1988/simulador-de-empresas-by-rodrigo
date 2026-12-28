import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanyById } from "@/config/realCompanies";
import {
  councilAcidQuote,
  decodeChallengeCode,
  encodeChallengeCode,
  normalizeChallengeSeed,
  weeklyChallenge,
} from "./challenges";

describe("Desafios compartilháveis e citações executivas", () => {
  it("normaliza qualquer número para o intervalo determinístico 1000..99999", () => {
    expect(normalizeChallengeSeed(42)).toBeGreaterThanOrEqual(1000);
    expect(normalizeChallengeSeed(42)).toBeLessThanOrEqual(99999);
    expect(normalizeChallengeSeed(4821)).toBe(normalizeChallengeSeed(4821));
    expect(normalizeChallengeSeed(2026)).toBe(3026);
  });

  it("faz ida e volta de código para empresa fundada e cenário real", () => {
    const foundedCode = encodeChallengeCode({
      company: { ...defaultCompany, sector: "food", difficulty: "Hardcore" },
      seed: 6319,
    });
    expect(foundedCode).toBe("FUND-FOOD-HC-7319");
    const decodedFounded = decodeChallengeCode(foundedCode);
    expect(decodedFounded.ok).toBe(true);
    if (decodedFounded.ok) {
      expect(decodedFounded.seed).toBe(7319);
      expect(decodedFounded.company.sector).toBe("food");
      expect(decodedFounded.company.difficulty).toBe("Hardcore");
      expect(decodedFounded.company.realCompanyId).toBeUndefined();
    }

    const nubank = companyFromReal(realCompanyById("nubank")!);
    const realCode = encodeChallengeCode({
      company: { ...nubank, difficulty: "Carreira" },
      seed: 1026,
    });
    expect(realCode).toBe("FUND-NUBANK-CA-2026");
    const decodedReal = decodeChallengeCode("  fund-nubank-ca-2026 ");
    expect(decodedReal.ok).toBe(true);
    if (decodedReal.ok) {
      expect(decodedReal.seed).toBe(2026);
      expect(decodedReal.company.realCompanyId).toBe("nubank");
      expect(decodedReal.company.difficulty).toBe("Carreira");
    }
  });

  it("rejeita códigos inválidos com mensagem clara em português", () => {
    const invalid = decodeChallengeCode("INVALIDO-123");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.length).toBeGreaterThan(10);
    }

    const badScenario = decodeChallengeCode("FUND-INEXISTENTE-CA-4821");
    expect(badScenario.ok).toBe(false);
  });

  it("gera o Desafio da Semana determinístico para uma mesma data", () => {
    const d1 = new Date("2026-12-28T12:00:00Z");
    const d2 = new Date("2026-12-28T23:59:00Z");
    const w1 = weeklyChallenge(d1);
    const w2 = weeklyChallenge(d2);
    expect(w1.code).toBe(w2.code);
    expect(w1.seed).toBe(w2.seed);
    const decoded = decodeChallengeCode(w1.code);
    expect(decoded.ok).toBe(true);
  });

  it("gera veredito do conselho com ironia executiva para retrospectiva anual e falência", () => {
    const qYear = councilAcidQuote({
      kind: "ano",
      profit: 5_000_000,
      valuation: 18_000_000,
      reputation: 78,
      debt: 0,
      days: 360,
      seed: 4821,
    });
    const qFail = councilAcidQuote({
      kind: "falencia",
      profit: -100_000,
      valuation: 0,
      reputation: 25,
      debt: 500_000,
      days: 95,
      seed: 4821,
    });
    expect(qYear.author.length).toBeGreaterThan(3);
    expect(qYear.quote.length).toBeGreaterThan(20);
    expect(qFail.author.length).toBeGreaterThan(3);
    expect(qFail.quote.length).toBeGreaterThan(20);
  });
});
