// Motor de eventos: planejamento do dia, entrega, resolução, prazos e consequências atrasadas.
// Tudo puro: recebe o estado da partida e devolve um novo estado.

import { money } from "@/config/game";
import {
  EVENT_CASH_SCALE,
  eventById,
  eventCatalog,
  type Effect,
  type EventCategory,
  type EventChoice,
  type EventContext,
  type GameEvent,
  type MailDraft,
} from "@/config/events";
import { isEconomicEventId, pickEconomicEvent } from "@/config/economicEvents";
import type { LiveMarketImpact } from "./liveMarket";
import { compactMoney } from "@/config/realCompanies";
import { areaById, roleLabels, WAGE_MAX, WAGE_MIN } from "@/config/team";
import type { EventInstance, GameData, LogEntry, MailMessage } from "@/store/save";
import { cityFor, economyFor, qualityFor, rulesFor } from "./economy";
import { debtFor } from "./finance";
import { applyMacroChange } from "./macro";
import { activeCampaigns } from "./marketing";
import {
  addHeadcount,
  applyPersonRaise,
  companyMoraleFromPeople,
  computePersonProductivity,
  grantPersonVacation,
  isPersonOnVacation,
  personSalary,
  pickEmployeeForTeamRequest,
  resignPerson,
  shiftPersonMorale,
  syncPeopleWithHeadcount,
  totalPeople,
  type TeamRequestKind,
} from "./people";
import { rngInt, rngNext } from "./rng";
import { START, dayOfMonth, monthOf } from "./time";
import { clamp } from "./util";

export type PreviewLine = { label: string; tone: "positive" | "negative" | "neutral" };
export type ChoicePreview = {
  lines: PreviewLine[];
  later: Array<{ inDays: number; chance: number; lines: PreviewLine[]; followUp: boolean }>;
};

export const TEAM_REQUEST_KIND: Partial<Record<string, TeamRequestKind>> = {
  "equipe-ferias-desgaste": "ferias-desgaste",
  "equipe-ferias-planejadas": "ferias-planejadas",
  "equipe-aumento-individual": "aumento-individual",
  "equipe-aumento-merito": "aumento-merito",
};

/**
 * Probabilidade diária de um pedido individual da equipe (férias ou aumento) disparar,
 * modulada pela moral atual da empresa e da pessoa mais propensa a abrir o pedido.
 */
export function moraleRequestChance(eventId: string, state: GameData): number {
  const kind = TEAM_REQUEST_KIND[eventId];
  if (!kind || state.team.people.length === 0) return 0;
  const available = state.team.people.filter((person) => !isPersonOnVacation(person, state.day));
  if (available.length === 0) return 0;
  const target = pickEmployeeForTeamRequest(state.team, kind, state.day, state.day + state.eventId);
  if (!target) return 0;

  if (kind === "ferias-desgaste") {
    const lowMorale = Math.min(state.morale, target.morale);
    return clamp(0.12 + Math.max(0, 60 - lowMorale) * 0.008, 0.12, 0.36);
  }
  if (kind === "aumento-individual") {
    const lowMorale = Math.min(state.morale, target.morale);
    return clamp(0.12 + Math.max(0, 65 - lowMorale) * 0.007, 0.12, 0.34);
  }
  if (kind === "ferias-planejadas") {
    const highMorale = Math.max(state.morale, target.morale);
    return clamp(0.1 + Math.max(0, highMorale - 60) * 0.004, 0.1, 0.22);
  }
  const highMorale = Math.max(state.morale, target.morale);
  return clamp(0.1 + Math.max(0, highMorale - 65) * 0.004, 0.1, 0.22);
}

/** Receita mensal estimada: média dos últimos dias ou, no começo, a referência do setor. */
export function monthlyRevenue(state: GameData): number {
  const company = state.company;
  if (!company) return 0;
  const recent = state.history.slice(-30);
  if (recent.length >= 3) {
    return (recent.reduce((total, day) => total + day.revenue, 0) / recent.length) * 30;
  }
  const config = economyFor(company.sector, company.realCompanyId);
  return config.baseDemand * state.product.price * 30 * 0.45 * cityFor(company.city).market;
}

