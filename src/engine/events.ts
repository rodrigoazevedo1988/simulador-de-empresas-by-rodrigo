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
import { areaById, WAGE_MAX, WAGE_MIN } from "@/config/team";
import type { EventInstance, GameData, LogEntry, MailMessage } from "@/store/save";
import { cityFor, economyFor, qualityFor, rulesFor } from "./economy";
import { debtFor } from "./finance";
import { applyMacroChange } from "./macro";
import { activeCampaigns } from "./marketing";
import {
  addHeadcount,
  computePersonProductivity,
  syncPeopleWithHeadcount,
  totalPeople,
} from "./people";
import { rngInt, rngNext } from "./rng";
import { START, dayOfMonth, monthOf } from "./time";
import { clamp } from "./util";

export type PreviewLine = { label: string; tone: "positive" | "negative" | "neutral" };
export type ChoicePreview = {
  lines: PreviewLine[];
  later: Array<{ inDays: number; chance: number; lines: PreviewLine[]; followUp: boolean }>;
};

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
export function applyEffects(state: GameData, effects: Effect[]): GameData {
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

export function previewEffects(state: GameData, effects: Effect[]): PreviewLine[] {
  const revenue = monthlyRevenue(state);
  const severity = state.company ? rulesFor(state.company.difficulty).severity : 1;
  const scale = (value: number) => (value < 0 ? value * severity : value);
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

export function previewChoice(state: GameData, choice: EventChoice): ChoicePreview {
  return {
    lines: previewEffects(state, choice.effects),
    later: (choice.later ?? []).map((delayed) => ({
      inDays: delayed.inDays,
      chance: delayed.chance ?? 1,
      lines: previewEffects(state, delayed.effects),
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

export function spawnEvent(state: GameData, eventId: string, minute: number): GameData {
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
    const roll = rngNext(rng);
    rng = roll.state;
    if (roll.value < 0.45) spawned.push(event.id);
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
    delivered.push({ ...instance, status: "pendente" });
    const kind: MailMessage["kind"] =
      event.category === "crise"
        ? "warning"
        : event.category === "proposta" || event.category === "macro"
          ? "finance"
          : "info";
    let body = event.body;
    if (event.category === "equipe" && next.team.people.length > 0) {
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
      { sender: event.sender, subject: event.title, body },
      { kind, eventId: instance.id, category: event.category },
    );
    next = pushLog(next, event.category === "crise" ? "warning" : "info", `Evento: ${event.title}`);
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
  let next = applyEffects(state, choice.effects);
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
    next = applyEffects(next, event.ignore ?? [{ reputation: -2 }]);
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
    next = applyEffects(next, item.effects);
    if (item.followUp) next = spawnEvent(next, item.followUp, START + 60);
  }
  return next;
}

/** Início do expediente: consequências do dia, prazos e novos eventos. */
export function startDay(state: GameData, liveImpact?: LiveMarketImpact | null): GameData {
  if (!state.company) return state;
  const next = planDailyEvents(applyScheduled(expireEvents(state)), liveImpact);
  return { ...next, events: trimEvents(next.events) };
}
