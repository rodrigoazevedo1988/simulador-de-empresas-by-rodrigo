import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { eventById, eventCatalog } from "@/config/events";
import { useGame } from "@/store/game";
import type { GameData } from "@/store/save";
import {
  applyScheduled,
  buildContext,
  deliverDue,
  expireEvents,
  monthlyRevenue,
  planDailyEvents,
  previewChoice,
  resolveEvent,
  spawnEvent,
} from "./events";
import { rngNext } from "./rng";

const pristine = useGame.getState();

function fresh(overrides: Partial<GameData> = {}): GameData {
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Teste" });
  useGame.setState({ rng: 42, ...overrides });
  return useGame.getState();
}

/** Semente cuja primeira jogada fica abaixo do limite, para forçar a parte favorable do sorteio. */
function seedBelow(limit: number): number {
  let seed = 1;
  while (rngNext(seed).value >= limit) seed += 1;
  return seed;
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("Catálogo de eventos", () => {
  it("tem entre 40 e 60 eventos válidos, com ids únicos e 2 a 4 escolhas", () => {
    const ids = eventCatalog.map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(eventCatalog.length).toBeGreaterThanOrEqual(40);
    expect(eventCatalog.length).toBeLessThanOrEqual(60);
    for (const event of eventCatalog) {
      expect(event.choices.length).toBeGreaterThanOrEqual(2);
      expect(event.choices.length).toBeLessThanOrEqual(4);
      expect(new Set(event.choices.map((choice) => choice.id)).size).toBe(event.choices.length);
      expect(event.title.length).toBeGreaterThan(5);
      expect(event.body.length).toBeGreaterThan(20);
      for (const choice of event.choices) {
        for (const later of choice.later ?? []) {
          if (later.followUp) expect(eventById(later.followUp)).toBeDefined();
        }
      }
    }
  });

  it("cobre eventos gerais, por setor e macroeconômicos", () => {
    const general = eventCatalog.filter((event) => !event.sectors && event.category !== "macro");
    const macro = eventCatalog.filter((event) => event.category === "macro");
    expect(general.length).toBeGreaterThanOrEqual(20);
    expect(macro.length).toBeGreaterThanOrEqual(5);
    for (const sector of ["tech", "retail", "food", "industry"]) {
      const events = eventCatalog.filter((event) => event.sectors?.includes(sector));
      expect(events.length).toBeGreaterThanOrEqual(7);
      expect(events.some((event) => event.trigger !== "aleatorio")).toBe(true);
    }
    expect(
      eventCatalog.filter((event) => event.trigger === "cadeia").length,
    ).toBeGreaterThanOrEqual(2);
  });
});

describe("Motor de eventos", () => {
  it("estima a receita mensal pela referência no começo e pelo histórico depois", () => {
    const state = fresh();
    const reference = monthlyRevenue(state);
    expect(reference).toBeGreaterThan(30000);
    const day = {
      day: 1,
      sales: 10,
      revenue: 1000,
      variableCosts: 400,
      operatingResult: 600,
      demand: 10,
      unmet: 0,
      cashAfter: 0,
      monthClose: null,
      byRegion: {},
    };
    expect(monthlyRevenue({ ...state, history: [day, day, day] })).toBe(30000);
  });

  it("não sorteia evento aleatório antes do dia 3 e sorteia quando o intervalo zera", () => {
    let state = fresh({ day: 1, eventGap: 3 });
    state = planDailyEvents(state);
    expect(state.events).toHaveLength(0);
    expect(state.eventGap).toBe(2);
    state = planDailyEvents({ ...state, day: 2 });
    expect(state.events).toHaveLength(0);
    state = planDailyEvents({ ...state, day: 3 });
    expect(state.events.length).toBeGreaterThanOrEqual(1);
    const spawned = state.events[0]!;
    expect(spawned.status).toBe("agendado");
    expect(spawned.minute).toBeGreaterThanOrEqual(540);
    expect(spawned.minute).toBeLessThanOrEqual(990);
    expect(state.eventGap).toBeGreaterThanOrEqual(3);
    expect(state.eventGap).toBeLessThanOrEqual(7);
    expect(state.lastEventDay).toBe(3);
  });

  it("entrega o evento sazonal do setor no dia certo", () => {
    useGame.setState(pristine, true);
    useGame.getState().start({ ...defaultCompany, name: "Loja", sector: "retail" });
    const state = planDailyEvents({ ...useGame.getState(), day: 320 });
    expect(state.events.map((event) => event.eventId)).toContain("retail-black-friday");
    const other = planDailyEvents({ ...useGame.getState(), day: 321 });
    expect(other.events.map((event) => event.eventId)).not.toContain("retail-black-friday");
  });

  it("dispara evento por condição quando a moral despenca", () => {
    let state = fresh({ morale: 22, day: 10, eventGap: 30 });
    const seen: string[] = [];
    for (let day = 10; day < 40 && !seen.includes("equipe-greve"); day += 1) {
      state = planDailyEvents({ ...state, day });
      seen.push(...state.events.map((event) => event.eventId));
    }
    expect(seen).toContain("equipe-greve");
  });

  it("entrega o evento no horário e cria a mensagem ligada a ele", () => {
    const state = spawnEvent(fresh({ minute: 590 }), "cliente-reclamacao", 600);
    expect(deliverDue(state).delivered).toHaveLength(0);
    const delivered = deliverDue({ ...state, minute: 600 });
    expect(delivered.delivered).toHaveLength(1);
    const instance = delivered.state.events[0]!;
    expect(instance.status).toBe("pendente");
    const mail = delivered.state.emails[0]!;
    expect(mail.eventId).toBe(instance.id);
    expect(mail.category).toBe("cliente");
    expect(mail.subject).toBe("Cliente insatisfeito nas redes");
  });

  it("resolver aplica efeitos imediatos e agenda consequências atrasadas", () => {
    const state = deliverDue(
      spawnEvent(fresh({ minute: 600 }), "cliente-pedido-grande", 600),
    ).state;
    const first = state.events[0]!;
    const revenue = monthlyRevenue(state);
    const resolved = resolveEvent(state, first.id, "desconto");
    expect(resolved.cash).toBeGreaterThan(state.cash + revenue * 0.2);
    expect(resolved.reputation).toBe(state.reputation + 2);
    expect(resolved.modifiers[0]?.label).toBe("Pedido grande em andamento");
    expect(resolved.events[0]?.status).toBe("resolvido");
    expect(resolved.eventHistory).toEqual([
      { eventId: "cliente-pedido-grande", day: 1, choiceId: "desconto" },
    ]);
    expect(resolveEvent(resolved, first.id, "recusar")).toBe(resolved);

    const risky = resolveEvent(state, first.id, "integral");
    expect(risky.scheduled).toHaveLength(1);
    expect(risky.scheduled[0]?.dueDay).toBe(6);
    const due = applyScheduled({ ...risky, day: 6, rng: seedBelow(0.5) });
    expect(due.scheduled).toHaveLength(0);
    expect(due.reputation).toBe(risky.reputation - 4);
    const missed = applyScheduled({ ...risky, day: 6, rng: 12345 });
    expect(missed.reputation).toBe(risky.reputation);
  });

  it("expira eventos sem decisão e aplica a consequência de ignorar", () => {
    const state = deliverDue(spawnEvent(fresh({ minute: 600 }), "cliente-reclamacao", 600)).state;
    expect(state.events[0]?.expiresDay).toBe(4);
    expect(expireEvents({ ...state, day: 3 }).events[0]?.status).toBe("pendente");
    const expired = expireEvents({ ...state, day: 4 });
    expect(expired.events[0]?.status).toBe("expirado");
    expect(expired.reputation).toBe(state.reputation - 5);
  });

  it("encadeia um evento a partir de uma escolha", () => {
    const state = deliverDue(spawnEvent(fresh({ minute: 600 }), "crise-fraude", 600)).state;
    const resolved = resolveEvent(state, state.events[0]!.id, "abafar");
    expect(resolved.scheduled[0]?.followUp).toBe("cadeia-auditoria");
    const chained = applyScheduled({ ...resolved, day: 21, rng: seedBelow(0.5) });
    expect(chained.events.some((event) => event.eventId === "cadeia-auditoria")).toBe(true);
  });

  it("monta a prévia de impacto das escolhas", () => {
    const state = fresh();
    const event = eventById("cliente-pedido-grande")!;
    const discount = previewChoice(state, event.choices[0]!);
    expect(discount.lines.map((line) => line.label)).toEqual([
      expect.stringContaining("caixa"),
      "+2 reputação",
      "capacidade −15% por 10 dias (Pedido grande em andamento)",
    ]);
    expect(discount.lines[0]?.tone).toBe("positive");
    const full = previewChoice(state, event.choices[1]!);
    expect(full.later).toEqual([
      {
        inDays: 5,
        chance: 0.5,
        lines: [{ label: "−4 reputação", tone: "negative" }],
        followUp: false,
      },
    ]);
  });

  it("monta o contexto usado pelas condições", () => {
    const ctx = buildContext(fresh({ cash: 120000, morale: 55 }));
    expect(ctx.company.sector).toBe("tech");
    expect(ctx.cashMonths).toBeGreaterThan(1);
    expect(ctx.headcountRatio).toBe(1);
    expect(ctx.resolved).toEqual([]);
  });
});