export function buildContext(state: GameData): EventContext {
  const company = state.company!;
  const revenue = Math.max(1, monthlyRevenue(state));
  const lastDay = state.lastDay;
  const baseTeam = { ...state.team, headcount: state.team.base };
  return {
    company: {
      sector: company.sector,
      difficulty: company.difficulty,
      macro: company.macro,
      realCompanyId: company.realCompanyId,
    },
    day: state.day,
    month: monthOf(state.day),
    dayOfMonth: dayOfMonth(state.day),
    cashMonths: state.cash / revenue,
    reputation: state.reputation,
    morale: state.morale,
    quality: qualityFor(state.product),
    capacityLevel: state.product.capacityLevel,
    headcountRatio: totalPeople(state.team) / Math.max(1, totalPeople(baseTeam)),
    selic: state.macro.selic,
    inflation: state.macro.inflation,
    exchange: state.macro.exchange,
    debtMonths: debtFor(state.loans) / revenue,
    unmetShare: lastDay && lastDay.demand > 0 ? lastDay.unmet / lastDay.demand : 0,
    activeCampaigns: activeCampaigns(state.campaigns, state.day).length,
    resolved: state.eventHistory.map((record) => record.eventId),
  };
}

export function pushLog(
  state: GameData,
  kind: LogEntry["kind"],
  text: string,
  minute = state.minute,
): GameData {
  const logs = [{ id: state.logId, day: state.day, minute, kind, text }, ...state.logs].slice(
    0,
    80,
  );
  return { ...state, logs, logId: state.logId + 1 };
}

export function pushMail(
  state: GameData,
  draft: MailDraft,
  options: {
    kind?: MailMessage["kind"];
    eventId?: number | null;
    category?: EventCategory | null;
  } = {},
): GameData {
  const mail: MailMessage = {
    id: state.mailId,
    day: state.day,
    minute: state.minute,
    sender: draft.sender,
    subject: draft.subject,
    body: draft.body,
    kind: options.kind ?? "info",
    read: false,
    eventId: options.eventId ?? null,
    category: options.category ?? null,
  };
  return { ...state, emails: [mail, ...state.emails], mailId: state.mailId + 1 };
}

