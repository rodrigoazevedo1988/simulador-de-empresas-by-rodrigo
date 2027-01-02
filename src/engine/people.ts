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
  traitDetails,
  TRANSFER_PENALTY_DAYS,
  TRANSFER_PRODUCTIVITY_PENALTY,
  WAGE_MAX,
  WAGE_MIN,
  type AreaId,
  type PersonMoodCue,
  type PersonReason,
  type PersonRole,
  type PersonTrait,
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
  /** Dia até o qual a pessoa está de férias remuneradas (ou null). */
  vacationUntilDay?: number | null | undefined;
  /** Verdadeiro para os 4 gestores de setor em cenários reais (unidade > 1). */
  isManager: boolean;
  /** Traço marcante opcional que altera custo, produtividade ou dinâmica do setor. */
  trait: PersonTrait | null;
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

/** Atribui um traço determinístico sem consumir o PRNG principal da simulação. */
export function pickTraitForPerson(input: {
  id: number;
  role: PersonRole;
  area: AreaId;
  seed: number;
  isManager?: boolean;
}): PersonTrait | null {
  if (input.isManager) {
    return input.area === "comercial" || input.area === "atendimento"
      ? "relacionamento"
      : "veterano-pragmatico";
  }
  const mix =
    (input.seed ^ Math.imul(input.id, 2654435761) ^ Math.imul(input.area.length, 2246822519)) >>>
      0 || 1;
  const roll = rngNext(mix).value;
  if (input.role === "junior") {
    if (roll < 0.55) return "estagiario-proativo";
    if (roll < 0.72) return "articulador";
    return null;
  }
  if (input.role === "senior" || input.role === "lider") {
    if (roll < 0.45) return "senior-estrela";
    if (roll < 0.75) return "veterano-pragmatico";
    if (roll < 0.88) return "relacionamento";
    return null;
  }
  if (input.area === "comercial" || input.area === "atendimento") {
    if (roll < 0.45) return "relacionamento";
    if (roll < 0.65) return "articulador";
    return null;
  }
  if (roll < 0.25) return "veterano-pragmatico";
  if (roll < 0.45) return "articulador";
  return null;
}

export function personMoodCue(person: Pick<Person, "morale">): PersonMoodCue {
  if (person.morale < 40) return "nuvem";
  if (person.morale < 56) return "cafe";
  return "calmo";
}

export function isPersonOnVacation(person: Pick<Person, "vacationUntilDay">, day: number): boolean {
  return (
    person.vacationUntilDay !== null &&
    person.vacationUntilDay !== undefined &&
    day <= person.vacationUntilDay
  );
}

export function vacationDaysLeft(person: Pick<Person, "vacationUntilDay">, day: number): number {
  if (!isPersonOnVacation(person, day)) return 0;
  return Math.max(0, (person.vacationUntilDay ?? day) - day + 1);
}

