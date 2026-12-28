// Bots concorrentes: entrada, crescimento por perfil, notícias e saída do mercado.
// A atratividade de cada bot usa a mesma fórmula da empresa do jogador.

import { botIdentities, botProfiles, botRoster, type BotProfile } from "@/config/bots";
import { rngNext, rngRange, type RngState } from "./rng";
import { clamp } from "./util";

export type Bot = {
  id: string;
  name: string;
  ceo: string;
  symbol: string;
  color: string;
  profile: BotProfile;
  /** Preço como razão do preço de referência do setor. */
  price: number;
  quality: number;
  reputation: number;
  /** Intensidade de marketing, de 0 a 1. */
  marketing: number;
  /** Presença por região, de 0 a 1. */
  presence: Record<string, number>;
  active: boolean;
  enteredDay: number;
  exitedDay: number | null;
  acquiredByPlayer?: boolean | undefined;
};

export type MarketIntel = {
  botId: string;
  expiresDay: number;
  health: "solida" | "pressionada" | "fragil";
  nextMove: string;
  vulnerableToMA: boolean;
};

export type CounterCampaign = {
  botId: string;
  untilDay: number;
  penalty: number;
};

export type MarketTacticsState = {
  intel: MarketIntel[];
  counterCampaigns: CounterCampaign[];
  acquisitions: number;
  espionageCount: number;
  counterCount: number;
  lastActionDay: Record<string, number>;
};

export const SPY_DURATION_DAYS = 30;
export const COUNTER_DURATION_DAYS = 20;
export const COUNTER_PENALTY = 0.22;
export const COUNTER_COOLDOWN_DAYS = 15;

export function emptyMarketTactics(): MarketTacticsState {
  return {
    intel: [],
    counterCampaigns: [],
    acquisitions: 0,
    espionageCount: 0,
    counterCount: 0,
    lastActionDay: {},
  };
}

export type BotNewsKind = "entrada" | "preco" | "rodada" | "implosao" | "copia" | "expansao";

export type BotNews = { botId: string; kind: BotNewsKind; title: string; body: string };

export type BotStepInput = {
  bots: Bot[];
  day: number;
  hqRegionId: string;
  /** Regiões onde o jogador está presente; os oportunistas evitam essas. */
  playerRegions: string[];
  /** Regiões disponíveis no mapa. */
  regionIds: string[];
  player: { price: number; quality: number; reputation: number };
  rng: RngState;
};

/** Força do "resto do mercado" que não é nenhum bot nomeado. */
const OUTSIDE = { b2b: 0.55, b2c: 0.45 } as const;
/** Presença inicial na região-sede e limite de presença por região. */
const INITIAL_PRESENCE = 0.25;
const MAX_PRESENCE = 0.6;

export function createBots(
  sector: string,
  difficulty: string,
  hqRegionId: string,
  rng: RngState,
): { bots: Bot[]; rng: RngState } {
  const roster = botRoster[difficulty] ?? botRoster["Carreira"]!;
  const identities = botIdentities[sector] ?? botIdentities["tech"]!;
  let state = rng;
  const bots = roster.map((entry, index) => {
    const info = botProfiles[entry.profile];
    const identity = identities[index % identities.length]!;
    const jitter = rngRange(state, -0.05, 0.05);
    state = jitter.state;
    return {
      id: `bot-${entry.profile}-${index}`,
      name: identity.name,
      ceo: identity.ceo,
      symbol: identity.symbol,
      color: identity.color,
      profile: entry.profile,
      price: info.price * (1 + jitter.value),
      quality: info.quality,
      reputation: info.reputation,
      marketing: info.marketing,
      presence: { [hqRegionId]: INITIAL_PRESENCE },
      active: false,
      enteredDay: entry.enterDay,
      exitedDay: null,
      acquiredByPlayer: false,
    };
  });
  return { bots, rng: state };
}

export function botAttraction(bot: Bot, profile: "b2b" | "b2c", elasticity: number): number {
  const quality = Math.max(0.1, bot.quality) / 70;
  const brand = Math.max(0.2, bot.reputation / 50);
  const qualityWeight = profile === "b2b" ? 1.2 : 0.75;
  const brandWeight = profile === "b2b" ? 0.65 : 1;
  const priceElasticity = elasticity * (profile === "b2b" ? 0.75 : 1.15);
  const marketing = 1 + 0.1 * bot.marketing;
  return (
    (Math.pow(quality, qualityWeight) * Math.pow(brand, brandWeight) * marketing) /
    Math.pow(Math.max(0.2, bot.price), priceElasticity)
  );
}

