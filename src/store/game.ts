import { create } from 'zustand';
import { type Company, funding, money } from '@/config/game';
import { SELIC } from '@/config/economy';
import { realCompanyById } from '@/config/realCompanies';
import { START, END, tick, endDay, type Speed } from '@/engine/time';
import { capacityFor, capacityUpgradeCost, createProduct, economyFor, emptyToday, qualityUpgradeCost, simulatePeriod, type ProductState, type TodayEconomy } from '@/engine/economy';
import { closeMonth, debtFor, debtLimitFor, fundingEquity, initialLoans, loanOptionsFor, makeLoan, type Loan, type MonthStatement, type MonthTotals } from '@/engine/finance';

export type LogEntry = { id: number; day: number; minute: number; kind: 'sale' | 'warning' | 'info' | 'finance'; text: string };
export type MailMessage = { id: number; day: number; minute: number; sender: string; subject: string; body: string; kind: 'info' | 'warning' | 'finance'; read: boolean };
export type DayResult = {
  day: number;
  sales: number;
  revenue: number;
  variableCosts: number;
  operatingResult: number;
  demand: number;
  unmet: number;
  cashAfter: number;
  monthClose: MonthStatement | null;
};

type SimulationResult = {
  minute: number;
  cash: number;
  today: TodayEconomy;
  month: MonthTotals;
  logs: LogEntry[];
  logId: number;
  emails: MailMessage[];
  mailId: number;
};

export type GameState = {
  company: Company | null;
  day: number;
  minute: number;
  speed: Speed;
  cash: number;
  summary: boolean;
  product: ProductState;
  reputation: number;
  morale: number;
  equity: number;
  loans: Loan[];
  today: TodayEconomy;
  month: MonthTotals;
  history: DayResult[];
  lastDay: DayResult | null;
  lastStatement: MonthStatement | null;
  logs: LogEntry[];
  logId: number;
  emails: MailMessage[];
  mailId: number;
  start: (company: Company) => void;
  advance: (ms: number) => void;
  setSpeed: (speed: Speed) => void;
  finish: () => void;
  next: () => void;
  setPrice: (price: number) => void;
  improveQuality: () => void;
  upgradeCapacity: () => void;
  setSupplier: (supplier: ProductState['supplier']) => void;
  takeLoan: (amount: number) => void;
  markMailRead: (id: number) => void;
};

function initialMail(company: Company): MailMessage {
  return { id: 1, day: 1, minute: START, sender: 'Empresa OS', subject: `Bem-vindo à ${company.name}`, body: `Sua empresa está aberta em ${company.city}. Ajuste o produto, acompanhe as vendas e use o Finanças para entender o caixa. O primeiro fechamento mensal acontece ao fim do dia 30.`, kind: 'info' as const, read: false };
}

