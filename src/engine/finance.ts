import type { Company } from '@/config/game';
import { funding } from '@/config/game';
import { MAX_DEBT, SELIC } from '@/config/economy';
import { realCompanyById } from '@/config/realCompanies';
import { cityFor, economyFor, rulesFor } from './economy';
import { defaultMacro, stepMacroIndex, type MacroState } from './macro';
import { defaultTeam, payrollFor as teamPayroll, type TeamState } from './people';
import { DAYS_PER_MONTH, dayOfMonth, monthIndexOf } from './time';
import type { TodayEconomy } from './economy';

export type Loan = {
  id: string;
  originalAmount: number;
  remaining: number;
  monthsLeft: number;
  monthlyPrincipal: number;
  annualRate: number;
  createdDay: number;
};

export type MonthTotals = { revenue: number; variableCosts: number };

export type MonthStatement = {
  month: number;
  revenue: number;
  variableCosts: number;
  grossProfit: number;
  payroll: number;
  rent: number;
  utilities: number;
  /** Despesas operacionais dos cenários reais, proporcionais à receita. */
  overhead?: number | undefined;
  taxes: number;
  interest: number;
  principal: number;
  netResult: number;
  cashAfter: number;
};

export function makeLoan(id: string, amount: number, months: number, annualRate: number, day: number): Loan {
  return { id, originalAmount: amount, remaining: amount, monthsLeft: months, monthlyPrincipal: amount / months, annualRate, createdDay: day };
}

export function initialLoans(company: Company): Loan[] {
  const real = realCompanyById(company.realCompanyId);
  if (real) return [makeLoan(`real-${real.id}`, real.startingDebt, 60, SELIC + rulesFor(company.difficulty).interestSpread, 1)];
  if (company.funding !== 1) return [];
  return [makeLoan('funding-bank', 50000, 24, SELIC + rulesFor(company.difficulty).interestSpread, 1)];
}

export function payrollFor(company: Company, team: TeamState = defaultTeam(company), priceIndex = 1) {
  return teamPayroll(company, team, priceIndex);
}

export function rentFor(company: Company) {
  const city = cityFor(company.city);
  const real = realCompanyById(company.realCompanyId);
  if (!real) return city.rent;
  return Math.round(Math.max(city.rent, real.employees / 4 * city.rent * 0.08));
}

export function loanOptionsFor(company: Company): number[] {
  const real = realCompanyById(company.realCompanyId);
  if (!real) return [10000, 25000, 50000];
  return [0.005, 0.01, 0.02].map((ratio) => Math.max(10000, Math.round(real.annualRevenue * ratio / 1000) * 1000));
}

export function debtLimitFor(company: Company) {
  const real = realCompanyById(company.realCompanyId);
  return real ? Math.round(real.annualRevenue * 0.35) : MAX_DEBT;
}

/** Margem líquida com que os cenários reais começam; as despesas operacionais são calibradas por ela. */
const REAL_TARGET_MARGIN = 0.12;

/** Despesas operacionais: nos cenários reais, o que falta para a margem líquida começar na meta. */
export function overheadFor(company: Company, revenue: number, fixed: number, taxRate: number) {
  const real = realCompanyById(company.realCompanyId);
  if (!real || revenue <= 0) return 0;
  const gross = revenue * (1 - real.variableCostRatio);
  return Math.max(0, gross - fixed - revenue * taxRate - revenue * REAL_TARGET_MARGIN);
}

