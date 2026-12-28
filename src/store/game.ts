import { create } from 'zustand';
import { type Company, funding, money } from '@/config/game';
import { eventById } from '@/config/events';
import { BACKLASH_CHANCE, BACKLASH_REPUTATION, CAMPAIGN_GAP_DAYS, campaignById, type CampaignId } from '@/config/marketing';
import { realCompanyById } from '@/config/realCompanies';
import { areaById, HIRE_COST_MONTHS, SEVERANCE_MONTHS, WAGE_MAX, WAGE_MIN, type AreaId } from '@/config/team';
import { capacityFor, capacityUpgradeCost, createProduct, economyFor, emptyToday, qualityFor, qualityUpgradeCost, rulesFor, simulatePeriod, type ProductState } from '@/engine/economy';
import { deliverDue, isCrisisEvent, monthlyRevenue, pendingDecisions, pushLog, pushMail, resolveEvent as resolveEventState, spawnEvent, startDay } from '@/engine/events';
import { closeMonth, debtFor, debtLimitFor, fundingEquity, initialLoans, loanOptionsFor, makeLoan, projectedMonthEnd, type MonthStatement } from '@/engine/finance';
import { defaultMacro, exchangeCostFactor } from '@/engine/macro';
import { campaignDemandBoost, campaignMoraleToday, campaignReputationToday, reputationTarget, stepReputation } from '@/engine/marketing';
import { aggregateModifiers } from '@/engine/modifiers';
import { addHeadcount, areaSalary, defaultTeam, moraleTarget, nextName, staffingFor, stepMorale, stepTurnover } from '@/engine/people';
import { rngNext, rngSeed } from '@/engine/rng';
import { DAYS_PER_MONTH, END, START, monthIndexOf, tick, type Speed } from '@/engine/time';
import { clamp } from '@/engine/util';
import { type DayResult, type GameData, type LogEntry, type MailMessage } from './save';

export type { DayResult, LogEntry, MailMessage } from './save';

export type Notice = { id: number; day: number; minute: number; tone: 'info' | 'warning' | 'danger' | 'positive'; title: string; text: string; eventId: number | null };
export type AlertLevel = 'calmo' | 'alerta' | 'crise';

export type GameState = GameData & {
  notices: Notice[];
  noticeId: number;
  start: (company: Company) => void;
  load: (data: GameData) => void;
  advance: (ms: number) => void;
  setSpeed: (speed: Speed) => void;
  finish: () => void;
  next: () => void;
  skipToEvent: () => void;
  setPrice: (price: number) => void;
  improveQuality: () => void;
  upgradeCapacity: () => void;
  setSupplier: (supplier: ProductState['supplier']) => void;
  takeLoan: (amount: number) => void;
  markMailRead: (id: number) => void;
  resolveEvent: (instanceId: number, choiceId: string) => void;
  hire: (area: AreaId) => void;
  dismiss: (area: AreaId) => void;
  setWageLevel: (level: number) => void;
  startCampaign: (id: CampaignId) => void;
  dismissNotice: (id: number) => void;
};

function initialMail(company: Company): MailMessage {
  return { id: 1, day: 1, minute: START, sender: 'Empresa OS', subject: `Bem-vindo à ${company.name}`, body: `Sua empresa está aberta em ${company.city}. Ajuste o produto, acompanhe as vendas e use o Finanças para entender o caixa. O primeiro fechamento mensal acontece ao fim do dia 30.`, kind: 'info', read: false, eventId: null, category: null };
}

/** Multiplicadores que a equipe, as campanhas, os efeitos temporários e o câmbio aplicam à operação. */
export function operationMultipliers(state: GameData) {
  const company = state.company;
  if (!company) return { demandMultiplier: 1, costMultiplier: 1, qualityBonus: 0 };
  const staff = staffingFor(state.product, state.team, state.morale);
  const mods = aggregateModifiers(state.modifiers, state.day);
  return {
    demandMultiplier: staff.reach * (1 + (staff.productivity - 1) * 0.5) * mods.demand * (1 + campaignDemandBoost(state.campaigns, state.day)),
    costMultiplier: mods.cost * exchangeCostFactor(company.sector, state.macro),
    qualityBonus: staff.qualityBonus,
  };
}