function simulateTo(state: GameState, target: number): SimulationResult {
  const company = state.company;
  if (!company) return { minute: target, cash: state.cash, today: state.today, month: state.month, logs: state.logs, logId: state.logId, emails: state.emails, mailId: state.mailId };
  let minute = state.minute;
  let cash = state.cash;
  let today = { ...state.today };
  let month = { ...state.month };
  let logs = state.logs;
  let logId = state.logId;
  let emails = state.emails;
  let mailId = state.mailId;
  const config = economyFor(company.sector, company.realCompanyId);

  while (minute < target) {
    const periodStart = Math.floor(minute / 60) * 60;
    const boundary = periodStart + 60;
    if (boundary > target) break;
    const result = simulatePeriod({ company, product: state.product, reputation: state.reputation, day: state.day, fromMinute: periodStart, toMinute: boundary, remainingCapacity: today.capacity - today.sales });
    const hadUnmet = today.unmet >= 1;
    const firstSale = today.sales === 0 && result.sales > 0;
    cash += result.revenue - result.variableCosts;
    today = {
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
    };
    month = { revenue: month.revenue + result.revenue, variableCosts: month.variableCosts + result.variableCosts };
    if (result.sales > 0) {
      logs = [{ id: logId, day: state.day, minute: result.minute, kind: 'sale' as const, text: `Venda: ${result.sales} ${config.unit} (+${money(result.revenue)})` }, ...logs].slice(0, 80);
      logId += 1;
    }
    if (result.unmet >= 1 && !hadUnmet) {
      logs = [{ id: logId, day: state.day, minute: result.minute, kind: 'warning' as const, text: `Demanda reprimida: ${Math.round(result.unmet)} ${config.unit} sem capacidade` }, ...logs].slice(0, 80);
      logId += 1;
      emails = [{ id: mailId, day: state.day, minute: result.minute, sender: 'Operações', subject: 'Capacidade no limite', body: `Há demanda reprimida de ${Math.round(result.unmet)} ${config.unit}. Amplie a capacidade no Produto ou revise preço e fornecedor para equilibrar a operação.`, kind: 'warning' as const, read: false }, ...emails];
      mailId += 1;
    }
    if (firstSale) {
      emails = [{ id: mailId, day: state.day, minute: result.minute, sender: 'Comercial', subject: 'Primeira venda do expediente', body: `A primeira venda de hoje foi registrada: ${result.sales} ${config.unit}, com receita de ${money(result.revenue)}. O log ao vivo acompanha as próximas movimentações.`, kind: 'info' as const, read: false }, ...emails];
      mailId += 1;
    }
    minute = boundary;
  }
  return { minute: target, cash, today, month, logs, logId, emails, mailId };
}

