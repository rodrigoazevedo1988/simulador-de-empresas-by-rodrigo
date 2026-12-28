// Ciclos maiores: relatório semanal, Reunião do Conselho trimestral e retrospectiva anual.

import { money } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import type { DayResult } from "@/store/save";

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
  goals: BoardGoal[];
  met: number;
  outcome: BoardOutcome;
  bonus: number;
  message: string;
  quotes: BoardQuote[];
};

export function boardReview(input: {
  quarterRevenue: number;
  previousQuarterRevenue: number;
  quarterProfit: number;
  reputation: number;
  cash: number;
}): BoardVerdict {
  const growth =
    input.previousQuarterRevenue > 0 ? input.quarterRevenue / input.previousQuarterRevenue - 1 : 0;
  const goals: BoardGoal[] = [
    {
      id: "lucro",
      label: "Lucro no trimestre",
      detail: cash(input.quarterProfit),
      met: input.quarterProfit > 0,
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
    {
      id: "reputacao",
      label: "Reputação acima de 45",
      detail: `${Math.round(input.reputation)}/100`,
      met: input.reputation >= 45,
    },
    { id: "caixa", label: "Caixa positivo", detail: cash(input.cash), met: input.cash >= 0 },
  ];
  const met = goals.filter((goal) => goal.met).length;
  const outcome: BoardOutcome = met >= 3 ? "aprovado" : met === 2 ? "cobranca" : "advertencia";
  const bonus = outcome === "aprovado" ? Math.max(0, input.quarterProfit * 0.1) : 0;
  const message =
    outcome === "aprovado"
      ? "O conselho aprova o trimestre, elogia a disciplina de capital e libera o bônus — já perguntando qual é o próximo salto."
      : outcome === "cobranca"
        ? "O conselho reconhece o esforço, mas lembra educadamente que 'apresentação bonita não fecha DRE'."
        : "O conselho registra advertência formal em ata. O café da sala de reunião esfriou antes do segundo slide.";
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
              input.cash > 0
                ? "Caixa saudável permite negociar sem pressa — continua sendo a melhor vantagem do país."
                : "O resultado veio, mas quero acompanhar esse caixa semanalmente.",
          },
          {
            member: "Marta Teles",
            role: "Estratégia & Marca",
            text: "Reputação em dia e operação de pé. Agora o mercado começa a olhar vocês de perto.",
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
              text:
                input.quarterProfit <= 0
                  ? "Crescimento sem margem é só filantropia com CNPJ."
                  : "Há sinais positivos, mas a folga de caixa ainda pede mão firme.",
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
  return { goals, met, outcome, bonus, message, quotes };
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
