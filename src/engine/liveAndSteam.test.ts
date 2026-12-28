import { describe, expect, it } from "vitest";
import {
  ECONOMIC_EVENT_COUNT,
  economicDomainOf,
  economicEventById,
  economicEventIdFromIndex,
  isEconomicEventId,
  pickEconomicEvent,
} from "@/config/economicEvents";
import { eventById, eventCatalog, TOTAL_EVENT_CATALOG_COUNT } from "@/config/events";
import { defaultCompany } from "@/config/game";
import { achievements, newlyUnlocked, type AchievementContext } from "@/engine/achievements";
import {
  blendMacroWithLiveMarket,
  computeLiveMarketImpact,
  FALLBACK_LIVE_MARKET,
  sanitizeLiveMarketSnapshot,
  type LiveMarketSnapshot,
} from "@/engine/liveMarket";
import { defaultMacro } from "@/engine/macro";
import { useGame } from "@/store/game";
import { parseSave, serializeSave } from "@/store/persistence";
import { SAVE_VERSION } from "@/store/save";

function baseContext(overrides: Partial<AchievementContext> = {}): AchievementContext {
  return {
    day: 10,
    cash: 50_000,
    reputation: 50,
    morale: 70,
    people: 4,
    phase: "garagem",
    branches: 0,
    cumulativeRevenue: 0,
    cumulativeUnits: 0,
    loans: 0,
    capacityLevel: 1,
    profitableMonths: 0,
    marketPosition: 3,
    hires: 0,
    dismissals: 0,
    campaigns: 0,
    investments: 0,
    crises: 0,
    wasNegative: false,
    recoveries: 0,
    goalsReached: 0,
    talks: 0,
    leaders: 0,
    transfers: 0,
    marketActions: 0,
    acquisitions: 0,
    economicEventsResolved: 0,
    selic: 0.1075,
    exchange: 5.4,
    ...overrides,
  };
}

describe("Motor de 2.450 eventos econômicos determinísticos", () => {
  it("gera exatamente 2.450 eventos únicos acessíveis via eventById", () => {
    expect(ECONOMIC_EVENT_COUNT).toBe(2450);
    expect(TOTAL_EVENT_CATALOG_COUNT).toBe(eventCatalog.length + 2450);

    const seenIds = new Set<string>();
    const seenBodies = new Set<string>();
    for (let i = 0; i < ECONOMIC_EVENT_COUNT; i += 1) {
      const id = economicEventIdFromIndex(i);
      expect(isEconomicEventId(id)).toBe(true);
      const event = eventById(id);
      expect(event).toBeDefined();
      expect(event!.id).toBe(id);
      expect(event!.choices.length).toBeGreaterThanOrEqual(3);
      seenIds.add(id);
      seenBodies.add(`${event!.title}|${event!.body}`);
    }
    expect(seenIds.size).toBe(2450);
    expect(seenBodies.size).toBe(2450);
    expect(economicEventById("eco-0000")).toBeUndefined();
    expect(economicEventById("eco-2451")).toBeUndefined();
  });

  it("seleciona eventos deterministicamente pelo PRNG e respeita setor e domínios preferidos", () => {
    const first = pickEconomicEvent({
      rng: 987654,
      sector: "retail",
      recentIds: new Set(),
      preferredDomains: ["combustivel", "cambio"],
      macroEnabled: true,
    });
    const second = pickEconomicEvent({
      rng: 987654,
      sector: "retail",
      recentIds: new Set(),
      preferredDomains: ["combustivel", "cambio"],
      macroEnabled: true,
    });
    expect(first.event.id).toBe(second.event.id);
    expect(first.rng).toBe(second.rng);
    if (first.event.sectors) {
      expect(first.event.sectors).toContain("retail");
    }
    expect(economicDomainOf(first.event.id)).not.toBeNull();
  });
});

