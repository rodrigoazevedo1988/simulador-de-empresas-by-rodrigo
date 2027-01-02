import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import {
  applyScheduled,
  deliverDue,
  moraleRequestChance,
  planDailyEvents,
  previewChoice,
  resolveEvent,
  spawnEvent,
} from "./events";
import {
  computePersonProductivity,
  grantPersonVacation,
  isPersonOnVacation,
  pickEmployeeForTeamRequest,
  staffingFor,
  stepPeopleMorale,
  vacationDaysLeft,
} from "./people";
import { eventById } from "@/config/events";
import { useGame } from "@/store/game";
import { SAVE_APP_ID, SAVE_VERSION, saveSchema, type GameData } from "@/store/save";

function makeBaseState(): GameData {
  useGame.getState().start({ ...defaultCompany, name: "Tech Teste" });
  const raw = useGame.getState();
  return { ...raw };
}

describe("Pedidos da equipe baseados na moral (férias e aumento)", () => {
  it("seleciona o funcionário mais coerente com a moral para cada tipo de pedido", () => {
    const state = makeBaseState();
    const people = state.team.people.map((person, index) => ({
      ...person,
      morale: [32, 54, 76, 88][index] ?? 65,
      wageLevel: [0.9, 1.0, 1.0, 1.3][index] ?? 1.0,
    }));
    const team = { ...state.team, people };

    const burnoutPick = pickEmployeeForTeamRequest(team, "ferias-desgaste", 15, 0);
    expect(burnoutPick?.id).toBe(people[0]!.id);

    const plannedPick = pickEmployeeForTeamRequest(team, "ferias-planejadas", 25, 0);
    expect(plannedPick?.id).toBe(people[3]!.id);

    const lowRaisePick = pickEmployeeForTeamRequest(team, "aumento-individual", 15, 0);
    expect(lowRaisePick?.id).toBe(people[0]!.id);

    // O funcionário de moral 88 já está no teto 130%, então o pedido por mérito prioriza quem tem margem
    const meritPick = pickEmployeeForTeamRequest(team, "aumento-merito", 20, 0);
    expect(meritPick?.id).toBe(people[2]!.id);
  });

  it("férias zeram produtividade durante o descanso, reduzem headcount efetivo e recuperam moral diariamente", () => {
    const state = makeBaseState();
    const ops = state.team.people.find((p) => p.area === "operacoes")!;
    const lowered = {
      ...state.team,
      people: state.team.people.map((p) => (p.id === ops.id ? { ...p, morale: 45 } : p)),
    };

    const beforeStaff = staffingFor(state.product, lowered, 60, [], 15);
    const { team: onVacTeam, person: onVacPerson } = grantPersonVacation(lowered, ops.id, 5, 15, 0);
    expect(onVacPerson).not.toBeNull();
    expect(isPersonOnVacation(onVacPerson!, 15)).toBe(true);
    expect(vacationDaysLeft(onVacPerson!, 15)).toBe(5);
    expect(vacationDaysLeft(onVacPerson!, 19)).toBe(1);
    expect(isPersonOnVacation(onVacPerson!, 20)).toBe(false);
    expect(computePersonProductivity(onVacPerson!, 15)).toBe(0);

    const duringStaff = staffingFor(state.product, onVacTeam, 60, [], 15);
    expect(duringStaff.delivery).toBeLessThan(beforeStaff.delivery);

    // Avança 4 dias de férias: moral do funcionário de férias sobe consistentemente (+1,8/dia)
    let curTeam = onVacTeam;
    let curMorale = 60;
    let curRng = 777;
    for (let day = 16; day <= 19; day += 1) {
      const stepped = stepPeopleMorale({
        team: curTeam,
        morale: curMorale,
        reputation: 50,
        utilization: 1,
        day,
        rng: curRng,
      });
      curTeam = stepped.team;
      curMorale = stepped.morale;
      curRng = stepped.rng;
    }
    const rested = curTeam.people.find((p) => p.id === ops.id)!;
    expect(rested.morale).toBeGreaterThan(52);
    expect(rested.productivity).toBe(0);

    // No dia 20 as férias terminaram e a produtividade volta ao normal
    const back = stepPeopleMorale({
      team: curTeam,
      morale: curMorale,
      reputation: 50,
      utilization: 1,
      day: 20,
      rng: curRng,
    });
    const backPerson = back.team.people.find((p) => p.id === ops.id)!;
    expect(isPersonOnVacation(backPerson, 20)).toBe(false);
    expect(backPerson.productivity).toBeGreaterThan(0.7);
  });

  it("entrega pedido personalizado de férias por desgaste, aprova férias e mantém compatibilidade com save", () => {
    let state = makeBaseState();
    const target = state.team.people[0]!;
    state = {
      ...state,
      day: 15,
      minute: 600,
      morale: 42,
      team: {
        ...state.team,
        people: state.team.people.map((p, idx) => ({
          ...p,
          morale: idx === 0 ? 34 : 58,
        })),
      },
    };

    state = spawnEvent(state, "equipe-ferias-desgaste", 600);
    const delivered = deliverDue(state);
    state = delivered.state;
    const instance = delivered.delivered[0]!;
    expect(instance.personId).toBe(target.id);

    const mail = state.emails[0]!;
    expect(mail.subject).toContain(target.name);
    expect(mail.sender).toContain(target.name);
    expect(mail.body).toContain("34/100");

    const event = eventById("equipe-ferias-desgaste")!;
    const preview = previewChoice(state, event.choices[0]!, instance.personId ?? null);
    expect(
      preview.lines.some((l) => l.label.includes(`${target.name} em férias por 10 dias`)),
    ).toBe(true);

    const resolved = resolveEvent(state, instance.id, "aprovar-10");
    const updatedTarget = resolved.team.people.find((p) => p.id === target.id)!;
    expect(isPersonOnVacation(updatedTarget, 15)).toBe(true);
    expect(vacationDaysLeft(updatedTarget, 15)).toBe(10);
    expect(updatedTarget.morale).toBeGreaterThan(34);

    // Verifica que o estado com férias e personId passa na validação do schema de save
    const parsed = saveSchema.safeParse({
      app: SAVE_APP_ID,
      version: SAVE_VERSION,
      savedAt: Date.now(),
      state: resolved,
    });
    expect(parsed.success).toBe(true);
  });

  it("aprova aumento salarial individual sem alterar o piso global da empresa", () => {
    let state = makeBaseState();
    const target = state.team.people[1]!;
    state = {
      ...state,
      day: 18,
      minute: 600,
      morale: 76,
      team: {
        ...state.team,
        wageLevel: 1,
        people: state.team.people.map((p) => ({
          ...p,
          morale: p.id === target.id ? 86 : 70,
          wageLevel: null,
        })),
      },
    };

    state = spawnEvent(state, "equipe-aumento-merito", 600, target.id);
    const delivered = deliverDue(state);
    state = delivered.state;
    const instance = delivered.delivered[0]!;
    expect(instance.personId).toBe(target.id);

    const resolved = resolveEvent(state, instance.id, "aprovar-merito");
    const raised = resolved.team.people.find((p) => p.id === target.id)!;
    expect(raised.wageLevel).toBeCloseTo(1.1, 2);
    expect(resolved.team.wageLevel).toBe(1);
    expect(raised.morale).toBeGreaterThan(86);
  });

  it("negar pedido de aumento agenda possível pedido de demissão nominal daquela pessoa", () => {
    let state = makeBaseState();
    const target = state.team.people[0]!;
    const beforeCount = state.team.people.length;
    state = {
      ...state,
      day: 14,
      minute: 600,
      morale: 44,
      team: {
        ...state.team,
        people: state.team.people.map((p) => (p.id === target.id ? { ...p, morale: 36 } : p)),
      },
    };

    state = spawnEvent(state, "equipe-aumento-individual", 600, target.id);
    state = deliverDue(state).state;
    const instance = state.events.find((e) => e.eventId === "equipe-aumento-individual")!;
    state = resolveEvent(state, instance.id, "negar");

    const scheduled = state.scheduled.find((s) => s.origin === "equipe-aumento-individual");
    expect(scheduled).toBeDefined();
    expect(scheduled?.personId).toBe(target.id);

    // Força chance 1 no item agendado para validar a demissão nominal determinística
    const ready: GameData = {
      ...state,
      day: scheduled!.dueDay,
      scheduled: state.scheduled.map((s) => (s.id === scheduled!.id ? { ...s, chance: 1 } : s)),
    };
    const afterQuit = applyScheduled(ready);
    expect(afterQuit.team.people.length).toBe(beforeCount - 1);
    expect(afterQuit.team.people.some((p) => p.id === target.id)).toBe(false);
    expect(afterQuit.team.recentDepartures[0]?.name).toBe(target.name);
    expect(afterQuit.team.recentDepartures[0]?.kind).toBe("pedido");
  });

  it("ajusta a probabilidade de disparo conforme a moral atual da equipe", () => {
    const base = makeBaseState();
    const lowMoraleState: GameData = {
      ...base,
      day: 20,
      morale: 34,
      team: {
        ...base.team,
        people: base.team.people.map((p) => ({ ...p, morale: 34 })),
      },
    };
    const midMoraleState: GameData = {
      ...base,
      day: 20,
      morale: 56,
      team: {
        ...base.team,
        people: base.team.people.map((p) => ({ ...p, morale: 56 })),
      },
    };

    expect(moraleRequestChance("equipe-ferias-desgaste", lowMoraleState)).toBeGreaterThan(
      moraleRequestChance("equipe-ferias-desgaste", midMoraleState),
    );
    expect(moraleRequestChance("equipe-aumento-individual", lowMoraleState)).toBeGreaterThan(
      moraleRequestChance("equipe-aumento-individual", midMoraleState),
    );

    // Ao planejar vários dias com moral baixa, ao menos um pedido da equipe entra na fila
    let seenRequest = false;
    let probe = lowMoraleState;
    for (let day = 15; day <= 45; day += 1) {
      probe = planDailyEvents({ ...probe, day, events: [], eventHistory: [] });
      if (
        probe.events.some(
          (e) =>
            e.eventId === "equipe-ferias-desgaste" || e.eventId === "equipe-aumento-individual",
        )
      ) {
        seenRequest = true;
        break;
      }
    }
    expect(seenRequest).toBe(true);
  });
});