/** Aplica efeitos imediatos e devolve o novo estado. Efeitos negativos pesam conforme a dificuldade. */
export function applyEffects(
  state: GameData,
  effects: Effect[],
  targetPersonId: number | null = null,
): GameData {
  if (!state.company || effects.length === 0) return state;
  const severity = rulesFor(state.company.difficulty).severity;
  const revenue = monthlyRevenue(state);
  let next = state;
  for (const effect of effects) {
    const scale = (value: number) => (value < 0 ? value * severity : value);
    if (effect.cashMonths) {
      next = { ...next, cash: next.cash + scale(effect.cashMonths) * EVENT_CASH_SCALE * revenue };
    }
    if (effect.reputation) {
      next = { ...next, reputation: clamp(next.reputation + scale(effect.reputation), 0, 100) };
    }
    if (effect.morale) {
      const delta = scale(effect.morale);
      next = {
        ...next,
        morale: clamp(next.morale + delta, 0, 100),
        team: {
          ...next.team,
          people: next.team.people.map((person) => {
            const morale = clamp(person.morale + delta, 0, 100);
            return {
              ...person,
              morale: Math.round(morale * 10) / 10,
              productivity: computePersonProductivity(
                {
                  role: person.role,
                  morale,
                  transferredUntilDay: person.transferredUntilDay,
                  vacationUntilDay: person.vacationUntilDay,
                  trait: person.trait,
                },
                next.day,
              ),
            };
          }),
        },
      };
    }
    if (effect.quality) {
      next = {
        ...next,
        product: { ...next.product, quality: clamp(next.product.quality + effect.quality, 40, 95) },
      };
    }
    if (effect.wage) {
      next = {
        ...next,
        team: {
          ...next.team,
          wageLevel: clamp(next.team.wageLevel + effect.wage, WAGE_MIN, WAGE_MAX),
        },
      };
    }
    if (effect.personWage && targetPersonId !== null) {
      const raised = applyPersonRaise(next.team, targetPersonId, effect.personWage, 0, next.day);
      if (raised.person) {
        next = { ...next, team: raised.team };
        next = pushLog(
          next,
          "finance",
          `Reajuste salarial individual de ${pct(effect.personWage)} para ${raised.person.name}.`,
        );
      }
    }
    if (effect.personVacationDays && targetPersonId !== null) {
      const granted = grantPersonVacation(
        next.team,
        targetPersonId,
        effect.personVacationDays,
        next.day,
        0,
      );
      if (granted.person) {
        next = { ...next, team: granted.team };
        next = pushLog(
          next,
          "info",
          `${granted.person.name} (${areaById(granted.person.area).name}) entrou de férias por ${effect.personVacationDays} dias.`,
        );
      }
    }
    if (effect.personMorale && targetPersonId !== null) {
      const delta = scale(effect.personMorale);
      const shifted = shiftPersonMorale(next.team, targetPersonId, delta, next.day);
      if (shifted.person) {
        next = {
          ...next,
          team: shifted.team,
          morale:
            shifted.team.unit === 1
              ? companyMoraleFromPeople(shifted.team, next.morale)
              : next.morale,
        };
      }
    }
    if (effect.personQuit && targetPersonId !== null) {
      const left = resignPerson(next.team, targetPersonId, next.day);
      if (left.person) {
        const areaName = areaById(left.person.area).name;
        next = {
          ...next,
          team: left.team,
          morale:
            left.team.unit === 1 ? companyMoraleFromPeople(left.team, next.morale) : next.morale,
        };
        next = pushLog(
          next,
          "warning",
          `${left.person.name} (${areaName}) pediu demissão após negativa no pedido.`,
        );
        next = pushMail(
          next,
          {
            sender: "Recursos Humanos",
            subject: `${left.person.name} pediu demissão`,
            body: `${left.person.name} (${areaName}) formalizou o pedido de demissão hoje após não chegar a um acordo na solicitação recente. O posto ficou vago na área.`,
          },
          { kind: "warning", category: "equipe" },
        );
      } else if (next.team.unit > 1) {
        next = { ...next, morale: clamp(next.morale - 3 * severity, 0, 100) };
        next = pushMail(
          next,
          {
            sender: "Recursos Humanos",
            subject: "Aumento de rotatividade após negativa",
            body: "A negativa recente repercutiu mal na liderança do setor e elevou a rotatividade na operação.",
          },
          { kind: "warning", category: "equipe" },
        );
      }
    }
    if (effect.equity) next = { ...next, equity: Math.max(0, next.equity - effect.equity) };
    if (effect.hire) {
      const synced = syncPeopleWithHeadcount({
        team: addHeadcount(next.team, effect.hire.area, effect.hire.count),
        day: next.day,
        morale: next.morale,
        rng: next.rng,
      });
      next = { ...next, team: synced.team, rng: synced.rng };
    }
    if (effect.dismiss) {
      const synced = syncPeopleWithHeadcount({
        team: addHeadcount(next.team, effect.dismiss.area, -effect.dismiss.count),
        day: next.day,
        morale: next.morale,
        rng: next.rng,
        recordDismissal: true,
      });
      next = { ...next, team: synced.team, rng: synced.rng };
    }
    if (effect.modifier) {
      const modifier = {
        id: next.modifierId,
        label: effect.modifier.label,
        untilDay: next.day + effect.modifier.days,
        demandPct: effect.modifier.demandPct ?? 0,
        capacityPct: effect.modifier.capacityPct ?? 0,
        costPct: effect.modifier.costPct ?? 0,
      };
      next = { ...next, modifiers: [...next.modifiers, modifier], modifierId: next.modifierId + 1 };
    }
    if (effect.selic || effect.inflation || effect.exchangePct) {
      next = { ...next, macro: applyMacroChange(next.macro, effect) };
    }
    if (effect.mail) next = pushMail(next, effect.mail, { kind: "info" });
  }
  return next;
}