describe("Conquistas estilo Steam com emblemas e progresso", () => {
  it("mantém 38 conquistas válidas com raridade, emblema e progresso entre 0 e 1", () => {
    expect(achievements.length).toBeGreaterThanOrEqual(38);
    const ids = new Set(achievements.map((a) => a.id));
    expect(ids.size).toBe(achievements.length);

    const ctx = baseContext({ cumulativeUnits: 42_500, cumulativeRevenue: 450_000 });
    for (const achievement of achievements) {
      const prog = achievement.progress(ctx);
      expect(prog.ratio).toBeGreaterThanOrEqual(0);
      expect(prog.ratio).toBeLessThanOrEqual(1);
      expect(prog.label.length).toBeGreaterThan(0);
    }

    const hundredK = achievements.find((a) => a.id === "cem-mil-unidades")!;
    expect(hundredK.test(ctx)).toBe(false);
    expect(hundredK.progress(ctx).ratio).toBeCloseTo(0.425, 2);
    expect(hundredK.test(baseContext({ cumulativeUnits: 100_000 }))).toBe(true);
  });

  it("desbloqueia novos marcos de unidades, primeiro milhão, bilhão e choques macro", () => {
    const unlocked = newlyUnlocked(
      [],
      baseContext({
        cumulativeRevenue: 1_000_000_000,
        cumulativeUnits: 1_050_000,
        profitableMonths: 2,
        economicEventsResolved: 5,
        exchange: 5.8,
        selic: 0.135,
      }),
    ).map((a) => a.id);

    expect(unlocked).toContain("primeiro-milhao");
    expect(unlocked).toContain("cem-mil-unidades");
    expect(unlocked).toContain("um-milhao-unidades");
    expect(unlocked).toContain("primeiro-bilhao");
    expect(unlocked).toContain("choque-economico");
    expect(unlocked).toContain("escudo-cambial");
    expect(unlocked).toContain("sobrevivente-selic");
  });

  it("registra cumulativeUnits, achievementDays e fila Steam no store ao fechar o dia", () => {
    useGame.getState().start({ ...defaultCompany }, 12345);
    useGame.getState().finish();
    const state = useGame.getState();
    expect(state.cumulativeUnits).toBeGreaterThan(0);
    expect(state.achievements).toContain("primeira-venda");
    expect(state.achievementDays["primeira-venda"]).toBe(1);
    expect(state.achievementQueue).toContain("primeira-venda");
    state.dismissAchievementToast("primeira-venda");
    expect(useGame.getState().achievementQueue).not.toContain("primeira-venda");
  });
});

describe("APIs reais de mercado com impacto equilibrado e migração v6 → v7", () => {
  it("permanece neutro offline e limita impactos mesmo em choques extremos online", () => {
    const offline = computeLiveMarketImpact(FALLBACK_LIVE_MARKET, "industry");
    expect(offline.demandMultiplier).toBe(1);
    expect(offline.costMultiplier).toBe(1);
    expect(offline.selicDelta).toBe(0);

    const extreme: LiveMarketSnapshot = {
      status: "online",
      fetchedAt: Date.now(),
      usdBrl: 9.5,
      usdChangePct: 12,
      btcBrl: 1_200_000,
      btcChangePct: -25,
      ibovPoints: 80_000,
      ibovChangePct: -15,
      selicAnnual: 0.25,
      ipcaAnnual: 0.18,
      pibQuarterPct: -0.05,
      sources: { awesomeApi: true, bcb: true, ibovespa: true },
    };
    const impact = computeLiveMarketImpact(extreme, "industry");
    expect(impact.demandMultiplier).toBeGreaterThanOrEqual(0.93);
    expect(impact.demandMultiplier).toBeLessThanOrEqual(1.07);
    expect(impact.costMultiplier).toBeGreaterThanOrEqual(0.95);
    expect(impact.costMultiplier).toBeLessThanOrEqual(1.06);
    expect(impact.selicDelta).toBeGreaterThanOrEqual(-0.02);
    expect(impact.selicDelta).toBeLessThanOrEqual(0.025);
    expect(impact.dominantDomains).toContain("cambio");
    expect(impact.dominantDomains).toContain("juros");

    const blended = blendMacroWithLiveMarket(defaultMacro, extreme);
    expect(blended.selic).toBeLessThanOrEqual(0.165);
    expect(blended.inflation).toBeLessThanOrEqual(0.095);
    expect(blended.exchange).toBeLessThanOrEqual(6.8);
  });

  it("saneia respostas inválidas (NaN/Infinity) sem quebrar o snapshot", () => {
    const sanitized = sanitizeLiveMarketSnapshot({
      usdBrl: Number.NaN,
      btcBrl: Number.POSITIVE_INFINITY,
      selicAnnual: -5,
      sources: { awesomeApi: true, bcb: false, ibovespa: false },
    });
    expect(sanitized.status).toBe("partial");
    expect(Number.isFinite(sanitized.usdBrl)).toBe(true);
    expect(Number.isFinite(sanitized.btcBrl)).toBe(true);
    expect(sanitized.selicAnnual).toBeGreaterThanOrEqual(0.02);
  });

  it("migra save da versão 6 para a versão 7 preservando vendas acumuladas e conquistas", () => {
    useGame.getState().start({ ...defaultCompany }, 777);
    useGame.getState().finish();
    const raw = JSON.parse(serializeSave(useGame.getState())) as {
      version: number;
      state: Record<string, unknown>;
    };
    const v6 = {
      ...raw,
      version: 6,
      state: {
        ...raw.state,
        cumulativeUnits: undefined,
        achievementDays: undefined,
      },
    };
    const parsed = parseSave(JSON.stringify(v6));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.save.version).toBe(SAVE_VERSION);
      expect(parsed.save.state.cumulativeUnits).toBeGreaterThan(0);
      expect(parsed.save.state.achievementDays).toEqual({});
    }
  });
});
