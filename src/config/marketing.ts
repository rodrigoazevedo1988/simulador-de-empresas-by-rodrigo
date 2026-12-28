// Campanhas pagas de marketing. O custo é dado em meses de receita para valer tanto na
// empresa fundada quanto nos cenários reais; a reputação sobe ao longo dos dias da campanha.

export type CampaignId = "redes" | "influenciadores" | "eventos" | "tv";

export type Campaign = {
  id: CampaignId;
  name: string;
  channel: string;
  costMonths: number;
  days: number;
  reputation: number;
  demandPct: number;
  morale: number;
  detail: string;
};

export const campaigns: Campaign[] = [
  {
    id: "redes",
    name: "Redes sociais",
    channel: "Digital",
    costMonths: 0.12,
    days: 10,
    reputation: 4,
    demandPct: 0.08,
    morale: 0,
    detail: "Volume constante e barato. Sobe a reputação aos poucos.",
  },
  {
    id: "influenciadores",
    name: "Influenciadores",
    channel: "Digital",
    costMonths: 0.25,
    days: 7,
    reputation: 7,
    demandPct: 0.15,
    morale: 0,
    detail: "Pico rápido de atenção. Com a marca fraca, há risco de reação negativa.",
  },
  {
    id: "eventos",
    name: "Eventos",
    channel: "Presencial",
    costMonths: 0.35,
    days: 5,
    reputation: 6,
    demandPct: 0.12,
    morale: 3,
    detail: "Aproxima a marca do público e anima a equipe.",
  },
  {
    id: "tv",
    name: "TV",
    channel: "Mídia de massa",
    costMonths: 0.6,
    days: 15,
    reputation: 12,
    demandPct: 0.22,
    morale: 0,
    detail: "Campanha cara e longa, com o maior alcance.",
  },
];

export const campaignById = (id: CampaignId): Campaign =>
  campaigns.find((campaign) => campaign.id === id) ?? campaigns[0]!;

/** Intervalo mínimo entre duas campanhas, em dias. */
export const CAMPAIGN_GAP_DAYS = 3;

/** Abaixo desta reputação, influenciadores podem virar reação negativa. */
export const BACKLASH_REPUTATION = 40;
export const BACKLASH_CHANCE = 0.3;
