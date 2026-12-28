import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { monthlyRevenue, spawnEvent } from "@/engine/events";
import { alertLevel, useGame } from "./game";
import { parseSave, serializeSave } from "./persistence";
import type { GameData } from "./save";

const pristine = useGame.getState();

function fresh(overrides: Partial<GameData> = {}) {
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Fase 3" });
  useGame.setState({ rng: 42, ...overrides });
  return useGame.getState();
}

function runDays(days: number) {
  for (let day = 0; day < days; day += 1) {
    useGame.getState().finish();
    if (day < days - 1) useGame.getState().next();
  }
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("Fase 3 no store", () => {
  it("contratar e demitir mexem em caixa, moral, nomes e capacidade", () => {
    const state = fresh();
    const capacity = state.today.capacity;
    useGame.getState().hire("operacoes");
    let next = useGame.getState();
    expect(next.team.headcount.operacoes).toBe(2);
    expect(next.cash).toBeCloseTo(state.cash - 0.6 * 4000 * 0.9, 5);
    expect(next.morale).toBe(81);
    expect(next.today.capacity).toBeGreaterThan(capacity);
    expect(next.team.names).toHaveLength(5);

    useGame.getState().dismiss("operacoes");
    next = useGame.getState();
    expect(next.team.headcount.operacoes).toBe(1);
    expect(next.cash).toBeCloseTo(state.cash - 0.6 * 4000 * 0.9 - 4000 * 0.9, 5);
    expect(next.morale).toBe(75);
    expect(next.today.capacity).toBe(capacity);
    expect(next.team.names).toHaveLength(4);
  });

  it("nível salarial respeita os limites", () => {
    fresh();
    useGame.getState().setWageLevel(1.2);
    expect(useGame.getState().team.wageLevel).toBe(1.2);
    useGame.getState().setWageLevel(5);
    expect(useGame.getState().team.wageLevel).toBe(1.3);
    useGame.getState().setWageLevel(0.1);
    expect(useGame.getState().team.wageLevel).toBe(0.8);
  });

  it("campanha cobra do caixa e respeita o intervalo mínimo", () => {
    const state = fresh({ cash: 200000 });
    const revenue = monthlyRevenue(state);
    useGame.getState().startCampaign("redes");
    expect(useGame.getState().cash).toBeCloseTo(state.cash - 0.05 * revenue, 5);
    expect(useGame.getState().campaigns).toHaveLength(1);
    useGame.getState().startCampaign("tv");
    expect(useGame.getState().campaigns).toHaveLength(1);
    useGame.setState({ day: 4 });
    useGame.getState().startCampaign("tv");
    expect(useGame.getState().campaigns).toHaveLength(2);
  });

  it("reputação cai sem campanha e se sustenta com ela", () => {
    fresh();
    runDays(15);
    const passive = useGame.getState().reputation;
    expect(passive).toBeLessThan(50);

    fresh({ cash: 200000 });
    useGame.getState().startCampaign("tv");
    runDays(15);
    expect(useGame.getState().reputation).toBeGreaterThan(passive + 3);
  });

  it("evento chega no horário, pausa em crise e é resolvido", () => {
    const base = fresh();
    const withEvent = spawnEvent(base, "crise-sistema", 600);
    useGame.setState({ events: withEvent.events, eventId: withEvent.eventId });
    useGame.getState().advance(30000);
    let next = useGame.getState();
    expect(next.minute).toBe(600);
    expect(next.events[0]?.status).toBe("pendente");
    expect(next.speed).toBe(0);
    expect(next.notices[0]?.tone).toBe("danger");
    expect(next.emails[0]?.eventId).toBe(next.events[0]?.id);
    expect(alertLevel(next)).toBe("crise");

    const cash = next.cash;
    useGame.getState().resolveEvent(next.events[0]!.id, "suporte");
    next = useGame.getState();
    expect(next.events[0]?.status).toBe("resolvido");
    expect(next.cash).toBeLessThan(cash);
    expect(alertLevel(next)).not.toBe("crise");
  });

  it("sem pausa automática, a crise não para o relógio", () => {
    useGame.setState(pristine, true);
    useGame.getState().start({ ...defaultCompany, name: "Sem pausa", autoPause: false });
    const withEvent = spawnEvent(useGame.getState(), "crise-sistema", 600);
    useGame.setState({ events: withEvent.events, eventId: withEvent.eventId });
    useGame.getState().advance(30000);
    expect(useGame.getState().minute).toBe(600);
    expect(useGame.getState().speed).toBe(1);
    expect(useGame.getState().events[0]?.status).toBe("pendente");
  });

  it("pular até o próximo evento avança dias e para na primeira decisão", () => {
    fresh({ eventGap: 0 });
    useGame.getState().skipToEvent();
    const next = useGame.getState();
    expect(next.speed).toBe(0);
    expect(next.events.some((event) => event.status === "pendente")).toBe(true);
    expect(next.notices.length).toBeGreaterThan(0);
  });

  it("classifica a atmosfera em calmo, alerta e crise", () => {
    expect(alertLevel(fresh())).toBe("calmo");
    expect(alertLevel(fresh({ cash: 5000 }))).toBe("alerta");
    expect(alertLevel(fresh({ cash: -100 }))).toBe("crise");
    expect(alertLevel(fresh({ morale: 20 }))).toBe("alerta");
  });

  it("save e carga preservam equipe, campanhas e eventos", () => {
    fresh();
    useGame.getState().hire("dev");
    useGame.getState().startCampaign("redes");
    const parsed = parseSave(serializeSave(useGame.getState()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.state.team.headcount.dev).toBe(2);
    expect(parsed.save.state.campaigns[0]?.id).toBe("redes");
    expect(parsed.save.state.macro.selic).toBeCloseTo(0.1075, 5);
  });
});