export function closeMonth(input: { company: Company; day: number; cash: number; loans: Loan[]; totals: MonthTotals; team?: TeamState; macro?: MacroState; branchRent?: number; taxMultiplier?: number }) {
  const { company, day, cash, loans, totals } = input;
  const rules = rulesFor(company.difficulty);
  const team = input.team ?? defaultTeam(company);
  const macro = input.macro ?? defaultMacro;
  const taxRate = rules.taxRate * (input.taxMultiplier ?? 1);
  const payroll = payrollFor(company, team, macro.index);
  const rent = Math.round(rentFor(company) * macro.index + (input.branchRent ?? 0));
  const utilities = Math.round(economyFor(company.sector, company.realCompanyId).utilities * macro.index);
  const taxes = Math.max(0, totals.revenue * taxRate);
  const overhead = Math.round(overheadFor(company, totals.revenue, payroll + rent + utilities, taxRate));
  const interest = loans.reduce((total, loan) => total + loan.remaining * loan.annualRate / 12, 0);
  const principal = loans.reduce((total, loan) => total + Math.min(loan.monthlyPrincipal, loan.remaining), 0);
  const grossProfit = totals.revenue - totals.variableCosts;
  const netResult = grossProfit - payroll - rent - utilities - overhead - taxes - interest;
  const cashAfter = cash - payroll - rent - utilities - overhead - taxes - interest - principal;
  const statement: MonthStatement = { month: monthIndexOf(day), revenue: totals.revenue, variableCosts: totals.variableCosts, grossProfit, payroll, rent, utilities, overhead, taxes, interest, principal, netResult, cashAfter };
  const nextLoans = loans.map((loan) => ({ ...loan, remaining: Math.max(0, loan.remaining - Math.min(loan.monthlyPrincipal, loan.remaining)), monthsLeft: Math.max(0, loan.monthsLeft - 1) })).filter((loan) => loan.remaining > 0.01);
  return { statement, cashAfter, loans: nextLoans, macro: stepMacroIndex(macro) };
}

/** Caixa projetado para o fechamento do mês, com base nos últimos dias e nos custos fixos. */
export function projectedMonthEnd(input: { company: Company; day: number; cash: number; loans: Loan[]; month: MonthTotals; history: Array<{ revenue: number; variableCosts: number }>; team?: TeamState; macro?: MacroState; branchRent?: number; taxMultiplier?: number }) {
  const { company, day, cash, loans, month } = input;
  const rules = rulesFor(company.difficulty);
  const team = input.team ?? defaultTeam(company);
  const macro = input.macro ?? defaultMacro;
  const taxRate = rules.taxRate * (input.taxMultiplier ?? 1);
  const recent = input.history.slice(-10);
  const count = Math.max(1, recent.length);
  const avgRevenue = recent.reduce((total, item) => total + item.revenue, 0) / count;
  const avgCost = recent.reduce((total, item) => total + item.variableCosts, 0) / count;
  const daysLeft = DAYS_PER_MONTH - dayOfMonth(day);
  const revenue = month.revenue + avgRevenue * daysLeft;
  const variableCosts = month.variableCosts + avgCost * daysLeft;
  const payroll = payrollFor(company, team, macro.index);
  const rent = rentFor(company) * macro.index + (input.branchRent ?? 0);
  const utilities = economyFor(company.sector, company.realCompanyId).utilities * macro.index;
  const taxes = Math.max(0, revenue * taxRate);
  const overhead = overheadFor(company, revenue, payroll + rent + utilities, taxRate);
  const interest = loans.reduce((total, loan) => total + loan.remaining * loan.annualRate / 12, 0);
  const principal = loans.reduce((total, loan) => total + Math.min(loan.monthlyPrincipal, loan.remaining), 0);
  return cash + revenue - variableCosts - payroll - rent - utilities - overhead - taxes - interest - principal;
}

export function debtFor(loans: Loan[]) {
  return loans.reduce((total, loan) => total + loan.remaining, 0);
}

export function companyValuation(input: { company: Company; history: Array<{ operatingResult: number }>; today: TodayEconomy; loans: Loan[]; reputation: number }) {
  const results = input.history.map((day) => day.operatingResult);
  const average = results.length > 0 ? results.reduce((total, result) => total + result, 0) / results.length : input.today.revenue - input.today.variableCosts;
  const annualProfit = Math.max(0, average * 360);
  const reputationFactor = 0.75 + input.reputation / 200;
  return Math.max(0, annualProfit * economyFor(input.company.sector, input.company.realCompanyId).marketMultiple * reputationFactor - debtFor(input.loans));
}

export function fundingEquity(company: Company) {
  if (company.realCompanyId) return 100;
  return (funding[company.funding] ?? funding[0])?.equity ?? 100;
}
