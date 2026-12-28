// Equipe: fichas individuais (até 60), gestores em cenários reais, folha, efeito de cada área,
// moral, turnover nominal e ações individuais de RH. Tudo puro e determinístico.

import type { Company } from "@/config/game";
import { realCompanyById } from "@/config/realCompanies";
import {
  areaById,
  areaIds,
  INDIVIDUAL_WAGE_STEP,
  LEADER_AREA_BONUS,
  LEADER_SALARY_MULTIPLIER,
  MAX_INDIVIDUAL_PEOPLE,
  MAX_TALKS_PER_DAY,
  OPS_PER_CAPACITY_LEVEL,
  roleProductivityBase,
  SEVERANCE_MONTHS,
  TALK_COOLDOWN_DAYS,
  TALK_MORALE_BOOST,
  teamNames,
  TRANSFER_PENALTY_DAYS,
  TRANSFER_PRODUCTIVITY_PENALTY,
  WAGE_MAX,
  WAGE_MIN,
  type AreaId,
  type PersonReason,
  type PersonRole,
} from "@/config/team";
import { cityFor, type ProductState } from "./economy";
import { rngInt, rngNext, rngRange, type RngState } from "./rng";
import { clamp, round1 } from "./util";

export type SectorStatus = "normal" | "sobrecarregado" | "crise";

export type Person = {
  id: number;
  name: string;
  area: AreaId;
  role: PersonRole;
  /** Dia da partida em que a pessoa entrou na empresa. */
  hiredDay: number;
  /** Moral individual (0 a 100). */
  morale: number;
  /** Produtividade individual atual (ex.: 0,70 a 1,25). */
  productivity: number;
  /** Nível salarial individual (0,8 a 1,3), ou null quando acompanha o nível global da empresa. */
  wageLevel: number | null;
  /** Último dia em que o CEO conversou com a pessoa. */
  lastTalkDay: number | null;
  /** Principal preocupação revelada na conversa com o CEO. */
  concern: PersonReason | null;
  /** Dia até o qual a pessoa está em adaptação após transferência de setor. */
  transferredUntilDay: number | null;
  /** Verdadeiro para os 4 gestores de setor em cenários reais (unidade > 1). */
  isManager: boolean;
};

export type DepartureRecord = {
  id: number;
  day: number;
  name: string;
  area: AreaId;
  kind: "demissao" | "pedido";
};

export type TeamState = {
  /** Postos por área: 1 pessoa na empresa fundada, 100 ou 1.000 pessoas nos cenários reais. */
  headcount: Record<AreaId, number>;
  /** Postos por área no início da partida; serve de referência para os efeitos. */
  base: Record<AreaId, number>;
  /** Pessoas por posto. */
  unit: number;
  /** Nível salarial global: múltiplo do salário de referência da cidade (0,8 a 1,3). */
  wageLevel: number;
  /** Nomes usados para representar a equipe (mantido sincronizado com people). */
  names: string[];
  /** Fichas individuais (até 60 na empresa fundada; 4 gestores nos cenários reais). */
  people: Person[];
  /** Próximo identificador numérico de pessoa ou saída. */
  nextPersonId: number;
  /** Conversas realizadas no dia atual (teto de 3 por dia). */
  talksToday: number;
  /** Dia a que se refere talksToday. */
  talksDay: number;
  /** Histórico recente de saídas (demissões e pedidos de demissão). */
  recentDepartures: DepartureRecord[];
};

const NON_LEADER_ROLES: PersonRole[] = ["junior", "pleno", "senior"];

function pickUnusedName(existingNames: string[], indexSeed: number): string {
  const used = new Set(existingNames);
  const direct = teamNames.find((name) => !used.has(name));
  if (direct) return direct;
  const base = teamNames[indexSeed % teamNames.length] ?? "Pessoa";
  const suffix = Math.floor(indexSeed / teamNames.length) + 2;
  return `${base} ${suffix}`;
}

export function computePersonProductivity(
  person: Pick<Person, "role" | "morale" | "transferredUntilDay">,
  day: number,
): number {
  const base = roleProductivityBase[person.role] ?? 1;
  const moraleFactor = 0.78 + 0.28 * (clamp(person.morale, 0, 100) / 100);
  const adaptation =
    person.transferredUntilDay !== null && day <= person.transferredUntilDay
      ? 1 - TRANSFER_PRODUCTIVITY_PENALTY
      : 1;
  return Math.round(base * moraleFactor * adaptation * 100) / 100;
}

export function personEffectiveWage(team: TeamState, person: Person): number {
  return person.wageLevel ?? team.wageLevel;
}

