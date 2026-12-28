import type { Company } from '@/config/game';
import { funding } from '@/config/game';
import { MAX_DEBT, SELIC, teamRoles } from '@/config/economy';
import { realCompanyById } from '@/config/realCompanies';
import { cityFor, economyFor, rulesFor } from './economy';
import { monthIndexOf } from './time';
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

export function payrollFor(company: Company) {
  const salary = cityFor(company.city).salary;
  const real = realCompanyById(company.realCompanyId);
  if (real) return Math.round(real.employees * salary * 0.85);
  return teamRoles.reduce((total, member) => total + salary * member.salaryMultiplier, 0);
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

export function closeMonth(input: { company: Company; day: number; cash: number; loans: Loan[]; totals: MonthTotals }) {
  const { company, day, cash, loans, totals } = input;
  const rules = rulesFor(company.difficulty);
  const payroll = payrollFor(company);
  const rent = rentFor(company);
  const utilities = economyFor(company.sector, company.realCompanyId).utilities;
  const taxes = Math.max(0, totals.revenue * rules.taxRate);
  const interest = loans.reduce((total, loan) => total + loan.remaining * loan.annualRate / 12, 0);
  const principal = loans.reduce((total, loan) => total + Math.min(loan.monthlyPrincipal, loan.remaining), 0);
  const grossProfit = totals.revenue - totals.variableCosts;
  const netResult = grossProfit - payroll - rent - utilities - taxes - interest;
  const cashAfter = cash - payroll - rent - utilities - taxes - interest - principal;
  const statement: MonthStatement = { month: monthIndexOf(day), revenue: totals.revenue, variableCosts: totals.variableCosts, grossProfit, payroll, rent, utilities, taxes, interest, principal, netResult, cashAfter };
  const nextLoans = loans.map((loan) => ({ ...loan, remaining: Math.max(0, loan.remaining - Math.min(loan.monthlyPrincipal, loan.remaining)), monthsLeft: Math.max(0, loan.monthsLeft - 1) })).filter((loan) => loan.remaining > 0.01);
  return { statement, cashAfter, loans: nextLoans };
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