function activeCounterMultiplier(
  campaigns: CounterCampaign[] | undefined,
  botId: string,
  day: number | undefined,
): number {
  if (!campaigns || day === undefined) return 1;
  const active = campaigns.find((item) => item.botId === botId && item.untilDay >= day);
  return active ? clamp(1 - active.penalty, 0.5, 1) : 1;
}

/** Força concorrente total numa região: o resto do mercado mais os bots presentes. */
export function competitorFor(
  bots: Bot[],
  regionId: string,
  profile: "b2b" | "b2c",
  elasticity: number,
  regionCompetition: number,
  counterCampaigns?: CounterCampaign[],
  day?: number,
): number {
  let total = OUTSIDE[profile];
  for (const bot of bots) {
    if (!bot.active) continue;
    const presence = bot.presence[regionId] ?? 0;
    if (presence > 0) {
      const mult = activeCounterMultiplier(counterCampaigns, bot.id, day);
      total += presence * botAttraction(bot, profile, elasticity) * mult;
    }
  }
  return total * regionCompetition;
}

/** Participação de cada empresa no mercado de uma região, para o ranking. */
export function marketShares(input: {
  bots: Bot[];
  regionId: string;
  elasticity: number;
  b2bShare: number;
  regionCompetition: number;
  player: { b2b: number; b2c: number };
  counterCampaigns?: CounterCampaign[];
  day?: number;
}): { player: number; bots: Record<string, number> } {
  const weight = (profile: "b2b" | "b2c") =>
    profile === "b2b" ? input.b2bShare : 1 - input.b2bShare;
  const shares: Record<string, number> = {};
  let player = 0;
  for (const profile of ["b2b", "b2c"] as const) {
    const total =
      input.player[profile] +
      competitorFor(
        input.bots,
        input.regionId,
        profile,
        input.elasticity,
        input.regionCompetition,
        input.counterCampaigns,
        input.day,
      );
    player += weight(profile) * (input.player[profile] / total);
    for (const bot of input.bots) {
      if (!bot.active) continue;
      const presence = bot.presence[input.regionId] ?? 0;
      if (presence <= 0) continue;
      const mult = activeCounterMultiplier(input.counterCampaigns, bot.id, input.day);
      shares[bot.id] =
        (shares[bot.id] ?? 0) +
        weight(profile) *
          ((presence * botAttraction(bot, profile, input.elasticity) * mult) / total);
    }
  }
  return { player, bots: shares };
}

/** Custo de consultoria de inteligência competitiva para espionar um rival. */
export function spyCostFor(monthlyRevenue: number): number {
  return Math.max(4_000, Math.round(Math.max(10_000, monthlyRevenue) * 0.14));
}

/** Custo de uma campanha de contra-ataque comercial focada em um rival. */
export function counterCostFor(monthlyRevenue: number): number {
  return Math.max(8_000, Math.round(Math.max(10_000, monthlyRevenue) * 0.28));
}

/** Gera relatório de inteligência competitiva sobre um rival sem consumir o PRNG principal. */
export function spyOnBot(bot: Bot, day: number, share: number, rng: RngState): MarketIntel {
  const seed =
    (rng ^ Math.imul(day, 1597334677) ^ Math.imul(bot.name.length, 3812015801)) >>> 0 || 1;
  const roll = rngNext(seed).value;
  const vulnerableToMA =
    bot.profile === "startup" ||
    bot.profile === "oportunista" ||
    share <= 0.18 ||
    bot.reputation <= 56;
  const health: MarketIntel["health"] =
    bot.profile === "startup" && (bot.reputation < 55 || roll < 0.45)
      ? "fragil"
      : vulnerableToMA || bot.reputation < 64
        ? "pressionada"
        : "solida";
  const nextMoveByProfile: Record<BotProfile, string> = {
    tubarao:
      bot.price < 0.85
        ? "Margem comprimida após guerra de preços; prepara novo corte seletivo na sede."
        : "Estuda corte agressivo de 7% para roubar contas sensíveis a preço.",
    tradicional: "Estrutura pesada e previsível; avalia abrir unidade fora da capital.",
    premium: "Mantém ticket alto e margem gorda; vulnerável apenas se você elevar qualidade.",
    startup:
      health === "fragil"
        ? "Queima de caixa acelerada; sócios já sondam compradores estratégicos."
        : "Busca nova rodada com fundos da Faria Lima para bancar mídia paga.",
    oportunista: "Monitora sua tabela e prepara oferta quase idêntica com leve desconto.",
  };
  return {
    botId: bot.id,
    expiresDay: day + SPY_DURATION_DAYS,
    health,
    nextMove: nextMoveByProfile[bot.profile],
    vulnerableToMA,
  };
}