export function personSalary(
  company: Company,
  team: TeamState,
  person: Person,
  priceIndex = 1,
): number {
  const leaderFactor = person.role === "lider" ? LEADER_SALARY_MULTIPLIER : 1;
  return Math.round(
    cityFor(company.city).salary *
      areaById(person.area).salaryMultiplier *
      personEffectiveWage(team, person) *
      leaderFactor *
      priceIndex,
  );
}

export function createPerson(input: {
  id: number;
  name: string;
  area: AreaId;
  role: PersonRole;
  day: number;
  morale: number;
  isManager?: boolean;
}): Person {
  const morale = clamp(Math.round(input.morale * 10) / 10, 0, 100);
  const person: Person = {
    id: input.id,
    name: input.name,
    area: input.area,
    role: input.role,
    hiredDay: input.day,
    morale,
    productivity: 1,
    wageLevel: null,
    lastTalkDay: null,
    concern: null,
    transferredUntilDay: null,
    isManager: input.isManager ?? false,
  };
  person.productivity = computePersonProductivity(person, input.day);
  return person;
}

/**
 * Gera fichas individuais determinísticas a partir do headcount atual.
 * Em empresas fundadas (unit === 1), cria até MAX_INDIVIDUAL_PEOPLE (60) fichas.
 * Em cenários reais (unit > 1), cria 1 gestor nomeado por setor (4 no total).
 */
export function generatePeopleFromHeadcount(input: {
  headcount: Record<AreaId, number>;
  unit: number;
  morale: number;
  day: number;
  rng: RngState;
  seedNames?: string[];
}): { people: Person[]; nextPersonId: number; names: string[]; rng: RngState } {
  let state = input.rng;
  const people: Person[] = [];
  const names: string[] = [];
  let nextId = 1;

  const takeName = (preferredIndex: number): string => {
    const preferred = input.seedNames?.[preferredIndex];
    if (preferred && !names.includes(preferred)) {
      names.push(preferred);
      return preferred;
    }
    const chosen = pickUnusedName(names, nextId - 1);
    names.push(chosen);
    return chosen;
  };

  if (input.unit > 1) {
    areaIds.forEach((area, index) => {
      const jitter = rngRange(state, -3, 3);
      state = jitter.state;
      const person = createPerson({
        id: nextId++,
        name: takeName(index),
        area,
        role: "lider",
        day: Math.max(1, input.day),
        morale: clamp(input.morale + jitter.value, 15, 96),
        isManager: true,
      });
      people.push(person);
    });
    return { people, nextPersonId: nextId, names, rng: state };
  }

  // Distribuição justa por área respeitando o teto de 60 fichas individuais.
  const counts: Record<AreaId, number> = {
    dev: Math.max(0, Math.floor(input.headcount.dev * input.unit)),
    comercial: Math.max(0, Math.floor(input.headcount.comercial * input.unit)),
    operacoes: Math.max(0, Math.floor(input.headcount.operacoes * input.unit)),
    atendimento: Math.max(0, Math.floor(input.headcount.atendimento * input.unit)),
  };
  const remaining = { ...counts };
  let created = 0;

  while (created < MAX_INDIVIDUAL_PEOPLE) {
    let addedInRound = false;
    for (const area of areaIds) {
      if (remaining[area] <= 0 || created >= MAX_INDIVIDUAL_PEOPLE) continue;
      const rolePick = rngInt(state, 0, NON_LEADER_ROLES.length - 1);
      state = rolePick.state;
      const jitter = rngRange(state, -4, 4);
      state = jitter.state;
      const role = NON_LEADER_ROLES[rolePick.value] ?? "pleno";
      const name = takeName(created);
      people.push(
        createPerson({
          id: nextId++,
          name,
          area,
          role,
          day: Math.max(1, input.day),
          morale: clamp(input.morale + jitter.value, 15, 96),
          isManager: false,
        }),
      );
      remaining[area] -= 1;
      created += 1;
      addedInRound = true;
    }
    if (!addedInRound) break;
  }

  return { people, nextPersonId: nextId, names, rng: state };
}

export function defaultTeam(company: Company | null | undefined, rng: RngState = 101): TeamState {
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
    const generated = generatePeopleFromHeadcount({
      headcount,
      unit,
      morale: 70,
      day: 1,
      rng,
      seedNames: teamNames.slice(0, 6),
    });
    return {
      headcount,
      base: { ...headcount },
      unit,
      wageLevel: 1,
      names: teamNames.slice(0, 6),
      people: generated.people,
      nextPersonId: generated.nextPersonId,
      talksToday: 0,
      talksDay: 1,
      recentDepartures: [],
    };
  }
  const headcount = { dev: 1, comercial: 1, operacoes: 1, atendimento: 1 };
  const generated = generatePeopleFromHeadcount({
    headcount,
    unit: 1,
    morale: 80,
    day: 1,
    rng,
    seedNames: teamNames.slice(0, 4),
  });
  return {
    headcount,
    base: { ...headcount },
    unit: 1,
    wageLevel: 1,
    names: generated.names,
    people: generated.people,
    nextPersonId: generated.nextPersonId,
    talksToday: 0,
    talksDay: 1,
    recentDepartures: [],
  };
}

