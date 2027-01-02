import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import {
  buybackQuote,
  capTableFor,
  computeMonthlyDividend,
  createIpoState,
  defaultTickerFor,
  emptyCapitalState,
  ipoReadiness,
  monthlyTreasuryYield,
  normalizeTicker,
  stepPublicStock,
  treasuryAnnualRate,
  vcRoundOffers,
} from "./capital";
import { useGame } from "@/store/game";
import { parseSave, serializeSave } from "@/store/persistence";
import { SAVE_VERSION } from "@/store/save";

const pristine = useGame.getState();

describe("Mercado de capitais, Tesouraria Selic, VC e IPO na B3", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGame.setState(pristine, true);
    useGame.getState().start({ ...defaultCompany, name: "Aurora Tech" });
  });

  it("calcula rendimento mensal da Tesouraria Selic e credita no fechamento do mês", () => {
    expect(treasuryAnnualRate(0.1125)).toBeCloseTo(0.1125 * 0.985, 5);
    const yieldFor100k = monthlyTreasuryYield(100_000, 0.12);
    expect(yieldFor100k).toBeGreaterThan(800);
    expect(yieldFor100k).toBeLessThan(1200);

    useGame.setState({ cash: 150_000 });
    useGame.getState().investTreasury(100_000);
    expect(useGame.getState().cash).toBe(50_000);
    expect(useGame.getState().capital.treasuryBalance).toBe(100_000);

    useGame.getState().redeemTreasury(40_000);
    expect(useGame.getState().cash).toBe(90_000);
    expect(useGame.getState().capital.treasuryBalance).toBe(60_000);

    // Avança para fechamento do dia 30 e verifica crédito do rendimento da Tesouraria
    useGame.setState({ day: 30 });
    useGame.getState().finish();
    const after = useGame.getState();
    expect(after.capital.lastTreasuryYield).toBeGreaterThan(0);
    expect(after.capital.treasuryYieldTotal).toBe(after.capital.lastTreasuryYield);
  });

  it("oferta e executa rodadas VC com diluição coerente e cap table somando 100%", () => {
    // Dia 1 em garagem: Seed ainda bloqueada
    const early = vcRoundOffers({
      day: 1,
      phase: "garagem",
      valuation: 300_000,
      cumulativeRevenue: 10_000,
      equity: 100,
      insolvencyLevel: "estavel",
      capital: emptyCapitalState(),
    });
    expect(early.find((r) => r.id === "seed")?.eligible).toBe(false);

    // No dia 20, Seed fica elegível
    useGame.setState({ day: 20, phase: "startup", cash: 50_000, equity: 100 });
    useGame.getState().raiseVcRound("seed");
    const afterSeed = useGame.getState();
    expect(afterSeed.capital.rounds).toHaveLength(1);
    expect(afterSeed.capital.rounds[0]?.id).toBe("seed");
    expect(afterSeed.cash).toBeGreaterThan(50_000);
    expect(afterSeed.equity).toBe(88);

    const cap = capTableFor(afterSeed.equity, afterSeed.capital);
    expect(cap.founderPct + cap.vcPct + cap.freeFloatPct + cap.angelPct).toBe(100);
    expect(cap.vcPct).toBe(12);

    // Não permite duplicar a mesma rodada
    const cashBeforeDup = afterSeed.cash;
    useGame.getState().raiseVcRound("seed");
    expect(useGame.getState().capital.rounds).toHaveLength(1);
    expect(useGame.getState().cash).toBe(cashBeforeDup);
  });

  it("normaliza tickers B3, valida prontidão para IPO e abre capital com cotação diária", () => {
    expect(defaultTickerFor("Aurora Tech")).toBe("AURO3");
    expect(normalizeTicker("aurx4", "Aurora Tech")).toBe("AURX4");
    expect(normalizeTicker("ab", "Aurora Tech")).toBe("AURO3");

    const notReady = ipoReadiness({
      company: useGame.getState().company!,
      phase: "garagem",
      valuation: 200_000,
      profitableMonths: 0,
      cumulativeRevenue: 50_000,
      equity: 100,
      insolvencyLevel: "estavel",
      capital: emptyCapitalState(),
    });
    expect(notReady.eligible).toBe(false);

    // Prepara companhia elegível para IPO na B3
    const strongDays = Array.from({ length: 15 }, (_, idx) => ({
      day: idx + 1,
      sales: 200,
      demand: 200,
      unmet: 0,
      revenue: 25_000,
      variableCosts: 6_000,
      operatingResult: 19_000,
      cashAfter: 500_000 + idx * 15_000,
      monthClose: null,
      byRegion: {},
    }));
    useGame.setState({
      day: 70,
      phase: "pme",
      profitableMonths: 3,
      cumulativeRevenue: 1_500_000,
      cash: 600_000,
      equity: 88,
      reputation: 72,
      history: strongDays,
    });

    const cashBeforeIpo = useGame.getState().cash;
    useGame.getState().launchIpo("AURO3");
    const afterIpo = useGame.getState();
    expect(afterIpo.capital.ipo).not.toBeNull();
    expect(afterIpo.capital.ipo?.ticker).toBe("AURO3");
    expect(afterIpo.capital.ipo?.freeFloatPct).toBe(20);
    expect(afterIpo.cash).toBeGreaterThan(cashBeforeIpo);
    expect(afterIpo.equity).toBeLessThan(88);

    // Política de dividendos e cálculo mensal
    useGame.getState().setDividendPolicy(0.5);
    expect(useGame.getState().capital.ipo?.dividendPolicy).toBe(0.5);
    const div = computeMonthlyDividend({
      ipo: useGame.getState().capital.ipo,
      netResult: 100_000,
      cashAvailable: 500_000,
    });
    expect(div).toBe(50_000);

    // Recompra de ações (buyback) eleva equity e cotação
    const priceBeforeBuyback = useGame.getState().capital.ipo!.sharePrice;
    const equityBeforeBuyback = useGame.getState().equity;
    const quote = buybackQuote({
      ipo: useGame.getState().capital.ipo,
      equity: equityBeforeBuyback,
      cash: useGame.getState().cash,
      pct: 2,
    });
    expect(quote).not.toBeNull();
    expect(quote!.canAfford).toBe(true);
    useGame.getState().buybackShares(2);
    expect(useGame.getState().equity).toBe(equityBeforeBuyback + 2);
    expect(useGame.getState().capital.ipo!.freeFloatPct).toBe(18);
    expect(useGame.getState().capital.ipo!.sharePrice).toBeGreaterThan(priceBeforeBuyback);

    // Evolução determinística do preço no pregão diário
    const stepped = stepPublicStock({
      ipo: createIpoState({ ticker: "AURO3", day: 70, initialPrice: 3.5 }),
      day: 71,
      valuation: 4_500_000,
      treasuryBalance: 200_000,
      reputation: 75,
      ibovespaChangePct: 1.8,
      rng: 42,
    });
    expect(stepped.ipo.priceHistory).toHaveLength(2);
    expect(stepped.ipo.sharePrice).toBeGreaterThan(0.5);
  });

  it("migra saves v8 para v9 preenchendo o estado inicial de capital", () => {
    const raw = JSON.parse(serializeSave(useGame.getState())) as {
      version: number;
      state: Record<string, unknown>;
    };
    expect(raw.version).toBe(SAVE_VERSION);
    raw.version = 8;
    delete raw.state["capital"];

    const migrated = parseSave(JSON.stringify(raw));
    expect(migrated.ok).toBe(true);
    if (migrated.ok) {
      expect(migrated.save.state.capital).toEqual(emptyCapitalState());
    }
  });
});
