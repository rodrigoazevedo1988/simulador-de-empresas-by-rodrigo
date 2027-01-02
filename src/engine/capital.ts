import type { Company } from "@/config/game";
import type { InsolvencyLevel } from "./insolvency";
import type { PhaseId } from "./phases";
import { rngNext } from "./rng";

export type VcRoundId = "seed" | "serie-a" | "serie-b";
export type DividendPolicy = 0 | 0.25 | 0.5;

export type VcRoundRecord = {
  id: VcRoundId;
  name: string;
  investor: string;
  day: number;
  raised: number;
  dilutionPct: number;
  postMoney: number;
};

export type SharePricePoint = {
  day: number;
  price: number;
};

export type IpoState = {
  ticker: string;
  ipoDay: number;
  ipoPrice: number;
  sharePrice: number;
  totalShares: number;
  freeFloatPct: number;
  dividendPolicy: DividendPolicy;
  totalDividendsPaid: number;
  buybackSpent: number;
  priceHistory: SharePricePoint[];
};

export type CapitalState = {
  treasuryBalance: number;
  treasuryYieldTotal: number;
  lastTreasuryYield: number;
  rounds: VcRoundRecord[];
  ipo: IpoState | null;
};

export const IPO_TOTAL_SHARES = 1_000_000;
export const IPO_FREE_FLOAT_PCT = 20;
export const IPO_MIN_VALUATION = 1_500_000;

export function emptyCapitalState(): CapitalState {
  return {
    treasuryBalance: 0,
    treasuryYieldTotal: 0,
    lastTreasuryYield: 0,
    rounds: [],
    ipo: null,
  };
}

/** Taxa líquida anual da Tesouraria (Tesouro Selic / CDB 98,5% do CDI). */
export function treasuryAnnualRate(selic: number): number {
  return Math.max(0.02, selic * 0.985);
}

/** Rendimento composto mensal da aplicação em Tesouraria. */
export function monthlyTreasuryYield(balance: number, selic: number): number {
  if (balance <= 0) return 0;
  const annual = treasuryAnnualRate(selic);
  const monthlyRate = Math.pow(1 + annual, 1 / 12) - 1;
  return Math.round(balance * monthlyRate);
}

/** Projeção diária média de rendimento da Tesouraria. */
export function dailyTreasuryProjection(balance: number, selic: number): number {
  return monthlyTreasuryYield(balance, selic) / 30;
}

/** Valores sugeridos para aplicar ou resgatar rapidamente na Tesouraria. */
export function treasuryPresets(available: number): number[] {
  if (available < 1000) return [];
  const fractions = [0.25, 0.5, 0.75];
  const step = available >= 1_000_000 ? 50_000 : available >= 100_000 ? 5_000 : 1_000;
  const unique = new Set<number>();
  for (const frac of fractions) {
    const rounded = Math.floor((available * frac) / step) * step;
    if (rounded >= 1000 && rounded <= available) unique.add(rounded);
  }
  const all = Math.floor(available);
  if (all >= 1000 && unique.size < 3) unique.add(all);
  return [...unique].sort((a, b) => a - b);
}

export type VcRoundOffer = {
  id: VcRoundId;
  name: string;
  investor: string;
  thesis: string;
  dilutionPct: number;
  preMoney: number;
  raiseAmount: number;
  postMoney: number;
  nextEquity: number;
  raised: boolean;
  eligible: boolean;
  requirement: string;
};