const cashLabel = (value: number) =>
  Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);
const signed = (value: number, unit: string) =>
  `${value > 0 ? "+" : "−"}${Math.abs(value)} ${unit}`;
const pct = (value: number) => `${value > 0 ? "+" : "−"}${Math.round(Math.abs(value) * 100)}%`;

function line(value: number, text: string): PreviewLine {
  return { label: text, tone: value > 0 ? "positive" : value < 0 ? "negative" : "neutral" };
}

export function previewEffects(
  state: GameData,
  effects: Effect[],
  targetPersonId: number | null = null,
): PreviewLine[] {
  const revenue = monthlyRevenue(state);
  const severity = state.company ? rulesFor(state.company.difficulty).severity : 1;
  const scale = (value: number) => (value < 0 ? value * severity : value);
  const targetName =
    targetPersonId !== null
      ? state.team.people.find((person) => person.id === targetPersonId)?.name
      : undefined;
  const lines: PreviewLine[] = [];
  for (const effect of effects) {
    if (effect.cashMonths) {
      const value = scale(effect.cashMonths) * EVENT_CASH_SCALE * revenue;
      lines.push(line(value, `${value > 0 ? "+" : "−"}${cashLabel(Math.abs(value))} caixa`));
    }
    if (effect.reputation)
      lines.push(line(scale(effect.reputation), signed(scale(effect.reputation), "reputação")));
    if (effect.morale)
      lines.push(line(scale(effect.morale), signed(scale(effect.morale), "moral")));
    if (effect.quality) lines.push(line(effect.quality, signed(effect.quality, "qualidade")));
    if (effect.wage) lines.push(line(effect.wage, `salários ${pct(effect.wage)}`));
    if (effect.personWage) {
      lines.push(
        line(
          -effect.personWage,
          targetName
            ? `salário de ${targetName} ${pct(effect.personWage)}`
            : `salário individual ${pct(effect.personWage)}`,
        ),
      );
    }
    if (effect.personMorale) {
      const delta = Math.round(scale(effect.personMorale));
      lines.push(
        line(
          delta,
          targetName ? signed(delta, `moral de ${targetName}`) : signed(delta, "moral individual"),
        ),
      );
    }
    if (effect.personVacationDays) {
      lines.push(
        line(
          0,
          targetName
            ? `${targetName} em férias por ${effect.personVacationDays} dias`
            : `férias de ${effect.personVacationDays} dias`,
        ),
      );
    }
    if (effect.personQuit) {
      lines.push(
        line(-1, targetName ? `${targetName} pede demissão` : "pedido de demissão na equipe"),
      );
    }
    if (effect.equity) lines.push(line(-effect.equity, `−${effect.equity}% da empresa`));
    if (effect.hire) {
      lines.push(line(1, `+${effect.hire.count} em ${areaById(effect.hire.area).name}`));
    }
    if (effect.dismiss) {
      lines.push(line(-1, `−${effect.dismiss.count} em ${areaById(effect.dismiss.area).name}`));
    }
    if (effect.modifier) {
      const { days, label } = effect.modifier;
      const parts: Array<[number, string]> = [
        [effect.modifier.demandPct ?? 0, "demanda"],
        [effect.modifier.capacityPct ?? 0, "capacidade"],
        [effect.modifier.costPct ?? 0, "custo"],
      ];
      for (const [value, name] of parts) {
        if (value) lines.push(line(value, `${name} ${pct(value)} por ${days} dias (${label})`));
      }
    }
    if (effect.selic) {
      lines.push(
        line(
          -effect.selic,
          `Selic ${effect.selic > 0 ? "+" : "−"}${Math.abs(effect.selic * 100)
            .toFixed(2)
            .replace(".", ",")} p.p.`,
        ),
      );
    }
    if (effect.inflation) {
      lines.push(
        line(
          -effect.inflation,
          `inflação ${effect.inflation > 0 ? "+" : "−"}${Math.abs(effect.inflation * 100)
            .toFixed(1)
            .replace(".", ",")} p.p.`,
        ),
      );
    }
    if (effect.exchangePct)
      lines.push(line(-effect.exchangePct, `câmbio ${pct(effect.exchangePct)}`));
  }
  return lines;
}

