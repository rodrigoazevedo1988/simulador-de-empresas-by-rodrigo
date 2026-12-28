import { describe, expect, it } from "vitest";
import { campaignById, campaigns } from "@/config/marketing";
import {
  campaignDemandBoost,
  campaignMoraleToday,
  campaignReputationToday,
  isCampaignActive,
  reputationTarget,
  stepReputation,
} from "./marketing";

describe("Marketing", () => {
  it("campanha só vale dentro do período", () => {
    const campaign = { id: "tv" as const, startedDay: 10, endsDay: 25 };
    expect(isCampaignActive(campaign, 9)).toBe(false);
    expect(isCampaignActive(campaign, 10)).toBe(true);
    expect(isCampaignActive(campaign, 24)).toBe(true);
    expect(isCampaignActive(campaign, 25)).toBe(false);
  });

  it("soma demanda, reputação e moral das campanhas ativas", () => {
    const active = [
      { id: "redes" as const, startedDay: 1, endsDay: 11 },
      { id: "eventos" as const, startedDay: 3, endsDay: 8 },
      { id: "tv" as const, startedDay: 20, endsDay: 35 },
    ];
    expect(campaignDemandBoost(active, 5)).toBeCloseTo(0.08 + 0.12, 5);
    expect(campaignReputationToday(active, 5)).toBeCloseTo(4 / 10 + 6 / 5, 5);
    expect(campaignMoraleToday(active, 5)).toBeCloseTo(3 / 5, 5);
    expect(campaignDemandBoost(active, 15)).toBe(0);
    expect(campaignDemandBoost(active, 40)).toBe(0);
  });

  it("reputação de equilíbrio depende da qualidade, do atendimento e da marca", () => {
    expect(reputationTarget({ quality: 72, service: 1, brandBase: 0 })).toBeCloseTo(32.8, 5);
    expect(reputationTarget({ quality: 90, service: 2, brandBase: 0 })).toBeCloseTo(44, 5);
    expect(reputationTarget({ quality: 80, service: 1, brandBase: 40 })).toBeCloseTo(76, 5);
    expect(reputationTarget({ quality: 10, service: 0, brandBase: 0 })).toBe(5);
  });

  it("reputação caminha para o alvo, soma campanhas e desconta o esquecimento", () => {
    const step = (reputation: number, gain: number) =>
      stepReputation({ reputation, target: 60, gain, drift: 0.035, decay: 0.1 });
    expect(step(50, 0)).toBeCloseTo(50.25, 5);
    expect(step(50, 2)).toBeCloseTo(52.25, 5);
    expect(step(100, 0)).toBeCloseTo(98.5, 5);
    expect(step(0, 0)).toBeCloseTo(2, 5);
  });

  it("catálogo de campanhas é coerente", () => {
    expect(campaigns).toHaveLength(4);
    for (const campaign of campaigns) {
      expect(campaign.days).toBeGreaterThan(0);
      expect(campaign.reputation).toBeGreaterThan(0);
      expect(campaign.costMonths).toBeGreaterThan(0);
      expect(campaignById(campaign.id)).toBe(campaign);
    }
  });
});