/** Capacidade efetiva do dia: infraestrutura × entrega da equipe × produtividade × efeitos. */
export function capacityNow(state: GameData): number {
  const company = state.company;
  if (!company) return 1;
  const staff = staffingFor(state.product, state.team, state.morale);
  const mods = aggregateModifiers(state.modifiers, state.day);
  const base = capacityFor(company.sector, state.product, company.realCompanyId, { delivery: staff.delivery, morale: staff.productivity });
  return Math.max(1, Math.round(base * mods.capacity));
}

function syncCapacity(state: GameData): GameData {
  const capacity = Math.max(state.today.sales, capacityNow(state));
  return capacity === state.today.capacity ? state : { ...state, today: { ...state.today, capacity } };
}

/** Caixa projetado para o fechamento do mês. */
export function projectedCash(state: GameData): number {
  const company = state.company;
  if (!company) return state.cash;
  return projectedMonthEnd({ company, day: state.day, cash: state.cash, loans: state.loans, month: state.month, history: state.history, team: state.team, macro: state.macro });
}

export function alertLevel(state: GameData): AlertLevel {
  if (!state.company) return 'calmo';
  if (state.cash < 0 || state.events.some((event) => event.status === 'pendente' && isCrisisEvent(eventById(event.eventId)))) return 'crise';
  if (projectedCash(state) < 0 || state.morale < 35) return 'alerta';
  return 'calmo';
}

function simulateTo(state: GameData, target: number): GameData {
  const company = state.company;
  if (!company) return { ...state, minute: target };
  const mult = operationMultipliers(state);
  const config = economyFor(company.sector, company.realCompanyId);
  let next = state;
  let minute = state.minute;
  while (minute < target) {
    const periodStart = Math.floor(minute / 60) * 60;
    const boundary = periodStart + 60;
    if (boundary > target) break;
    const today = next.today;
    const result = simulatePeriod({ company, product: next.product, reputation: next.reputation, day: next.day, fromMinute: periodStart, toMinute: boundary, remainingCapacity: today.capacity - today.sales, ...mult });
    const hadUnmet = today.unmet >= 1;
    const firstSale = today.sales === 0 && result.sales > 0;
    let updated: GameData = {
      ...next,
      minute: boundary,
      cash: next.cash + result.revenue - result.variableCosts,
      today: {
        ...today,
        sales: today.sales + result.sales,
        revenue: today.revenue + result.revenue,
        variableCosts: today.variableCosts + result.variableCosts,
        demand: today.demand + result.demand,
        marketDemand: today.marketDemand + result.marketDemand,
        unmet: today.unmet + result.unmet,
        b2bSales: today.b2bSales + result.b2b.sales,
        b2cSales: today.b2cSales + result.b2c.sales,
        b2bDemand: today.b2bDemand + result.b2b.demand,
        b2cDemand: today.b2cDemand + result.b2c.demand,
      },
      month: { revenue: next.month.revenue + result.revenue, variableCosts: next.month.variableCosts + result.variableCosts },
    };
    if (result.sales > 0) updated = pushLog(updated, 'sale', `Venda: ${result.sales} ${config.unit} (+${money(result.revenue)})`, result.minute);
    if (result.unmet >= 1 && !hadUnmet) {
      updated = pushLog(updated, 'warning', `Demanda reprimida: ${Math.round(result.unmet)} ${config.unit} sem capacidade`, result.minute);
      const lastWarning = next.emails.find((mail) => mail.subject === 'Capacidade no limite');
      if (!lastWarning || next.day - lastWarning.day >= 5) updated = pushMail(updated, { sender: 'Operações', subject: 'Capacidade no limite', body: `Há demanda reprimida de ${Math.round(result.unmet)} ${config.unit}. Amplie a capacidade no Produto, contrate em Operações ou revise preço e fornecedor para equilibrar a operação.` }, { kind: 'warning' });
    }
    if (firstSale && next.history.length === 0) updated = pushMail(updated, { sender: 'Comercial', subject: 'Primeira venda da empresa', body: `A primeira venda foi registrada: ${result.sales} ${config.unit}, com receita de ${money(result.revenue)}. O log ao vivo acompanha as próximas movimentações.` }, { kind: 'info' });
    next = updated;
    minute = boundary;
  }
  return { ...next, minute: target };
}

