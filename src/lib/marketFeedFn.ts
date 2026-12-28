import { createServerFn } from "@tanstack/react-start";
import {
  FALLBACK_LIVE_MARKET,
  sanitizeLiveMarketSnapshot,
  type LiveMarketSnapshot,
} from "@/engine/liveMarket";

// Lista fixa (allowlist) de endpoints públicos e gratuitos, sem chaves de API.
const UPSTREAM_URLS = {
  awesomeApi: "https://economia.awesomeapi.com.br/json/last/USD-BRL,BTC-BRL",
  bcbSelic: "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json",
  bcbIpca12m: "https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/12?formato=json",
  bcbPib: "https://api.bcb.gov.br/dados/serie/bcdata.sgs.22109/dados/ultimos/1?formato=json",
  ibovespa: "https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=1d&range=5d",
} as const;

const CACHE_TTL_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 4500;

let cachedSnapshot: { data: LiveMarketSnapshot; expiresAt: number } | null = null;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": "FundadorSimulador/1.0 (+https://fundador.app)",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

function toFinite(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchAwesomeApi(): Promise<{
  usdBrl: number;
  usdChangePct: number;
  btcBrl: number;
  btcChangePct: number;
}> {
  const payload = (await fetchJson(UPSTREAM_URLS.awesomeApi)) as Record<
    string,
    { bid?: string; pctChange?: string } | undefined
  >;
  const usd = payload?.["USDBRL"];
  const btc = payload?.["BTCBRL"];
  const usdBrl = toFinite(usd?.bid);
  const btcBrl = toFinite(btc?.bid);
  if (usdBrl === null || btcBrl === null) {
    throw new Error("Invalid AwesomeAPI payload");
  }
  return {
    usdBrl,
    usdChangePct: toFinite(usd?.pctChange) ?? 0,
    btcBrl,
    btcChangePct: toFinite(btc?.pctChange) ?? 0,
  };
}

async function fetchBcbIndicators(): Promise<{
  selicAnnual: number;
  ipcaAnnual: number;
  pibQuarterPct: number;
}> {
  const [selicRes, ipcaRes, pibRes] = await Promise.allSettled([
    fetchJson(UPSTREAM_URLS.bcbSelic),
    fetchJson(UPSTREAM_URLS.bcbIpca12m),
    fetchJson(UPSTREAM_URLS.bcbPib),
  ]);

  let anyOk = false;

  let selicAnnual = FALLBACK_LIVE_MARKET.selicAnnual;
  if (selicRes.status === "fulfilled" && Array.isArray(selicRes.value)) {
    const last = selicRes.value[selicRes.value.length - 1] as { valor?: string } | undefined;
    const pct = toFinite(last?.valor);
    if (pct !== null) {
      selicAnnual = pct / 100;
      anyOk = true;
    }
  }

  let ipcaAnnual = FALLBACK_LIVE_MARKET.ipcaAnnual;
  if (ipcaRes.status === "fulfilled" && Array.isArray(ipcaRes.value) && ipcaRes.value.length > 0) {
    let factor = 1;
    let validMonths = 0;
    for (const row of ipcaRes.value as Array<{ valor?: string }>) {
      const m = toFinite(row?.valor);
      if (m !== null) {
        factor *= 1 + m / 100;
        validMonths += 1;
      }
    }
    if (validMonths >= 6) {
      ipcaAnnual = Math.pow(factor, 12 / validMonths) - 1;
      anyOk = true;
    }
  }

  let pibQuarterPct = FALLBACK_LIVE_MARKET.pibQuarterPct;
  if (pibRes.status === "fulfilled" && Array.isArray(pibRes.value)) {
    const last = pibRes.value[pibRes.value.length - 1] as { valor?: string } | undefined;
    const pct = toFinite(last?.valor);
    if (pct !== null) {
      pibQuarterPct = pct / 100;
      anyOk = true;
    }
  }

  if (!anyOk) {
    throw new Error("All BCB series unavailable");
  }

  return { selicAnnual, ipcaAnnual, pibQuarterPct };
}

async function fetchIbovespa(): Promise<{ ibovPoints: number; ibovChangePct: number }> {
  const payload = (await fetchJson(UPSTREAM_URLS.ibovespa)) as {
    chart?: {
      result?: Array<{
        meta?: { regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number };
      }>;
    };
  };
  const meta = payload?.chart?.result?.[0]?.meta;
  const price = toFinite(meta?.regularMarketPrice);
  const prev = toFinite(meta?.chartPreviousClose ?? meta?.previousClose);
  if (price === null) {
    throw new Error("Invalid Ibovespa payload");
  }
  const changePct = prev && prev > 0 ? ((price - prev) / prev) * 100 : 0;
  return { ibovPoints: price, ibovChangePct: changePct };
}

async function loadLiveMarketFeed(force = false): Promise<LiveMarketSnapshot> {
  const now = Date.now();
  if (!force && cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }

  const [awesomeRes, bcbRes, ibovRes] = await Promise.allSettled([
    fetchAwesomeApi(),
    fetchBcbIndicators(),
    fetchIbovespa(),
  ]);

  const snapshot = sanitizeLiveMarketSnapshot({
    fetchedAt: now,
    usdBrl: awesomeRes.status === "fulfilled" ? awesomeRes.value.usdBrl : undefined,
    usdChangePct: awesomeRes.status === "fulfilled" ? awesomeRes.value.usdChangePct : undefined,
    btcBrl: awesomeRes.status === "fulfilled" ? awesomeRes.value.btcBrl : undefined,
    btcChangePct: awesomeRes.status === "fulfilled" ? awesomeRes.value.btcChangePct : undefined,
    selicAnnual: bcbRes.status === "fulfilled" ? bcbRes.value.selicAnnual : undefined,
    ipcaAnnual: bcbRes.status === "fulfilled" ? bcbRes.value.ipcaAnnual : undefined,
    pibQuarterPct: bcbRes.status === "fulfilled" ? bcbRes.value.pibQuarterPct : undefined,
    ibovPoints: ibovRes.status === "fulfilled" ? ibovRes.value.ibovPoints : undefined,
    ibovChangePct: ibovRes.status === "fulfilled" ? ibovRes.value.ibovChangePct : undefined,
    sources: {
      awesomeApi: awesomeRes.status === "fulfilled",
      bcb: bcbRes.status === "fulfilled",
      ibovespa: ibovRes.status === "fulfilled",
    },
  });

  if (snapshot.status !== "offline") {
    cachedSnapshot = { data: snapshot, expiresAt: now + CACHE_TTL_MS };
  }
  return snapshot;
}

export const fetchLiveMarketFn = createServerFn({ method: "GET" }).handler(async () => {
  return loadLiveMarketFeed(false);
});
