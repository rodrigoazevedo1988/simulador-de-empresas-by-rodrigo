// Progressão da empresa: da garagem à grande empresa. A fase é função dos resultados e
// libera filiais, mais capacidade e mais crédito.

import type { Company } from "@/config/game";
import { realCompanyById } from "@/config/realCompanies";

export type PhaseId = "garagem" | "startup" | "pme" | "grande";

export type PhaseInfo = { id: PhaseId; name: string; requirement: string; unlocks: string };

export const phases: PhaseInfo[] = [
  {
    id: "garagem",
    name: "Garagem",
    requirement: "Início da partida",
    unlocks: "Operações básicas",
  },
  {
    id: "startup",
    name: "Startup",
    requirement: "R$ 100 mil de faturamento acumulado",
    unlocks: "Investidores-anjo e mais crédito",
  },
  {
    id: "pme",
    name: "PME",
    requirement: "15 pessoas e lucro em 3 meses seguidos",
    unlocks: "Filiais, capacidade até o nível 10 e crédito maior",
  },
  {
    id: "grande",
    name: "Grande Empresa",
    requirement: "R$ 10 milhões de receita anual",
    unlocks: "Crédito corporativo e operação de grande porte",
  },
];

export const phaseOrder: PhaseId[] = ["garagem", "startup", "pme", "grande"];

export type PhaseMetrics = {
  cumulativeRevenue: number;
  people: number;
  /** Meses consecutivos fechando com lucro. */
  profitableMonths: number;
  annualRevenue: number;
};

export function phaseRank(id: PhaseId): number {
  return phaseOrder.indexOf(id);
}

export function phaseFor(metrics: PhaseMetrics): PhaseId {
  if (metrics.annualRevenue >= 10_000_000) return "grande";
  if (metrics.people >= 15 && metrics.profitableMonths >= 3) return "pme";
  if (metrics.cumulativeRevenue >= 100_000) return "startup";
  return "garagem";
}

export function phaseInfo(id: PhaseId): PhaseInfo {
  return phases.find((phase) => phase.id === id) ?? phases[0]!;
}

export function canOpenBranches(phase: PhaseId): boolean {
  return phaseRank(phase) >= phaseRank("pme");
}

export function maxCapacityLevel(phase: PhaseId): number {
  return [6, 8, 10, 10][phaseRank(phase)]!;
}

/** Limite de crédito: nos cenários reais, 35% da receita anual; na empresa fundada, por fase. */
export function creditLimit(company: Company, phase: PhaseId): number {
  const real = realCompanyById(company.realCompanyId);
  if (real) return Math.round(real.annualRevenue * 0.35);
  return [150_000, 300_000, 1_000_000, 5_000_000][phaseRank(phase)]!;
}