function deliver(state: GameData): { state: GameData; crisis: boolean } {
  const result = deliverDue(state);
  return { state: result.state, crisis: result.delivered.some((instance) => isCrisisEvent(eventById(instance.eventId))) };
}

/** Fim do expediente: reputação, moral, saídas e encerramento de campanhas e efeitos. */
function endOfDay(state: GameData, result: DayResult): GameData {
  const company = state.company!;
  const rules = rulesFor(company.difficulty);
  const real = realCompanyById(company.realCompanyId);
  const staff = staffingFor(state.product, state.team, state.morale);
  const quality = qualityFor(state.product) + staff.qualityBonus;
  const utilization = state.today.capacity > 0 ? result.demand / state.today.capacity : 0;
  const reputation = stepReputation({
    reputation: state.reputation,
    target: reputationTarget({ quality, service: staff.service, brandBase: real ? real.reputation * 0.5 : 0 }),
    gain: campaignReputationToday(state.campaigns, state.day),
    drift: 0.035,
    decay: rules.reputationDecay,
  });
  const moraleStep = stepMorale({ morale: state.morale + campaignMoraleToday(state.campaigns, state.day), target: moraleTarget({ team: state.team, reputation, utilization }), rng: state.rng });
  const turnover = stepTurnover({ team: state.team, morale: moraleStep.morale, multiplier: rules.turnover, rng: moraleStep.rng });
  let next: GameData = { ...state, reputation, morale: clamp(moraleStep.morale - (turnover.left ? 2 : 0), 0, 100), team: turnover.team, rng: turnover.rng };
  if (turnover.left) {
    const area = areaById(turnover.left).name;
    const people = Math.round(state.team.unit);
    next = pushLog(next, 'warning', `Saída em ${area}: ${people === 1 ? 'pedido de demissão' : `${people} pessoas`}`);
    next = pushMail(next, { sender: 'RH', subject: `Saída em ${area}`, body: people === 1 ? 'Uma pessoa da equipe pediu demissão. Moral baixa aumenta o risco de novas saídas.' : `${people} pessoas de ${area} saíram. Moral baixa aumenta o risco de novas saídas.` }, { kind: 'warning' });
  }
  const day = state.day;
  return { ...next, campaigns: next.campaigns.filter((campaign) => campaign.endsDay > day + 1), modifiers: next.modifiers.filter((modifier) => modifier.untilDay > day + 1) };
}

function completeDay(state: GameData): GameData {
  const company = state.company;
  if (!company) return state;
  let next = state;
  let monthClose: MonthStatement | null = null;
  if (state.day % DAYS_PER_MONTH === 0) {
    const closing = closeMonth({ company, day: state.day, cash: next.cash, loans: next.loans, totals: next.month, team: next.team, macro: next.macro });
    monthClose = closing.statement;
    next = { ...next, cash: closing.cashAfter, loans: closing.loans, macro: closing.macro, lastStatement: closing.statement, month: { revenue: 0, variableCosts: 0 } };
    next = pushLog(next, 'finance', `Fechamento mensal: resultado ${money(closing.statement.netResult)}`, END);
    next = pushMail(next, { sender: 'Finanças', subject: `DRE do mês ${closing.statement.month} disponível`, body: `Receita de ${money(closing.statement.revenue)}, resultado líquido de ${money(closing.statement.netResult)} e caixa final de ${money(closing.statement.cashAfter)}. Abra o Finanças para ver o demonstrativo completo.` }, { kind: 'finance' });
  }
  const result: DayResult = { day: state.day, sales: next.today.sales, revenue: next.today.revenue, variableCosts: next.today.variableCosts, operatingResult: next.today.revenue - next.today.variableCosts, demand: next.today.demand, unmet: next.today.unmet, cashAfter: next.cash, monthClose };
  next = endOfDay({ ...next, minute: END, speed: 0, summary: true, lastDay: result, history: [...next.history, result].slice(-45) }, result);
  const month = monthIndexOf(state.day);
  if ((next.cash < 0 || projectedCash(next) < 0) && next.alertMonth !== month) {
    next = { ...next, alertMonth: month };
    next = next.cash < 0
      ? pushMail(next, { sender: 'CFO', subject: 'Caixa negativo', body: 'O caixa ficou negativo depois do fechamento. Revise custos, tome crédito ou ajuste a operação: o alerta vermelho fica ligado até o caixa voltar ao azul.' }, { kind: 'warning' })
      : pushMail(next, { sender: 'CFO', subject: 'Alerta amarelo: caixa projetado negativo', body: 'Pelas contas de hoje, o caixa não fecha o mês no azul. Aumente vendas, corte custos ou antecipe crédito.' }, { kind: 'warning' });
  }
  return next;
}

