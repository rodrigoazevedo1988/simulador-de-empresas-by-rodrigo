// Adaptação equilibrada dos indicadores reais do mundo (Dólar, Bitcoin, Ibovespa, Selic, IPCA e PIB)
// para a economia do FUNDADOR. Todo impacto é amortecido e limitado (clamped) para enriquecer a
// estratégia sem quebrar partidas de surpresa.

import { z } from "zod";
import type { EconomicDomainId } from "@/config/economicEvents";
import { BASE_EXCHANGE, defaultMacro, type MacroState } from "./macro";
import { clamp } from "./util";

export type LiveMarketStatus = "online" | "partial" | "offline";

export type LiveMarketSnapshot = {
  status: LiveMarketStatus;
  fetchedAt: number;
  usdBrl: number;
  usdChangePct: number;
  btcBrl: number;
  btcChangePct: number;
  ibovPoints: number;
  ibovChangePct: number;
  /** Selic anual em decimal (ex.: 0,1475 = 14,75% a.a.). */
  selicAnnual: number;
  /** IPCA acumulado 12m em decimal (ex.: 0,048 = 4,8% a.a.). */
  ipcaAnnual: number;
  /** Variação do PIB trimestral em decimal (ex.: 0,008 = +0,8%). */
  pibQuarterPct: number;
  sources: {
    awesomeApi: boolean;
    bcb: boolean;
    ibovespa: boolean;
  };
};

export type LiveMarketImpact = {
  /** Multiplicador equilibrado sobre a demanda (limitado a 0,93x .. 1,07x). */
  demandMultiplier: number;
  /** Multiplicador equilibrado sobre o custo variável (limitado a 0,95x .. 1,06x). */
  costMultiplier: number;
  /** Ajuste efetivo suave na taxa Selic de novos créditos (−2,0 p.p. a +2,5 p.p.). */
  selicDelta: number;
  /** Domínios econômicos priorizados no motor de 2.450 eventos com base no mundo real. */
  dominantDomains: EconomicDomainId[];
  /** Nota curta editorial para explicar a interferência real no e-mail / painel. */
  editorialNote: string | null;
  /** Linhas legíveis para o painel Pulso do Mundo Real. */
  summaryLines: Array<{ label: string; effect: string; tone: "positive" | "negative" | "neutral" }>;
};

export const FALLBACK_LIVE_MARKET: LiveMarketSnapshot = {
  status: "offline",
  fetchedAt: 0,
  usdBrl: BASE_EXCHANGE,
  usdChangePct: 0,
  btcBrl: 520_000,
  btcChangePct: 0,
  ibovPoints: 128_500,
  ibovChangePct: 0,
  selicAnnual: defaultMacro.selic,
  ipcaAnnual: defaultMacro.inflation,
  pibQuarterPct: 0.006,
  sources: {
    awesomeApi: false,
    bcb: false,
    ibovespa: false,
  },
};

export const liveMarketSnapshotSchema: z.ZodType<LiveMarketSnapshot> = z.object({
  status: z.enum(["online", "partial", "offline"]),
  fetchedAt: z.number().finite().nonnegative(),
  usdBrl: z.number().finite().min(2.5).max(12),
  usdChangePct: z.number().finite().min(-25).max(25),
  btcBrl: z.number().finite().min(20_000).max(5_000_000),
  btcChangePct: z.number().finite().min(-35).max(35),
  ibovPoints: z.number().finite().min(40_000).max(500_000),
  ibovChangePct: z.number().finite().min(-20).max(20),
  selicAnnual: z.number().finite().min(0.02).max(0.3),
  ipcaAnnual: z.number().finite().min(-0.02).max(0.25),
  pibQuarterPct: z.number().finite().min(-0.1).max(0.1),
  sources: z.object({
    awesomeApi: z.boolean(),
    bcb: z.boolean(),
    ibovespa: z.boolean(),
  }),
});

export type RawLiveMarketInput = {
  [K in keyof LiveMarketSnapshot]?: LiveMarketSnapshot[K] | undefined;
};

