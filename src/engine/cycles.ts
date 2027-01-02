// Ciclos maiores: relatório semanal, Reunião do Conselho trimestral e retrospectiva anual.

import { money } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import type { DayResult } from "@/store/save";
import { settleBoardQuarter } from "./boardGoals";

const cash = (value: number) => (Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value));

export type WeekReport = {
  week: number;
  revenue: number;
  costs: number;
  result: number;
  sales: number;
  unmet: number;
  cash: number;
  share: number;
  shareDelta: number;
  highlights: string[];
};

export function weeklyReport(input: {
  day: number;
  history: DayResult[];
  cash: number;
  share: number;
  previousShare: number;
  pending: number;
}): WeekReport {
  const days = input.history.slice(-7);
  const sum = (pick: (day: DayResult) => number) =>
    days.reduce((total, day) => total + pick(day), 0);
  const revenue = sum((day) => day.revenue);
  const costs = sum((day) => day.variableCosts);
  const unmet = sum((day) => day.unmet);
  const shareDelta = input.share - input.previousShare;
  const highlights: string[] = [];
  highlights.push(revenue - costs > 0 ? "Semana no azul" : "Semana no vermelho");
  if (unmet > 0) highlights.push("Houve demanda reprimida");
  if (shareDelta > 0.01) highlights.push("Participação de mercado subiu");
  if (shareDelta < -0.01) highlights.push("Participação de mercado caiu");
  if (input.pending > 0) highlights.push(`${input.pending} decisão(ões) pendente(s)`);
  if (days.length < 7) highlights.push("Primeira semana incompleta");
  return {
    week: Math.ceil(input.day / 7),
    revenue,
    costs,
    result: revenue - costs,
    sales: sum((day) => day.sales),
    unmet,
    cash: input.cash,
    share: input.share,
    shareDelta,
    highlights,
  };
}

export type BoardQuote = { member: string; role: string; text: string };
export type BoardGoal = { id: string; label: string; detail: string; met: boolean };
export type BoardOutcome = "aprovado" | "cobranca" | "advertencia";
export type BoardVerdict = {
  quarter: number;
  goals: BoardGoal[];
  met: number;
  outcome: BoardOutcome;
  bonus: number;
  penalty: number;
  netCashAdjustment: number;
  reputationDelta: number;
  moraleDelta: number;
  ebitdaActual?: number | undefined;
  ebitdaTarget?: number | undefined;
  satisfactionActual?: number | undefined;
  satisfactionTarget?: number | undefined;
  message: string;
  quotes: BoardQuote[];
};