function advanceState(state: GameData, ms: number, speed: Speed): GameData {
  if (!state.company || state.summary || speed === 0) return state;
  let target = tick(state.minute, ms, speed);
  const arrivals = state.events.filter((event) => event.status === 'agendado' && event.minute > state.minute).map((event) => event.minute);
  if (arrivals.length > 0) target = Math.min(target, Math.min(...arrivals));
  const delivery = deliver(simulateTo(state, target));
  if (target >= END) return completeDay(delivery.state);
  if (delivery.crisis && state.company.autoPause) return { ...delivery.state, speed: 0 };
  return delivery.state;
}

function startDayState(state: GameData): GameData {
  const company = state.company;
  if (!company) return state;
  const day = state.day + 1;
  const next = startDay({ ...state, day, minute: START });
  return pushLog({ ...next, day, minute: START, summary: false, speed: 1, today: emptyToday(company, next.product, capacityNow(next)) }, 'info', 'Novo expediente iniciado', START);
}

/** Notificações flutuantes para eventos recém-entregues e alertas de caixa. */
function noticesFor(prev: GameState, next: GameData): Pick<GameState, 'notices' | 'noticeId'> {
  const before = new Set(prev.events.filter((event) => event.status === 'pendente').map((event) => event.id));
  let notices = prev.notices;
  let noticeId = prev.noticeId;
  for (const instance of next.events) {
    if (instance.status !== 'pendente' || before.has(instance.id)) continue;
    const event = eventById(instance.eventId);
    if (!event) continue;
    const tone: Notice['tone'] = isCrisisEvent(event) ? 'danger' : event.category === 'proposta' ? 'positive' : event.category === 'equipe' ? 'warning' : 'info';
    notices = [{ id: noticeId, day: next.day, minute: next.minute, tone, title: event.title, text: `${event.sender} · decisão pendente`, eventId: instance.id }, ...notices].slice(0, 4);
    noticeId += 1;
  }
  if (next.alertMonth !== prev.alertMonth && next.company) {
    const red = next.cash < 0;
    const tone: Notice['tone'] = red ? 'danger' : 'warning';
    notices = [{ id: noticeId, day: next.day, minute: next.minute, tone, title: red ? 'Caixa negativo' : 'Alerta amarelo', text: red ? 'O CFO pede atenção imediata.' : 'O caixa projetado para o fechamento está negativo.', eventId: null }, ...notices].slice(0, 4);
    noticeId += 1;
  }
  return { notices, noticeId };
}