export function totalPeople(team: TeamState): number {
  return Math.round(areaIds.reduce((total, id) => total + team.headcount[id] * team.unit, 0));
}

export function areaPeopleCount(team: TeamState, area: AreaId): number {
  return Math.round(team.headcount[area] * team.unit);
}

export function peopleInArea(team: TeamState, area: AreaId): Person[] {
  return team.people.filter((person) => person.area === area);
}

export function areaLeader(team: TeamState, area: AreaId): Person | null {
  return team.people.find((person) => person.area === area && person.role === "lider") ?? null;
}

export function hasPromotedLeader(team: TeamState, area: AreaId): boolean {
  return team.people.some(
    (person) => person.area === area && person.role === "lider" && !person.isManager,
  );
}

export function areaMorale(team: TeamState, area: AreaId, fallbackMorale: number): number {
  const inArea = peopleInArea(team, area);
  if (inArea.length === 0) return fallbackMorale;
  const totalInArea = areaPeopleCount(team, area);
  const sum = inArea.reduce((acc, person) => acc + person.morale, 0);
  if (team.unit === 1 && totalInArea <= inArea.length) {
    return sum / inArea.length;
  }
  if (team.unit === 1 && totalInArea > inArea.length) {
    const overflow = totalInArea - inArea.length;
    return (sum + overflow * fallbackMorale) / totalInArea;
  }
  // Cenário real: mistura moral do gestor com a moral agregada da empresa.
  return (sum / inArea.length) * 0.25 + fallbackMorale * 0.75;
}