/** Calcula ofertas de rodadas de Venture Capital disponíveis conforme porte, receita e valuation. */
export function vcRoundOffers(input: {
  day: number;
  phase: PhaseId;
  valuation: number;
  cumulativeRevenue: number;
  equity: number;
  insolvencyLevel: InsolvencyLevel;
  capital: CapitalState;
}): VcRoundOffer[] {
  const { day, phase, valuation, cumulativeRevenue, equity, insolvencyLevel, capital } = input;
  const doneIds = new Set(capital.rounds.map((round) => round.id));
  const isPublic = capital.ipo !== null;
  const distressed = insolvencyLevel === "recuperacao" || insolvencyLevel === "falencia";

  const specs: Array<{
    id: VcRoundId;
    name: string;
    investor: string;
    thesis: string;
    dilutionPct: number;
    minPreMoney: number;
    valuationMult: number;
    minEquity: number;
    check: () => { ok: boolean; requirement: string };
  }> = [
    {
      id: "seed",
      name: "Rodada Seed",
      investor: "Canary & Kaszek Brasil",
      thesis: "Capital inicial para acelerar produto, equipe comercial e expansão da sede.",
      dilutionPct: 12,
      minPreMoney: 260_000,
      valuationMult: 1.15,
      minEquity: 30,
      check: () => {
        if (day < 15 && phase === "garagem") {
          return { ok: false, requirement: "Disponível a partir do dia 15 ou na fase Startup." };
        }
        return { ok: true, requirement: "Pronta para assinatura de term-sheet." };
      },
    },
    {
      id: "serie-a",
      name: "Série A",
      investor: "Monashees & Valor Capital",
      thesis:
        "Cheque institucional para abrir filiais regionais e consolidar liderança de mercado.",
      dilutionPct: 15,
      minPreMoney: 1_200_000,
      valuationMult: 1.25,
      minEquity: 28,
      check: () => {
        if (phase === "garagem") {
          return { ok: false, requirement: "Requer porte Startup, PME ou Grande Empresa." };
        }
        if (cumulativeRevenue < 150_000 && !doneIds.has("seed")) {
          return {
            ok: false,
            requirement: "Requer R$ 150 mil de receita acumulada ou Rodada Seed concluída.",
          };
        }
        return { ok: true, requirement: "Pronta para captação institucional." };
      },
    },
    {
      id: "serie-b",
      name: "Série B",
      investor: "General Atlantic LatAm",
      thesis: "Rodada de crescimento pré-IPO para escala nacional, M&A e preparação para a B3.",
      dilutionPct: 15,
      minPreMoney: 5_500_000,
      valuationMult: 1.3,
      minEquity: 25,
      check: () => {
        if (phase !== "pme" && phase !== "grande") {
          return { ok: false, requirement: "Requer porte PME ou Grande Empresa." };
        }
        if (cumulativeRevenue < 1_000_000) {
          return { ok: false, requirement: "Requer R$ 1 milhão em receita acumulada." };
        }
        return { ok: true, requirement: "Elegível para rodada de crescimento pré-IPO." };
      },
    },
  ];

  return specs.map((spec) => {
    const existing = capital.rounds.find((round) => round.id === spec.id);
    const preMoney = existing
      ? Math.max(0, existing.postMoney - existing.raised)
      : Math.round(Math.max(spec.minPreMoney, valuation * spec.valuationMult) / 1000) * 1000;
    const raiseAmount = existing
      ? existing.raised
      : Math.round((preMoney * (spec.dilutionPct / (100 - spec.dilutionPct))) / 1000) * 1000;
    const postMoney = existing ? existing.postMoney : preMoney + raiseAmount;
    const nextEquity = Math.max(10, Math.round(equity * (1 - spec.dilutionPct / 100)));

    let eligible = !existing && !isPublic && !distressed && equity >= spec.minEquity;
    let requirement = existing
      ? `Concluída no dia ${existing.day}.`
      : isPublic
        ? "Empresa já listada na B3."
        : distressed
          ? "Indisponível em recuperação judicial ou falência."
          : equity < spec.minEquity
            ? `Participação dos sócios abaixo do mínimo (${spec.minEquity}%).`
            : "";

    if (eligible) {
      const gate = spec.check();
      eligible = gate.ok;
      requirement = gate.requirement;
    }

    return {
      id: spec.id,
      name: spec.name,
      investor: spec.investor,
      thesis: spec.thesis,
      dilutionPct: spec.dilutionPct,
      preMoney,
      raiseAmount,
      postMoney,
      nextEquity,
      raised: Boolean(existing),
      eligible,
      requirement,
    };
  });
}

export type CapTableBreakdown = {
  founderPct: number;
  vcPct: number;
  freeFloatPct: number;
  angelPct: number;
};