export function sanitizeLiveMarketSnapshot(raw: RawLiveMarketInput): LiveMarketSnapshot {
  const safeNum = (val: unknown, fallback: number, min: number, max: number) =>
    typeof val === "number" && Number.isFinite(val) ? clamp(val, min, max) : fallback;

  const sources = {
    awesomeApi: Boolean(raw.sources?.awesomeApi),
    bcb: Boolean(raw.sources?.bcb),
    ibovespa: Boolean(raw.sources?.ibovespa),
  };
  const liveCount = Number(sources.awesomeApi) + Number(sources.bcb) + Number(sources.ibovespa);
  const status: LiveMarketStatus =
    liveCount === 3 ? "online" : liveCount > 0 ? "partial" : "offline";

  return {
    status,
    fetchedAt: safeNum(raw.fetchedAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
    usdBrl: safeNum(raw.usdBrl, FALLBACK_LIVE_MARKET.usdBrl, 2.5, 12),
    usdChangePct: safeNum(raw.usdChangePct, 0, -25, 25),
    btcBrl: safeNum(raw.btcBrl, FALLBACK_LIVE_MARKET.btcBrl, 20_000, 5_000_000),
    btcChangePct: safeNum(raw.btcChangePct, 0, -35, 35),
    ibovPoints: safeNum(raw.ibovPoints, FALLBACK_LIVE_MARKET.ibovPoints, 40_000, 500_000),
    ibovChangePct: safeNum(raw.ibovChangePct, 0, -20, 20),
    selicAnnual: safeNum(raw.selicAnnual, FALLBACK_LIVE_MARKET.selicAnnual, 0.02, 0.3),
    ipcaAnnual: safeNum(raw.ipcaAnnual, FALLBACK_LIVE_MARKET.ipcaAnnual, -0.02, 0.25),
    pibQuarterPct: safeNum(raw.pibQuarterPct, FALLBACK_LIVE_MARKET.pibQuarterPct, -0.1, 0.1),
    sources,
  };
}

const sectorUsdSensitivity: Record<string, number> = {
  tech: 0.22,
  retail: 0.24,
  food: 0.16,
  industry: 0.34,
};

const sectorBtcAffinity: Record<string, number> = {
  tech: 0.008,
  retail: 0.002,
  food: 0.001,
  industry: 0.002,
};

const signedPct = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value * 100)
    .toFixed(1)
    .replace(".", ",")}%`;

/**
 * Converte o snapshot de cotações reais em modificadores econômicos equilibrados (clamped).
 * Se o feed estiver offline, devolve impacto estritamente neutro (1.0x / 0).
 */
export function computeLiveMarketImpact(
  snapshot: LiveMarketSnapshot | null | undefined,
  sector: string,
): LiveMarketImpact {
  if (!snapshot || snapshot.status === "offline") {
    return {
      demandMultiplier: 1,
      costMultiplier: 1,
      selicDelta: 0,
      dominantDomains: [],
      editorialNote: null,
      summaryLines: [
        {
          label: "Modo simulado offline",
          effect: "Sem interferência externa ativa",
          tone: "neutral",
        },
      ],
    };
  }

  const usdDeviation = clamp((snapshot.usdBrl - BASE_EXCHANGE) / BASE_EXCHANGE, -0.22, 0.3);
  const usdSense = sectorUsdSensitivity[sector] ?? 0.22;
  const ipcaDeviation = clamp(snapshot.ipcaAnnual - defaultMacro.inflation, -0.03, 0.08);
  const costRaw = 1 + usdDeviation * usdSense * 0.65 + ipcaDeviation * 0.35;
  const costMultiplier = Math.round(clamp(costRaw, 0.95, 1.06) * 1000) / 1000;

  const ibovFactor = clamp(snapshot.ibovChangePct / 100, -0.06, 0.06) * 0.45;
  const pibFactor = clamp(snapshot.pibQuarterPct - 0.004, -0.03, 0.03) * 0.9;
  const btcAffinity = sectorBtcAffinity[sector] ?? 0.002;
  const btcFactor = clamp(snapshot.btcChangePct / 100, -0.1, 0.1) * btcAffinity * 3;
  const selicDrag = clamp(snapshot.selicAnnual - defaultMacro.selic, -0.04, 0.06) * -0.25;
  const demandRaw = 1 + ibovFactor + pibFactor + btcFactor + selicDrag;
  const demandMultiplier = Math.round(clamp(demandRaw, 0.93, 1.07) * 1000) / 1000;

  const selicDelta =
    Math.round(clamp((snapshot.selicAnnual - defaultMacro.selic) * 0.55, -0.02, 0.025) * 10000) /
    10000;

  const dominantDomains: EconomicDomainId[] = [];
  if (snapshot.usdBrl >= 5.65 || Math.abs(snapshot.usdChangePct) >= 0.9) {
    dominantDomains.push("cambio", "combustivel");
  }
  if (snapshot.selicAnnual >= 0.12) {
    dominantDomains.push("juros");
  }
  if (snapshot.ipcaAnnual >= 0.048) {
    dominantDomains.push("inflacao", "combustivel");
  }
  if (Math.abs(snapshot.ibovChangePct) >= 0.8) {
    dominantDomains.push("bolsa");
  }
  if (Math.abs(snapshot.btcChangePct) >= 2.2) {
    dominantDomains.push("cripto");
  }
  if (snapshot.pibQuarterPct <= 0.002 || snapshot.pibQuarterPct >= 0.01) {
    dominantDomains.push("pib", "consumo");
  }

  const costDiff = costMultiplier - 1;
  const demandDiff = demandMultiplier - 1;

  const summaryLines: LiveMarketImpact["summaryLines"] = [
    {
      label: `Câmbio + IPCA (US$ ${snapshot.usdBrl.toFixed(2).replace(".", ",")})`,
      effect: `Custo variável ${signedPct(costDiff)}`,
      tone: costDiff > 0.004 ? "negative" : costDiff < -0.004 ? "positive" : "neutral",
    },
    {
      label: `Bolsa + PIB + BTC (Ibov ${snapshot.ibovChangePct >= 0 ? "+" : "−"}${Math.abs(snapshot.ibovChangePct).toFixed(2).replace(".", ",")}%)`,
      effect: `Demanda ${signedPct(demandDiff)}`,
      tone: demandDiff > 0.004 ? "positive" : demandDiff < -0.004 ? "negative" : "neutral",
    },
    {
      label: `Selic real (${(snapshot.selicAnnual * 100).toFixed(2).replace(".", ",")}% a.a.)`,
      effect:
        Math.abs(selicDelta) >= 0.001
          ? `Crédito ${selicDelta > 0 ? "+" : "−"}${Math.abs(selicDelta * 100)
              .toFixed(2)
              .replace(".", ",")} p.p.`
          : "Crédito estável na base",
      tone: selicDelta > 0.002 ? "negative" : selicDelta < -0.002 ? "positive" : "neutral",
    },
  ];

  const editorialParts: string[] = [];
  if (snapshot.usdBrl >= 5.6 || Math.abs(snapshot.usdChangePct) >= 0.8) {
    editorialParts.push(
      `Dólar em R$ ${snapshot.usdBrl.toFixed(2).replace(".", ",")} (${snapshot.usdChangePct >= 0 ? "+" : "−"}${Math.abs(snapshot.usdChangePct).toFixed(1).replace(".", ",")}%)`,
    );
  }
  if (snapshot.selicAnnual >= 0.115) {
    editorialParts.push(
      `Selic em ${(snapshot.selicAnnual * 100).toFixed(2).replace(".", ",")}% a.a.`,
    );
  }
  if (Math.abs(snapshot.ibovChangePct) >= 0.8) {
    editorialParts.push(
      `Ibovespa ${snapshot.ibovChangePct >= 0 ? "+" : "−"}${Math.abs(snapshot.ibovChangePct).toFixed(1).replace(".", ",")}%`,
    );
  }
  const editorialNote =
    editorialParts.length > 0
      ? `Sinal do mercado real ativo: ${editorialParts.slice(0, 2).join(" · ")}.`
      : null;

  return {
    demandMultiplier,
    costMultiplier,
    selicDelta,
    dominantDomains: [...new Set(dominantDomains)],
    editorialNote,
    summaryLines,
  };
}

/**
 * Sincroniza suavemente a macroeconomia do jogo com as cotações reais (com limites de segurança).
 */
export function blendMacroWithLiveMarket(
  current: MacroState,
  snapshot: LiveMarketSnapshot | null | undefined,
): MacroState {
  if (!snapshot || snapshot.status === "offline") return current;
  return {
    ...current,
    selic: Math.round(clamp(snapshot.selicAnnual, 0.06, 0.165) * 10000) / 10000,
    inflation: Math.round(clamp(snapshot.ipcaAnnual, 0.025, 0.095) * 10000) / 10000,
    exchange: Math.round(clamp(snapshot.usdBrl, 4.3, 6.8) * 100) / 100,
  };
}