export function companyMoraleFromPeople(team: TeamState, fallbackMorale: number): number {
  if (team.unit > 1 || team.people.length === 0) return fallbackMorale;
  const total = totalPeople(team);
  if (total <= 0) return fallbackMorale;
  const individualSum = team.people.reduce((acc, person) => acc + person.morale, 0);
  const overflow = Math.max(0, total - team.people.length);
  return clamp((individualSum + overflow * fallbackMorale) / total, 0, 100);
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

export function areaMonthlyPayroll(
  company: Company,
  team: TeamState,
  area: AreaId,
  priceIndex = 1,
): number {
  const real = realCompanyById(company.realCompanyId);
  const totalSlots = team.headcount[area] * team.unit;
  const baseUnitSalary = areaSalary(company, team, area, priceIndex);
  const inArea = peopleInArea(team, area);

  if (real || team.unit > 1) {
    const baseTotal = totalSlots * baseUnitSalary * (real ? 0.85 * (4 / 3.9) : 1);
    const managerDelta = inArea.reduce((delta, person) => {
      if (person.wageLevel === null) return delta;
      return (
        delta +
        (person.wageLevel - team.wageLevel) *
          cityFor(company.city).salary *
          areaById(area).salaryMultiplier *
          priceIndex
      );
    }, 0);
    return Math.round(baseTotal + managerDelta);
  }

  const countedIndividuals = Math.min(inArea.length, Math.max(0, Math.floor(totalSlots)));
  let individualSum = 0;
  for (let i = 0; i < countedIndividuals; i += 1) {
    const person = inArea[i]!;
    const leaderFactor = person.role === "lider" ? LEADER_SALARY_MULTIPLIER : 1;
    individualSum +=
      cityFor(company.city).salary *
      areaById(area).salaryMultiplier *
      personEffectiveWage(team, person) *
      leaderFactor *
      priceIndex;
  }
  const remainingSlots = Math.max(0, totalSlots - countedIndividuals);
  return Math.round(individualSum + remainingSlots * baseUnitSalary);
}

export function payrollFor(company: Company, team: TeamState, priceIndex = 1): number {
  const real = realCompanyById(company.realCompanyId);
  if (real) {
    const total = areaIds.reduce(
      (sum, id) => sum + team.headcount[id] * team.unit * areaSalary(company, team, id, priceIndex),
      0,
    );
    const managerDelta = team.people.reduce((delta, person) => {
      if (person.wageLevel === null) return delta;
      return (
        delta +
        (person.wageLevel - team.wageLevel) *
          cityFor(company.city).salary *
          areaById(person.area).salaryMultiplier *
          priceIndex
      );
    }, 0);
    return Math.round(total * 0.85 * (4 / 3.9) + managerDelta);
  }

  let total = 0;
  for (const id of areaIds) {
    const totalSlots = team.headcount[id] * team.unit;
    const inArea = peopleInArea(team, id);
    const countedIndividuals = Math.min(inArea.length, Math.max(0, Math.floor(totalSlots)));
    for (let i = 0; i < countedIndividuals; i += 1) {
      const person = inArea[i]!;
      const leaderFactor = person.role === "lider" ? LEADER_SALARY_MULTIPLIER : 1;
      total +=
        cityFor(company.city).salary *
        areaById(id).salaryMultiplier *
        personEffectiveWage(team, person) *
        leaderFactor *
        priceIndex;
    }
    const remainingSlots = Math.max(0, totalSlots - countedIndividuals);
    total += remainingSlots * areaSalary(company, team, id, priceIndex);
  }
  return Math.round(total);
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
  /** Áreas que recebem o bônus de +5% por terem líder promovido. */
  leaderAreas: Record<AreaId, boolean>;
};

function effectiveAreaHeadcount(team: TeamState, area: AreaId, day: number): number {
  const raw = team.headcount[area];
  if (team.unit > 1 || raw <= 0) return raw;
  const adapting = team.people.filter(
    (person) =>
      person.area === area &&
      person.transferredUntilDay !== null &&
      day <= person.transferredUntilDay,
  ).length;
  return Math.max(0, raw - adapting * TRANSFER_PRODUCTIVITY_PENALTY);
}

export function staffingFor(
  product: ProductState,
  team: TeamState,
  morale: number,
  branchLevels: number[] = [],
  day = 1,
): Staffing {
  const productivity = 0.72 + 0.35 * (clamp(morale, 0, 100) / 100);
  const opsNeeded =
    team.base.operacoes * (1 + OPS_PER_CAPACITY_LEVEL * (product.capacityLevel - 1)) +
    branchLevels.reduce((total, level) => total + 1 + OPS_PER_CAPACITY_LEVEL * (level - 1), 0);

  const leaderAreas: Record<AreaId, boolean> = {
    dev: hasPromotedLeader(team, "dev"),
    comercial: hasPromotedLeader(team, "comercial"),
    operacoes: hasPromotedLeader(team, "operacoes"),
    atendimento: hasPromotedLeader(team, "atendimento"),
  };

  const effOps = effectiveAreaHeadcount(team, "operacoes", day);
  const effCom = effectiveAreaHeadcount(team, "comercial", day);
  const effDev = effectiveAreaHeadcount(team, "dev", day);
  const effAtd = effectiveAreaHeadcount(team, "atendimento", day);

  const ratio = effOps / opsNeeded;
  const baseDelivery =
    clamp(0.55 + 0.45 * Math.min(1, ratio), 0.55, 1) + clamp((ratio - 1) * 0.3, 0, 0.15);
  const delivery = baseDelivery * (leaderAreas.operacoes ? 1 + LEADER_AREA_BONUS : 1);

  const baseReach = clamp(0.8 + 0.2 * (effCom / team.base.comercial), 0.8, 1.2);
  const reach = baseReach * (leaderAreas.comercial ? 1 + LEADER_AREA_BONUS : 1);

  const devRatio = effDev / team.base.dev;
  const baseQualityBonus = clamp((devRatio < 1 ? 6 : 3) * (devRatio - 1), -6, 9);
  const qualityBonus = baseQualityBonus + (leaderAreas.dev ? 2 : 0);

  const baseService = effAtd / team.base.atendimento;
  const service = baseService * (leaderAreas.atendimento ? 1 + LEADER_AREA_BONUS : 1);

  return { delivery, reach, qualityBonus, service, productivity, opsNeeded, leaderAreas };
}

export type SectorMetrics = {
  area: AreaId;
  headcount: number;
  individualCount: number;
  aggregatedCount: number;
  avgMorale: number;
  productivity: number;
  monthlyPayroll: number;
  effectLabel: string;
  effectValue: string;
  hasLeaderBonus: boolean;
  status: SectorStatus;
  statusReason: string;
  leader: Person | null;
  recentDepartures: DepartureRecord[];
};

export function sectorMetricsFor(input: {
  company: Company;
  product: ProductState;
  team: TeamState;
  morale: number;
  day: number;
  priceIndex?: number;
  branchLevels?: number[];
  utilization?: number;
}): Record<AreaId, SectorMetrics> {
  const {
    company,
    product,
    team,
    morale,
    day,
    priceIndex = 1,
    branchLevels = [],
    utilization = 1,
  } = input;
  const staffing = staffingFor(product, team, morale, branchLevels, day);

  const build = (area: AreaId): SectorMetrics => {
    const total = areaPeopleCount(team, area);
    const inArea = peopleInArea(team, area);
    const individualCount = inArea.length;
    const aggregatedCount = Math.max(0, total - individualCount);
    const avgMorale = Math.round(areaMorale(team, area, morale));
    const productivity =
      individualCount > 0 && team.unit === 1
        ? Math.round(
            (inArea.reduce((sum, p) => sum + computePersonProductivity(p, day), 0) /
              individualCount) *
              100,
          )
        : Math.round(staffing.productivity * 100);
    const monthlyPayroll = areaMonthlyPayroll(company, team, area, priceIndex);
    const leader = areaLeader(team, area);
    const hasLeaderBonus = staffing.leaderAreas[area];
    const recentDepartures = team.recentDepartures.filter((d) => d.area === area).slice(0, 5);

    let effectLabel = "";
    let effectValue = "";
    let overloaded = false;
    let overloadReason = "";

    if (area === "dev") {
      effectLabel = "Qualidade do produto";
      const sign = staffing.qualityBonus >= 0 ? "+" : "";
      effectValue = `${sign}${staffing.qualityBonus.toFixed(1)} pts`;
      if (staffing.qualityBonus < 0 || total === 0) {
        overloaded = true;
        overloadReason = "Equipe abaixo da base para sustentar a qualidade";
      }
    } else if (area === "comercial") {
      effectLabel = "Alcance comercial";
      effectValue = `${Math.round(staffing.reach * 100)}%`;
      if (staffing.reach < 0.95 || total === 0) {
        overloaded = true;
        overloadReason = "Alcance comercial reduzido pela equipe enxuta";
      }
    } else if (area === "operacoes") {
      effectLabel = "Entrega da capacidade";
      effectValue = `${Math.round(staffing.delivery * 100)}%`;
      if (staffing.delivery < 0.995 || total === 0) {
        overloaded = true;
        overloadReason = "Entrega abaixo de 100% da capacidade instalada";
      }
    } else {
      effectLabel = "Atendimento e retenção";
      effectValue = `${Math.round(staffing.service * 100)}%`;
      if (staffing.service < 0.95 || (utilization > 1.25 && staffing.service <= 1) || total === 0) {
        overloaded = true;
        overloadReason = "Volume de chamados acima da equipe atual";
      }
    }

    let status: SectorStatus = "normal";
    let statusReason = "Operação estável";
    if (avgMorale < 40) {
      status = "crise";
      statusReason = `Moral média em ${avgMorale} (risco alto de pedidos de demissão)`;
    } else if (overloaded) {
      status = "sobrecarregado";
      statusReason = overloadReason;
    }

    return {
      area,
      headcount: total,
      individualCount,
      aggregatedCount,
      avgMorale,
      productivity,
      monthlyPayroll,
      effectLabel,
      effectValue,
      hasLeaderBonus,
      status,
      statusReason,
      leader,
      recentDepartures,
    };
  };

  return {
    dev: build("dev"),
    comercial: build("comercial"),
    operacoes: build("operacoes"),
    atendimento: build("atendimento"),
  };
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

/**
 * Avança um dia de moral individual para cada pessoa e deriva a moral global da empresa.
 * Em empresas fundadas (unit === 1), a média individual alimenta diretamente a moral da empresa.
 */
export function stepPeopleMorale(input: {
  team: TeamState;
  morale: number;
  reputation: number;
  utilization: number;
  day: number;
  rng: RngState;
}): { team: TeamState; morale: number; rng: RngState } {
  const { team, reputation, utilization, day } = input;
  const overload = clamp((utilization - 1.15) / 0.85, 0, 1);
  const service = clamp(team.headcount.atendimento / team.base.atendimento - 1, -1, 2);

  // Primeiro evolui a moral agregada (usada para cenários reais e para excedente acima de 60).
  const baseTarget = moraleTarget({ team, reputation, utilization });
  const globalStep = stepMorale({ morale: input.morale, target: baseTarget, rng: input.rng });

  if (team.people.length === 0) {
    return { team, morale: globalStep.morale, rng: globalStep.rng };
  }

  const leadersByArea: Record<AreaId, boolean> = {
    dev: areaLeader(team, "dev") !== null,
    comercial: areaLeader(team, "comercial") !== null,
    operacoes: areaLeader(team, "operacoes") !== null,
    atendimento: areaLeader(team, "atendimento") !== null,
  };

  const people = team.people.map((person) => {
    const wage = personEffectiveWage(team, person);
    const leaderBonus = leadersByArea[person.area] && !person.isManager ? 2.5 : 0;
    const adaptationDrag =
      person.transferredUntilDay !== null && day <= person.transferredUntilDay ? -4 : 0;
    const target = clamp(
      72 +
        40 * (wage - 1) +
        0.12 * (reputation - 50) -
        12 * overload +
        2 * service +
        leaderBonus +
        adaptationDrag,
      15,
      96,
    );
    const personSeed =
      (globalStep.rng ^ Math.imul(person.id, 2654435761) ^ Math.imul(day, 374761393)) >>> 0 || 1;
    const noise = rngRange(personSeed, -0.8, 0.8);
    const nextMorale = clamp(person.morale + (target - person.morale) * 0.06 + noise.value, 0, 100);
    const updated: Person = {
      ...person,
      morale: Math.round(nextMorale * 10) / 10,
      productivity: computePersonProductivity(
        {
          role: person.role,
          morale: nextMorale,
          transferredUntilDay: person.transferredUntilDay,
        },
        day,
      ),
    };
    return updated;
  });

  const nextTeam: TeamState = { ...team, people };
  const morale =
    team.unit === 1 ? companyMoraleFromPeople(nextTeam, globalStep.morale) : globalStep.morale;

  return { team: nextTeam, morale, rng: globalStep.rng };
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
  day?: number;
}): { team: TeamState; left: AreaId | null; person: Person | null; rng: RngState } {
  const chance = turnoverChance(input.morale, input.multiplier);
  if (chance <= 0) return { team: input.team, left: null, person: null, rng: input.rng };
  const roll = rngNext(input.rng);
  if (roll.value >= chance * areaIds.length)
    return { team: input.team, left: null, person: null, rng: roll.state };
  const pick = rngInt(roll.state, 0, areaIds.length - 1);
  const area = areaIds[pick.value]!;
  if (input.team.headcount[area] <= 0)
    return { team: input.team, left: null, person: null, rng: pick.state };

  const candidates = input.team.people.filter((p) => p.area === area && !p.isManager);
  let departed: Person | null = null;
  let nextPeople = input.team.people;
  let nextDepartures = input.team.recentDepartures;
  let nextPersonId = input.team.nextPersonId;

  if (candidates.length > 0) {
    // Pessoa com menor moral no setor é a mais propensa a sair.
    const sorted = [...candidates].sort((a, b) => a.morale - b.morale || a.id - b.id);
    departed = sorted[0]!;
    nextPeople = input.team.people.filter((p) => p.id !== departed!.id);
    nextDepartures = [
      {
        id: nextPersonId++,
        day: input.day ?? 1,
        name: departed.name,
        area,
        kind: "pedido" as const,
      },
      ...input.team.recentDepartures,
    ].slice(0, 24);
  }

  const team: TeamState = {
    ...input.team,
    headcount: {
      ...input.team.headcount,
      [area]: Math.max(0, round1(input.team.headcount[area] - 1)),
    },
    people: nextPeople,
    names: nextPeople.map((p) => p.name),
    nextPersonId,
    recentDepartures: nextDepartures,
  };
  return { team, left: area, person: departed, rng: pick.state };
}

export function addHeadcount(team: TeamState, area: AreaId, count: number): TeamState {
  const value = Math.max(0, round1(team.headcount[area] + count));
  return { ...team, headcount: { ...team.headcount, [area]: value } };
}

/**
 * Sincroniza as fichas individuais após contratações ou demissões agregadas (ou eventos).
 * Respeita o teto de 60 individuais em empresas fundadas e preserva os 4 gestores em cenários reais.
 */
export function syncPeopleWithHeadcount(input: {
  team: TeamState;
  day: number;
  morale: number;
  rng: RngState;
  recordDismissal?: boolean;
}): { team: TeamState; added: Person[]; removed: Person[]; rng: RngState } {
  let state = input.rng;
  let people = [...input.team.people];
  let nextPersonId = input.team.nextPersonId;
  let recentDepartures = [...input.team.recentDepartures];
  const added: Person[] = [];
  const removed: Person[] = [];

  if (input.team.unit > 1) {
    return { team: input.team, added, removed, rng: state };
  }

  // 1. Remove excedentes em áreas cujo headcount diminuiu.
  for (const area of areaIds) {
    const target = Math.max(0, Math.floor(input.team.headcount[area]));
    const inArea = people.filter((p) => p.area === area);
    if (inArea.length > target) {
      const toRemoveCount = inArea.length - target;
      // Remove mais recentes e não-líderes primeiro.
      const removable = [...inArea].sort((a, b) => {
        if (a.role === "lider" && b.role !== "lider") return 1;
        if (b.role === "lider" && a.role !== "lider") return -1;
        return b.hiredDay - a.hiredDay || b.id - a.id;
      });
      const toRemoveIds = new Set(removable.slice(0, toRemoveCount).map((p) => p.id));
      for (const p of removable.slice(0, toRemoveCount)) {
        removed.push(p);
        if (input.recordDismissal) {
          recentDepartures = [
            {
              id: nextPersonId++,
              day: input.day,
              name: p.name,
              area: p.area,
              kind: "demissao" as const,
            },
            ...recentDepartures,
          ].slice(0, 24);
        }
      }
      people = people.filter((p) => !toRemoveIds.has(p.id));
    }
  }

  // 2. Cria fichas individuais até o teto de 60 para vagas novas sem ficha.
  for (const area of areaIds) {
    const target = Math.max(0, Math.floor(input.team.headcount[area]));
    let current = people.filter((p) => p.area === area).length;
    while (current < target && people.length < MAX_INDIVIDUAL_PEOPLE) {
      const rolePick = rngInt(state, 0, NON_LEADER_ROLES.length - 1);
      state = rolePick.state;
      const jitter = rngRange(state, -3, 3);
      state = jitter.state;
      const usedNames = people.map((p) => p.name);
      const name = pickUnusedName(usedNames, nextPersonId - 1);
      const person = createPerson({
        id: nextPersonId++,
        name,
        area,
        role: NON_LEADER_ROLES[rolePick.value] ?? "pleno",
        day: input.day,
        morale: clamp(input.morale + jitter.value, 20, 95),
        isManager: false,
      });
      people.push(person);
      added.push(person);
      current += 1;
    }
  }

  const nextTeam: TeamState = {
    ...input.team,
    people,
    names: people.map((p) => p.name),
    nextPersonId,
    recentDepartures,
  };
  return { team: nextTeam, added, removed, rng: state };
}

export function nextName(team: TeamState): string {
  const used = team.people.length > 0 ? team.people.map((p) => p.name) : team.names;
  return pickUnusedName(used, used.length);
}

// --- Ações individuais de RH ---

export function talksUsedToday(team: TeamState, day: number): number {
  return team.talksDay === day ? team.talksToday : 0;
}

export function canTalkToPerson(
  team: TeamState,
  person: Person,
  day: number,
): { ok: boolean; reason?: string; cooldownLeft: number; talksRemaining: number } {
  const used = talksUsedToday(team, day);
  const talksRemaining = Math.max(0, MAX_TALKS_PER_DAY - used);
  const cooldownLeft =
    person.lastTalkDay === null ? 0 : Math.max(0, TALK_COOLDOWN_DAYS - (day - person.lastTalkDay));
  if (cooldownLeft > 0) {
    return {
      ok: false,
      reason: `Aguarde ${cooldownLeft} ${cooldownLeft === 1 ? "dia" : "dias"} para conversar de novo.`,
      cooldownLeft,
      talksRemaining,
    };
  }
  if (talksRemaining <= 0) {
    return {
      ok: false,
      reason: `Limite de ${MAX_TALKS_PER_DAY} conversas hoje atingido.`,
      cooldownLeft: 0,
      talksRemaining: 0,
    };
  }
  return { ok: true, cooldownLeft: 0, talksRemaining };
}

export function diagnosePersonConcern(
  team: TeamState,
  person: Person,
  day: number,
  context: { utilization: number },
): PersonReason {
  const wage = personEffectiveWage(team, person);
  if (wage < 1) return "salario";
  if (
    context.utilization > 1.1 ||
    (person.transferredUntilDay !== null && day <= person.transferredUntilDay)
  ) {
    return "carga";
  }
  if (!areaLeader(team, person.area)) return "lideranca";
  return "carreira";
}

export function talkToPerson(
  team: TeamState,
  personId: number,
  day: number,
  context: { utilization: number },
): { ok: boolean; reason?: string; team: TeamState; person?: Person; concern?: PersonReason } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { ok: false, reason: "Pessoa não encontrada.", team };
  const check = canTalkToPerson(team, person, day);
  if (!check.ok) return { ok: false, reason: check.reason ?? "Indisponível no momento.", team };

  const concern = diagnosePersonConcern(team, person, day, context);
  const nextMorale = clamp(person.morale + TALK_MORALE_BOOST, 0, 100);
  const updated: Person = {
    ...person,
    morale: Math.round(nextMorale * 10) / 10,
    lastTalkDay: day,
    concern,
    productivity: computePersonProductivity(
      { role: person.role, morale: nextMorale, transferredUntilDay: person.transferredUntilDay },
      day,
    ),
  };

  const nextTeam: TeamState = {
    ...team,
    people: team.people.map((p) => (p.id === personId ? updated : p)),
    talksToday: talksUsedToday(team, day) + 1,
    talksDay: day,
  };
  return { ok: true, team: nextTeam, person: updated, concern };
}