export function computePersonProductivity(
  person: Pick<Person, "role" | "morale" | "transferredUntilDay"> & {
    trait?: PersonTrait | null;
    vacationUntilDay?: number | null | undefined;
  },
  day: number,
): number {
  if (isPersonOnVacation(person, day)) return 0;
  const base = roleProductivityBase[person.role] ?? 1;
  const traitBonus = person.trait ? traitDetails[person.trait].productivityBonus : 0;
  const moraleFactor = 0.78 + 0.28 * (clamp(person.morale, 0, 100) / 100);
  const adaptation =
    person.transferredUntilDay !== null && day <= person.transferredUntilDay
      ? 1 - TRANSFER_PRODUCTIVITY_PENALTY
      : 1;
  return Math.round((base + traitBonus) * moraleFactor * adaptation * 100) / 100;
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
  const traitFactor = person.trait ? traitDetails[person.trait].salaryFactor : 1;
  return Math.round(
    cityFor(company.city).salary *
      areaById(person.area).salaryMultiplier *
      personEffectiveWage(team, person) *
      leaderFactor *
      traitFactor *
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
  trait?: PersonTrait | null;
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
    vacationUntilDay: null,
    isManager: input.isManager ?? false,
    trait: input.trait ?? null,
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
        trait: pickTraitForPerson({
          id: nextId - 1,
          role: "lider",
          area,
          seed: input.rng,
          isManager: true,
        }),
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
      const id = nextId++;
      people.push(
        createPerson({
          id,
          name,
          area,
          role,
          day: Math.max(1, input.day),
          morale: clamp(input.morale + jitter.value, 15, 96),
          isManager: false,
          trait:
            id > 4
              ? pickTraitForPerson({ id, role, area, seed: input.rng, isManager: false })
              : null,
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
    const traitFactor = person.trait ? traitDetails[person.trait].salaryFactor : 1;
    individualSum +=
      cityFor(company.city).salary *
      areaById(area).salaryMultiplier *
      personEffectiveWage(team, person) *
      leaderFactor *
      traitFactor *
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
      const traitFactor = person.trait ? traitDetails[person.trait].salaryFactor : 1;
      total +=
        cityFor(company.city).salary *
        areaById(id).salaryMultiplier *
        personEffectiveWage(team, person) *
        leaderFactor *
        traitFactor *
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
  const onVacation = team.people.filter(
    (person) => person.area === area && isPersonOnVacation(person, day),
  ).length;
  const adapting = team.people.filter(
    (person) =>
      person.area === area &&
      !isPersonOnVacation(person, day) &&
      person.transferredUntilDay !== null &&
      day <= person.transferredUntilDay,
  ).length;
  return Math.max(0, raw - onVacation - adapting * TRANSFER_PRODUCTIVITY_PENALTY);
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

  const hasRelCom = team.people.some(
    (p) => p.area === "comercial" && p.trait === "relacionamento" && !p.isManager,
  );
  const hasRelAtd = team.people.some(
    (p) => p.area === "atendimento" && p.trait === "relacionamento" && !p.isManager,
  );
  const starBoost = (area: AreaId, effective: number) =>
    effective > 0 &&
    team.people.some((p) => p.area === area && p.trait === "senior-estrela" && !p.isManager)
      ? 1.04
      : 1;

  const ratio = effOps / opsNeeded;
  const baseDelivery =
    clamp(0.55 + 0.45 * Math.min(1, ratio), 0.55, 1) + clamp((ratio - 1) * 0.3, 0, 0.15);
  const delivery =
    baseDelivery *
    (leaderAreas.operacoes ? 1 + LEADER_AREA_BONUS : 1) *
    starBoost("operacoes", effOps);

  const baseReach = clamp(0.8 + 0.2 * (effCom / team.base.comercial), 0.8, 1.2);
  const reach =
    baseReach *
    (leaderAreas.comercial ? 1 + LEADER_AREA_BONUS : 1) *
    (effCom > 0 && hasRelCom ? 1.04 : 1) *
    starBoost("comercial", effCom);

  const devRatio = effDev / team.base.dev;
  const baseQualityBonus = clamp((devRatio < 1 ? 6 : 3) * (devRatio - 1), -6, 9);
  const qualityBonus =
    baseQualityBonus +
    (leaderAreas.dev ? 2 : 0) +
    (effDev > 0 &&
    team.people.some((p) => p.area === "dev" && p.trait === "senior-estrela" && !p.isManager)
      ? 1
      : 0);

  const baseService = effAtd / team.base.atendimento;
  const service =
    baseService *
    (leaderAreas.atendimento ? 1 + LEADER_AREA_BONUS : 1) *
    (effAtd > 0 && hasRelAtd ? 1.04 : 1) *
    starBoost("atendimento", effAtd);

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

  const areaTraitMoraleShift: Record<AreaId, number> = {
    dev: 0,
    comercial: 0,
    operacoes: 0,
    atendimento: 0,
  };
  for (const member of team.people) {
    if (member.trait === "senior-estrela" && personEffectiveWage(team, member) < 1.1) {
      areaTraitMoraleShift[member.area] -= 2.5;
    } else if (member.trait === "veterano-pragmatico") {
      areaTraitMoraleShift[member.area] += 2.5;
    } else if (member.trait === "articulador") {
      areaTraitMoraleShift[member.area] += member.morale >= 65 ? 2 : member.morale < 45 ? -2.5 : 0;
    }
  }

  const people = team.people.map((person) => {
    const wage = personEffectiveWage(team, person);
    const leaderBonus = leadersByArea[person.area] && !person.isManager ? 2.5 : 0;
    const adaptationDrag =
      person.transferredUntilDay !== null && day <= person.transferredUntilDay ? -4 : 0;
    const peerShift = clamp(areaTraitMoraleShift[person.area], -5, 5);
    const target = clamp(
      72 +
        40 * (wage - 1) +
        0.12 * (reputation - 50) -
        12 * overload +
        2 * service +
        leaderBonus +
        adaptationDrag +
        peerShift,
      15,
      96,
    );
    const onVacation = isPersonOnVacation(person, day);
    const vacationRecovery = onVacation ? 1.8 : 0;
    const personSeed =
      (globalStep.rng ^ Math.imul(person.id, 2654435761) ^ Math.imul(day, 374761393)) >>> 0 || 1;
    const noise = rngRange(personSeed, -0.8, 0.8);
    const nextMorale = clamp(
      person.morale + (target - person.morale) * 0.06 + vacationRecovery + noise.value,
      0,
      100,
    );
    const updated: Person = {
      ...person,
      morale: Math.round(nextMorale * 10) / 10,
      productivity: computePersonProductivity(
        {
          role: person.role,
          morale: nextMorale,
          transferredUntilDay: person.transferredUntilDay,
          vacationUntilDay: person.vacationUntilDay,
          trait: person.trait,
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
      const id = nextPersonId++;
      const role = NON_LEADER_ROLES[rolePick.value] ?? "pleno";
      const name = pickUnusedName(usedNames, id - 1);
      const person = createPerson({
        id,
        name,
        area,
        role,
        day: input.day,
        morale: clamp(input.morale + jitter.value, 20, 95),
        isManager: false,
        trait: pickTraitForPerson({ id, role, area, seed: state, isManager: false }),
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
      {
        role: person.role,
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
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
      {
        role: person.role,
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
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
      {
        role: "lider",
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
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
      {
        role: nextRole,
        morale: nextMorale,
        transferredUntilDay: untilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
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

/** Concede férias remuneradas a uma pessoa específica, elevando sua moral e afastando-a por N dias. */
export function grantPersonVacation(
  team: TeamState,
  personId: number,
  days: number,
  day: number,
  moraleBoost = 0,
): { team: TeamState; person: Person | null } {
  const person = team.people.find((p) => p.id === personId);
  if (!person || days <= 0) return { team, person: null };
  const untilDay = Math.max(person.vacationUntilDay ?? 0, day + Math.max(1, Math.round(days)) - 1);
  const nextMorale = clamp(person.morale + moraleBoost, 0, 100);
  const updated: Person = {
    ...person,
    vacationUntilDay: untilDay,
    morale: Math.round(nextMorale * 10) / 10,
    productivity: computePersonProductivity(
      {
        role: person.role,
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: untilDay,
        trait: person.trait,
      },
      day,
    ),
  };
  return {
    team: { ...team, people: team.people.map((p) => (p.id === personId ? updated : p)) },
    person: updated,
  };
}

/** Aplica reajuste salarial individual a uma pessoa específica (ex.: atendimento a pedido de aumento). */
export function applyPersonRaise(
  team: TeamState,
  personId: number,
  wageDelta: number,
  moraleDelta: number,
  day: number,
): { team: TeamState; person: Person | null } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { team, person: null };
  const current = personEffectiveWage(team, person);
  const nextWage = round1(clamp(current + wageDelta, WAGE_MIN, WAGE_MAX));
  const nextMorale = clamp(person.morale + moraleDelta, 0, 100);
  const updated: Person = {
    ...person,
    wageLevel: nextWage,
    morale: Math.round(nextMorale * 10) / 10,
    productivity: computePersonProductivity(
      {
        role: person.role,
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
      day,
    ),
  };
  return {
    team: { ...team, people: team.people.map((p) => (p.id === personId ? updated : p)) },
    person: updated,
  };
}

/** Ajusta a moral individual de uma pessoa específica (ex.: resposta a pedido de férias ou aumento). */
export function shiftPersonMorale(
  team: TeamState,
  personId: number,
  moraleDelta: number,
  day: number,
): { team: TeamState; person: Person | null } {
  const person = team.people.find((p) => p.id === personId);
  if (!person) return { team, person: null };
  const nextMorale = clamp(person.morale + moraleDelta, 0, 100);
  const updated: Person = {
    ...person,
    morale: Math.round(nextMorale * 10) / 10,
    productivity: computePersonProductivity(
      {
        role: person.role,
        morale: nextMorale,
        transferredUntilDay: person.transferredUntilDay,
        vacationUntilDay: person.vacationUntilDay,
        trait: person.trait,
      },
      day,
    ),
  };
  return {
    team: { ...team, people: team.people.map((p) => (p.id === personId ? updated : p)) },
    person: updated,
  };
}

/** Registra o pedido de demissão nominal de uma pessoa (ex.: consequência de pedido negado). */
export function resignPerson(
  team: TeamState,
  personId: number,
  day: number,
): { team: TeamState; person: Person | null } {
  const person = team.people.find((p) => p.id === personId);
  if (!person || person.isManager || team.unit > 1) return { team, person: null };
  const nextPeople = team.people.filter((p) => p.id !== personId);
  const nextDepartures: DepartureRecord[] = [
    {
      id: team.nextPersonId,
      day,
      name: person.name,
      area: person.area,
      kind: "pedido" as const,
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
    nextPersonId: team.nextPersonId + 1,
    recentDepartures: nextDepartures,
  };
  return { team: nextTeam, person };
}

export type TeamRequestKind =
  "ferias-desgaste" | "ferias-planejadas" | "aumento-individual" | "aumento-merito";

/**
 * Seleciona de forma determinística o funcionário mais coerente com o pedido com base
 * na moral individual atual, faixa salarial e se já está em férias.
 */
export function pickEmployeeForTeamRequest(
  team: TeamState,
  kind: TeamRequestKind,
  day: number,
  seed: number,
): Person | null {
  const available = team.people.filter((p) => !isPersonOnVacation(p, day));
  if (available.length === 0) return null;
  const nonManagers = available.filter((p) => !p.isManager);
  const pool = nonManagers.length > 0 ? nonManagers : available;

  if (kind === "ferias-desgaste") {
    const low = pool.filter((p) => p.morale < 60);
    const list = (low.length > 0 ? low : pool).sort((a, b) => a.morale - b.morale || a.id - b.id);
    return list[Math.abs(seed) % Math.min(2, list.length)] ?? list[0] ?? null;
  }

  if (kind === "ferias-planejadas") {
    const high = pool.filter((p) => p.morale >= 60);
    const list = (high.length > 0 ? high : pool).sort(
      (a, b) => b.morale - a.morale || a.hiredDay - b.hiredDay || a.id - b.id,
    );
    return list[Math.abs(seed) % Math.min(3, list.length)] ?? list[0] ?? null;
  }

  if (kind === "aumento-individual") {
    const belowCap = pool.filter((p) => personEffectiveWage(team, p) < WAGE_MAX - 0.001);
    const base = belowCap.length > 0 ? belowCap : pool;
    const low = base.filter((p) => p.morale < 65);
    const list = (low.length > 0 ? low : base).sort((a, b) => a.morale - b.morale || a.id - b.id);
    return list[Math.abs(seed) % Math.min(2, list.length)] ?? list[0] ?? null;
  }

  // aumento-merito
  const belowCap = pool.filter((p) => personEffectiveWage(team, p) < WAGE_MAX - 0.001);
  const base = belowCap.length > 0 ? belowCap : pool;
  const high = base.filter((p) => p.morale >= 65);
  const list = (high.length > 0 ? high : base).sort((a, b) => b.morale - a.morale || a.id - b.id);
  return list[Math.abs(seed) % Math.min(3, list.length)] ?? list[0] ?? null;
}

export type TeamDramaEvent = {
  kind: "estagiario" | "aumento" | "assedio";
  personId: number;
  sender: string;
  subject: string;
  body: string;
  reputationDelta: number;
  logText: string;
};

/**
 * Avalia dramas nominais diários da equipe (estagiário proativo, estrela pedindo revisão,
 * ou assédio de concorrente sobre pessoa com moral baixa). Usa semente derivada isolada
 * para nunca deslocar o PRNG principal da economia.
 */
export function stepTeamDrama(input: {
  team: TeamState;
  rivalNames: string[];
  day: number;
  rng: RngState;
}): TeamDramaEvent | null {
  if (input.day < 8 || input.team.people.length === 0) return null;
  const seed = (input.rng ^ Math.imul(input.day, 2246822519) ^ 0x51a7b3) >>> 0 || 1;
  const roll = rngNext(seed);

  // 1. Sênior estrela com salário abaixo de 110% e moral < 65 manda pedido direto.
  const restlessStar = input.team.people.find(
    (p) =>
      p.trait === "senior-estrela" && personEffectiveWage(input.team, p) < 1.1 && p.morale < 65,
  );
  if (restlessStar && roll.value < 0.05) {
    const areaName = areaById(restlessStar.area).name;
    return {
      kind: "aumento",
      personId: restlessStar.id,
      sender: `${restlessStar.name} · ${areaName}`,
      subject: "Papo rápido sobre pacote e reconhecimento",
      body: `Oi, tudo certo? Passei para alinhar expectativas: tenho segurado boa parte das entregas críticas de ${areaName}, mas o pacote segue abaixo da régua de mercado. Vale abrir meu cartão na equipe para revisarmos salário antes que eu comece a responder recrutadores.`,
      reputationDelta: 0,
      logText: `${restlessStar.name} pediu revisão salarial por e-mail.`,
    };
  }

  // 2. Pessoa com moral < 48 vira alvo de fofoca de abordagem por rival ativo.
  const lowMorale = input.team.people.find((p) => !p.isManager && p.morale < 48);
  if (lowMorale && input.rivalNames.length > 0 && roll.value >= 0.05 && roll.value < 0.1) {
    const rivalIdx = rngInt(roll.state, 0, input.rivalNames.length - 1).value;
    const rival = input.rivalNames[rivalIdx]!;
    const areaName = areaById(lowMorale.area).name;
    return {
      kind: "assedio",
      personId: lowMorale.id,
      sender: "Corredor do escritório",
      subject: `${rival} sondando ${lowMorale.name}`,
      body: `Chegou pelo café que um headhunter da ${rival} chamou ${lowMorale.name} (${areaName}) para conversar. O clima da pessoa já anda visivelmente pesado no andar — uma conversa 1:1 ou ajuste individual pode segurar a casa.`,
      reputationDelta: 0,
      logText: `Rumor no corredor: ${rival} sondou ${lowMorale.name}.`,
    };
  }

  // 3. Estagiário proativo tropeça na produção (~3% ao dia).
  const intern = input.team.people.find((p) => p.trait === "estagiario-proativo");
  if (intern && roll.value >= 0.97) {
    const areaName = areaById(intern.area).name;
    return {
      kind: "estagiario",
      personId: intern.id,
      sender: `${intern.name} · ${areaName}`,
      subject: "Pequeno incidente (já quase resolvido)",
      body: `Fui otimizar o fluxo de ${areaName} por conta própria e acabei derrubando o ambiente por 18 minutos. Já voltei o backup e fiz um post-mortem caprichado no Notion — prometo avisar antes da próxima iniciativa.`,
      reputationDelta: -1,
      logText: `${intern.name} (Estagiário Proativo) causou um tropeço leve em ${areaName}.`,
    };
  }

  return null;
}