export const useGame = create<GameState>((set) => ({
  company: null,
  day: 1,
  minute: START,
  speed: 0,
  cash: 50000,
  summary: false,
  product: createProduct('tech'),
  reputation: 50,
  morale: 80,
  equity: 100,
  loans: [],
  today: { sales: 0, revenue: 0, variableCosts: 0, demand: 0, marketDemand: 0, unmet: 0, capacity: 18, b2bSales: 0, b2cSales: 0, b2bDemand: 0, b2cDemand: 0 },
  month: { revenue: 0, variableCosts: 0 },
  history: [],
  lastDay: null,
  lastStatement: null,
  logs: [],
  logId: 1,
  emails: [],
  mailId: 1,
  rng: 0,
  team: defaultTeam(null),
  macro: defaultMacro,
  modifiers: [],
  modifierId: 1,
  campaigns: [],
  scheduled: [],
  scheduledId: 1,
  events: [],
  eventId: 1,
  eventHistory: [],
  eventGap: 3,
  lastEventDay: 0,
  alertMonth: 0,
  notices: [],
  noticeId: 1,
  start: (company) => {
    const real = realCompanyById(company.realCompanyId);
    const product = createProduct(company.sector, company.realCompanyId);
    const source = funding[company.funding] ?? funding[0]!;
    const loans = initialLoans(company);
    set({
      company, day: 1, minute: START, speed: 1, cash: real?.startingCash ?? source.amount, summary: false,
      product, reputation: real?.reputation ?? 50, morale: 80, equity: fundingEquity(company), loans,
      today: emptyToday(company, product), month: { revenue: 0, variableCosts: 0 }, history: [], lastDay: null, lastStatement: null,
      logs: [{ id: 1, day: 1, minute: START, kind: 'info' as const, text: `Expediente iniciado em ${company.city}` }], logId: 2,
      emails: [initialMail(company)], mailId: 2, rng: rngSeed(Date.now()),
      team: defaultTeam(company), macro: defaultMacro, modifiers: [], modifierId: 1, campaigns: [], scheduled: [], scheduledId: 1,
      events: [], eventId: 1, eventHistory: [], eventGap: 3, lastEventDay: 0, alertMonth: 0, notices: [], noticeId: 1,
    });
  },
  load: (data) => set({ ...data, speed: 0, notices: [] }),
  advance: (ms) => set((state) => {
    if (!state.company || state.summary || state.speed === 0) return state;
    const next = advanceState(state, ms, state.speed);
    return { ...next, ...noticesFor(state, next) };
  }),
  setSpeed: (speed) => set((state) => state.summary ? state : { speed }),
  finish: () => set((state) => {
    if (!state.company || state.summary) return state;
    const next = completeDay(deliver(simulateTo(state, END)).state);
    return { ...next, ...noticesFor(state, next) };
  }),
  next: () => set((state) => {
    if (!state.company) return state;
    const next = startDayState(state);
    return { ...next, ...noticesFor(state, next) };
  }),
  skipToEvent: () => set((state) => {
    if (!state.company) return state;
    let next: GameData = state;
    for (let step = 0; step < 3600; step += 1) {
      if (!next.company || pendingDecisions(next).length > 0 || next.cash < 0) break;
      if (next.alertMonth !== state.alertMonth) break;
      next = next.summary ? startDayState(next) : advanceState(next, 2500, 1);
    }
    return { ...next, speed: 0, ...noticesFor(state, next) };
  }),
  setPrice: (price) => set((state) => {
    if (!state.company || state.summary || !Number.isFinite(price)) return state;
    const reference = economyFor(state.company.sector, state.company.realCompanyId).referencePrice;
    const value = Math.round(Math.min(reference * 2.5, Math.max(reference * 0.4, price)));
    if (value === state.product.price) return state;
    return pushLog({ ...state, product: { ...state.product, price: value } }, 'info', `Preço ajustado para ${money(value)}`);
  }),
  improveQuality: () => set((state) => {
    if (!state.company || state.summary || state.product.quality >= 95) return state;
    const cost = qualityUpgradeCost(state.product, state.company);
    if (state.cash < cost) return state;
    const product = { ...state.product, quality: Math.min(95, state.product.quality + 5), qualityLevel: state.product.qualityLevel + 1 };
    return pushLog({ ...state, cash: state.cash - cost, product }, 'info', `P&D concluído: qualidade +5 (−${money(cost)})`);
  }),
  upgradeCapacity: () => set((state) => {
    if (!state.company || state.summary || state.product.capacityLevel >= 6) return state;
    const cost = capacityUpgradeCost(state.product, state.company);
    if (state.cash < cost) return state;
    const product = { ...state.product, capacityLevel: state.product.capacityLevel + 1 };
    const next = syncCapacity({ ...state, cash: state.cash - cost, product });
    return pushLog(next, 'info', `Capacidade ampliada para ${next.today.capacity} ${economyFor(state.company.sector, state.company.realCompanyId).unit}/dia (−${money(cost)})`);
  }),
  setSupplier: (supplier) => set((state) => {
    if (!state.company || state.summary || supplier === state.product.supplier) return state;
    const product = { ...state.product, supplier };
    return pushLog(syncCapacity({ ...state, product }), 'info', 'Fornecedor atualizado no Produto');
  }),
  takeLoan: (amount) => set((state) => {
    if (!state.company || state.summary || !loanOptionsFor(state.company).includes(amount)) return state;
    if (debtFor(state.loans) + amount > debtLimitFor(state.company)) return state;
    const rate = state.macro.selic + rulesFor(state.company.difficulty).interestSpread;
    const loan = makeLoan(`loan-${state.day}-${state.loans.length + 1}`, amount, 12, rate, state.day);
    const next = pushMail({ ...state, cash: state.cash + amount, loans: [...state.loans, loan] }, { sender: 'Finanças', subject: `Crédito de ${money(amount)} aprovado`, body: `O valor entrou no caixa. O contrato tem 12 parcelas, juros anuais de ${(rate * 100).toFixed(2).replace('.', ',')}% e amortização mensal no fechamento.` }, { kind: 'finance' });
    return pushLog(next, 'finance', `Crédito recebido: +${money(amount)}`);
  }),
  markMailRead: (id) => set((state) => ({ emails: state.emails.map((mail) => mail.id === id ? { ...mail, read: true } : mail) })),
  resolveEvent: (instanceId, choiceId) => set((state) => {
    const next = syncCapacity(resolveEventState(state, instanceId, choiceId));
    return next === state ? state : next;
  }),
  hire: (area) => set((state) => {
    if (!state.company || state.summary) return state;
    const cost = HIRE_COST_MONTHS * areaSalary(state.company, state.team, area, state.macro.index) * state.team.unit;
    if (state.cash < cost) return state;
    let team = addHeadcount(state.team, area, 1);
    if (team.unit === 1) team = { ...team, names: [...team.names, nextName(team)].slice(0, 8) };
    const next = syncCapacity({ ...state, cash: state.cash - cost, team, morale: clamp(state.morale + 1, 0, 100) });
    return pushLog(next, 'info', `Contratação em ${areaById(area).name}: +${Math.round(state.team.unit)} ${state.team.unit === 1 ? 'pessoa' : 'pessoas'} (−${money(cost)})`);
  }),
  dismiss: (area) => set((state) => {
    if (!state.company || state.summary || state.team.headcount[area] <= 0) return state;
    const cost = SEVERANCE_MONTHS * areaSalary(state.company, state.team, area, state.macro.index) * state.team.unit;
    let team = addHeadcount(state.team, area, -1);
    if (team.unit === 1) team = { ...team, names: team.names.slice(0, Math.max(1, team.names.length - 1)) };
    const next = syncCapacity({ ...state, cash: state.cash - cost, team, morale: clamp(state.morale - 6, 0, 100) });
    return pushLog(next, 'warning', `Demissão em ${areaById(area).name}: −${Math.round(state.team.unit)} ${state.team.unit === 1 ? 'pessoa' : 'pessoas'} (−${money(cost)})`);
  }),
  setWageLevel: (level) => set((state) => {
    if (!state.company || state.summary || !Number.isFinite(level)) return state;
    const wageLevel = clamp(Math.round(level * 100) / 100, WAGE_MIN, WAGE_MAX);
    if (wageLevel === state.team.wageLevel) return state;
    return pushLog({ ...state, team: { ...state.team, wageLevel } }, 'info', `Nível salarial ajustado para ${Math.round(wageLevel * 100)}% do salário de referência`);
  }),
  startCampaign: (id) => set((state) => {
    if (!state.company || state.summary) return state;
    const config = campaignById(id);
    const cost = config.costMonths * monthlyRevenue(state);
    if (state.cash < cost) return state;
    if (state.campaigns.some((campaign) => campaign.id === id && campaign.endsDay > state.day)) return state;
    const lastStart = state.campaigns.reduce((latest, campaign) => Math.max(latest, campaign.startedDay), -CAMPAIGN_GAP_DAYS);
    if (state.day - lastStart < CAMPAIGN_GAP_DAYS) return state;
    const roll = rngNext(state.rng);
    let next: GameData = { ...state, rng: roll.state, cash: state.cash - cost, campaigns: [...state.campaigns, { id, startedDay: state.day, endsDay: state.day + config.days }] };
    if (id === 'influenciadores' && state.reputation < BACKLASH_REPUTATION && roll.value < BACKLASH_CHANCE) {
      next = { ...next, scheduled: [...next.scheduled, { id: next.scheduledId, dueDay: next.day + 3, chance: 1, effects: [{ reputation: -4 }, { mail: { sender: 'Marketing', subject: 'Reação negativa nas redes', body: 'A campanha com influenciadores não caiu bem. A marca fraca amplificou as críticas.' } }], followUp: null, origin: 'campanha' }], scheduledId: next.scheduledId + 1 };
    }
    return pushLog(next, 'finance', `Campanha ${config.name} iniciada por ${config.days} dias (−${money(cost)})`);
  }),
  dismissNotice: (id) => set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) })),
}));