/** Calcula composição societária somando exatamente 100%. */
export function capTableFor(equity: number, capital: CapitalState): CapTableBreakdown {
  const founderPct = Math.max(0, Math.min(100, Math.round(equity)));
  const freeFloatPct = capital.ipo
    ? Math.max(0, Math.min(100 - founderPct, Math.round(capital.ipo.freeFloatPct)))
    : 0;
  const remaining = Math.max(0, 100 - founderPct - freeFloatPct);
  const vcRaw = capital.rounds.reduce((sum, round) => sum + round.dilutionPct, 0);
  const vcPct = Math.min(remaining, Math.round(vcRaw));
  const angelPct = Math.max(0, remaining - vcPct);
  return { founderPct, vcPct, freeFloatPct, angelPct };
}

/** Gera ticker padrão B3 (4 letras + dígito 3) a partir do nome da empresa. */
export function defaultTickerFor(companyName: string): string {
  const letters = companyName
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z]/g, "");
  const root = (letters + "FNDR").slice(0, 4);
  return `${root}3`;
}

/** Normaliza entrada do usuário para um ticker B3 válido (4 letras maiúsculas + 3 ou 4). */
export function normalizeTicker(raw: string, fallbackName: string): string {
  const clean = raw
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
  const letters = clean.replace(/[^A-Z]/g, "");
  const digit = clean.endsWith("4") ? "4" : "3";
  if (letters.length >= 4) return `${letters.slice(0, 4)}${digit}`;
  return defaultTickerFor(fallbackName);
}

export type IpoCheckItem = {
  id: string;
  label: string;
  detail: string;
  met: boolean;
};

export type IpoReadiness = {
  eligible: boolean;
  checks: IpoCheckItem[];
  proceeds: number;
  initialPrice: number;
  freeFloatPct: number;
  postIpoEquity: number;
};

/** Avalia prontidão da empresa para abrir capital (IPO) na B3. */
export function ipoReadiness(input: {
  company: Company;
  phase: PhaseId;
  valuation: number;
  profitableMonths: number;
  cumulativeRevenue: number;
  equity: number;
  insolvencyLevel: InsolvencyLevel;
  capital: CapitalState;
}): IpoReadiness {
  const {
    company,
    phase,
    valuation,
    profitableMonths,
    cumulativeRevenue,
    equity,
    insolvencyLevel,
    capital,
  } = input;

  const scaleOk = phase === "pme" || phase === "grande";
  const valOk = valuation >= IPO_MIN_VALUATION;
  const trackOk =
    profitableMonths >= 2 || cumulativeRevenue >= 1_000_000 || Boolean(company.realCompanyId);
  const govOk = insolvencyLevel !== "recuperacao" && insolvencyLevel !== "falencia" && equity >= 25;

  const checks: IpoCheckItem[] = [
    {
      id: "porte",
      label: "Porte mínimo PME ou Grande Empresa",
      detail: scaleOk ? `Porte atual: ${phase.toUpperCase()}` : `Ainda em ${phase}`,
      met: scaleOk,
    },
    {
      id: "valuation",
      label: "Valuation mínimo de R$ 1,5 milhão",
      detail: valOk ? "Valuation elegível para oferta" : "Abaixo do piso de listagem",
      met: valOk,
    },
    {
      id: "historico",
      label: "2 meses lucrativos ou R$ 1 mi em receita acumulada",
      detail: trackOk ? `${profitableMonths} meses no azul` : `${profitableMonths}/2 meses no azul`,
      met: trackOk,
    },
    {
      id: "governanca",
      label: "Governança regular e participação mínima de 25%",
      detail: govOk ? `Sócios com ${equity}%` : "Regularize caixa ou participação",
      met: govOk,
    },
  ];

  const baseVal = Math.max(IPO_MIN_VALUATION, valuation);
  const proceeds =
    Math.round((baseVal * (IPO_FREE_FLOAT_PCT / (100 - IPO_FREE_FLOAT_PCT))) / 1000) * 1000;
  const postMoney = baseVal + proceeds;
  const initialPrice = Math.max(1, Number((postMoney / IPO_TOTAL_SHARES).toFixed(2)));
  const postIpoEquity = Math.max(15, Math.round(equity * (1 - IPO_FREE_FLOAT_PCT / 100)));

  return {
    eligible: capital.ipo === null && checks.every((c) => c.met),
    checks,
    proceeds,
    initialPrice,
    freeFloatPct: IPO_FREE_FLOAT_PCT,
    postIpoEquity,
  };
}

