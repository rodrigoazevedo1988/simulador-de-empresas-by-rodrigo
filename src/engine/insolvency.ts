// Insolvência: escalada de alerta amarelo → vermelho → recuperação judicial → falência.
// Funções puras: o store guarda o estado e aplica os eventos.

import type { Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { areaIds } from "@/config/team";
import type { MonthRecord } from "./cycles";
import type { ProductState } from "./economy";
import { debtFor, type Loan, type MonthStatement } from "./finance";
import type { TeamState } from "./people";
import { maxCapacityLevel, phaseFor, type PhaseId } from "./phases";
import { clamp, round1 } from "./util";

export type InsolvencyLevel = "estavel" | "amarelo" | "vermelho" | "recuperacao" | "falencia";

export type InsolvencyState = {
  level: InsolvencyLevel;
  /** Dias seguidos com o caixa negativo. */
  negativeDays: number;
  /** Dia em que a recuperação judicial começou. */
  recoverySince: number | null;
  /** Último dia do prazo da recuperação. */
  recoveryDeadline: number | null;
  /** Recuperações concluídas com sucesso. */
  recoveries: number;
  /** Dia da falência, quando houver. */
  bankruptDay: number | null;
  /** Dívidas já renegociadas nesta recuperação. */
  renegotiated: boolean;
};

/** Dias seguidos de caixa negativo até a recuperação judicial. */
export const RED_DAYS = 30;
/** Prazo da recuperação judicial, em dias. */
export const RECOVERY_DAYS = 60;
/** Juros extras na renegociação: 2 pontos percentuais ao ano. */
export const RENEGOTIATION_SPREAD = 0.02;

export function emptyInsolvency(): InsolvencyState {
  return {
    level: "estavel",
    negativeDays: 0,
    recoverySince: null,
    recoveryDeadline: null,
    recoveries: 0,
    bankruptDay: null,
    renegotiated: false,
  };
}

export type InsolvencyEvent = "nenhuma" | "recuperacao" | "recuperada" | "falencia";

/** Avança um dia: conta o vermelho, abre e encerra a recuperação, decreta a falência. */
export function stepInsolvency(input: {
  state: InsolvencyState;
  day: number;
  cash: number;
  projected: number;
}): { state: InsolvencyState; event: InsolvencyEvent } {
  const { state, day, cash, projected } = input;
  if (state.level === "falencia") return { state, event: "nenhuma" };
  const stable = projected < 0 ? "amarelo" : "estavel";
  if (state.level === "recuperacao") {
    if (cash >= 0) {
      return {
        state: {
          ...state,
          level: stable,
          negativeDays: 0,
          recoverySince: null,
          recoveryDeadline: null,
          recoveries: state.recoveries + 1,
          renegotiated: false,
        },
        event: "recuperada",
      };
    }
    if (day >= (state.recoveryDeadline ?? day)) {
      return { state: { ...state, level: "falencia", bankruptDay: day }, event: "falencia" };
    }
    return { state, event: "nenhuma" };
  }
  if (cash < 0) {
    const negativeDays = state.negativeDays + 1;
    if (negativeDays >= RED_DAYS) {
      return {
        state: {
          ...state,
          level: "recuperacao",
          negativeDays,
          recoverySince: day,
          recoveryDeadline: day + RECOVERY_DAYS,
          renegotiated: false,
        },
        event: "recuperacao",
      };
    }
    return { state: { ...state, level: "vermelho", negativeDays }, event: "nenhuma" };
  }
  return { state: { ...state, level: stable, negativeDays: 0 }, event: "nenhuma" };
}

/** Dias que ainda restam na recuperação; zero no último dia do prazo. */
export function recoveryDaysLeft(state: InsolvencyState, day: number): number {
  if (state.level !== "recuperacao" || state.recoveryDeadline === null) return 0;
  return Math.max(0, state.recoveryDeadline - day);
}

/** Renegociação na recuperação judicial: prazo dobrado (mínimo de 12 meses) e 2 p.p. de juros. */
export function renegotiateLoans(loans: Loan[]): Loan[] {
  return loans.map((loan) => {
    const monthsLeft = Math.max(12, loan.monthsLeft * 2);
    return {
      ...loan,
      monthsLeft,
      monthlyPrincipal: loan.remaining / monthsLeft,
      annualRate: loan.annualRate + RENEGOTIATION_SPREAD,
    };
  });
}

export type Reorganization = {
  cash: number;
  team: TeamState;
  reputation: number;
  morale: number;
  product: ProductState;
  phase: PhaseId;
};

/** Empresa menor depois da falência: sem dívidas, sem filiais, equipe pela metade, marca e moral abaladas. */
export function reorganize(input: {
  company: Company;
  cash: number;
  team: TeamState;
  reputation: number;
  morale: number;
  product: ProductState;
  cumulativeRevenue: number;
}): Reorganization {
  const { team, product, cumulativeRevenue } = input;
  const shrink = (value: number) =>
    team.unit <= 1
      ? Math.max(Math.min(value, 1), Math.floor(value / 2))
      : Math.max(Math.min(value, 0.1), round1(value / 2));
  const headcount = { ...team.headcount };
  for (const area of areaIds) headcount[area] = shrink(headcount[area]);
  const people = Math.round(
    areaIds.reduce((total, area) => total + headcount[area] * team.unit, 0),
  );
  const phase = phaseFor({ cumulativeRevenue, people, profitableMonths: 0, annualRevenue: 0 });
  const names = team.names.slice(0, clamp(Math.round(people / team.unit), 1, team.names.length));
  return {
    cash: Math.max(0, input.cash),
    team: { ...team, headcount, names },
    reputation: Math.max(10, input.reputation - 30),
    morale: Math.max(25, input.morale - 15),
    product: {
      ...product,
      capacityLevel: Math.min(product.capacityLevel, maxCapacityLevel(phase)),
    },
    phase,
  };
}

export type AutopsyCause = { title: string; detail: string };

export type Autopsy = {
  days: number;
  negativeDays: number;
  recoveries: number;
  cash: number;
  debt: number;
  cumulativeRevenue: number;
  monthsInRed: number;
  causes: AutopsyCause[];
  lessons: string[];
};

const percentText = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")}%`;

/** Relatório de falência: o que aconteceu, por quê e o que faria diferença. */
export function autopsy(input: {
  day: number;
  cash: number;
  loans: Loan[];
  monthly: MonthRecord[];
  statement: MonthStatement | null;
  cumulativeRevenue: number;
  reputation: number;
  morale: number;
  branches: number;
  negativeDays: number;
  recoveries: number;
}): Autopsy {
  const { statement, loans, monthly } = input;
  const debt = debtFor(loans);
  const recent = monthly.slice(-12);
  const monthsInRed = recent.filter((month) => month.result < 0).length;
  const fixed = statement
    ? statement.payroll + statement.rent + statement.utilities + (statement.overhead ?? 0)
    : 0;
  const causes: AutopsyCause[] = [
    {
      title: `Caixa negativo há ${input.negativeDays} dias`,
      detail: `A falência veio depois de ${input.negativeDays} dias seguidos no vermelho e ${RECOVERY_DAYS} dias de recuperação judicial.`,
    },
  ];
  const lessons: string[] = [];
  if (monthsInRed >= 3) {
    causes.push({
      title: "Meses seguidos no vermelho",
      detail: `${monthsInRed} dos últimos ${recent.length} meses fecharam com prejuízo.`,
    });
  }
  if (statement && fixed > statement.grossProfit) {
    causes.push({
      title: "Custos fixos acima do lucro bruto",
      detail: `Folha, aluguel e utilidades somaram ${compactMoney(fixed)} contra ${compactMoney(statement.grossProfit)} de lucro bruto no último mês.`,
    });
    lessons.push(
      "Reduza custos fixos antes de o caixa zerar: nível salarial, demissões e filiais.",
    );
  }
  if (debt > 0) {
    const rate = loans.length > 0 ? Math.max(...loans.map((loan) => loan.annualRate)) : 0;
    causes.push({
      title: `Dívida de ${compactMoney(debt)}`,
      detail: `${loans.length} ${loans.length === 1 ? "empréstimo" : "empréstimos"} com juros de até ${percentText(rate)} ao ano.`,
    });
    lessons.push(
      "Renegocie as dívidas assim que a recuperação judicial começar: o prazo maior alivia a parcela mensal.",
    );
  }
  if (input.branches > 0) {
    causes.push({
      title: "Filiais abertas",
      detail: `${input.branches} ${input.branches === 1 ? "filial somava" : "filiais somavam"} aluguel e equipe ao custo fixo.`,
    });
  }
  if (input.reputation < 35) {
    causes.push({
      title: "Marca fraca",
      detail: `Reputação em ${Math.round(input.reputation)} de 100 reduz a demanda.`,
    });
    lessons.push("Invista em qualidade e marketing para recuperar a demanda.");
  }
  if (input.morale < 40) {
    causes.push({
      title: "Moral baixa",
      detail: `Moral em ${Math.round(input.morale)} de 100 derruba a produtividade e aumenta as saídas.`,
    });
    lessons.push("Cuide da moral: salário acima do mercado e carga saudável evitam saídas.");
  }
  if (lessons.length === 0) {
    lessons.push(
      "Acompanhe a projeção do mês no Finanças: o alerta amarelo avisa antes do vermelho.",
    );
  }
  return {
    days: input.day,
    negativeDays: input.negativeDays,
    recoveries: input.recoveries,
    cash: input.cash,
    debt,
    cumulativeRevenue: input.cumulativeRevenue,
    monthsInRed,
    causes,
    lessons: lessons.slice(0, 3),
  };
}