export function adjustPersonSalary(
  team: TeamState,
  personId: number,
  deltaSteps: 1 | -1,
  day: number,
): { ok: boolean; reason?: string; team: TeamState; person?: Person; previousWage?: number } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { ok: false, reason: "Pessoa não encontrada.", team };
  const current = personEffectiveWage(team, person);
  const nextWage = round1(clamp(current + deltaSteps * INDIVIDUAL_WAGE_STEP, WAGE_MIN, WAGE_MAX));
  if (Math.abs(nextWage - current) < 0.001) {
    return {
      ok: false,
      reason:
        deltaSteps > 0
          ? "Já está no teto salarial individual (130%)."
          : "Já está no piso salarial individual (80%).",
      team,
    };
  }
  const moraleDelta = deltaSteps > 0 ? 4 : -5;
  const nextMorale = clamp(person.morale + moraleDelta, 0, 100);
  const updated: Person = {
    ...person,
    wageLevel: nextWage,
    morale: Math.round(nextMorale * 10) / 10,
    productivity: computePersonProductivity(
      { role: person.role, morale: nextMorale, transferredUntilDay: person.transferredUntilDay },
      day,
    ),
  };
  return {
    ok: true,
    team: { ...team, people: team.people.map((p) => (p.id === personId ? updated : p)) },
    person: updated,
    previousWage: current,
  };
}

