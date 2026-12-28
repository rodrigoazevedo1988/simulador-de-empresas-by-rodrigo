// Concorrentes: cinco perfis de comportamento, como no GDD, e nomes fictícios por setor.

export type BotProfile = "tubarao" | "tradicional" | "startup" | "premium" | "oportunista";

export type BotProfileInfo = {
  id: BotProfile;
  name: string;
  behavior: string;
  /** Preço como razão do preço de referência do setor. */
  price: number;
  quality: number;
  reputation: number;
  /** Intensidade de marketing, de 0 a 1. */
  marketing: number;
  /** Ritmo de crescimento da atratividade por trimestre. */
  growth: number;
  /** Chance trimestral de um salto ou de um revés. */
  volatility: number;
};

export const botProfiles: Record<BotProfile, BotProfileInfo> = {
  tubarao: {
    id: "tubarao",
    name: "Tubarão",
    behavior: "Guerra de preços. Tenta comprar rivais fracos.",
    price: 0.82,
    quality: 62,
    reputation: 52,
    marketing: 0.7,
    growth: 0.02,
    volatility: 0.05,
  },
  tradicional: {
    id: "tradicional",
    name: "Tradicional",
    behavior: "Lento e conservador. Difícil de quebrar.",
    price: 1,
    quality: 74,
    reputation: 66,
    marketing: 0.3,
    growth: 0.03,
    volatility: 0.02,
  },
  startup: {
    id: "startup",
    name: "Startup Hype",
    behavior: "Cresce rápido com dinheiro de investidor. Pode explodir ou implodir.",
    price: 0.9,
    quality: 70,
    reputation: 48,
    marketing: 0.9,
    growth: 0.08,
    volatility: 0.22,
  },
  premium: {
    id: "premium",
    name: "Premium",
    behavior: "Preço alto, foco em qualidade e marca.",
    price: 1.35,
    quality: 88,
    reputation: 78,
    marketing: 0.5,
    growth: 0.02,
    volatility: 0.03,
  },
  oportunista: {
    id: "oportunista",
    name: "Oportunista",
    behavior: "Copia produtos de sucesso e entra em nichos abertos.",
    price: 0.95,
    quality: 66,
    reputation: 50,
    marketing: 0.4,
    growth: 0.03,
    volatility: 0.08,
  },
};

export type BotIdentity = { name: string; ceo: string; symbol: string; color: string };

export const botIdentities: Record<string, BotIdentity[]> = {
  tech: [
    { name: "Nuvem Ágil", ceo: "Helena Prado", symbol: "NA", color: "#6aa7e8" },
    { name: "Bituca Labs", ceo: "Otávio Guerra", symbol: "BL", color: "#b58be0" },
    { name: "Sinal Verde", ceo: "Marta Teles", symbol: "SV", color: "#7fc59a" },
    { name: "Cubo Digital", ceo: "Renato Bastos", symbol: "CD", color: "#e0b062" },
    { name: "Vetor Sistemas", ceo: "Lívia Nunes", symbol: "VS", color: "#e08a8a" },
  ],
  retail: [
    { name: "Preço Bom", ceo: "Valdir Rocha", symbol: "PB", color: "#e0b062" },
    { name: "Casa & Coisa", ceo: "Sônia Meireles", symbol: "CC", color: "#6aa7e8" },
    { name: "Bazar Popular", ceo: "Juca Freitas", symbol: "BP", color: "#e08a8a" },
    { name: "Vitrine Viva", ceo: "Camila Lopes", symbol: "VV", color: "#b58be0" },
    { name: "Compra Certa", ceo: "Nelson Alencar", symbol: "CR", color: "#7fc59a" },
  ],
  food: [
    { name: "Sabor & Brasa", ceo: "Dona Neide", symbol: "SB", color: "#e08a8a" },
    { name: "Marmita Express", ceo: "Tiago Farias", symbol: "ME", color: "#e0b062" },
    { name: "Pão & Prosa", ceo: "Rosa Tavares", symbol: "PP", color: "#b58be0" },
    { name: "Cantina da Vila", ceo: "Beto Salles", symbol: "CV", color: "#7fc59a" },
    { name: "Grelha Boa", ceo: "Lúcia Moraes", symbol: "GB", color: "#6aa7e8" },
  ],
  industry: [
    { name: "Metalúrgica Rocha", ceo: "Afonso Rocha", symbol: "MR", color: "#8a94a6" },
    { name: "Forja Nova", ceo: "Irene Campos", symbol: "FN", color: "#e0b062" },
    { name: "Aço & Arte", ceo: "Paulo Quental", symbol: "AA", color: "#6aa7e8" },
    { name: "Usina Leve", ceo: "Carla Benevides", symbol: "UL", color: "#7fc59a" },
    { name: "Precisão Industrial", ceo: "Mário Peixoto", symbol: "PI", color: "#b58be0" },
  ],
};

/** Quantidade de concorrentes por dificuldade e o dia em que cada um entra. */
export const botRoster: Record<string, Array<{ profile: BotProfile; enterDay: number }>> = {
  Arcade: [
    { profile: "tradicional", enterDay: 1 },
    { profile: "oportunista", enterDay: 1 },
    { profile: "startup", enterDay: 60 },
  ],
  Carreira: [
    { profile: "tradicional", enterDay: 1 },
    { profile: "tubarao", enterDay: 1 },
    { profile: "startup", enterDay: 45 },
    { profile: "oportunista", enterDay: 120 },
  ],
  Hardcore: [
    { profile: "tradicional", enterDay: 1 },
    { profile: "tubarao", enterDay: 1 },
    { profile: "premium", enterDay: 30 },
    { profile: "startup", enterDay: 60 },
    { profile: "oportunista", enterDay: 120 },
  ],
};
