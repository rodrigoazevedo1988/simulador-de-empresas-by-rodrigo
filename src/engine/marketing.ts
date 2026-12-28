// Marketing: campanhas ativas e dinâmica da reputação.

import { campaignById, type CampaignId } from "@/config/marketing";
import { clamp } from "./util";

export type ActiveCampaign = { id: CampaignId; startedDay: number; endsDay: number };

export function isCampaignActive(campaign: ActiveCampaign, day: number): boolean {
  return day >= campaign.startedDay && day < campaign.endsDay;
}

export function activeCampaigns(campaigns: ActiveCampaign[], day: number): ActiveCampaign[] {
  return campaigns.filter((campaign) => isCampaignActive(campaign, day));
}

/** Soma dos impulsos de demanda das campanhas ativas (0,15 = +15%). */
export function campaignDemandBoost(campaigns: ActiveCampaign[], day: number): number {
  return activeCampaigns(campaigns, day).reduce(
    (total, campaign) => total + campaignById(campaign.id).demandPct,
    0,
  );
}

/** Reputação que as campanhas ativas acrescentam por dia. */
export function campaignReputationToday(campaigns: ActiveCampaign[], day: number): number {
  return activeCampaigns(campaigns, day).reduce((total, campaign) => {
    const config = campaignById(campaign.id);
    return total + config.reputation / config.days;
  }, 0);
}

export function campaignMoraleToday(campaigns: ActiveCampaign[], day: number): number {
  return activeCampaigns(campaigns, day).reduce((total, campaign) => {
    const config = campaignById(campaign.id);
    return total + config.morale / config.days;
  }, 0);
}

/**
 * Reputação de equilíbrio: depende da qualidade do produto, do nível de atendimento e do
 * patrimônio de marca (cenários reais chegam com uma reputação alta que não se perde de vez).
 */
export function reputationTarget(input: {
  quality: number;
  service: number;
  brandBase: number;
}): number {
  return clamp(36 + 0.4 * (input.quality - 40) + 4 * (input.service - 1) + input.brandBase, 5, 97);
}

export function stepReputation(input: {
  reputation: number;
  target: number;
  gain: number;
  drift: number;
  decay: number;
}): number {
  const next =
    input.reputation + (input.target - input.reputation) * input.drift + input.gain - input.decay;
  return clamp(next, 0, 100);
}