export function boardReview(input: {
  quarter?: number | undefined;
  day?: number | undefined;
  quarterRevenue: number;
  previousQuarterRevenue: number;
  quarterProfit: number;
  reputation: number;
  cash: number;
  ebitdaActual?: number | undefined;
  ebitdaTarget?: number | undefined;
  satisfactionActual?: number | undefined;
  satisfactionTarget?: number | undefined;
}): BoardVerdict {
  const quarter = input.quarter ?? Math.max(1, Math.ceil((input.day ?? 90) / 90));
  const growth =
    input.previousQuarterRevenue > 0 ? input.quarterRevenue / input.previousQuarterRevenue - 1 : 0;

  const hasBoardTargets =
    input.ebitdaActual !== undefined &&
    input.ebitdaTarget !== undefined &&
    input.satisfactionActual !== undefined &&
    input.satisfactionTarget !== undefined;

  const ebitdaMet = hasBoardTargets
    ? input.ebitdaActual! >= input.ebitdaTarget!
    : input.quarterProfit > 0;
  const satisfactionMet = hasBoardTargets
    ? input.satisfactionActual! >= input.satisfactionTarget!
    : input.reputation >= 45;

  const goals: BoardGoal[] = [
    hasBoardTargets
      ? {
          id: "ebitda",
          label: `EBITDA trimestral ≥ ${cash(input.ebitdaTarget!)}`,
          detail: cash(input.ebitdaActual!),
          met: ebitdaMet,
        }
      : {
          id: "lucro",
          label: "Lucro no trimestre",
          detail: cash(input.quarterProfit),
          met: input.quarterProfit > 0,
        },
    hasBoardTargets
      ? {
          id: "satisfacao",
          label: `Satisfação dos clientes ≥ ${Math.round(input.satisfactionTarget!)}/100`,
          detail: `${Math.round(input.satisfactionActual!)}/100`,
          met: satisfactionMet,
        }
      : {
          id: "reputacao",
          label: "Reputação acima de 45",
          detail: `${Math.round(input.reputation)}/100`,
          met: input.reputation >= 45,
        },
    {
      id: "receita",
      label: "Receita igual ou maior que a do trimestre anterior",
      detail:
        input.previousQuarterRevenue > 0
          ? `${growth >= 0 ? "+" : "−"}${Math.abs(Math.round(growth * 100))}%`
          : "Primeiro trimestre",
      met:
        input.previousQuarterRevenue <= 0 || input.quarterRevenue >= input.previousQuarterRevenue,
    },
    { id: "caixa", label: "Caixa positivo", detail: cash(input.cash), met: input.cash >= 0 },
  ];
  const met = goals.filter((goal) => goal.met).length;
  const outcome: BoardOutcome = met >= 3 ? "aprovado" : met === 2 ? "cobranca" : "advertencia";

  let bonus = outcome === "aprovado" ? Math.max(0, Math.round(input.quarterProfit * 0.1)) : 0;
  let penalty = 0;
  let netCashAdjustment = bonus;
  let reputationDelta = outcome === "advertencia" ? -3 : 0;
  let moraleDelta = outcome === "aprovado" ? 4 : outcome === "advertencia" ? -5 : 0;

  if (hasBoardTargets) {
    const settlement = settleBoardQuarter({
      quarter,
      day: input.day ?? quarter * 90,
      ebitdaActual: input.ebitdaActual!,
      ebitdaTarget: input.ebitdaTarget!,
      satisfactionActual: input.satisfactionActual!,
      satisfactionTarget: input.satisfactionTarget!,
      quarterRevenue: input.quarterRevenue,
      outcome,
    });
    bonus = settlement.totalBonus;
    penalty = settlement.totalPenalty;
    netCashAdjustment = settlement.netCashAdjustment;
    reputationDelta = settlement.reputationDelta;
    moraleDelta = settlement.moraleDelta;
  }

  const message =
    outcome === "aprovado"
      ? "O conselho aprova o trimestre, reconhece a entrega em EBITDA e clientes e libera os bônus previstos."
      : outcome === "cobranca"
        ? "O conselho cobra foco em margem e experiência do cliente — bônus e penalidades de cada meta foram aplicados automaticamente."
        : "O conselho registra advertência formal em ata e aciona as penalidades automáticas por metas não cumpridas.";
  const quotes: BoardQuote[] =
    outcome === "aprovado"
      ? [
          {
            member: "Helena Prado",
            role: "Presidente do Conselho",
            text:
              growth >= 0.1
                ? "Trimestre sólido. Só não vamos deixar o sucesso relaxar o controle de margem."
                : "Resultado entregue dentro do combinado. No próximo ciclo queremos ver mais tração.",
          },
          {
            member: "Afonso Rocha",
            role: "Finanças & Risco",
            text:
              ebitdaMet && input.cash > 0
                ? "EBITDA no alvo e caixa saudável permitem negociar sem pressa — continua sendo a melhor vantagem do país."
                : "O resultado veio, mas quero acompanhar esse EBITDA e esse caixa de perto.",
          },
          {
            member: "Marta Teles",
            role: "Estratégia & Marca",
            text: satisfactionMet
              ? "Clientes satisfeitos e operação de pé. Agora o mercado começa a olhar vocês de perto."
              : "Fechamos no azul, mas a satisfação dos clientes merece investimento imediato no próximo ciclo.",
          },
        ]
      : outcome === "cobranca"
        ? [
            {
              member: "Helena Prado",
              role: "Presidente do Conselho",
              text: "Gostei da narrativa dos slides, mas precisamos que o trimestre que vem converse com a planilha.",
            },
            {
              member: "Afonso Rocha",
              role: "Finanças & Risco",
              text: !ebitdaMet
                ? "Crescimento sem EBITDA é só filantropia com CNPJ."
                : "Há sinais positivos no EBITDA, mas a folga de caixa ainda pede mão firme.",
            },
            {
              member: "Marta Teles",
              role: "Estratégia & Marca",
              text: "Menos reunião de alinhamento e mais execução onde o cliente sente diferença.",
            },
          ]
        : [
            {
              member: "Helena Prado",
              role: "Presidente do Conselho",
              text: "Com todo o respeito ao plano original, o mercado não espera o próximo roadmap.",
            },
            {
              member: "Afonso Rocha",
              role: "Finanças & Risco",
              text: "Nessa velocidade de queima, vamos precisar de um milagre contábil — e eu não aprovo milagres.",
            },
            {
              member: "Marta Teles",
              role: "Estratégia & Marca",
              text: "Cortar ruído, proteger o cliente e recuperar credibilidade. Não temos outro trimestre igual a este.",
            },
          ];
  return {
    quarter,
    goals,
    met,
    outcome,
    bonus,
    penalty,
    netCashAdjustment,
    reputationDelta,
    moraleDelta,
    ebitdaActual: input.ebitdaActual,
    ebitdaTarget: input.ebitdaTarget,
    satisfactionActual: input.satisfactionActual,
    satisfactionTarget: input.satisfactionTarget,
    message,
    quotes,
  };
}

export type MonthRecord = { month: number; revenue: number; result: number };
export type YearReview = {
  year: number;
  revenue: number;
  profit: number;
  bestMonth: MonthRecord | null;
  worstMonth: MonthRecord | null;
  position: number;
  companies: number;
  awards: string[];
};

export function yearReview(input: {
  day: number;
  months: MonthRecord[];
  position: number;
  companies: number;
  previousYearRevenue: number;
}): YearReview {
  const year = Math.ceil(input.day / 360);
  const months = input.months.slice(-12);
  const revenue = months.reduce((total, month) => total + month.revenue, 0);
  const profit = months.reduce((total, month) => total + month.result, 0);
  const sorted = [...months].sort((a, b) => b.result - a.result);
  const awards: string[] = [];
  if (profit > 0) awards.push("Ano lucrativo");
  if (input.position === 1) awards.push("Líder de mercado na região-sede");
  if (input.previousYearRevenue > 0 && revenue > input.previousYearRevenue * 1.2) {
    awards.push("Crescimento acima de 20%");
  }
  if (months.length === 12 && months.every((month) => month.result > 0)) {
    awards.push("Doze meses no azul");
  }
  return {
    year,
    revenue,
    profit,
    bestMonth: sorted[0] ?? null,
    worstMonth: sorted[sorted.length - 1] ?? null,
    position: input.position,
    companies: input.companies,
    awards,
  };
}