/** Cria o estado inicial da empresa listada na B3 após o toque de campainha do IPO. */
export function createIpoState(input: {
  ticker: string;
  day: number;
  initialPrice: number;
}): IpoState {
  return {
    ticker: input.ticker,
    ipoDay: input.day,
    ipoPrice: input.initialPrice,
    sharePrice: input.initialPrice,
    totalShares: IPO_TOTAL_SHARES,
    freeFloatPct: IPO_FREE_FLOAT_PCT,
    dividendPolicy: 0.25,
    totalDividendsPaid: 0,
    buybackSpent: 0,
    priceHistory: [{ day: input.day, price: input.initialPrice }],
  };
}

/** Atualiza a cotação diária na B3 de forma determinística combinando fundamentos, dividendos e Ibovespa. */
export function stepPublicStock(input: {
  ipo: IpoState;
  day: number;
  valuation: number;
  treasuryBalance: number;
  reputation: number;
  ibovespaChangePct: number;
  rng: number;
}): { ipo: IpoState; rng: number } {
  const { ipo, day, valuation, treasuryBalance, reputation, ibovespaChangePct } = input;
  const roll = rngNext(input.rng);
  const noise = (roll.value - 0.5) * 0.026; // ±1.3% de ruído diário de pregão

  const dividendMult =
    ipo.dividendPolicy === 0.5 ? 1.05 : ipo.dividendPolicy === 0.25 ? 1.02 : 0.985;
  const repMult = 1 + (reputation - 50) * 0.0022;
  const b3Pulse = 1 + Math.max(-0.03, Math.min(0.03, ibovespaChangePct * 0.004));

  const fundamentalValue = Math.max(
    ipo.ipoPrice * ipo.totalShares * 0.2,
    valuation + treasuryBalance,
  );
  const targetPrice = (fundamentalValue / ipo.totalShares) * dividendMult * repMult * b3Pulse;

  const blended = ipo.sharePrice * 0.82 + targetPrice * 0.18;
  const nextPrice = Math.max(0.5, Number((blended * (1 + noise)).toFixed(2)));
  const history = [
    ...ipo.priceHistory.filter((point) => point.day !== day),
    { day, price: nextPrice },
  ].slice(-60);

  return {
    ipo: {
      ...ipo,
      sharePrice: nextPrice,
      priceHistory: history,
    },
    rng: roll.state,
  };
}

/** Calcula o pagamento mensal de dividendos aos acionistas minoritários quando há lucro líquido positivo. */
export function computeMonthlyDividend(input: {
  ipo: IpoState | null;
  netResult: number;
  cashAvailable: number;
}): number {
  const { ipo, netResult, cashAvailable } = input;
  if (!ipo || ipo.dividendPolicy <= 0 || netResult <= 0 || cashAvailable <= 0) return 0;
  const gross = Math.round(netResult * ipo.dividendPolicy);
  return Math.max(0, Math.min(Math.floor(cashAvailable * 0.5), gross));
}

export type BuybackQuote = {
  pct: number;
  cost: number;
  nextEquity: number;
  nextFreeFloatPct: number;
  canAfford: boolean;
};

/** Calcula custo de recompra de ações em mercado aberto (share buyback) na B3. */
export function buybackQuote(input: {
  ipo: IpoState | null;
  equity: number;
  cash: number;
  pct: number;
}): BuybackQuote | null {
  const { ipo, equity, cash, pct } = input;
  if (!ipo || pct <= 0 || ipo.freeFloatPct - pct < 5) return null;
  const marketCap = ipo.sharePrice * ipo.totalShares;
  const cost = Math.max(1000, Math.round((marketCap * (pct / 100)) / 100) * 100);
  const nextEquity = Math.min(100, Math.round(equity + pct));
  const nextFreeFloatPct = Math.max(5, Math.round(ipo.freeFloatPct - pct));
  return {
    pct,
    cost,
    nextEquity,
    nextFreeFloatPct,
    canAfford: cash >= cost,
  };
}
