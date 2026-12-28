import { describe, expect, it } from "vitest";
import { botRoster } from "@/config/bots";
import { rngNext } from "./rng";
import { botAttraction, competitorFor, createBots, marketShares, stepBots, type Bot } from "./bots";

const hq = "cp-centro";
const base = {
  hqRegionId: hq,
  playerRegions: [hq],
  regionIds: [hq, "cp-barao", "cp-cambui"],
  player: { price: 1, quality: 72, reputation: 50 },
};

function botsFor(difficulty: string): Bot[] {
  return createBots("tech", difficulty, hq, 42).bots;
}

describe("Bots concorrentes", () => {
  it("cria o elenco da dificuldade, todos fora do mercado até o dia de entrada", () => {
    for (const difficulty of ["Arcade", "Carreira", "Hardcore"]) {
      const bots = botsFor(difficulty);
      expect(bots).toHaveLength(botRoster[difficulty]!.length);
      expect(bots.every((bot) => !bot.active)).toBe(true);
      expect(bots.every((bot) => bot.presence[hq] === 0.25)).toBe(true);
      expect(new Set(bots.map((bot) => bot.name)).size).toBe(bots.length);
    }
  });

  it("entra no dia certo e anuncia a entrada", () => {
    const bots = botsFor("Carreira");
    const early = stepBots({ ...base, bots, day: 1, rng: 7 });
    expect(early.bots.filter((bot) => bot.active)).toHaveLength(2);
    expect(early.news.filter((news) => news.kind === "entrada")).toHaveLength(2);
    const later = stepBots({ ...base, bots: early.bots, day: 45, rng: early.rng });
    expect(later.bots.filter((bot) => bot.active)).toHaveLength(3);
  });

  it("cresce aos poucos, respeita o limite de presença e o tubarão corta preço", () => {
    let bots = botsFor("Carreira").map((bot) => ({ ...bot, active: true }));
    let rng = 11;
    const start = bots.find((bot) => bot.profile === "tubarao")!;
    for (let day = 1; day <= 360; day += 1) {
      const step = stepBots({ ...base, bots, day, rng });
      bots = step.bots;
      rng = step.rng;
    }
    const shark = bots.find((bot) => bot.profile === "tubarao")!;
    expect(shark.price).toBeLessThan(start.price);
    expect(shark.presence[hq]).toBeGreaterThan(0.25);
    expect(shark.presence[hq]).toBeLessThanOrEqual(0.6);
    expect(bots.some((bot) => bot.profile === "startup" && !bot.active)).toBe(false);
  });

  it("a startup pode implodir e sair do mercado", () => {
    let bots = botsFor("Carreira").map((bot) => ({ ...bot, active: true }));
    let rng = 1;
    let imploded = false;
    for (let day = 1; day <= 2000 && !imploded; day += 1) {
      const step = stepBots({ ...base, bots, day, rng });
      bots = step.bots;
      rng = step.rng;
      imploded = step.news.some((news) => news.kind === "implosao");
    }
    expect(imploded).toBe(true);
    const startup = bots.find((bot) => bot.profile === "startup")!;
    expect(startup.active).toBe(false);
    expect(startup.exitedDay).not.toBeNull();
  });

  it("o oportunista copia a empresa do jogador e entra em região aberta", () => {
    let bots = botsFor("Carreira").map((bot) => ({ ...bot, active: true }));
    let rng = 3;
    let copied = false;
    for (let day = 1; day <= 600; day += 1) {
      const step = stepBots({
        ...base,
        bots,
        day,
        rng,
        player: { price: 1.2, quality: 90, reputation: 70 },
      });
      bots = step.bots;
      rng = step.rng;
      copied = copied || step.news.some((news) => news.kind === "copia");
    }
    const opportunist = bots.find((bot) => bot.profile === "oportunista")!;
    expect(copied).toBe(true);
    expect(opportunist.quality).toBeGreaterThan(75);
    expect(Object.keys(opportunist.presence).length).toBeGreaterThan(1);
  });

  it("a força concorrente cresce com os bots e com a concorrência da região", () => {
    const bots = botsFor("Carreira").map((bot) => ({ ...bot, active: true }));
    const empty = competitorFor([], hq, "b2b", 1.05, 1);
    const withBots = competitorFor(bots, hq, "b2b", 1.05, 1);
    const tough = competitorFor(bots, hq, "b2b", 1.05, 1.3);
    expect(empty).toBeCloseTo(0.55, 5);
    expect(withBots).toBeGreaterThan(empty + 0.3);
    expect(tough).toBeCloseTo(withBots * 1.3, 5);
    expect(botAttraction(bots[0]!, "b2b", 1.05)).toBeGreaterThan(0);
  });

  it("as participações somam menos que um e a entrada de um bot reduz a da empresa", () => {
    const player = { b2b: 1, b2c: 1 };
    const input = { regionId: hq, elasticity: 1.05, b2bShare: 0.65, regionCompetition: 1, player };
    const before = marketShares({ ...input, bots: [] });
    const after = marketShares({
      ...input,
      bots: botsFor("Carreira").map((bot) => ({ ...bot, active: true })),
    });
    expect(before.player).toBeGreaterThan(after.player);
    const total = after.player + Object.values(after.bots).reduce((sum, value) => sum + value, 0);
    expect(total).toBeLessThan(1);
    expect(Object.keys(after.bots)).toHaveLength(4);
  });

  it("é determinístico: a mesma semente devolve a mesma sequência", () => {
    const run = () => {
      let bots = botsFor("Hardcore");
      let rng = 99;
      for (let day = 1; day <= 120; day += 1) {
        const step = stepBots({ ...base, bots, day, rng });
        bots = step.bots;
        rng = step.rng;
      }
      return JSON.stringify(bots);
    };
    expect(run()).toBe(run());
    expect(rngNext(5).value).toBe(rngNext(5).value);
  });
});