/** Cria uma campanha de contra-ataque ativa por 20 dias contra o rival. */
export function counterAttackBot(botId: string, day: number): CounterCampaign {
  return {
    botId,
    untilDay: day + COUNTER_DURATION_DAYS,
    penalty: COUNTER_PENALTY,
  };
}

/** Avalia elegibilidade e preço estimado de aquisição (M&A) de um concorrente. */
export function acquisitionCheck(input: {
  bot: Bot;
  share: number;
  monthlyRevenue: number;
  intel: MarketIntel | undefined;
  day: number;
}): { eligible: boolean; price: number; reason: string } {
  const { bot, share, monthlyRevenue, intel, day } = input;
  const validIntel = intel && intel.expiresDay >= day ? intel : undefined;
  const basePrice = Math.max(
    60_000,
    Math.round(Math.max(25_000, monthlyRevenue) * (1.8 + Math.max(0.05, share) * 7.5)),
  );
  const price = validIntel ? Math.round(basePrice * 0.88) : basePrice;

  if (!bot.active) {
    return {
      eligible: false,
      price,
      reason: bot.acquiredByPlayer
        ? "Concorrente já integrado à sua operação."
        : "Concorrente fora de operação.",
    };
  }
  const vulnerable =
    bot.profile === "startup" ||
    bot.profile === "oportunista" ||
    share <= 0.18 ||
    bot.reputation <= 56 ||
    validIntel?.vulnerableToMA === true;

  if (!vulnerable) {
    return {
      eligible: false,
      price,
      reason:
        "Rival grande demais para venda amigável; enfraqueça com contra-ataque ou espione primeiro.",
    };
  }

  return {
    eligible: true,
    price,
    reason: validIntel
      ? "Due diligence ativa (12% de desconto na negociação)."
      : "Aceita oferta de aquisição; espionar antes reduz o múltiplo.",
  };
}

/** Remove o rival adquirido da disputa ativa e marca sua incorporação pelo jogador. */
export function acquireBotInList(
  bots: Bot[],
  botId: string,
  day: number,
): { bots: Bot[]; acquired: Bot | null } {
  let acquired: Bot | null = null;
  const next = bots.map((bot) => {
    if (bot.id !== botId || !bot.active) return bot;
    acquired = { ...bot, active: false, exitedDay: day, acquiredByPlayer: true };
    return acquired;
  });
  return { bots: next, acquired };
}