export function previewChoice(
  state: GameData,
  choice: EventChoice,
  targetPersonId: number | null = null,
): ChoicePreview {
  return {
    lines: previewEffects(state, choice.effects, targetPersonId),
    later: (choice.later ?? []).map((delayed) => ({
      inDays: delayed.inDays,
      chance: delayed.chance ?? 1,
      lines: previewEffects(state, delayed.effects, targetPersonId),
      followUp: Boolean(delayed.followUp),
    })),
  };
}

export function pendingDecisions(state: GameData): EventInstance[] {
  return state.events.filter((event) => event.status === "pendente");
}

/** Eventos críticos: param o relógio na pausa automática e ligam o alerta vermelho. */
export function isCrisisEvent(event: GameEvent | undefined): boolean {
  return event?.crisis === true || event?.category === "crise";
}

function trimEvents(events: EventInstance[]): EventInstance[] {
  const open = events.filter((event) => event.status === "agendado" || event.status === "pendente");
  const closed = events.filter(
    (event) => event.status !== "agendado" && event.status !== "pendente",
  );
  return [...open, ...closed.slice(-40)];
}

export function spawnEvent(
  state: GameData,
  eventId: string,
  minute: number,
  personId: number | null = null,
): GameData {
  const event = eventById(eventId);
  if (!event || !state.company) return state;
  const instance: EventInstance = {
    id: state.eventId,
    eventId,
    day: state.day,
    minute,
    expiresDay: state.day + (event.expiryDays ?? 5),
    status: "agendado",
    choiceId: null,
    resolvedDay: null,
    personId,
  };
  return { ...state, events: [...state.events, instance], eventId: state.eventId + 1 };
}

function sectorOk(event: GameEvent, ctx: EventContext): boolean {
  return !event.sectors || event.sectors.includes(ctx.company.sector);
}

function lastSeenDay(state: GameData, eventId: string): number | null {
  const days = [
    ...state.eventHistory
      .filter((record) => record.eventId === eventId)
      .map((record) => record.day),
    ...state.events.filter((event) => event.eventId === eventId).map((event) => event.day),
  ];
  return days.length > 0 ? Math.max(...days) : null;
}

function eligible(state: GameData, event: GameEvent, ctx: EventContext): boolean {
  if (!sectorOk(event, ctx)) return false;
  if (ctx.day < (event.minDay ?? 1)) return false;
  if (event.once && (ctx.resolved.includes(event.id) || lastSeenDay(state, event.id) !== null)) {
    return false;
  }
  const last = lastSeenDay(state, event.id);
  return last === null || state.day - last >= (event.cooldownDays ?? 20);
}

