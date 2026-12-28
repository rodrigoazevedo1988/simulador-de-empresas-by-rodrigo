import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultCompany } from "@/config/game";
import { defaultMacro } from "@/engine/macro";
import { useGame } from "./game";
import {
  createSave,
  deleteSlot,
  listSlots,
  parseSave,
  pickGameData,
  readAutosave,
  readSlot,
  saveFileName,
  serializeSave,
  writeAutosave,
  writeSlot,
} from "./persistence";
import { SAVE_APP_ID, SAVE_VERSION, gameDataKeys } from "./save";

const dataKeys = () => [...gameDataKeys].sort();

beforeEach(() => {
  window.localStorage.clear();
  useGame.getState().start({ ...defaultCompany, name: "Empresa teste" });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Persistência local", () => {
  it("grava e lê o autosave apenas com os dados da partida", () => {
    const state = useGame.getState();
    expect(writeAutosave(state).ok).toBe(true);
    const save = readAutosave();
    expect(save).not.toBeNull();
    expect(save?.app).toBe(SAVE_APP_ID);
    expect(save?.version).toBe(SAVE_VERSION);
    expect(save?.state.company?.name).toBe("Empresa teste");
    expect(save?.state.cash).toBe(state.cash);
    expect(Object.keys(save?.state ?? {}).sort()).toEqual(dataKeys());
    expect(Object.values(save?.state ?? {}).some((value) => typeof value === "function")).toBe(
      false,
    );
  });

  it("pickGameData descarta as ações do store", () => {
    const data = pickGameData(useGame.getState());
    expect(Object.keys(data).sort()).toEqual(dataKeys());
    expect("start" in data).toBe(false);
  });

  it("mantém os três slots independentes", () => {
    expect(writeSlot(1, useGame.getState()).ok).toBe(true);
    useGame.getState().start({ ...defaultCompany, name: "Outra empresa" });
    expect(writeSlot(2, useGame.getState()).ok).toBe(true);
    expect(readSlot(1)?.state.company?.name).toBe("Empresa teste");
    expect(readSlot(2)?.state.company?.name).toBe("Outra empresa");
    expect(readSlot(3)).toBeNull();
    expect(listSlots().map((entry) => entry.save?.state.company?.name ?? null)).toEqual([
      "Empresa teste",
      "Outra empresa",
      null,
    ]);
    expect(deleteSlot(1)).toBe(true);
    expect(readSlot(1)).toBeNull();
    expect(readSlot(2)?.state.company?.name).toBe("Outra empresa");
  });

  it("exporta e reimporta um save válido", () => {
    const result = parseSave(serializeSave(useGame.getState(), 1_700_000_000_000));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.savedAt).toBe(1_700_000_000_000);
    expect(result.save.state.company?.name).toBe("Empresa teste");
  });

  it("ignora campos desconhecidos e rejeita saves inválidos", () => {
    const save = createSave(useGame.getState(), 1_700_000_000_000);
    const withExtra = JSON.stringify({ ...save, extra: true, state: { ...save.state, futuro: 1 } });
    const parsed = parseSave(withExtra);
    expect(parsed.ok).toBe(true);
    expect("futuro" in (parsed.ok ? parsed.save.state : {})).toBe(false);

    expect(parseSave("não é json")).toEqual({
      ok: false,
      error: "O arquivo não é um JSON válido.",
    });
    expect(parseSave(JSON.stringify({ ...save, app: "outro-jogo" })).ok).toBe(false);
    expect(parseSave(JSON.stringify({ ...save, version: SAVE_VERSION + 1 })).ok).toBe(false);
    expect(parseSave(JSON.stringify({ ...save, version: 0 })).ok).toBe(false);
    expect(parseSave(JSON.stringify({ ...save, state: { ...save.state, cash: "muito" } })).ok).toBe(
      false,
    );
    expect(parseSave(JSON.stringify({ ...save, state: { ...save.state, cash: null } })).ok).toBe(
      false,
    );
    expect(
      parseSave(
        JSON.stringify({
          ...save,
          state: { ...save.state, product: { ...save.state.product, supplier: "desconhecido" } },
        }),
      ).ok,
    ).toBe(false);
  });

  it("migra um save da versão 1 para o formato atual", () => {
    const current = createSave(useGame.getState(), 1);
    const state = current.state;
    const legacy = {
      app: SAVE_APP_ID,
      version: 1,
      savedAt: 1,
      state: {
        company: state.company,
        day: state.day,
        minute: state.minute,
        speed: state.speed,
        cash: state.cash,
        summary: state.summary,
        product: state.product,
        reputation: state.reputation,
        morale: state.morale,
        equity: state.equity,
        loans: state.loans,
        today: state.today,
        month: state.month,
        history: state.history,
        lastDay: state.lastDay,
        lastStatement: state.lastStatement,
        logs: state.logs,
        logId: state.logId,
        emails: state.emails.map(({ eventId: _eventId, category: _category, ...mail }) => mail),
        mailId: state.mailId,
        rng: state.rng,
      },
    };
    const result = parseSave(JSON.stringify(legacy));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.version).toBe(SAVE_VERSION);
    expect(result.save.state.team.headcount).toEqual({
      dev: 1,
      comercial: 1,
      operacoes: 1,
      atendimento: 1,
    });
    expect(result.save.state.macro.selic).toBe(defaultMacro.selic);
    expect(result.save.state.events).toEqual([]);
    expect(result.save.state.emails[0]?.eventId).toBeNull();
  });

  it("rejeita números não finitos", () => {
    const save = createSave(useGame.getState(), 1);
    const text = JSON.stringify(save).replace(`"cash":${save.state.cash}`, '"cash":1e999');
    expect(parseSave(text).ok).toBe(false);
  });

  it("gera um nome de arquivo legível", () => {
    useGame.getState().start({ ...defaultCompany, name: "Empório São João & Cia" });
    const state = useGame.getState();
    expect(saveFileName(state, new Date(Date.UTC(2026, 0, 15)))).toBe(
      "simulador-de-empresas-emporio-sao-joao-cia-dia-1-2026-01-15.json",
    );
  });

  it("devolve erro amigável quando o armazenamento está cheio ou bloqueado", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const full = writeSlot(1, useGame.getState());
    expect(full.ok).toBe(false);
    expect(full.ok === false && full.error).toMatch(/armazenamento/);
    vi.restoreAllMocks();

    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    const blocked = writeSlot(2, useGame.getState());
    expect(blocked.ok).toBe(false);
    expect(readSlot(1)).toBeNull();
  });

  it("trata saves corrompidos como ausentes", () => {
    window.localStorage.setItem("simulador-de-empresas:slot:1", "{quebrado");
    expect(readSlot(1)).toBeNull();
    expect(listSlots()[0]?.save).toBeNull();
  });

  it("migra um save da versão 4 para a versão 5 gerando pessoas sem alterar o resto do estado", () => {
    const current = createSave(useGame.getState(), 1_700_000_000_000);
    const {
      people: _people,
      nextPersonId: _nextPersonId,
      talksToday: _talksToday,
      talksDay: _talksDay,
      recentDepartures: _recentDepartures,
      ...legacyTeam
    } = current.state.team;
    const {
      talks: _talks,
      promotions: _promotions,
      transfers: _transfers,
      ...legacyStats
    } = current.state.stats;

    const v4Save = {
      ...current,
      version: 4,
      state: {
        ...current.state,
        team: legacyTeam,
        stats: legacyStats,
      },
    };

    const result = parseSave(JSON.stringify(v4Save));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.version).toBe(SAVE_VERSION);
    expect(result.save.state.cash).toBe(current.state.cash);
    expect(result.save.state.day).toBe(current.state.day);
    expect(result.save.state.team.headcount).toEqual(current.state.team.headcount);
    expect(result.save.state.team.people).toHaveLength(4);
    expect(result.save.state.stats.talks).toBe(0);
    expect(result.save.state.stats.promotions).toBe(0);
    expect(result.save.state.stats.transfers).toBe(0);
  });

  it("migra um save da versão 5 para a versão 6 adicionando seed, táticas de mercado e traços", () => {
    useGame.getState().start(defaultCompany, 4821);
    useGame.getState().hire("dev");
    const current = createSave(useGame.getState(), 1200);
    const rawState = current.state as unknown as Record<string, unknown>;
    const v5People = current.state.team.people.map(({ trait: _t, ...rest }) => rest);
    const v5Bots = current.state.bots.map(({ acquiredByPlayer: _a, ...rest }) => rest);

    const v5Save = {
      ...current,
      version: 5,
      state: {
        ...rawState,
        seed: undefined,
        marketTactics: undefined,
        team: { ...current.state.team, people: v5People },
        bots: v5Bots,
      },
    };

    const result = parseSave(JSON.stringify(v5Save));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.version).toBe(SAVE_VERSION);
    expect(result.save.state.seed).toBeGreaterThanOrEqual(1000);
    expect(result.save.state.seed).toBeLessThanOrEqual(99999);
    expect(result.save.state.marketTactics).toEqual({
      intel: [],
      counterCampaigns: [],
      lastActionDay: {},
      espionageCount: 0,
      counterCount: 0,
      acquisitions: 0,
    });
    expect(result.save.state.team.people).toHaveLength(5);
    expect(result.save.state.team.people.every((p) => "trait" in p)).toBe(true);
    expect(result.save.state.bots.every((b) => b.acquiredByPlayer === false)).toBe(true);
  });
});