/** Um dia de movimento dos bots: crescem, expandem presença e às vezes viram notícia. */
export function stepBots(input: BotStepInput): { bots: Bot[]; rng: RngState; news: BotNews[] } {
  let rng = input.rng;
  const news: BotNews[] = [];
  const bots = input.bots.map((bot: Bot) => {
    const info = botProfiles[bot.profile];
    if (!bot.active) {
      if (bot.exitedDay !== null || bot.acquiredByPlayer || input.day < bot.enteredDay) return bot;
      news.push({
        botId: bot.id,
        kind: "entrada",
        title: `${bot.name} entrou no mercado`,
        body: `${bot.name}, liderada por ${bot.ceo}, começou a disputar clientes. Perfil: ${info.name.toLowerCase()}. ${info.behavior}`,
      });
      return { ...bot, active: true };
    }

    const daily = info.growth / 90;
    const shockRoll = rngNext(rng);
    rng = shockRoll.state;
    const presence = { ...bot.presence };
    for (const regionId of Object.keys(presence)) {
      presence[regionId] = clamp((presence[regionId] ?? 0) + 0.0003, 0, MAX_PRESENCE);
    }

    let { price, quality, reputation, marketing } = bot;
    let active = true;
    let exitedDay = bot.exitedDay;

    if (bot.profile === "tubarao") {
      price = Math.max(0.7, price * (1 - 0.0004));
      reputation = clamp(reputation * (1 + daily * 0.5), 20, 95);
    } else if (bot.profile === "tradicional") {
      quality = clamp(quality * (1 + daily * 0.6), 30, 92);
      reputation = clamp(reputation * (1 + daily * 0.6), 20, 92);
    } else if (bot.profile === "premium") {
      price = Math.min(1.5, price * (1 + 0.0002));
      quality = clamp(quality * (1 + daily * 0.4), 30, 98);
      reputation = clamp(reputation * (1 + daily * 0.5), 20, 98);
    } else if (bot.profile === "startup") {
      quality = clamp(quality * (1 + daily * 1.2), 30, 95);
      reputation = clamp(reputation * (1 + daily), 15, 95);
      if (shockRoll.value < info.volatility / 90) {
        const kindRoll = rngNext(rng);
        rng = kindRoll.state;
        if (kindRoll.value < 0.55) {
          quality = clamp(quality + 5, 30, 95);
          reputation = clamp(reputation + 10, 15, 95);
          marketing = clamp(marketing + 0.2, 0, 1);
          news.push({
            botId: bot.id,
            kind: "rodada",
            title: `${bot.name} capta nova rodada`,
            body: `A ${bot.name} levantou dinheiro novo e deve acelerar o crescimento nas próximas semanas.`,
          });
        } else {
          active = false;
          exitedDay = input.day;
          news.push({
            botId: bot.id,
            kind: "implosao",
            title: `${bot.name} fecha as portas`,
            body: `Sem dinheiro para continuar, a ${bot.name} encerrou as operações. Os clientes dela estão de volta ao mercado.`,
          });
        }
      }
    } else {
      // Oportunista: copia a empresa do jogador e procura regiões onde ele não está.
      quality = clamp(quality + (input.player.quality - 4 - quality) * 0.01, 30, 95);
      price = clamp(price + (input.player.price * 0.97 - price) * 0.01, 0.6, 1.6);
      reputation = clamp(reputation * (1 + daily * 0.4), 15, 90);
      const open = input.regionIds.filter(
        (id) => !(id in presence) && !input.playerRegions.includes(id),
      );
      const expandRoll = rngNext(rng);
      rng = expandRoll.state;
      if (open.length > 0 && expandRoll.value < 1 / 60) {
        const pick = rngNext(rng);
        rng = pick.state;
        const regionId = open[Math.floor(pick.value * open.length)] ?? open[0]!;
        presence[regionId] = 0.2;
        news.push({
          botId: bot.id,
          kind: "copia",
          title: `${bot.name} copia seu produto`,
          body: `A ${bot.name} lançou uma oferta parecida com a sua e abriu uma operação numa região onde você ainda não está.`,
        });
      }
    }

    if (active && bot.profile === "tradicional") {
      const expandRoll = rngNext(rng);
      rng = expandRoll.state;
      const open = input.regionIds.filter((id) => !(id in presence));
      if (open.length > 0 && expandRoll.value < 1 / 150) {
        presence[open[0]!] = 0.2;
        news.push({
          botId: bot.id,
          kind: "expansao",
          title: `${bot.name} abre nova unidade`,
          body: `A ${bot.name} abriu uma unidade em outra região e passou a atender mais clientes.`,
        });
      }
    }

    if (active && bot.profile === "tubarao") {
      const cutRoll = rngNext(rng);
      rng = cutRoll.state;
      if (cutRoll.value < 1 / 75) {
        price = Math.max(0.68, price * 0.93);
        news.push({
          botId: bot.id,
          kind: "preco",
          title: `${bot.name} corta preços`,
          body: `A ${bot.name} reduziu os preços em 7% e está fazendo campanha. Parte dos seus clientes pode migrar.`,
        });
      }
    }

    return { ...bot, price, quality, reputation, marketing, presence, active, exitedDay };
  });
  return { bots, rng, news };
}