function completeDay(state: GameState, simulation: SimulationResult): Partial<GameState> {
  const company = state.company;
  if (!company) return {};
  let cash = simulation.cash;
  let loans = state.loans;
  let month = simulation.month;
  let lastStatement = state.lastStatement;
  let logs = simulation.logs;
  let logId = simulation.logId;
  let emails = simulation.emails;
  let mailId = simulation.mailId;
  let monthClose: MonthStatement | null = null;

  if (state.day % 30 === 0) {
    const closing = closeMonth({ company, day: state.day, cash, loans, totals: simulation.month });
    monthClose = closing.statement;
    cash = closing.cashAfter;
    loans = closing.loans;
    lastStatement = closing.statement;
    month = { revenue: 0, variableCosts: 0 };
    logs = [{ id: logId, day: state.day, minute: END, kind: 'finance' as const, text: `Fechamento mensal: resultado ${money(closing.statement.netResult)}` }, ...logs].slice(0, 80);
    logId += 1;
    emails = [{ id: mailId, day: state.day, minute: END, sender: 'Finanças', subject: `DRE do mês ${closing.statement.month} disponível`, body: `Receita de ${money(closing.statement.revenue)}, resultado líquido de ${money(closing.statement.netResult)} e caixa final de ${money(closing.statement.cashAfter)}. Abra o Finanças para ver o demonstrativo completo.`, kind: 'finance' as const, read: false }, ...emails];
    mailId += 1;
  }

  const result: DayResult = {
    day: state.day,
    sales: simulation.today.sales,
    revenue: simulation.today.revenue,
    variableCosts: simulation.today.variableCosts,
    operatingResult: simulation.today.revenue - simulation.today.variableCosts,
    demand: simulation.today.demand,
    unmet: simulation.today.unmet,
    cashAfter: cash,
    monthClose,
  };
  return { ...simulation, minute: END, cash, loans, month, lastStatement, logs, logId, emails, mailId, speed: 0, summary: true, lastDay: result, history: [...state.history, result].slice(-45) };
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
      emails: [initialMail(company)], mailId: 2,
    });
  },
  advance: (ms) => set((state) => {
    if (!state.company || state.summary || state.speed === 0) return state;
    const target = tick(state.minute, ms, state.speed);
    const simulation = simulateTo(state, target);
    return target >= END ? completeDay(state, simulation) : simulation;
  }),
  setSpeed: (speed) => set((state) => state.summary ? state : { speed }),
  finish: () => set((state) => {
    if (!state.company || state.summary) return state;
    return completeDay(state, simulateTo(state, END));
  }),
  next: () => set((state) => {
    if (!state.company) return state;
    const product = state.product;
    return { ...endDay(state.day), summary: false, speed: 1, today: emptyToday(state.company, product), lastDay: state.lastDay, logs: [{ id: state.logId, day: state.day + 1, minute: START, kind: 'info' as const, text: 'Novo expediente iniciado' }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  setPrice: (price) => set((state) => {
    if (!state.company || state.summary || !Number.isFinite(price)) return state;
    const reference = economyFor(state.company.sector, state.company.realCompanyId).referencePrice;
    const value = Math.round(Math.min(reference * 2.5, Math.max(reference * 0.4, price)));
    if (value === state.product.price) return state;
    return { product: { ...state.product, price: value }, logs: [{ id: state.logId, day: state.day, minute: state.minute, kind: 'info' as const, text: `Preço ajustado para ${money(value)}` }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  improveQuality: () => set((state) => {
    if (!state.company || state.summary || state.product.quality >= 95) return state;
    const cost = qualityUpgradeCost(state.product, state.company);
    if (state.cash < cost) return state;
    const product = { ...state.product, quality: Math.min(95, state.product.quality + 5), qualityLevel: state.product.qualityLevel + 1 };
    return { cash: state.cash - cost, product, logs: [{ id: state.logId, day: state.day, minute: state.minute, kind: 'info' as const, text: `P&D concluído: qualidade +5 (−${money(cost)})` }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  upgradeCapacity: () => set((state) => {
    if (!state.company || state.summary || state.product.capacityLevel >= 6) return state;
    const cost = capacityUpgradeCost(state.product, state.company);
    if (state.cash < cost) return state;
    const product = { ...state.product, capacityLevel: state.product.capacityLevel + 1 };
    return { cash: state.cash - cost, product, today: { ...state.today, capacity: capacityFor(state.company.sector, product, state.company.realCompanyId) }, logs: [{ id: state.logId, day: state.day, minute: state.minute, kind: 'info' as const, text: `Capacidade ampliada para ${capacityFor(state.company.sector, product, state.company.realCompanyId)} ${economyFor(state.company.sector, state.company.realCompanyId).unit}/dia (−${money(cost)})` }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  setSupplier: (supplier) => set((state) => {
    if (!state.company || state.summary || supplier === state.product.supplier) return state;
    const product = { ...state.product, supplier };
    return { product, today: { ...state.today, capacity: capacityFor(state.company.sector, product, state.company.realCompanyId) }, logs: [{ id: state.logId, day: state.day, minute: state.minute, kind: 'info' as const, text: 'Fornecedor atualizado no Produto' }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  takeLoan: (amount) => set((state) => {
    if (!state.company || state.summary || !loanOptionsFor(state.company).includes(amount)) return state;
    if (debtFor(state.loans) + amount > debtLimitFor(state.company)) return state;
    const rate = SELIC + (state.company.difficulty === 'Hardcore' ? 0.055 : state.company.difficulty === 'Arcade' ? 0.03 : 0.04);
    const loan = makeLoan(`loan-${state.day}-${state.loans.length + 1}`, amount, 12, rate, state.day);
    const loans = [...state.loans, loan];
    const emails = [{ id: state.mailId, day: state.day, minute: state.minute, sender: 'Finanças', subject: `Crédito de ${money(amount)} aprovado`, body: `O valor entrou no caixa. O contrato tem 12 parcelas, juros anuais de ${(rate * 100).toFixed(2).replace('.', ',')}% e amortização mensal no fechamento.`, kind: 'finance' as const, read: false }, ...state.emails];
    return { cash: state.cash + amount, loans, emails, mailId: state.mailId + 1, logs: [{ id: state.logId, day: state.day, minute: state.minute, kind: 'finance' as const, text: `Crédito recebido: +${money(amount)}` }, ...state.logs].slice(0, 80), logId: state.logId + 1 };
  }),
  markMailRead: (id) => set((state) => ({ emails: state.emails.map((mail) => mail.id === id ? { ...mail, read: true } : mail) })),
}));