/** Decide quais eventos chegam hoje: sazonais, por condição e, na vez, um aleatório (autoral ou dos 2.450 econômicos). */
export function planDailyEvents(state: GameData, liveImpact?: LiveMarketImpact | null): GameData {
  if (!state.company) return state;
  const ctx = buildContext(state);
  const rules = rulesFor(state.company.difficulty);
  let rng = state.rng;
  const spawned: string[] = [];

  for (const event of eventCatalog) {
    if (spawned.length >= 2) break;
    if (event.trigger !== "sazonal" || event.month !== ctx.month) continue;
    if (event.dayOfMonth !== ctx.dayOfMonth || !sectorOk(event, ctx)) continue;
    if (event.once && ctx.resolved.includes(event.id)) continue;
    spawned.push(event.id);
  }

  for (const event of eventCatalog) {
    if (spawned.length >= 2) break;
    if (event.trigger !== "condicao" || !event.when?.(ctx) || !eligible(state, event, ctx))
      continue;
    const isTeamRequest = TEAM_REQUEST_KIND[event.id] !== undefined;
    if (isTeamRequest && spawned.some((id) => TEAM_REQUEST_KIND[id] !== undefined)) continue;
    const chance = isTeamRequest ? moraleRequestChance(event.id, state) : 0.45;
    if (chance <= 0) continue;
    const roll = rngNext(rng);
    rng = roll.state;
    if (roll.value < chance) spawned.push(event.id);
  }

  let eventGap = Math.max(0, state.eventGap - 1);
  if (spawned.length === 0 && eventGap === 0) {
    const pool = eventCatalog.filter(
      (event) =>
        event.trigger === "aleatorio" &&
        eligible(state, event, ctx) &&
        (event.category !== "macro" || ctx.company.macro),
    );
    const modeRoll = rngNext(rng);
    rng = modeRoll.state;
    const useEconomicEngine = ctx.day >= 5 && (pool.length === 0 || modeRoll.value < 0.45);

    if (useEconomicEngine) {
      const recentIds = new Set<string>([
        ...state.eventHistory.slice(-40).map((record) => record.eventId),
        ...state.events.map((event) => event.eventId),
      ]);
      const picked = pickEconomicEvent({
        rng,
        sector: ctx.company.sector,
        recentIds,
        preferredDomains: ctx.company.macro ? liveImpact?.dominantDomains : undefined,
        macroEnabled: ctx.company.macro,
      });
      rng = picked.rng;
      spawned.push(picked.event.id);
      const gap = rngInt(rng, rules.eventGap[0], rules.eventGap[1]);
      rng = gap.state;
      eventGap = gap.value;
    } else if (pool.length > 0) {
      const total = pool.reduce((sum, event) => sum + (event.weight ?? 1), 0);
      const roll = rngNext(rng);
      rng = roll.state;
      let value = roll.value * total;
      let picked = pool[pool.length - 1]!;
      for (const event of pool) {
        value -= event.weight ?? 1;
        if (value <= 0) {
          picked = event;
          break;
        }
      }
      spawned.push(picked.id);
      const gap = rngInt(rng, rules.eventGap[0], rules.eventGap[1]);
      rng = gap.state;
      eventGap = gap.value;
    }
  }

  let next: GameData = {
    ...state,
    rng,
    eventGap,
    lastEventDay: spawned.length > 0 ? state.day : state.lastEventDay,
  };
  for (const eventId of spawned) {
    const minute = rngInt(rng, 540, 990);
    rng = minute.state;
    next = spawnEvent({ ...next, rng }, eventId, minute.value);
  }
  return next;
}

