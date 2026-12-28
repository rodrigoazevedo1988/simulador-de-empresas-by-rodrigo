import { useGame } from "./game";
import { readAutosave, writeAutosave } from "./persistence";

/**
 * Carrega o autosave uma vez, no cliente e depois da montagem, para o primeiro render
 * continuar igual ao do servidor. Devolve true quando havia uma partida salva.
 */
export function hydrateAutosave(): boolean {
  const save = readAutosave();
  if (!save) return false;
  useGame.getState().load(save.state);
  return true;
}

/**
 * Grava o autosave quando um dia termina, quando uma partida é criada ou carregada e
 * quando a página é escondida ou fechada (para não perder o expediente em andamento).
 */
export function installAutosave(): () => void {
  if (typeof window === "undefined") return () => {};
  const save = () => {
    const state = useGame.getState();
    if (state.company) writeAutosave(state);
  };
  const unsubscribe = useGame.subscribe((state, previous) => {
    const started = state.company !== previous.company || state.day < previous.day;
    const dayEnded = state.summary && !previous.summary;
    const reorganized =
      previous.insolvency.level === "falencia" && state.insolvency.level !== "falencia";
    if (started || dayEnded || reorganized) save();
  });
  const onVisibility = () => {
    if (document.visibilityState === "hidden") save();
  };
  const onPageHide = () => save();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
  };
}
