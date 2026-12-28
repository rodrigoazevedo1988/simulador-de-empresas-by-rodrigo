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
};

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

/** Força concorrente total numa região: o resto do mercado mais os bots presentes. */
export function competitorFor(
  bots: Bot[],
  regionId: string,
  profile: "b2b" | "b2c",
  elasticity: number,
  regionCompetition: number,
): number {
  let total = OUTSIDE[profile];
  for (const bot of bots) {
    if (!bot.active) continue;
    const presence = bot.presence[regionId] ?? 0;
    if (presence > 0) total += presence * botAttraction(bot, profile, elasticity);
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
}): { player: number; bots: Record<string, number> } {
  const weight = (profile: "b2b" | "b2c") =>
    profile === "b2b" ? input.b2bShare : 1 - input.b2bShare;
  const shares: Record<string, number> = {};
  let player = 0;
  for (const profile of ["b2b", "b2c"] as const) {
    const total =
      input.player[profile] +
      competitorFor(input.bots, input.regionId, profile, input.elasticity, input.regionCompetition);
    player += weight(profile) * (input.player[profile] / total);
    for (const bot of input.bots) {
      if (!bot.active) continue;
      const presence = bot.presence[input.regionId] ?? 0;
      if (presence <= 0) continue;
      shares[bot.id] =
        (shares[bot.id] ?? 0) +
        weight(profile) * ((presence * botAttraction(bot, profile, input.elasticity)) / total);
    }
  }
  return { player, bots: shares };
}

/** Um dia de movimento dos bots: crescem, expandem presença e às vezes viram notícia. */
export function stepBots(input: BotStepInput): { bots: Bot[]; rng: RngState; news: BotNews[] } {
  let rng = input.rng;
  const news: BotNews[] = [];
  const bots = input.bots.map((bot: Bot) => {
    const info = botProfiles[bot.profile];
    if (!bot.active) {
      if (input.day < bot.enteredDay) return bot;
      news.push({
        botId: bot.id,
        kind: "entrada",
        title: `${bot.name} entrou no mercado`,
        body: `${bot.name}, ledada por ${bot.ceo}, começou a disputar clientes. Perfil: ${info.name.toLowerCase()}. ${info.behavior}`,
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
