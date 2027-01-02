import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { emptyCapitalState, type CapitalState } from "./capital";
import { defaultMacro } from "./macro";
import { buildMaNewsFeed } from "./maNews";
import type { Bot } from "./bots";

describe("Motor de notícias de M&A e fusões", () => {
  it("gera fluxo determinístico com notícias do setor do jogador e fusões cross-sector", () => {
    const items = buildMaNewsFeed({
      company: { ...defaultCompany, name: "Aurora Tech", sector: "tech" },
      day: 14,
      minute: 660,
      bots: [],
      capital: emptyCapitalState(),
      macro: defaultMacro,
      limit: 8,
    });

    expect(items.length).toBeGreaterThanOrEqual(4);
    expect(items.some((item) => item.sameSector)).toBe(true);
    expect(items.some((item) => !item.sameSector)).toBe(true);
    expect(items[0]?.dealValueBrl).toBeGreaterThan(0);
  });

  it("prioriza e inclui operações reais do jogador (aquisição de rival, rodada VC e IPO)", () => {
    const acquiredBot: Bot = {
      id: "bot-rival-1",
      name: "Nuvem Sul",
      ceo: "Carlos Mendes",
      symbol: "N",
      color: "#8ab4f8",
      profile: "agressivo",
      price: 1,
      quality: 65,
      reputation: 50,
      marketing: 0.4,
      presence: { sp: 0.3 },
      active: false,
      enteredDay: 2,
      exitedDay: 35,
      acquiredByPlayer: true,
    };

    const capital: CapitalState = {
      ...emptyCapitalState(),
      rounds: [
        {
          id: "seed",
          name: "Seed",
          investor: "Kaszek",
          day: 30,
          raised: 1_500_000,
          dilutionPct: 12,
          postMoney: 12_500_000,
        },
      ],
      ipo: {
        ticker: "AURR3",
        ipoDay: 40,
        ipoPrice: 24.5,
        sharePrice: 27.1,
        totalShares: 1_000_000,
        freeFloatPct: 20,
        dividendPolicy: 0.25,
        totalDividendsPaid: 0,
        buybackSpent: 0,
        priceHistory: [
          { day: 40, price: 24.5 },
          { day: 41, price: 27.1 },
        ],
      },
    };

    const items = buildMaNewsFeed({
      company: { ...defaultCompany, name: "Aurora Tech", sector: "tech" },
      day: 40,
      minute: 720,
      bots: [acquiredBot],
      capital,
      macro: defaultMacro,
      limit: 10,
    });

    expect(items.some((item) => item.id === "player-ipo-AURR3" && item.isPlayerDeal)).toBe(true);
    expect(items.some((item) => item.id === "player-vc-seed" && item.isPlayerDeal)).toBe(true);
    expect(items.some((item) => item.id === "player-ma-bot-rival-1" && item.isPlayerDeal)).toBe(
      true,
    );
  });

  it("atualiza o fluxo quando o relógio ou liveTick avança", () => {
    const first = buildMaNewsFeed({
      company: { ...defaultCompany, name: "Aurora Tech", sector: "tech" },
      day: 10,
      minute: 540,
      bots: [],
      capital: emptyCapitalState(),
      macro: defaultMacro,
      liveTick: 0,
      limit: 6,
    });

    const refreshed = buildMaNewsFeed({
      company: { ...defaultCompany, name: "Aurora Tech", sector: "tech" },
      day: 10,
      minute: 540,
      bots: [],
      capital: emptyCapitalState(),
      macro: defaultMacro,
      liveTick: 2,
      limit: 6,
    });

    expect(first[0]?.id).not.toBe(refreshed[0]?.id);
  });
});