export function promotePersonToLeader(
  team: TeamState,
  personId: number,
  day: number,
): { ok: boolean; reason?: string; team: TeamState; person?: Person } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { ok: false, reason: "Pessoa não encontrada.", team };
  if (person.role === "lider") {
    return { ok: false, reason: "Já ocupa a liderança do setor.", team };
  }
  const existing = areaLeader(team, person.area);
  if (existing) {
    return {
      ok: false,
      reason: `${existing.name} já lidera ${areaById(person.area).name}.`,
      team,
    };
  }
  const nextMorale = clamp(person.morale + 10, 0, 100);
  const updated: Person = {
    ...person,
    role: "lider",
    morale: Math.round(nextMorale * 10) / 10,
    productivity: computePersonProductivity(
      { role: "lider", morale: nextMorale, transferredUntilDay: person.transferredUntilDay },
      day,
    ),
  };
  return {
    ok: true,
    team: { ...team, people: team.people.map((p) => (p.id === personId ? updated : p)) },
    person: updated,
  };
}

export function transferPerson(
  team: TeamState,
  personId: number,
  targetArea: AreaId,
  day: number,
): { ok: boolean; reason?: string; team: TeamState; person?: Person; fromArea?: AreaId } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { ok: false, reason: "Pessoa não encontrada.", team };
  if (person.isManager || team.unit > 1) {
    return {
      ok: false,
      reason: "Gestores de cenário real não podem ser transferidos individualmente.",
      team,
    };
  }
  if (person.area === targetArea) {
    return { ok: false, reason: "A pessoa já atua nesse setor.", team };
  }
  if (team.headcount[person.area] < 1) {
    return { ok: false, reason: "Não há posto disponível para transferir.", team };
  }

  const fromArea = person.area;
  const nextRole: PersonRole = person.role === "lider" ? "senior" : person.role;
  const nextMorale = clamp(person.morale - 3, 0, 100);
  const untilDay = day + TRANSFER_PENALTY_DAYS;
  const updated: Person = {
    ...person,
    area: targetArea,
    role: nextRole,
    morale: Math.round(nextMorale * 10) / 10,
    transferredUntilDay: untilDay,
    productivity: computePersonProductivity(
      { role: nextRole, morale: nextMorale, transferredUntilDay: untilDay },
      day,
    ),
  };

  const nextTeam: TeamState = {
    ...team,
    headcount: {
      ...team.headcount,
      [fromArea]: Math.max(0, round1(team.headcount[fromArea] - 1)),
      [targetArea]: round1(team.headcount[targetArea] + 1),
    },
    people: team.people.map((p) => (p.id === personId ? updated : p)),
  };

  return { ok: true, team: nextTeam, person: updated, fromArea };
}

