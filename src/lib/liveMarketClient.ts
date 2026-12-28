import {
  FALLBACK_LIVE_MARKET,
  liveMarketSnapshotSchema,
  type LiveMarketSnapshot,
} from "@/engine/liveMarket";
import { fetchLiveMarketFn } from "./marketFeedFn";
import { useGame } from "@/store/game";

let inflight: Promise<LiveMarketSnapshot> | null = null;

/**
 * Busca as cotações reais via servidor TanStack Start e aplica no store do jogo.
 * Em modo offline ou ambientes de teste sem servidor, degrada silenciosamente para o fallback.
 */
export async function syncLiveMarket(): Promise<LiveMarketSnapshot> {
  if (typeof window === "undefined") return FALLBACK_LIVE_MARKET;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    useGame.getState().applyLiveMarket(FALLBACK_LIVE_MARKET);
    return FALLBACK_LIVE_MARKET;
  }
  if (inflight) return inflight;

  useGame.getState().setLiveMarketLoading(true);
  inflight = (async () => {
    try {
      const raw = await fetchLiveMarketFn();
      const parsed = liveMarketSnapshotSchema.safeParse(raw);
      const snapshot = parsed.success ? parsed.data : FALLBACK_LIVE_MARKET;
      useGame.getState().applyLiveMarket(snapshot);
      return snapshot;
    } catch {
      const current = useGame.getState().liveMarket;
      useGame.getState().setLiveMarketLoading(false);
      return current;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
