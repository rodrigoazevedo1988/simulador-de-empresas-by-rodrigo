import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { hydrateAutosave, installAutosave } from "./autosave";
import { useGame } from "./game";
import { readAutosave, readSlot, writeSlot } from "./persistence";

// Estado inicial do store (dados e ações), capturado antes de qualquer teste.
const pristine = useGame.getState();

/** Simula abrir o jogo de novo: o store volta ao estado inicial, o armazenamento continua. */
function reload() {
  useGame.setState(pristine, true);
}

beforeEach(() => {
  window.localStorage.clear();
  reload();
});

describe("Autosave e carregamento", () => {
  it("grava o autosave ao fim de cada dia", () => {
    const stop = installAutosave();
    useGame.getState().start({ ...defaultCompany, name: "Empresa autosave" });
    expect(readAutosave()?.state.company?.name).toBe("Empresa autosave");
    useGame.getState().finish();
    expect(readAutosave()?.state.summary).toBe(true);
    useGame.getState().next();
    expect(readAutosave()?.state.day).toBe(1);
    useGame.getState().finish();
    expect(readAutosave()?.state.day).toBe(2);
    stop();
  });

  it("hidrata a última partida ao abrir o jogo, pausada no mesmo minuto", () => {
    const stop = installAutosave();
    useGame.getState().start({ ...defaultCompany, name: "Empresa salva" });
    useGame.getState().finish();
    useGame.getState().next();
    useGame.getState().advance(20000);
    window.dispatchEvent(new Event("pagehide"));
    stop();
    const minute = useGame.getState().minute;
    expect(minute).toBeGreaterThan(480);

    reload();
    expect(useGame.getState().company).toBeNull();
    expect(hydrateAutosave()).toBe(true);
    const state = useGame.getState();
    expect(state.company?.name).toBe("Empresa salva");
    expect(state.day).toBe(2);
    expect(state.minute).toBe(minute);
    expect(state.speed).toBe(0);
  });

  it("não hidrata nada quando não há autosave", () => {
    expect(hydrateAutosave()).toBe(false);
    expect(useGame.getState().company).toBeNull();
  });

  it("carregar um slot pausa a partida e o relógio não avança", () => {
    useGame.getState().start({ ...defaultCompany, name: "Empresa do slot" });
    useGame.getState().setSpeed(3);
    expect(writeSlot(1, useGame.getState()).ok).toBe(true);
    useGame.getState().finish();
    useGame.getState().load(readSlot(1)!.state);
    const state = useGame.getState();
    expect(state.company?.name).toBe("Empresa do slot");
    expect(state.summary).toBe(false);
    expect(state.speed).toBe(0);
    useGame.getState().advance(5000);
    expect(useGame.getState().minute).toBe(state.minute);
  });

  it("grava o autosave ao sair da página no meio do expediente", () => {
    const stop = installAutosave();
    useGame.getState().start({ ...defaultCompany, name: "Empresa interrompida" });
    useGame.getState().advance(20000);
    window.dispatchEvent(new Event("pagehide"));
    expect(readAutosave()?.state.company?.name).toBe("Empresa interrompida");
    expect(readAutosave()?.state.minute).toBe(useGame.getState().minute);
    stop();
  });

  it("uma nova partida substitui o autosave anterior", () => {
    const stop = installAutosave();
    useGame.getState().start({ ...defaultCompany, name: "Primeira" });
    useGame.getState().finish();
    useGame.getState().next();
    useGame.getState().start({ ...defaultCompany, name: "Segunda" });
    expect(readAutosave()?.state.company?.name).toBe("Segunda");
    expect(readAutosave()?.state.day).toBe(1);
    stop();
  });

  it("carregar uma partida também atualiza o autosave", () => {
    const stop = installAutosave();
    useGame.getState().start({ ...defaultCompany, name: "Antiga" });
    expect(writeSlot(2, useGame.getState()).ok).toBe(true);
    useGame.getState().start({ ...defaultCompany, name: "Atual" });
    useGame.getState().load(readSlot(2)!.state);
    expect(readAutosave()?.state.company?.name).toBe("Antiga");
    stop();
  });
});