export function dismissPerson(
  team: TeamState,
  personId: number,
  company: Company,
  day: number,
  priceIndex = 1,
): { ok: boolean; reason?: string; team: TeamState; person?: Person; cost: number } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { ok: false, reason: "Pessoa não encontrada.", team, cost: 0 };
  if (person.isManager || team.unit > 1) {
    return {
      ok: false,
      reason: "Nos cenários reais, use a redução agregada da área na janela Equipe.",
      team,
      cost: 0,
    };
  }
  if (team.headcount[person.area] < 1) {
    return { ok: false, reason: "Sem postos nessa área.", team, cost: 0 };
  }

  const cost = Math.round(personSalary(company, team, person, priceIndex) * SEVERANCE_MONTHS);
  const nextPeople = team.people.filter((p) => p.id !== personId);
  const nextPersonId = team.nextPersonId + 1;
  const nextDepartures: DepartureRecord[] = [
    {
      id: team.nextPersonId,
      day,
      name: person.name,
      area: person.area,
      kind: "demissao" as const,
    },
    ...team.recentDepartures,
  ].slice(0, 24);

  const nextTeam: TeamState = {
    ...team,
    headcount: {
      ...team.headcount,
      [person.area]: Math.max(0, round1(team.headcount[person.area] - 1)),
    },
    people: nextPeople,
    names: nextPeople.map((p) => p.name),
    nextPersonId,
    recentDepartures: nextDepartures,
  };

  return { ok: true, team: nextTeam, person, cost };
}
