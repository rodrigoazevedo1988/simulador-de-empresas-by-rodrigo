// Equipe: folha, efeito de cada área na operação, moral e turnover. Tudo puro.

// A folha é a soma dos postos de cada área pelo salário de referência da cidade. Nos cenários
// reais a folha de referência é 85% do custo total e a soma dos multiplicadores das áreas (3,9)
// é normalizada para 4, para manter a calibração original.
import type { Company } from "@/config/game";
import { realCompanyById } from "@/config/realCompanies";
import { areaById, areaIds, OPS_PER_CAPACITY_LEVEL, teamNames, type AreaId } from "@/config/team";
import { cityFor, type ProductState } from "./economy";
import { rngInt, rngNext, rngRange, type RngState } from "./rng";
import { clamp, round1 } from "./util";

export type TeamState = {
  /** Postos por área: 1 pessoa na empresa fundada, 100 ou 1.000 pessoas nos cenários reais. */
  headcount: Record<AreaId, number>;
  /** Postos por área no início da partida; serve de referência para os efeitos. */
  base: Record<AreaId, number>;
  /** Pessoas por posto. */
  unit: number;
  /** Nível salarial: múltiplo do salário de referência da cidade (0,8 a 1,3). */
  wageLevel: number;
  /** Nomes usados para representar a equipe no escritório. */
  names: string[];
};

export function defaultTeam(company: Company | null | undefined): TeamState {
  const real = realCompanyById(company?.realCompanyId);
  if (real) {
    const unit = real.employees >= 10000 ? 1000 : 100;
    const perArea = Math.max(0.1, round1(real.employees / 4 / unit));
    const headcount = {
      dev: perArea,
      comercial: perArea,
      operacoes: perArea,
      atendimento: perArea,
    };
    return { headcount, base: { ...headcount }, unit, wageLevel: 1, names: teamNames.slice(0, 6) };
  }
  const headcount = { dev: 1, comercial: 1, operacoes: 1, atendimento: 1 };
  return { headcount, base: { ...headcount }, unit: 1, wageLevel: 1, names: teamNames.slice(0, 4) };
}

export function totalPeople(team: TeamState): number {
  return Math.round(areaIds.reduce((total, id) => total + team.headcount[id] * team.unit, 0));
}

export function areaSalary(
  company: Company,
  team: TeamState,
  area: AreaId,
  priceIndex = 1,
): number {
  return (
    cityFor(company.city).salary * areaById(area).salaryMultiplier * team.wageLevel * priceIndex
  );
}

export function payrollFor(company: Company, team: TeamState, priceIndex = 1): number {
  const real = realCompanyById(company.realCompanyId);
  const total = areaIds.reduce(
    (sum, id) => sum + team.headcount[id] * team.unit * areaSalary(company, team, id, priceIndex),
    0,
  );
  return Math.round(real ? total * 0.85 * (4 / 3.9) : total);
}

export type Staffing = {
  /** Fração da capacidade instalada que a equipe consegue entregar. */
  delivery: number;
  /** Alcance comercial: multiplicador da demanda. */
  reach: number;
  /** Bônus de qualidade por gente de desenvolvimento. */
  qualityBonus: number;
  /** Nível de atendimento: 1 = equipe inicial. */
  service: number;
  /** Produtividade geral, dada pela moral. */
  productivity: number;
  /** Postos de Operações necessários para entregar a capacidade atual. */
  opsNeeded: number;
};

export function staffingFor(
  product: ProductState,
  team: TeamState,
  morale: number,
  branchLevels: number[] = [],
): Staffing {
  const productivity = 0.72 + 0.35 * (clamp(morale, 0, 100) / 100);
  const opsNeeded =
    team.base.operacoes * (1 + OPS_PER_CAPACITY_LEVEL * (product.capacityLevel - 1)) +
    branchLevels.reduce((total, level) => total + 1 + OPS_PER_CAPACITY_LEVEL * (level - 1), 0);
  const ratio = team.headcount.operacoes / opsNeeded;
  const delivery =
    clamp(0.55 + 0.45 * Math.min(1, ratio), 0.55, 1) + clamp((ratio - 1) * 0.3, 0, 0.15);
  const reach = clamp(0.8 + 0.2 * (team.headcount.comercial / team.base.comercial), 0.8, 1.2);
  const devRatio = team.headcount.dev / team.base.dev;
  const qualityBonus = clamp((devRatio < 1 ? 6 : 3) * (devRatio - 1), -6, 9);
  const service = team.headcount.atendimento / team.base.atendimento;
  return { delivery, reach, qualityBonus, service, productivity, opsNeeded };
}

/** Moral para a qual a equipe tende, dada a remuneração, a reputação e a carga de trabalho. */
export function moraleTarget(input: {
  team: TeamState;
  reputation: number;
  utilization: number;
}): number {
  const { team, reputation, utilization } = input;
  const overload = clamp((utilization - 1.15) / 0.85, 0, 1);
  const service = clamp(team.headcount.atendimento / team.base.atendimento - 1, -1, 2);
  return clamp(
    72 + 40 * (team.wageLevel - 1) + 0.12 * (reputation - 50) - 12 * overload + 2 * service,
    15,
    96,
  );
}

export function stepMorale(input: { morale: number; target: number; rng: RngState }): {
  morale: number;
  rng: RngState;
} {
  const noise = rngRange(input.rng, -0.8, 0.8);
  const morale = clamp(input.morale + (input.target - input.morale) * 0.06 + noise.value, 0, 100);
  return { morale, rng: noise.state };
}

/** Chance diária, por área, de alguém pedir demissão. Só existe com moral abaixo de 45. */
export function turnoverChance(morale: number, multiplier = 1): number {
  return clamp((45 - morale) / 45, 0, 1) * 0.04 * multiplier;
}

export function stepTurnover(input: {
  team: TeamState;
  morale: number;
  multiplier: number;
  rng: RngState;
}): { team: TeamState; left: AreaId | null; rng: RngState } {
  const chance = turnoverChance(input.morale, input.multiplier);
  if (chance <= 0) return { team: input.team, left: null, rng: input.rng };
  const roll = rngNext(input.rng);
  if (roll.value >= chance * areaIds.length)
    return { team: input.team, left: null, rng: roll.state };
  const pick = rngInt(roll.state, 0, areaIds.length - 1);
  const area = areaIds[pick.value]!;
  if (input.team.headcount[area] <= 0) return { team: input.team, left: null, rng: pick.state };
  const team = {
    ...input.team,
    headcount: { ...input.team.headcount, [area]: round1(input.team.headcount[area] - 1) },
  };
  return { team, left: area, rng: pick.state };
}

export function addHeadcount(team: TeamState, area: AreaId, count: number): TeamState {
  const value = Math.max(0, round1(team.headcount[area] + count));
  return { ...team, headcount: { ...team.headcount, [area]: value } };
}

export function nextName(team: TeamState): string {
  return teamNames.find((name) => !team.names.includes(name)) ?? `Pessoa ${team.names.length + 1}`;
}