function formatTeamRequestMail(
  state: GameData,
  event: GameEvent,
  kind: TeamRequestKind,
  personId: number,
): MailDraft {
  const person = state.team.people.find((item) => item.id === personId);
  if (!person || !state.company) {
    return { sender: event.sender, subject: event.title, body: event.body };
  }
  const areaName = areaById(person.area).name;
  const roleName = roleLabels[person.role];
  const moraleNow = Math.round(person.morale);
  const salaryNow = money(personSalary(state.company, state.team, person, state.macro.index));
  const sender = `${person.name} · ${areaName}`;

  if (kind === "ferias-desgaste") {
    return {
      sender,
      subject: `${person.name} solicita férias por desgaste`,
      body: `Oi, tudo bem? Aqui é ${person.name} (${roleName} em ${areaName}). O ritmo dos últimos dias pesou bastante — minha moral caiu para ${moraleNow}/100 e sinto que preciso de férias para recuperar o fôlego antes de perder rendimento.`,
    };
  }
  if (kind === "ferias-planejadas") {
    return {
      sender,
      subject: `${person.name} solicita férias programadas`,
      body: `Olá! Aqui é ${person.name} (${roleName} em ${areaName}). O clima no setor está ótimo (minha moral está em ${moraleNow}/100) e as entregas seguem em dia; gostaria de tirar alguns dias de férias programadas para voltar com energia total.`,
    };
  }
  if (kind === "aumento-individual") {
    return {
      sender,
      subject: `${person.name} solicita aumento salarial`,
      body: `Oi, preciso de uma conversa franca. Sou ${person.name} (${roleName} em ${areaName}), hoje recebo ${salaryNow}/mês e minha moral está em ${moraleNow}/100. Com a cobrança atual, gostaria de revisar meu salário individual para seguir motivado na casa.`,
    };
  }
  return {
    sender,
    subject: `${person.name} pede aumento por mérito`,
    body: `Olá! Aqui é ${person.name} (${roleName} em ${areaName}). Estou muito engajado com a fase da empresa (moral em ${moraleNow}/100, salário atual de ${salaryNow}/mês) e gostaria de solicitar um reajuste individual por mérito pelas entregas recentes.`,
  };
}

/** Entrega os eventos agendados cujo horário já chegou. */
export function deliverDue(
  state: GameData,
  liveImpact?: LiveMarketImpact | null,
): { state: GameData; delivered: EventInstance[] } {
  const due = state.events.filter(
    (event) => event.status === "agendado" && event.minute <= state.minute,
  );
  if (due.length === 0) return { state, delivered: [] };
  let next: GameData = {
    ...state,
    events: state.events.map((event) =>
      event.status === "agendado" && event.minute <= state.minute
        ? { ...event, status: "pendente" as const }
        : event,
    ),
  };
  const delivered: EventInstance[] = [];
  for (const instance of due) {
    const event = eventById(instance.eventId);
    if (!event) continue;
    const requestKind = TEAM_REQUEST_KIND[event.id];
    let assignedPersonId = instance.personId ?? null;
    if (requestKind && next.team.people.length > 0) {
      const existing =
        assignedPersonId !== null
          ? next.team.people.find((person) => person.id === assignedPersonId)
          : undefined;
      const picked =
        existing ??
        pickEmployeeForTeamRequest(next.team, requestKind, next.day, instance.id + next.day);
      if (picked) {
        assignedPersonId = picked.id;
        next = {
          ...next,
          events: next.events.map((item) =>
            item.id === instance.id ? { ...item, personId: picked.id } : item,
          ),
        };
      }
    }

    delivered.push({ ...instance, status: "pendente", personId: assignedPersonId });
    const kind: MailMessage["kind"] =
      event.category === "crise"
        ? "warning"
        : event.category === "proposta" || event.category === "macro"
          ? "finance"
          : "info";

    let sender = event.sender;
    let subject = event.title;
    let body = event.body;

    if (requestKind && assignedPersonId !== null) {
      const personalized = formatTeamRequestMail(next, event, requestKind, assignedPersonId);
      sender = personalized.sender;
      subject = personalized.subject;
      body = personalized.body;
    } else if (event.category === "equipe" && next.team.people.length > 0) {
      const target = next.team.people[(instance.id + next.day) % next.team.people.length]!;
      const activeRival = next.bots.find((bot) => bot.active);
      if (event.id === "equipe-assedio-rival" && activeRival) {
        body = `${event.body} (Pessoa sondada: ${target.name}, ${areaById(target.area).name} · Concorrente citado: ${activeRival.name}.)`;
      } else {
        body = `${event.body} (Pessoa envolvida: ${target.name}, ${areaById(target.area).name}.)`;
      }
    }
    if (isEconomicEventId(event.id) && liveImpact?.editorialNote && next.company?.macro) {
      body = `${body} ${liveImpact.editorialNote}`;
    }
    next = pushMail(
      next,
      { sender, subject, body },
      { kind, eventId: instance.id, category: event.category },
    );
    next = pushLog(next, event.category === "crise" ? "warning" : "info", `Evento: ${subject}`);
  }
  return { state: next, delivered };
}

