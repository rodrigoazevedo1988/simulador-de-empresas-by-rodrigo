// Metas de longo prazo por objetivo. O jogo não termina: as metas dão direção e ficam registradas.

import type { Company } from "@/config/game";
import { goalByName, goalRules, type GoalId } from "@/config/goals";
import { compactMoney } from "@/config/realCompanies";
import { phaseRank, type PhaseId } from "./phases";

export type GoalCounters = {
  /** Meses seguidos como líder com participação na meta. */
  leaderMonths: number;
  /** Meses seguidos com margem líquida na meta. */
  marginMonths: number;
  /** Meses seguidos com receita anual na meta. */
  revenueMonths: number;
  /** Dias seguidos sem falência. */
  daysWithoutBankruptcy: number;
};

export type GoalState = {
  counters: GoalCounters;
  /** Metas já alcançadas. */
  reached: string[];
  /** Receita anual no início da partida, para as metas relativas dos cenários reais. */
  initialAnnualRevenue: number;
};

export type GoalTarget = {
  id: string;
  label: string;
  detail: string;
  /** De 0 a 1. */
  progress: number;
  /** A meta está cumprida agora. */
  reached: boolean;
};

export type GoalProgress = {
  id: GoalId;
  title: string;
  description: string;
  targets: GoalTarget[];
  /** Todas as metas do objetivo já foram alcançadas. */
  reached: boolean;
};

export type GoalThresholds = {
  revenue: number;
  revenueMonths: number;
  share: number;
  leaderMonths: number;
  margin: number;
  marginMonths: number;
  days: number;
};

export function emptyGoalState(initialAnnualRevenue = 0): GoalState {
  return {
    counters: { leaderMonths: 0, marginMonths: 0, revenueMonths: 0, daysWithoutBankruptcy: 0 },
    reached: [],
    initialAnnualRevenue,
  };
}

/** Metas numéricas do objetivo: absolutas na empresa fundada, relativas à escala inicial nos cenários reais. */
export function goalThresholds(company: Company, state: GoalState): GoalThresholds {
  const real = Boolean(company.realCompanyId) && state.initialAnnualRevenue > 0;
  return {
    revenue: real
      ? state.initialAnnualRevenue * goalRules.escala.realGrowth[1]
      : goalRules.escala.annualRevenue,
    revenueMonths: goalRules.escala.months,
    share: goalRules.dominio.share,
    leaderMonths: goalRules.dominio.months,
    margin: goalRules.eficiencia.margin,
    marginMonths: goalRules.eficiencia.months,
    days: goalRules.sobrevivencia.days,
  };
}

/** Atualiza os contadores: todo dia conta a sobrevivência; no fechamento do mês, as sequências. */
export function stepGoalCounters(
  counters: GoalCounters,
  input: {
    monthClosed: boolean;
    position: number;
    share: number;
    margin: number;
    annualRevenue: number;
    thresholds: GoalThresholds;
  },
): GoalCounters {
  const next = {
    ...counters,
    daysWithoutBankruptcy: counters.daysWithoutBankruptcy + 1,
  };
  if (!input.monthClosed) return next;
  const { thresholds } = input;
  return {
    ...next,
    leaderMonths:
      input.position === 1 && input.share >= thresholds.share ? counters.leaderMonths + 1 : 0,
    marginMonths: input.margin >= thresholds.margin ? counters.marginMonths + 1 : 0,
    revenueMonths: input.annualRevenue >= thresholds.revenue ? counters.revenueMonths + 1 : 0,
  };
}

const percentText = (value: number) => `${Math.round(value * 100)}%`;

const monthsText = (count: number, total: number) =>
  `${Math.min(count, total)} de ${total} ${total === 1 ? "mês" : "meses"}`;