export function resolveEvent(state: GameData, instanceId: number, choiceId: string): GameData {
  const instance = state.events.find((event) => event.id === instanceId);
  if (!instance || instance.status !== "pendente" || !state.company) return state;
  const event = eventById(instance.eventId);
  const choice = event?.choices.find((item) => item.id === choiceId);
  if (!event || !choice) return state;
  if (choice.requiresCashMonths && state.cash < choice.requiresCashMonths * monthlyRevenue(state)) {
    return state;
  }
  const targetPersonId = instance.personId ?? null;
  let next = applyEffects(state, choice.effects, targetPersonId);
  const later = choice.later ?? [];
  if (later.length > 0) {
    next = {
      ...next,
      scheduled: [
        ...next.scheduled,
        ...later.map((delayed, index) => ({
          id: next.scheduledId + index,
          dueDay: next.day + delayed.inDays,
          chance: delayed.chance ?? 1,
          effects: delayed.effects,
          followUp: delayed.followUp ?? null,
          origin: event.id,
          personId: targetPersonId,
        })),
      ],
      scheduledId: next.scheduledId + later.length,
    };
  }
  next = {
    ...next,
    events: next.events.map((item) =>
      item.id === instanceId
        ? { ...item, status: "resolvido" as const, choiceId, resolvedDay: next.day }
        : item,
    ),
    eventHistory: [...next.eventHistory, { eventId: event.id, day: next.day, choiceId }],
  };
  return pushLog(next, "info", `Decisão: ${event.title} → ${choice.label}`);
}

/** Eventos pendentes cujo prazo acabou: aplica a consequência de ignorar. */
export function expireEvents(state: GameData): GameData {
  const expired = state.events.filter(
    (event) =>
      event.status === "pendente" && event.expiresDay !== null && event.expiresDay <= state.day,
  );
  if (expired.length === 0) return state;
  let next = state;
  for (const instance of expired) {
    const event = eventById(instance.eventId);
    if (!event) continue;
    next = applyEffects(next, event.ignore ?? [{ reputation: -2 }], instance.personId ?? null);
    next = {
      ...next,
      events: next.events.map((item) =>
        item.id === instance.id
          ? { ...item, status: "expirado" as const, choiceId: "expirado", resolvedDay: next.day }
          : item,
      ),
      eventHistory: [
        ...next.eventHistory,
        { eventId: event.id, day: next.day, choiceId: "expirado" },
      ],
    };
    next = pushLog(next, "warning", `Prazo esgotado sem decisão: ${event.title}`);
  }
  return next;
}

/** Consequências atrasadas que vencem hoje, incluindo eventos em cadeia. */
export function applyScheduled(state: GameData): GameData {
  const due = state.scheduled.filter((item) => item.dueDay <= state.day);
  if (due.length === 0) return state;
  let next: GameData = {
    ...state,
    scheduled: state.scheduled.filter((item) => item.dueDay > state.day),
  };
  for (const item of due) {
    const roll = rngNext(next.rng);
    next = { ...next, rng: roll.state };
    if (roll.value >= item.chance) {
      const origin = eventById(item.origin);
      next = pushLog(next, "info", `Nada se confirmou sobre: ${origin?.title ?? item.origin}`);
      continue;
    }
    next = applyEffects(next, item.effects, item.personId ?? null);
    if (item.followUp) next = spawnEvent(next, item.followUp, START + 60, item.personId ?? null);
  }
  return next;
}

/** Início do expediente: consequências do dia, prazos e novos eventos. */
export function startDay(state: GameData, liveImpact?: LiveMarketImpact | null): GameData {
  if (!state.company) return state;
  const next = planDailyEvents(applyScheduled(expireEvents(state)), liveImpact);
  return { ...next, events: trimEvents(next.events) };
}