export function goalProgress(input: {
  company: Company;
  goalState: GoalState;
  phase: PhaseId;
  annualRevenue: number;
  position: number;
  share: number;
  /** Margem líquida do último mês fechado, quando houver. */
  margin: number | null;
}): GoalProgress {
  const goal = goalByName(input.company.goal);
  const { counters, reached } = input.goalState;
  const thresholds = goalThresholds(input.company, input.goalState);
  const real = Boolean(input.company.realCompanyId) && input.goalState.initialAnnualRevenue > 0;
  const initial = input.goalState.initialAnnualRevenue;
  const rank = phaseRank(input.phase);
  let targets: GoalTarget[];
  if (goal.id === "escala") {
    const need = thresholds.revenueMonths;
    const revenueTarget = {
      id: "escala-receita",
      label: `Sustentar receita anual de ${compactMoney(thresholds.revenue)} por ${need} meses`,
      detail: `${compactMoney(input.annualRevenue)} · ${monthsText(counters.revenueMonths, need)}`,
      progress: Math.min(1, counters.revenueMonths / need),
      reached: counters.revenueMonths >= need,
    };
    if (real) {
      const first = initial * goalRules.escala.realGrowth[0];
      targets = [
        {
          id: "escala-crescimento",
          label: `Receita anual ${percentText(goalRules.escala.realGrowth[0] - 1)} acima da inicial`,
          detail: `${compactMoney(input.annualRevenue)} de ${compactMoney(first)}`,
          progress: Math.min(1, input.annualRevenue / first),
          reached: input.annualRevenue >= first,
        },
        revenueTarget,
      ];
    } else {
      targets = [
        {
          id: "escala-pme",
          label: "Chegar a PME",
          detail: "15 pessoas e lucro em 3 meses seguidos",
          progress: Math.min(1, rank / 2),
          reached: rank >= 2,
        },
        revenueTarget,
        {
          id: "escala-grande",
          label: "Chegar a Grande Empresa",
          detail: "Receita anual de R$ 10 milhões",
          progress: rank >= 3 ? 1 : 0,
          reached: rank >= 3,
        },
      ];
    }
  } else if (goal.id === "sobrevivencia") {
    const days = counters.daysWithoutBankruptcy;
    targets = [
      {
        id: "sobrevivencia-anos",
        label: "Três anos de operação sem falir",
        detail: `Dia ${Math.min(days, thresholds.days)} de ${thresholds.days}`,
        progress: Math.min(1, days / thresholds.days),
        reached: days >= thresholds.days,
      },
    ];
  } else if (goal.id === "dominio") {
    const need = thresholds.leaderMonths;
    targets = [
      {
        id: "dominio-lider",
        label: "Liderar a região-sede",
        detail:
          input.position === 1 ? "1º lugar no ranking" : `${input.position}º lugar no ranking`,
        progress: input.position === 1 ? 1 : 0,
        reached: input.position === 1,
      },
      {
        id: "dominio-participacao",
        label: `Manter ${percentText(thresholds.share)} ou mais de participação por ${need} meses`,
        detail: `${percentText(input.share)} · ${monthsText(counters.leaderMonths, need)}`,
        progress: Math.min(1, counters.leaderMonths / need),
        reached: counters.leaderMonths >= need,
      },
    ];
  } else {
    const need = thresholds.marginMonths;
    const revenueTarget = real
      ? initial * goalRules.eficiencia.realGrowth
      : goalRules.eficiencia.annualRevenue;
    targets = [
      {
        id: "eficiencia-margem",
        label: `Margem líquida de ${percentText(thresholds.margin)} ou mais por ${need} meses`,
        detail: `${input.margin === null ? "sem fechamento ainda" : `última margem: ${percentText(input.margin)}`} · ${monthsText(counters.marginMonths, need)}`,
        progress: Math.min(1, counters.marginMonths / need),
        reached: counters.marginMonths >= need,
      },
      {
        id: "eficiencia-receita",
        label: real
          ? `Receita anual ${percentText(goalRules.eficiencia.realGrowth - 1)} acima da inicial`
          : `Receita anual de ${compactMoney(revenueTarget)}`,
        detail: compactMoney(input.annualRevenue),
        progress: Math.min(1, input.annualRevenue / revenueTarget),
        reached: input.annualRevenue >= revenueTarget,
      },
    ];
  }
  return {
    id: goal.id,
    title: goal.name,
    description: goal.detail,
    targets,
    reached: targets.every((target) => reached.includes(target.id)),
  };
}
