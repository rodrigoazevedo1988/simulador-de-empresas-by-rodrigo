import { create } from "zustand";
import { defaultCompany, type Company, funding, money } from "@/config/game";
import { isEconomicEventId } from "@/config/economicEvents";
import { eventById } from "@/config/events";
import {
  BACKLASH_CHANCE,
  BACKLASH_REPUTATION,
  CAMPAIGN_GAP_DAYS,
  campaignById,
  type CampaignId,
} from "@/config/marketing";
import { realCompanyById } from "@/config/realCompanies";
import { headquartersRegion, regionById, regions } from "@/config/regions";
import {
  areaById,
  areaIds,
  HIRE_COST_MONTHS,
  reasonDetails,
  SEVERANCE_MONTHS,
  WAGE_MAX,
  WAGE_MIN,
  type AreaId,
} from "@/config/team";
import { playSound } from "@/audio/sound";
import { newlyUnlocked, type AchievementContext } from "@/engine/achievements";
import {
  acquireBotInList,
  acquisitionCheck,
  competitorFor,
  COUNTER_COOLDOWN_DAYS,
  counterAttackBot,
  counterCostFor,
  createBots,
  emptyMarketTactics,
  marketShares,
  spyCostFor,
  spyOnBot,
  stepBots,
} from "@/engine/bots";
import {
  computeCustomerSatisfaction,
  computeQuarterEbitda,
  ebitdaTargetFor,
  quarterNumberFor,
  satisfactionTargetFor,
  settleBoardQuarter,
} from "@/engine/boardGoals";
import { normalizeChallengeSeed } from "@/engine/challenges";
import {
  branchCapacity,
  branchCloseBalance,
  branchOpenCost,
  branchRents,
  branchStaff,
  branchUpgradeCost,
  MAX_BRANCH_LEVEL,
  servedRegions,
  taxFactor,
  type Branch,
} from "@/engine/branches";
import {
  buybackQuote,
  computeMonthlyDividend,
  createIpoState,
  emptyCapitalState,
  ipoReadiness,
  monthlyTreasuryYield,
  normalizeTicker,
  stepPublicStock,
  vcRoundOffers,
  type DividendPolicy,
  type VcRoundId,
} from "@/engine/capital";
import {
  boardReview,
  weeklyReport,
  yearReview,
  type BoardVerdict,
  type WeekReport,
  type YearReview,
} from "@/engine/cycles";
import { buildCurrentMonthProjection, type DrePeriod } from "@/engine/dre";
import {
  capacityFor,
  capacityUpgradeCost,
  createProduct,
  economyFor,
  emptyToday,
  profileAttraction,
  qualityFor,
  qualityUpgradeCost,
  rulesFor,
  simulatePeriod,
  type ProductState,
} from "@/engine/economy";
import {
  deliverDue,
  isCrisisEvent,
  monthlyRevenue,
  pendingDecisions,
  pushLog,
  pushMail,
  resolveEvent as resolveEventState,
  spawnEvent,
  startDay,
} from "@/engine/events";
import {
  closeMonth,
  companyValuation,
  debtFor,
  fundingEquity,
  initialLoans,
  loanOptionsFor,
  makeLoan,
  payrollFor,
  projectedMonthEnd,
  type MonthStatement,
} from "@/engine/finance";
import {
  emptyGoalState,
  goalProgress,
  goalThresholds,
  stepGoalCounters,
  type GoalProgress,
  type GoalState,
} from "@/engine/goals";
import {
  autopsy as autopsyReport,
  emptyInsolvency,
  RECOVERY_DAYS,
  recoveryDaysLeft,
  RED_DAYS,
  renegotiateLoans,
  reorganize as reorganizeCompany,
  stepInsolvency,
  type Autopsy,
} from "@/engine/insolvency";
import {
  blendMacroWithLiveMarket,
  computeLiveMarketImpact,
  FALLBACK_LIVE_MARKET,
  type LiveMarketImpact,
  type LiveMarketSnapshot,
} from "@/engine/liveMarket";
import { defaultMacro, exchangeCostFactor } from "@/engine/macro";
import {
  campaignDemandBoost,
  campaignMoraleToday,
  campaignReputationToday,
  reputationTarget,
  stepReputation,
} from "@/engine/marketing";
import { aggregateModifiers } from "@/engine/modifiers";
import {
  addHeadcount,
  adjustPersonSalary as adjustPersonSalaryEngine,
  areaSalary,
  companyMoraleFromPeople,
  defaultTeam,
  dismissPerson as dismissPersonEngine,
  hasPromotedLeader,
  personSalary,
  promotePersonToLeader,
  staffingFor,
  stepPeopleMorale,
  stepTeamDrama,
  stepTurnover,
  syncPeopleWithHeadcount,
  talkToPerson,
  totalPeople,
  transferPerson as transferPersonEngine,
} from "@/engine/people";
import {
  canOpenBranches,
  creditLimit,
  maxCapacityLevel,
  phaseFor,
  phaseInfo,
  phaseRank,
  type PhaseId,
} from "@/engine/phases";
import { rngNext, rngSeed } from "@/engine/rng";
import {
  defaultTaxRegimeFor,
  regimeLabel,
  SIMPLES_ANNUAL_CAP,
  taxRegimeMultiplier,
  type TaxRegimeId,
} from "@/engine/taxRegime";
import { DAYS_PER_MONTH, END, START, monthIndexOf, tick, type Speed } from "@/engine/time";
import { clamp } from "@/engine/util";
import {
  type DayResult,
  type GameData,
  type LogEntry,
  type MailMessage,
  type TimelineKind,
} from "./save";

export type { DayResult, LogEntry, MailMessage } from "./save";

export type Notice = {
  id: number;
  day: number;
  minute: number;
  tone: "info" | "warning" | "danger" | "positive";
  title: string;
  text: string;
  eventId: number | null;
};
export type AlertLevel = "calmo" | "alerta" | "crise";
type NoticeDraft = { tone: Notice["tone"]; title: string; text: string; eventId: number | null };
type Step = {
  state: GameData;
  notices: NoticeDraft[];
  unlockedAchievements?: string[] | undefined;
  weekReport?: WeekReport | undefined;
  boardMeeting?: BoardVerdict | undefined;
  yearReview?: YearReview | undefined;
  phaseCutscene?: PhaseId | undefined;
  recoveryDialog?: boolean | undefined;
};

export type OfficeMoment = {
  id: number;
  kind: "cafezinho" | "incidente" | "vip" | "clima";
  title: string;
  detail: string;
  rewardHint: string;
  area: AreaId;
  expiresMinute: number;
  cashDelta: number;
  reputationDelta: number;
  moraleDelta: number;
};

export type GameState = GameData & {
  notices: Notice[];
  noticeId: number;
  moments: OfficeMoment[];
  momentId: number;
  /** Snapshot das cotações reais (Dólar, BTC, Ibovespa, Selic, IPCA e PIB) nesta sessão. */
  liveMarket: LiveMarketSnapshot;
  liveMarketLoading: boolean;
  /** Fila de conquistas recém-desbloqueadas para o pop-up estilo Steam. */
  achievementQueue: string[];
  weekReport: WeekReport | null;
  boardMeeting: BoardVerdict | null;
  yearReview: YearReview | null;
  phaseCutscene: PhaseId | null;
  /** Aviso de entrada em recuperação judicial, aguardando confirmação. */
  recoveryDialog: boolean;
  start: (company: Company, customSeed?: number) => void;
  load: (data: GameData) => void;
  advance: (ms: number) => void;
  setSpeed: (speed: Speed) => void;
  finish: () => void;
  next: () => void;
  skipToEvent: () => void;
  setPrice: (price: number) => void;
  improveQuality: () => void;
  upgradeCapacity: () => void;
  setSupplier: (supplier: ProductState["supplier"]) => void;
  takeLoan: (amount: number) => void;
  markMailRead: (id: number) => void;
  resolveEvent: (instanceId: number, choiceId: string) => void;
  hire: (area: AreaId) => void;
  dismiss: (area: AreaId) => void;
  setWageLevel: (level: number) => void;
  talkPerson: (personId: number) => void;
  adjustPersonSalary: (personId: number, deltaSteps: 1 | -1) => void;
  promoteLeader: (personId: number) => void;
  transferPerson: (personId: number, targetArea: AreaId) => void;
  dismissPerson: (personId: number) => void;
  startCampaign: (id: CampaignId) => void;
  spyBot: (botId: string) => void;
  counterBot: (botId: string) => void;
  acquireBot: (botId: string) => void;
  resolveMoment: (momentId: number) => void;
  dismissNotice: (id: number) => void;
  dismissAchievementToast: (id: string) => void;
  applyLiveMarket: (snapshot: LiveMarketSnapshot) => void;
  setLiveMarketLoading: (loading: boolean) => void;
  openBranch: (regionId: string, mode: Branch["mode"]) => void;
  upgradeBranch: (id: number) => void;
  /** Renegocia as dívidas uma vez, durante a recuperação judicial. */
  renegotiate: () => void;
  closeBranch: (id: number) => void;
  /** Reorganiza a empresa depois da falência, quando a falência não é permanente. */
  reorganize: () => void;
  investTreasury: (amount: number) => void;
  redeemTreasury: (amount: number) => void;
  raiseVcRound: (roundId: VcRoundId) => void;
  launchIpo: (ticker?: string) => void;
  setDividendPolicy: (policy: DividendPolicy) => void;
  buybackShares: (pct: number) => void;
  setTaxRegime: (regime: TaxRegimeId) => void;
  closeDialog: (dialog: "week" | "board" | "year" | "phase" | "recovery") => void;
};

function initialMail(company: Company): MailMessage {
  return {
    id: 1,
    day: 1,
    minute: START,
    sender: "Empresa OS",
    subject: `Bem-vindo à ${company.name}`,
    body: `Sua empresa está aberta em ${company.city}. Ajuste o produto, acompanhe as vendas e use o Finanças para entender o caixa. O primeiro fechamento mensal acontece ao fim do dia 30.`,
    kind: "info",
    read: false,
    eventId: null,
    category: null,
  };
}

const branchLevels = (state: GameData) => state.branches.map((branch) => branch.level);
const regionsFor = (state: GameData) => servedRegions(state.company!, state.branches);

function competitorsFor(state: GameData) {
  const company = state.company!;
  const config = economyFor(company.sector, company.realCompanyId);
  const competition = new Map(regionsFor(state).map((region) => [region.id, region.competition]));
  return (regionId: string, profile: "b2b" | "b2c") =>
    competitorFor(
      state.bots,
      regionId,
      profile,
      config.elasticity,
      competition.get(regionId) ?? 1,
      state.marketTactics.counterCampaigns,
      state.day,
    );
}

export function liveImpactFor(
  state: GameData & { liveMarket?: LiveMarketSnapshot | undefined },
): LiveMarketImpact | null {
  if (!state.company || !state.company.macro) return null;
  if (!state.liveMarket || state.liveMarket.status === "offline") return null;
  return computeLiveMarketImpact(state.liveMarket, state.company.sector);
}

/** Multiplicadores que a equipe, as campanhas, os efeitos temporários, o câmbio e as cotações reais aplicam à operação. */
export function operationMultipliers(
  state: GameData & { liveMarket?: LiveMarketSnapshot | undefined },
) {
  const company = state.company;
  if (!company) return { demandMultiplier: 1, costMultiplier: 1, qualityBonus: 0 };
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    branchLevels(state),
    state.day,
  );
  const mods = aggregateModifiers(state.modifiers, state.day);
  const live = liveImpactFor(state);
  return {
    demandMultiplier:
      staff.reach *
      (1 + (staff.productivity - 1) * 0.5) *
      mods.demand *
      (1 + campaignDemandBoost(state.campaigns, state.day)) *
      (live?.demandMultiplier ?? 1),
    costMultiplier:
      mods.cost * exchangeCostFactor(company.sector, state.macro) * (live?.costMultiplier ?? 1),
    qualityBonus: staff.qualityBonus,
  };
}

/** Capacidade efetiva do dia: sede e filiais × entrega da equipe × produtividade × efeitos. */
export function capacityNow(state: GameData): number {
  const company = state.company;
  if (!company) return 1;
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    branchLevels(state),
    state.day,
  );
  const mods = aggregateModifiers(state.modifiers, state.day);
  const hq = capacityFor(company.sector, state.product, company.realCompanyId);
  const branches = state.branches.reduce(
    (total, branch) => total + branchCapacity(company, branch, state.product),
    0,
  );
  return Math.max(
    1,
    Math.round((hq + branches) * staff.delivery * staff.productivity * mods.capacity),
  );
}

function syncCapacity(state: GameData): GameData {
  const capacity = Math.max(state.today.sales, capacityNow(state));
  return capacity === state.today.capacity
    ? state
    : { ...state, today: { ...state.today, capacity } };
}

/** Participação da empresa e posição no ranking da região-sede. */
export function marketPosition(state: GameData): {
  share: number;
  position: number;
  companies: number;
} {
  const company = state.company;
  if (!company) return { share: 0, position: 1, companies: 1 };
  const hq = headquartersRegion(company.city);
  const config = economyFor(company.sector, company.realCompanyId);
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    branchLevels(state),
    state.day,
  );
  const shares = marketShares({
    bots: state.bots,
    regionId: hq.id,
    elasticity: config.elasticity,
    b2bShare: config.b2bShare,
    regionCompetition: hq.competition,
    player: {
      b2b: profileAttraction("b2b", company, state.product, state.reputation, staff.qualityBonus),
      b2c: profileAttraction("b2c", company, state.product, state.reputation, staff.qualityBonus),
    },
    counterCampaigns: state.marketTactics.counterCampaigns,
    day: state.day,
  });
  const values = [shares.player, ...Object.values(shares.bots)];
  return {
    share: shares.player,
    position: values.filter((value) => value > shares.player).length + 1,
    companies: values.length,
  };
}

/** Receita anual estimada: média dos últimos 30 dias × 360. */
export function annualRevenueOf(state: GameData): number {
  const recent = state.history.slice(-30);
  return recent.length > 0
    ? (recent.reduce((total, item) => total + item.revenue, 0) / recent.length) * 360
    : 0;
}

/** A partida terminou: demissão pelo conselho ou falência. */
export function isOver(state: GameData): boolean {
  return state.board.dismissed || state.insolvency.level === "falencia";
}

/** Dias que ainda restam na recuperação judicial. */
export function recoveryDays(state: GameData): number {
  return recoveryDaysLeft(state.insolvency, state.day);
}

/** Relatório de falência da partida. */
export function autopsyOf(state: GameData): Autopsy {
  return autopsyReport({
    day: state.day,
    cash: state.cash,
    loans: state.loans,
    monthly: state.monthly,
    statement: state.lastStatement,
    cumulativeRevenue: state.cumulativeRevenue,
    reputation: state.reputation,
    morale: state.morale,
    branches: state.branches.length,
    negativeDays: state.insolvency.negativeDays,
    recoveries: state.insolvency.recoveries,
  });
}

/** Metas de longo prazo do objetivo escolhido. */
export function goalProgressOf(state: GameData): GoalProgress | null {
  const company = state.company;
  if (!company) return null;
  const position = marketPosition(state);
  const statement = state.lastStatement;
  return goalProgress({
    company,
    goalState: state.goalState,
    phase: state.phase,
    annualRevenue: annualRevenueOf(state),
    position: position.position,
    share: position.share,
    margin: statement && statement.revenue > 0 ? statement.netResult / statement.revenue : null,
  });
}

/** Fator tributário regional ponderado pela demanda (sede + filiais). */
export function regionTaxMultiplierFor(state: GameData): number {
  const demand: Record<string, number> = {};
  for (const [id, value] of Object.entries(state.today.byRegion)) demand[id] = value.demand;
  return taxFactor(regionsFor(state), demand);
}

function taxMultiplierFor(state: GameData): number {
  const regionFactor = regionTaxMultiplierFor(state);
  const company = state.company;
  if (!company) return regionFactor;
  const recent = state.history.slice(-10);
  const avgRevenue =
    recent.length > 0
      ? recent.reduce((sum, item) => sum + item.revenue, 0) / recent.length
      : state.today.revenue;
  const avgVariableCosts =
    recent.length > 0
      ? recent.reduce((sum, item) => sum + item.variableCosts, 0) / recent.length
      : state.today.variableCosts;
  const regimeFactor = taxRegimeMultiplier({
    company,
    activeRegime: state.taxRegime,
    monthlyRevenue: avgRevenue * DAYS_PER_MONTH,
    monthlyVariableCosts: avgVariableCosts * DAYS_PER_MONTH,
    monthlyPayroll: payrollFor(company, state.team, state.macro.index),
    regionTaxFactor: regionFactor,
  });
  return regionFactor * regimeFactor;
}

/** Caixa projetado para o fechamento do mês. */
export function projectedCash(state: GameData): number {
  const company = state.company;
  if (!company) return state.cash;
  return projectedMonthEnd({
    company,
    day: state.day,
    cash: state.cash,
    loans: state.loans,
    month: state.month,
    history: state.history,
    team: state.team,
    macro: state.macro,
    branchRent: branchRents(company, state.branches, state.macro.index),
    taxMultiplier: taxMultiplierFor(state),
  });
}

/** Projeção completa do DRE do mês em andamento, com aluguel de filiais e carga tributária efetiva. */
export function projectedDre(state: GameData): DrePeriod | null {
  const company = state.company;
  if (!company) return null;
  return buildCurrentMonthProjection({
    company,
    day: state.day,
    cash: state.cash,
    loans: state.loans,
    month: state.month,
    history: state.history,
    today: state.today,
    team: state.team,
    macro: state.macro,
    branchRent: branchRents(company, state.branches, state.macro.index),
    taxMultiplier: taxMultiplierFor(state),
  });
}

export function alertLevel(state: GameData): AlertLevel {
  if (!state.company) return "calmo";
  if (
    state.cash < 0 ||
    state.insolvency.level === "recuperacao" ||
    state.insolvency.level === "falencia" ||
    state.events.some(
      (event) => event.status === "pendente" && isCrisisEvent(eventById(event.eventId)),
    )
  )
    return "crise";
  if (projectedCash(state) < 0 || state.morale < 35) return "alerta";
  return "calmo";
}

function addTimeline(state: GameData, kind: TimelineKind, title: string, detail: string): GameData {
  const timeline = [
    ...state.timeline,
    { id: state.timelineId, day: state.day, kind, title, detail },
  ].slice(-200);
  return { ...state, timeline, timelineId: state.timelineId + 1 };
}

export function achievementContext(state: GameData): AchievementContext {
  const leaders = areaIds.filter((area) => hasPromotedLeader(state.team, area)).length;
  const economicEventsResolved = state.eventHistory.filter((record) =>
    isEconomicEventId(record.eventId),
  ).length;
  return {
    day: state.day,
    cash: state.cash,
    reputation: state.reputation,
    morale: state.morale,
    people: totalPeople(state.team),
    phase: state.phase,
    branches: state.branches.length,
    cumulativeRevenue: state.cumulativeRevenue,
    cumulativeUnits: state.cumulativeUnits + state.today.sales,
    loans: state.loans.length,
    capacityLevel: state.product.capacityLevel,
    profitableMonths: state.profitableMonths,
    marketPosition: marketPosition(state).position,
    hires: state.stats.hires,
    dismissals: state.stats.dismissals,
    campaigns: state.stats.campaigns,
    investments: state.stats.investments,
    crises: state.stats.crises,
    wasNegative: state.stats.wasNegative,
    recoveries: state.insolvency.recoveries,
    goalsReached: state.goalState.reached.length,
    talks: state.stats.talks,
    leaders,
    transfers: state.stats.transfers,
    marketActions: state.marketTactics.espionageCount + state.marketTactics.counterCount,
    acquisitions: state.marketTactics.acquisitions,
    economicEventsResolved,
    selic: state.macro.selic,
    exchange: state.macro.exchange,
  };
}

/** Metas de longo prazo: atualiza os contadores e registra as metas alcançadas. */
function updateGoals(
  state: GameData,
  input: {
    position: { share: number; position: number };
    annualRevenue: number;
    monthClose: MonthStatement | null;
    notices: NoticeDraft[];
  },
): GameData {
  const company = state.company!;
  const statement = state.lastStatement;
  const margin = statement && statement.revenue > 0 ? statement.netResult / statement.revenue : -1;
  const counters = stepGoalCounters(state.goalState.counters, {
    monthClosed: input.monthClose !== null,
    position: input.position.position,
    share: input.position.share,
    margin,
    annualRevenue: input.annualRevenue,
    thresholds: goalThresholds(company, state.goalState),
  });
  let goalState: GoalState = { ...state.goalState, counters };
  let next: GameData = { ...state, goalState };
  const progress = goalProgress({
    company,
    goalState,
    phase: state.phase,
    annualRevenue: input.annualRevenue,
    position: input.position.position,
    share: input.position.share,
    margin: statement ? margin : null,
  });
  const fresh = progress.targets.filter(
    (target) => target.reached && !goalState.reached.includes(target.id),
  );
  if (fresh.length === 0) return next;
  goalState = {
    ...goalState,
    reached: [...goalState.reached, ...fresh.map((target) => target.id)],
  };
  next = { ...next, goalState };
  for (const target of fresh) {
    next = addTimeline(next, "meta", `Meta alcançada: ${target.label}`, progress.title);
    input.notices.push({
      tone: "positive",
      title: "Meta alcançada",
      text: target.label,
      eventId: null,
    });
  }
  if (progress.targets.every((target) => goalState.reached.includes(target.id))) {
    next = addTimeline(
      next,
      "meta",
      `Objetivo concluído: ${progress.title}`,
      "Todas as metas de longo prazo foram alcançadas. A empresa segue em frente.",
    );
    input.notices.push({
      tone: "positive",
      title: `Objetivo concluído: ${progress.title}`,
      text: "A empresa segue em frente.",
      eventId: null,
    });
  }
  return next;
}

function checkAchievements(
  state: GameData,
  _notices: NoticeDraft[],
  unlockedOut?: string[],
): GameData {
  if (!state.company) return state;
  const unlocked = newlyUnlocked(state.achievements, achievementContext(state));
  if (unlocked.length === 0) return state;
  const achievementDays = { ...state.achievementDays };
  for (const achievement of unlocked) {
    achievementDays[achievement.id] = state.day;
    unlockedOut?.push(achievement.id);
  }
  let next: GameData = {
    ...state,
    achievements: [...state.achievements, ...unlocked.map((achievement) => achievement.id)],
    achievementDays,
  };
  for (const achievement of unlocked) {
    next = addTimeline(
      next,
      "conquista",
      `Conquista: ${achievement.name}`,
      achievement.description,
    );
  }
  return next;
}

function withUnlockedQueue(prev: GameState, next: GameData): Partial<GameState> {
  const freshIds: string[] = [];
  const checked = checkAchievements(next, [], freshIds);
  if (freshIds.length === 0) return checked;
  const queue = [...prev.achievementQueue];
  for (const id of freshIds) {
    if (!queue.includes(id)) queue.push(id);
  }
  return { ...checked, achievementQueue: queue };
}

function simulateTo(state: GameData, target: number, liveMarket?: LiveMarketSnapshot): GameData {
  const company = state.company;
  if (!company) return { ...state, minute: target };
  const mult = operationMultipliers({ ...state, liveMarket });
  const config = economyFor(company.sector, company.realCompanyId);
  const regions = regionsFor(state);
  const competitors = competitorsFor(state);
  let next = state;
  let minute = state.minute;
  while (minute < target) {
    const periodStart = Math.floor(minute / 60) * 60;
    const boundary = periodStart + 60;
    if (boundary > target) break;
    const today = next.today;
    const result = simulatePeriod({
      company,
      product: next.product,
      reputation: next.reputation,
      day: next.day,
      fromMinute: periodStart,
      toMinute: boundary,
      remainingCapacity: today.capacity - today.sales,
      ...mult,
      regions,
      competitors,
    });
    const hadUnmet = today.unmet >= 1;
    const firstSale = today.sales === 0 && result.sales > 0;
    const byRegion = { ...today.byRegion };
    for (const [id, value] of Object.entries(result.byRegion)) {
      const current = byRegion[id] ?? { demand: 0, sales: 0, unmet: 0 };
      byRegion[id] = {
        demand: current.demand + value.demand,
        sales: current.sales + value.sales,
        unmet: current.unmet + value.unmet,
      };
    }
    let updated: GameData = {
      ...next,
      minute: boundary,
      cash: next.cash + result.revenue - result.variableCosts,
      today: {
        ...today,
        sales: today.sales + result.sales,
        revenue: today.revenue + result.revenue,
        variableCosts: today.variableCosts + result.variableCosts,
        demand: today.demand + result.demand,
        marketDemand: today.marketDemand + result.marketDemand,
        unmet: today.unmet + result.unmet,
        b2bSales: today.b2bSales + result.b2b.sales,
        b2cSales: today.b2cSales + result.b2c.sales,
        b2bDemand: today.b2bDemand + result.b2b.demand,
        b2cDemand: today.b2cDemand + result.b2c.demand,
        byRegion,
      },
      month: {
        revenue: next.month.revenue + result.revenue,
        variableCosts: next.month.variableCosts + result.variableCosts,
      },
    };
    if (result.sales > 0)
      updated = pushLog(
        updated,
        "sale",
        `Venda: ${result.sales} ${config.unit} (+${money(result.revenue)})`,
        result.minute,
      );
    if (result.unmet >= 1 && !hadUnmet) {
      updated = pushLog(
        updated,
        "warning",
        `Demanda reprimida: ${Math.round(result.unmet)} ${config.unit} sem capacidade`,
        result.minute,
      );
      const lastWarning = next.emails.find((mail) => mail.subject === "Capacidade no limite");
      if (!lastWarning || next.day - lastWarning.day >= 5)
        updated = pushMail(
          updated,
          {
            sender: "Operações",
            subject: "Capacidade no limite",
            body: `Há demanda reprimida de ${Math.round(result.unmet)} ${config.unit}. Amplie a capacidade no Produto, contrate em Operações ou revise preço e fornecedor para equilibrar a operação.`,
          },
          { kind: "warning" },
        );
    }
    if (firstSale && next.history.length === 0)
      updated = pushMail(
        updated,
        {
          sender: "Comercial",
          subject: "Primeira venda da empresa",
          body: `A primeira venda foi registrada: ${result.sales} ${config.unit}, com receita de ${money(result.revenue)}. O log ao vivo acompanha as próximas movimentações.`,
        },
        { kind: "info" },
      );
    next = updated;
    minute = boundary;
  }
  return { ...next, minute: target };
}

function deliver(
  state: GameData,
  liveMarket?: LiveMarketSnapshot,
): { state: GameData; crisis: boolean } {
  const result = deliverDue(state, liveImpactFor({ ...state, liveMarket }));
  return {
    state: result.state,
    crisis: result.delivered.some((instance) => isCrisisEvent(eventById(instance.eventId))),
  };
}

/** Fim do expediente: reputação, moral, saídas, encerramento de campanhas e efeitos, e os bots. */
function endOfDay(state: GameData, result: DayResult, notices: NoticeDraft[]): GameData {
  const company = state.company!;
  const rules = rulesFor(company.difficulty);
  const real = realCompanyById(company.realCompanyId);
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    branchLevels(state),
    state.day,
  );
  const quality = qualityFor(state.product) + staff.qualityBonus;
  const utilization = state.today.capacity > 0 ? result.demand / state.today.capacity : 0;
  const reputation = stepReputation({
    reputation: state.reputation,
    target: reputationTarget({
      quality,
      service: staff.service,
      brandBase: real ? real.reputation * 0.5 : 0,
    }),
    gain: campaignReputationToday(state.campaigns, state.day),
    drift: 0.035,
    decay: rules.reputationDecay,
  });
  const moraleStep = stepPeopleMorale({
    team: state.team,
    morale: state.morale + campaignMoraleToday(state.campaigns, state.day),
    reputation,
    utilization,
    day: state.day,
    rng: state.rng,
  });
  const turnover = stepTurnover({
    team: moraleStep.team,
    morale: moraleStep.morale,
    multiplier: rules.turnover,
    rng: moraleStep.rng,
    day: state.day,
  });
  let next: GameData = {
    ...state,
    reputation,
    morale: clamp(moraleStep.morale - (turnover.left ? 2 : 0), 0, 100),
    team: turnover.team,
    rng: turnover.rng,
  };
  if (turnover.left) {
    const area = areaById(turnover.left).name;
    const people = Math.round(state.team.unit);
    if (turnover.person) {
      next = pushLog(next, "warning", `${turnover.person.name} pediu demissão de ${area}`);
      next = pushMail(
        next,
        {
          sender: "RH",
          subject: `${turnover.person.name} pediu demissão de ${area}`,
          body: `${turnover.person.name} pediu demissão do setor de ${area}. Moral baixa aumenta o risco de novas saídas na equipe.`,
        },
        { kind: "warning" },
      );
      next = addTimeline(
        next,
        "equipe",
        `${turnover.person.name} pediu demissão`,
        `Deixou o setor de ${area} com moral em ${Math.round(turnover.person.morale)}.`,
      );
    } else {
      next = pushLog(
        next,
        "warning",
        `Saída em ${area}: ${people === 1 ? "pedido de demissão" : `${people} pessoas`}`,
      );
      next = pushMail(
        next,
        {
          sender: "RH",
          subject: `Saída em ${area}`,
          body:
            people === 1
              ? "Uma pessoa da equipe pediu demissão. Moral baixa aumenta o risco de novas saídas."
              : `${people} pessoas de ${area} saíram. Moral baixa aumenta o risco de novas saídas.`,
        },
        { kind: "warning" },
      );
    }
  }
  const day = state.day;
  const recentDrama = next.emails.some(
    (mail) =>
      day - mail.day < 10 &&
      (mail.sender === "Corredor do escritório" ||
        mail.subject === "Papo rápido sobre pacote e reconhecimento" ||
        mail.subject === "Pequeno incidente (já quase resolvido)"),
  );
  if (!recentDrama) {
    const drama = stepTeamDrama({
      team: next.team,
      rivalNames: next.bots.filter((bot) => bot.active).map((bot) => bot.name),
      day,
      rng: next.rng,
    });
    if (drama) {
      next = {
        ...next,
        reputation: clamp(next.reputation + drama.reputationDelta, 0, 100),
      };
      next = pushMail(
        next,
        { sender: drama.sender, subject: drama.subject, body: drama.body },
        { kind: drama.kind === "estagiario" ? "warning" : "info", category: "equipe" },
      );
      next = pushLog(next, drama.kind === "estagiario" ? "warning" : "info", drama.logText);
      notices.push({
        tone: drama.kind === "estagiario" ? "warning" : "info",
        title: drama.subject,
        text: drama.sender,
        eventId: null,
      });
    }
  }

  next = {
    ...next,
    campaigns: next.campaigns.filter((campaign) => campaign.endsDay > day + 1),
    modifiers: next.modifiers.filter((modifier) => modifier.untilDay > day + 1),
    marketTactics: {
      ...next.marketTactics,
      intel: next.marketTactics.intel.filter((item) => item.expiresDay > day),
      counterCampaigns: next.marketTactics.counterCampaigns.filter((item) => item.untilDay > day),
    },
  };

  const hq = headquartersRegion(company.city);
  const config = economyFor(company.sector, company.realCompanyId);
  const botStep = stepBots({
    bots: next.bots,
    day,
    hqRegionId: hq.id,
    playerRegions: regionsFor(state).map((region) => region.id),
    regionIds: regions.map((region) => region.id),
    player: {
      price: state.product.price / config.referencePrice,
      quality: qualityFor(state.product),
      reputation,
    },
    rng: next.rng,
  });
  next = { ...next, bots: botStep.bots, rng: botStep.rng };
  for (const news of botStep.news) {
    next = pushMail(
      next,
      { sender: "Mercado", subject: news.title, body: news.body },
      { kind: "info", category: "noticia" },
    );
    next = addTimeline(next, "bot", news.title, news.body);
    notices.push({
      tone: news.kind === "implosao" ? "positive" : news.kind === "preco" ? "warning" : "info",
      title: news.title,
      text: "Notícia do mercado",
      eventId: null,
    });
    if (news.kind === "preco")
      next = {
        ...next,
        scheduled: [
          ...next.scheduled,
          {
            id: next.scheduledId,
            dueDay: day + 1,
            chance: 1,
            effects: [],
            followUp: "noticia-concorrente",
            origin: news.botId,
          },
        ],
        scheduledId: next.scheduledId + 1,
      };
  }
  return next;
}

function completeDay(state: GameData, liveMarket?: LiveMarketSnapshot): Step {
  const company = state.company;
  const notices: NoticeDraft[] = [];
  const unlockedAchievements: string[] = [];
  if (!company) return { state, notices };
  const day = state.day;
  const revenue = state.today.revenue;
  const operating = revenue - state.today.variableCosts;
  let next: GameData = {
    ...state,
    cumulativeRevenue: state.cumulativeRevenue + revenue,
    cumulativeUnits: state.cumulativeUnits + state.today.sales,
    quarterRevenue: state.quarterRevenue + revenue,
    quarterProfit: state.quarterProfit + operating,
  };
  let monthClose: MonthStatement | null = null;
  if (day % DAYS_PER_MONTH === 0) {
    const closing = closeMonth({
      company,
      day,
      cash: next.cash,
      loans: next.loans,
      totals: next.month,
      team: next.team,
      macro: next.macro,
      branchRent: branchRents(company, next.branches, next.macro.index),
      taxMultiplier: taxMultiplierFor(next),
    });
    const treasuryYield = monthlyTreasuryYield(next.capital.treasuryBalance, next.macro.selic);
    const dividendPayout = computeMonthlyDividend({
      ipo: next.capital.ipo,
      netResult: closing.statement.netResult,
      cashAvailable: closing.cashAfter + treasuryYield,
    });
    const cashAfterCapital = closing.cashAfter + treasuryYield - dividendPayout;
    const nextCapital = {
      ...next.capital,
      treasuryYieldTotal: next.capital.treasuryYieldTotal + treasuryYield,
      lastTreasuryYield: treasuryYield,
      ipo: next.capital.ipo
        ? {
            ...next.capital.ipo,
            totalDividendsPaid: next.capital.ipo.totalDividendsPaid + dividendPayout,
          }
        : null,
    };
    const finalStatement =
      treasuryYield > 0 || dividendPayout > 0
        ? { ...closing.statement, cashAfter: cashAfterCapital }
        : closing.statement;
    monthClose = finalStatement;
    next = {
      ...next,
      cash: cashAfterCapital,
      loans: closing.loans,
      macro: closing.macro,
      capital: nextCapital,
      reputation: dividendPayout > 0 ? Math.min(100, next.reputation + 1) : next.reputation,
      lastStatement: finalStatement,
      statements: [
        ...next.statements.filter((item) => item.month !== finalStatement.month),
        finalStatement,
      ].slice(-36),
      month: { revenue: 0, variableCosts: 0 },
      monthly: [
        ...next.monthly,
        {
          month: finalStatement.month,
          revenue: finalStatement.revenue,
          result: finalStatement.netResult,
        },
      ].slice(-36),
      profitableMonths: finalStatement.netResult > 0 ? next.profitableMonths + 1 : 0,
    };
    if (treasuryYield > 0) {
      next = pushLog(
        next,
        "finance",
        `Tesouraria Selic rendeu +${money(treasuryYield)} no fechamento`,
        END,
      );
    }
    if (dividendPayout > 0 && next.capital.ipo) {
      next = pushLog(
        next,
        "finance",
        `Dividendos distribuídos (${next.capital.ipo.ticker}): −${money(dividendPayout)}`,
        END,
      );
    }
    next = pushLog(
      next,
      "finance",
      `Fechamento mensal: resultado ${money(finalStatement.netResult)}`,
      END,
    );
    next = pushMail(
      next,
      {
        sender: "Finanças",
        subject: `DRE do mês ${finalStatement.month} disponível`,
        body: `Receita de ${money(finalStatement.revenue)}, resultado líquido de ${money(finalStatement.netResult)} e caixa final de ${money(finalStatement.cashAfter)}.${treasuryYield > 0 ? ` A tesouraria rendeu +${money(treasuryYield)}.` : ""}${dividendPayout > 0 ? ` Dividendos distribuídos aos acionistas: ${money(dividendPayout)}.` : ""} Abra o Finanças para ver o demonstrativo completo.`,
      },
      { kind: "finance" },
    );
  }
  const result: DayResult = {
    day,
    sales: next.today.sales,
    revenue,
    variableCosts: next.today.variableCosts,
    operatingResult: operating,
    demand: next.today.demand,
    unmet: next.today.unmet,
    cashAfter: next.cash,
    monthClose,
    byRegion: next.today.byRegion,
  };
  next = endOfDay(
    {
      ...next,
      minute: END,
      speed: 0,
      summary: true,
      lastDay: result,
      history: [...next.history, result].slice(-45),
    },
    result,
    notices,
  );

  let phaseCutscene: PhaseId | undefined;
  const annualRevenue = annualRevenueOf(next);
  const earned = phaseFor({
    cumulativeRevenue: next.cumulativeRevenue,
    people: totalPeople(next.team),
    profitableMonths: next.profitableMonths,
    annualRevenue,
  });
  if (phaseRank(earned) > phaseRank(next.phase)) {
    const info = phaseInfo(earned);
    next = { ...next, phase: earned };
    next = addTimeline(next, "fase", `Nova fase: ${info.name}`, info.unlocks);
    next = pushMail(
      next,
      {
        sender: "Diretoria",
        subject: `Sua empresa agora é ${info.name}`,
        body: `A ${company.name} alcançou a fase ${info.name}. Isso libera: ${info.unlocks.toLowerCase()}.`,
      },
      { kind: "info" },
    );
    notices.push({
      tone: "positive",
      title: `Nova fase: ${info.name}`,
      text: info.unlocks,
      eventId: null,
    });
    phaseCutscene = earned;
  }

  const position = marketPosition(next);
  let weekReport: WeekReport | undefined;
  if (day % 7 === 0) {
    weekReport = weeklyReport({
      day,
      history: next.history,
      cash: next.cash,
      share: position.share,
      previousShare: next.lastWeekShare,
      pending: pendingDecisions(next).length,
    });
    next = { ...next, lastWeekShare: position.share };
    next = pushMail(
      next,
      {
        sender: "Relatórios",
        subject: `Relatório da semana ${weekReport.week}`,
        body: `Receita de ${money(weekReport.revenue)}, resultado de ${money(weekReport.result)} e caixa de ${money(weekReport.cash)}. ${weekReport.highlights.join(" · ")}.`,
      },
      { kind: "finance" },
    );
  }

  let boardMeeting: BoardVerdict | undefined;
  if (day % 90 === 0) {
    const quarter = quarterNumberFor(day);
    const branchRent = branchRents(company, next.branches, next.macro.index);
    const prevRecord = next.board.history[next.board.history.length - 1] ?? null;
    const ebitdaEval = computeQuarterEbitda({
      day,
      quarterProfit: next.quarterProfit,
      quarterRevenue: next.quarterRevenue,
      statements: next.statements,
      company,
      team: next.team,
      macro: next.macro,
      branchRent,
      isQuarterClosingDay: true,
    });
    const ebitdaTarget = ebitdaTargetFor({
      company,
      product: next.product,
      reputation: next.reputation,
      day,
      team: next.team,
      macro: next.macro,
      branchRent,
      previousRecord: prevRecord,
      quarterRevenue: next.quarterRevenue,
    });
    const satisfactionEval = computeCustomerSatisfaction({
      reputation: next.reputation,
      product: next.product,
      qualityBonus: operationMultipliers(next).qualityBonus,
      recentHistory: next.history,
      today: next.today,
    });
    const satisfactionTarget = satisfactionTargetFor(next.phase, company.difficulty);

    boardMeeting = boardReview({
      quarter,
      day,
      quarterRevenue: next.quarterRevenue,
      previousQuarterRevenue: next.previousQuarterRevenue,
      quarterProfit: next.quarterProfit,
      reputation: next.reputation,
      cash: next.cash,
      ebitdaActual: ebitdaEval.actual,
      ebitdaTarget,
      satisfactionActual: satisfactionEval.score,
      satisfactionTarget,
    });
    const settlement = settleBoardQuarter({
      quarter,
      day,
      ebitdaActual: ebitdaEval.actual,
      ebitdaTarget,
      satisfactionActual: satisfactionEval.score,
      satisfactionTarget,
      quarterRevenue: next.quarterRevenue,
      outcome: boardMeeting.outcome,
    });
    const warnings =
      boardMeeting.outcome === "advertencia"
        ? next.board.warnings + 1
        : boardMeeting.outcome === "aprovado"
          ? 0
          : next.board.warnings;
    next = {
      ...next,
      cash: next.cash + settlement.netCashAdjustment,
      morale: clamp(next.morale + settlement.moraleDelta, 0, 100),
      reputation: clamp(next.reputation + settlement.reputationDelta, 0, 100),
      previousQuarterRevenue: next.quarterRevenue,
      quarterRevenue: 0,
      quarterProfit: 0,
      board: {
        warnings,
        dismissed: next.board.dismissed || (company.difficulty === "Hardcore" && warnings >= 2),
        lastMeetingDay: day,
        lastOutcome: boardMeeting.outcome,
        history: [...next.board.history, settlement.record].slice(-16),
      },
    };
    const cashSummary =
      settlement.netCashAdjustment > 0
        ? `Bônus líquido +${money(settlement.netCashAdjustment)}`
        : settlement.netCashAdjustment < 0
          ? `Penalidade líquida −${money(Math.abs(settlement.netCashAdjustment))}`
          : "Sem impacto líquido no caixa";
    next = addTimeline(
      next,
      "conselho",
      `Conselho T${quarter}: ${boardMeeting.outcome}`,
      `${cashSummary} · EBITDA ${money(ebitdaEval.actual)} (meta ${money(ebitdaTarget)}) · CSAT ${satisfactionEval.score}/${satisfactionTarget}.`,
    );
    next = pushLog(
      next,
      settlement.netCashAdjustment < 0 ? "warning" : "finance",
      `Conselho T${quarter}: ${cashSummary} (EBITDA ${settlement.ebitdaMet ? "OK" : "abaixo"} · CSAT ${settlement.satisfactionMet ? "OK" : "abaixo"})`,
    );
    next = pushMail(
      next,
      {
        sender: "Conselho",
        subject: `Ata do Conselho · Trimestre T${quarter}`,
        body: `${boardMeeting.message} Metas atendidas: ${boardMeeting.met} de ${boardMeeting.goals.length}. ${cashSummary} (bônus ${money(settlement.totalBonus)} · penalidades ${money(settlement.totalPenalty)}).`,
      },
      { kind: settlement.netCashAdjustment < 0 ? "warning" : "finance" },
    );
  }

  let yearReview: YearReview | undefined;
  if (day % 360 === 0) {
    yearReview = yearReviewOf(next, position);
    next = { ...next, previousYearRevenue: yearReview.revenue };
    next = addTimeline(
      next,
      "marco",
      `Fim do ano ${yearReview.year}`,
      `Receita de ${money(yearReview.revenue)} e resultado de ${money(yearReview.profit)}.`,
    );
  }

  next = updateGoals(next, { position, annualRevenue, monthClose, notices });
  const valuation = companyValuation({
    company,
    history: next.history,
    today: next.today,
    loans: next.loans,
    reputation: next.reputation,
  });
  next = {
    ...next,
    valuationHistory: [...next.valuationHistory, { day, value: valuation }].slice(-90),
  };
  if (next.capital.ipo) {
    const stockStep = stepPublicStock({
      ipo: next.capital.ipo,
      day,
      valuation,
      treasuryBalance: next.capital.treasuryBalance,
      reputation: next.reputation,
      ibovespaChangePct: liveMarket?.ibovChangePct ?? 0,
      rng: next.rng,
    });
    next = {
      ...next,
      capital: { ...next.capital, ipo: stockStep.ipo },
      rng: stockStep.rng,
    };
  }
  if (next.cash < 0 && !next.stats.wasNegative)
    next = { ...next, stats: { ...next.stats, wasNegative: true } };

  const insolvency = stepInsolvency({
    state: next.insolvency,
    day,
    cash: next.cash,
    projected: projectedCash(next),
  });
  next = { ...next, insolvency: insolvency.state };
  let recoveryDialog = false;
  if (insolvency.event === "recuperacao") {
    recoveryDialog = true;
    next = addTimeline(
      next,
      "recuperacao",
      "Recuperação judicial",
      `O caixa ficou negativo por ${RED_DAYS} dias. Prazo de ${RECOVERY_DAYS} dias para voltar ao azul.`,
    );
    next = pushMail(
      next,
      {
        sender: "Justiça",
        subject: "Recuperação judicial deferida",
        body: `O caixa da ${company.name} ficou negativo por ${RED_DAYS} dias seguidos. A recuperação judicial foi deferida: a empresa tem ${RECOVERY_DAYS} dias para voltar ao azul. Novo crédito fica bloqueado; renegocie as dívidas, feche filiais e reduza custos.`,
      },
      { kind: "warning" },
    );
    notices.push({
      tone: "danger",
      title: "Recuperação judicial",
      text: `${RECOVERY_DAYS} dias para voltar ao azul.`,
      eventId: null,
    });
  } else if (insolvency.event === "recuperada") {
    next = addTimeline(
      next,
      "recuperacao",
      "Recuperação judicial encerrada",
      "O caixa voltou ao azul dentro do prazo.",
    );
    next = pushMail(
      next,
      {
        sender: "Justiça",
        subject: "Recuperação judicial encerrada",
        body: "O caixa voltou ao azul dentro do prazo e a recuperação foi encerrada. O crédito está liberado de novo.",
      },
      { kind: "info" },
    );
    notices.push({
      tone: "positive",
      title: "Recuperação encerrada",
      text: "O caixa voltou ao azul.",
      eventId: null,
    });
  } else if (insolvency.event === "falencia") {
    next = { ...next, stats: { ...next.stats, bankruptcies: next.stats.bankruptcies + 1 } };
    next = addTimeline(
      next,
      "falencia",
      "Falência decretada",
      company.permanentFailure ? "A partida terminou." : "A empresa pode ser reorganizada.",
    );
    next = pushMail(
      next,
      {
        sender: "Justiça",
        subject: "Falência decretada",
        body: `O prazo da recuperação judicial terminou com o caixa ainda negativo. A falência da ${company.name} foi decretada.`,
      },
      { kind: "warning" },
    );
    notices.push({
      tone: "danger",
      title: "Falência decretada",
      text: "O prazo da recuperação terminou.",
      eventId: null,
    });
  }
  next = checkAchievements(next, notices, unlockedAchievements);

  const month = monthIndexOf(day);
  if ((next.cash < 0 || projectedCash(next) < 0) && next.alertMonth !== month) {
    next = { ...next, alertMonth: month };
    next =
      next.cash < 0
        ? pushMail(
            next,
            {
              sender: "CFO",
              subject: "Caixa negativo",
              body: "O caixa ficou negativo depois do fechamento. Revise custos, tome crédito ou ajuste a operação: o alerta vermelho fica ligado até o caixa voltar ao azul.",
            },
            { kind: "warning" },
          )
        : pushMail(
            next,
            {
              sender: "CFO",
              subject: "Alerta amarelo: caixa projetado negativo",
              body: "Pelas contas de hoje, o caixa não fecha o mês no azul. Aumente vendas, corte custos ou antecipe crédito.",
            },
            { kind: "warning" },
          );
  }
  return {
    state: next,
    notices,
    unlockedAchievements,
    weekReport,
    boardMeeting,
    yearReview,
    phaseCutscene,
    recoveryDialog,
  };
}

function yearReviewOf(
  state: GameData,
  position: { position: number; companies: number },
): YearReview {
  return yearReview({
    day: state.day,
    months: state.monthly,
    position: position.position,
    companies: position.companies,
    previousYearRevenue: state.previousYearRevenue,
  });
}

function advanceState(
  state: GameData,
  ms: number,
  speed: Speed,
  liveMarket?: LiveMarketSnapshot,
): Step {
  if (!state.company || state.summary || speed === 0) return { state, notices: [] };
  let target = tick(state.minute, ms, speed);
  const arrivals = state.events
    .filter((event) => event.status === "agendado" && event.minute > state.minute)
    .map((event) => event.minute);
  if (arrivals.length > 0) target = Math.min(target, Math.min(...arrivals));
  const delivery = deliver(simulateTo(state, target, liveMarket), liveMarket);
  if (target >= END) return completeDay(delivery.state, liveMarket);
  if (delivery.crisis && state.company.autoPause)
    return { state: { ...delivery.state, speed: 0 }, notices: [] };
  return { state: delivery.state, notices: [] };
}

function startDayState(state: GameData, liveMarket?: LiveMarketSnapshot): Step {
  const company = state.company;
  if (!company) return { state, notices: [] };
  const day = state.day + 1;
  const next = startDay({ ...state, day, minute: START }, liveImpactFor({ ...state, liveMarket }));
  return {
    state: pushLog(
      {
        ...next,
        day,
        minute: START,
        summary: false,
        speed: 1,
        today: emptyToday(company, next.product, capacityNow(next)),
      },
      "info",
      "Novo expediente iniciado",
      START,
    ),
    notices: [],
  };
}

/** Notificações flutuantes para eventos recém-entregues, alertas de caixa e avisos do dia. */
function noticesFor(
  prev: GameState,
  next: GameData,
  drafts: NoticeDraft[],
): Pick<GameState, "notices" | "noticeId"> {
  const before = new Set(
    prev.events.filter((event) => event.status === "pendente").map((event) => event.id),
  );
  let notices = prev.notices;
  let noticeId = prev.noticeId;
  const push = (draft: NoticeDraft) => {
    notices = [{ id: noticeId, day: next.day, minute: next.minute, ...draft }, ...notices].slice(
      0,
      4,
    );
    noticeId += 1;
  };
  for (const instance of next.events) {
    if (instance.status !== "pendente" || before.has(instance.id)) continue;
    const event = eventById(instance.eventId);
    if (!event) continue;
    const tone: Notice["tone"] = isCrisisEvent(event)
      ? "danger"
      : event.category === "proposta"
        ? "positive"
        : event.category === "equipe"
          ? "warning"
          : "info";
    push({
      tone,
      title: event.title,
      text: `${event.sender} · decisão pendente`,
      eventId: instance.id,
    });
  }
  if (next.alertMonth !== prev.alertMonth && next.company) {
    const red = next.cash < 0;
    push({
      tone: red ? "danger" : "warning",
      title: red ? "Caixa negativo" : "Alerta amarelo",
      text: red
        ? "O CFO pede atenção imediata."
        : "O caixa projetado para o fechamento está negativo.",
      eventId: null,
    });
  }
  for (const draft of drafts) push(draft);
  return { notices, noticeId };
}

function buildDailyMoment(
  state: GameData,
  prevMinute: number,
  nextMinute: number,
  nextId: number,
): OfficeMoment | null {
  if (!state.company || state.day < 2 || nextMinute >= END) return null;
  const seed = (state.seed ^ Math.imul(state.day, 2654435761) ^ 0x2f6e2b1) >>> 0 || 1;
  const roll1 = rngNext(seed);
  if (roll1.value > 0.65) return null;
  const spawnMinute = 560 + Math.floor(rngNext(roll1.state).value * 320);
  if (prevMinute >= spawnMinute || nextMinute < spawnMinute) return null;

  const dailyRev = Math.max(1_500, Math.round(monthlyRevenue(state) / 30));
  const kindIndex = (state.day + state.seed) % 4;
  if (kindIndex === 0) {
    const bonus = Math.max(800, Math.round(dailyRev * 0.25));
    return {
      id: nextId,
      kind: "cafezinho",
      title: "Cafezinho B2B no corredor",
      detail: "Cliente pediu proposta expressa para fechar ainda hoje.",
      rewardHint: `+${money(bonus)} · +1 rep`,
      area: "comercial",
      expiresMinute: Math.min(END - 10, spawnMinute + 95),
      cashDelta: bonus,
      reputationDelta: 1,
      moraleDelta: 0,
    };
  }
  if (kindIndex === 1) {
    return {
      id: nextId,
      kind: "incidente",
      title: "Ajuste rápido na operação",
      detail: "Fila começou a subir; destrave a prioridade sem pausar o dia.",
      rewardHint: "+1 rep · +2 moral",
      area: "operacoes",
      expiresMinute: Math.min(END - 10, spawnMinute + 95),
      cashDelta: 0,
      reputationDelta: 1,
      moraleDelta: 2,
    };
  }
  if (kindIndex === 2) {
    const bonus = Math.max(1_200, Math.round(dailyRev * 0.35));
    return {
      id: nextId,
      kind: "vip",
      title: "Ligação de conta VIP",
      detail: "Pedido adicional de última hora aguardando seu OK direto.",
      rewardHint: `+${money(bonus)}`,
      area: "atendimento",
      expiresMinute: Math.min(END - 10, spawnMinute + 95),
      cashDelta: bonus,
      reputationDelta: 0,
      moraleDelta: 1,
    };
  }
  return {
    id: nextId,
    kind: "clima",
    title: "Papo de 2 min na copa",
    detail: "A equipe está reunida no café — passe lá para reconhecer a entrega.",
    rewardHint: "+3 moral",
    area: "dev",
    expiresMinute: Math.min(END - 10, spawnMinute + 95),
    cashDelta: 0,
    reputationDelta: 0,
    moraleDelta: 3,
  };
}

function applyStep(prev: GameState, step: Step): Partial<GameState> {
  const nextMinute = step.state.minute;
  const resetMoments = step.state.summary || step.state.day !== prev.day;
  let moments = resetMoments ? [] : prev.moments.filter((item) => item.expiresMinute >= nextMinute);
  let momentId = prev.momentId;
  if (!resetMoments && nextMinute > prev.minute && moments.length === 0) {
    const spawned = buildDailyMoment(step.state, prev.minute, nextMinute, momentId);
    if (spawned) {
      moments = [spawned];
      momentId += 1;
      playSound("moment");
    }
  }
  const achievementQueue = [...prev.achievementQueue];
  for (const id of step.unlockedAchievements ?? []) {
    if (!achievementQueue.includes(id)) achievementQueue.push(id);
  }
  return {
    ...step.state,
    ...noticesFor(prev, step.state, step.notices),
    achievementQueue,
    moments,
    momentId,
    weekReport: step.weekReport ?? null,
    boardMeeting: step.boardMeeting ?? null,
    yearReview: step.yearReview ?? null,
    phaseCutscene: step.phaseCutscene ?? null,
    recoveryDialog: step.recoveryDialog ?? false,
  };
}

export const useGame = create<GameState>((set) => ({
  company: null,
  day: 1,
  minute: START,
  speed: 0,
  cash: 50000,
  summary: false,
  product: createProduct("tech"),
  reputation: 50,
  morale: 80,
  equity: 100,
  loans: [],
  today: emptyToday({ ...defaultCompany }, createProduct("tech")),
  month: { revenue: 0, variableCosts: 0 },
  history: [],
  lastDay: null,
  lastStatement: null,
  statements: [],
  logs: [],
  logId: 1,
  emails: [],
  mailId: 1,
  rng: 0,
  team: defaultTeam(null),
  macro: defaultMacro,
  modifiers: [],
  modifierId: 1,
  campaigns: [],
  scheduled: [],
  scheduledId: 1,
  events: [],
  eventId: 1,
  eventHistory: [],
  eventGap: 3,
  lastEventDay: 0,
  alertMonth: 0,
  bots: [],
  branches: [],
  branchId: 1,
  phase: "garagem",
  cumulativeRevenue: 0,
  cumulativeUnits: 0,
  profitableMonths: 0,
  monthly: [],
  quarterRevenue: 0,
  quarterProfit: 0,
  previousQuarterRevenue: 0,
  previousYearRevenue: 0,
  lastWeekShare: 0,
  timeline: [],
  timelineId: 1,
  achievements: [],
  achievementDays: {},
  stats: {
    hires: 0,
    dismissals: 0,
    campaigns: 0,
    investments: 0,
    crises: 0,
    wasNegative: false,
    bankruptcies: 0,
    talks: 0,
    promotions: 0,
    transfers: 0,
  },
  board: { warnings: 0, dismissed: false, lastMeetingDay: null, lastOutcome: null, history: [] },
  valuationHistory: [],
  insolvency: emptyInsolvency(),
  goalState: emptyGoalState(0),
  seed: 4821,
  marketTactics: emptyMarketTactics(),
  capital: emptyCapitalState(),
  taxRegime: "simples",
  notices: [],
  noticeId: 1,
  moments: [],
  momentId: 1,
  liveMarket: FALLBACK_LIVE_MARKET,
  liveMarketLoading: false,
  achievementQueue: [],
  weekReport: null,
  boardMeeting: null,
  yearReview: null,
  phaseCutscene: null,
  recoveryDialog: false,
  start: (company, customSeed) => {
    const real = realCompanyById(company.realCompanyId);
    const product = createProduct(company.sector, company.realCompanyId);
    const source = funding[company.funding] ?? funding[0]!;
    const loans = initialLoans(company);
    const seed = normalizeChallengeSeed(customSeed ?? Date.now());
    const created = createBots(
      company.sector,
      company.difficulty,
      headquartersRegion(company.city).id,
      rngSeed(seed),
    );
    const team = defaultTeam(company, created.rng);
    const phase = real
      ? phaseFor({
          cumulativeRevenue: 0,
          people: totalPeople(team),
          profitableMonths: 0,
          annualRevenue: real.annualRevenue,
        })
      : "garagem";
    set((prev) => ({
      company,
      day: 1,
      minute: START,
      speed: 1,
      cash: real?.startingCash ?? source.amount,
      summary: false,
      product,
      reputation: real?.reputation ?? 50,
      morale: 80,
      equity: fundingEquity(company),
      loans,
      today: emptyToday(company, product),
      month: { revenue: 0, variableCosts: 0 },
      history: [],
      lastDay: null,
      lastStatement: null,
      statements: [],
      logs: [
        {
          id: 1,
          day: 1,
          minute: START,
          kind: "info" as const,
          text: `Expediente iniciado em ${company.city}`,
        },
      ],
      logId: 2,
      emails: [initialMail(company)],
      mailId: 2,
      rng: created.rng,
      team,
      macro: company.macro ? blendMacroWithLiveMarket(defaultMacro, prev.liveMarket) : defaultMacro,
      modifiers: [],
      modifierId: 1,
      campaigns: [],
      scheduled: [],
      scheduledId: 1,
      events: [],
      eventId: 1,
      eventHistory: [],
      eventGap: 3,
      lastEventDay: 0,
      alertMonth: 0,
      bots: created.bots,
      branches: [],
      branchId: 1,
      phase,
      cumulativeRevenue: 0,
      cumulativeUnits: 0,
      profitableMonths: 0,
      monthly: [],
      quarterRevenue: 0,
      quarterProfit: 0,
      previousQuarterRevenue: 0,
      previousYearRevenue: 0,
      lastWeekShare: 0,
      timeline: [
        {
          id: 1,
          day: 1,
          kind: "marco" as const,
          title: "Fundação",
          detail: `A ${company.name} abriu as portas em ${company.city}.`,
        },
      ],
      timelineId: 2,
      achievements: [],
      achievementDays: {},
      stats: {
        hires: 0,
        dismissals: 0,
        campaigns: 0,
        investments: 0,
        crises: 0,
        wasNegative: false,
        bankruptcies: 0,
        talks: 0,
        promotions: 0,
        transfers: 0,
      },
      board: {
        warnings: 0,
        dismissed: false,
        lastMeetingDay: null,
        lastOutcome: null,
        history: [],
      },
      valuationHistory: [],
      insolvency: emptyInsolvency(),
      goalState: emptyGoalState(real?.annualRevenue ?? 0),
      seed,
      marketTactics: emptyMarketTactics(),
      capital: emptyCapitalState(),
      taxRegime: defaultTaxRegimeFor(company),
      notices: [],
      noticeId: 1,
      moments: [],
      momentId: 1,
      achievementQueue: [],
      weekReport: null,
      boardMeeting: null,
      yearReview: null,
      phaseCutscene: null,
      recoveryDialog: false,
    }));
  },
  load: (data) =>
    set({
      ...data,
      speed: 0,
      notices: [],
      moments: [],
      achievementQueue: [],
      weekReport: null,
      boardMeeting: null,
      yearReview: null,
      phaseCutscene: null,
      recoveryDialog: false,
    }),
  advance: (ms) =>
    set((state) => {
      if (!state.company || state.summary || state.speed === 0 || isOver(state)) return state;
      return applyStep(state, advanceState(state, ms, state.speed, state.liveMarket));
    }),
  setSpeed: (speed) => set((state) => (state.summary || isOver(state) ? state : { speed })),
  finish: () =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      return applyStep(
        state,
        completeDay(
          deliver(simulateTo(state, END, state.liveMarket), state.liveMarket).state,
          state.liveMarket,
        ),
      );
    }),
  next: () =>
    set((state) => {
      if (!state.company || isOver(state)) return state;
      return applyStep(state, startDayState(state, state.liveMarket));
    }),
  skipToEvent: () =>
    set((state) => {
      if (!state.company || isOver(state)) return state;
      let current: GameData = state;
      const notices: NoticeDraft[] = [];
      const unlockedAchievements: string[] = [];
      let weekReport: WeekReport | undefined;
      let boardMeeting: BoardVerdict | undefined;
      let yearReview: YearReview | undefined;
      let phaseCutscene: PhaseId | undefined;
      let recoveryDialog = false;
      for (let step = 0; step < 3600; step += 1) {
        if (
          !current.company ||
          pendingDecisions(current).length > 0 ||
          current.cash < 0 ||
          isOver(current)
        )
          break;
        if (current.alertMonth !== state.alertMonth) break;
        const result = current.summary
          ? startDayState(current, state.liveMarket)
          : advanceState(current, 2500, 1, state.liveMarket);
        current = result.state;
        notices.push(...result.notices);
        if (result.unlockedAchievements) unlockedAchievements.push(...result.unlockedAchievements);
        weekReport = result.weekReport ?? weekReport;
        boardMeeting = result.boardMeeting ?? boardMeeting;
        yearReview = result.yearReview ?? yearReview;
        phaseCutscene = result.phaseCutscene ?? phaseCutscene;
        recoveryDialog = result.recoveryDialog ?? recoveryDialog;
      }
      return applyStep(state, {
        state: { ...current, speed: 0 },
        notices,
        unlockedAchievements,
        weekReport,
        boardMeeting,
        yearReview,
        phaseCutscene,
        recoveryDialog,
      });
    }),
  setPrice: (price) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state) || !Number.isFinite(price)) return state;
      const reference = economyFor(
        state.company.sector,
        state.company.realCompanyId,
      ).referencePrice;
      const value = Math.round(Math.min(reference * 2.5, Math.max(reference * 0.4, price)));
      if (value === state.product.price) return state;
      return pushLog(
        { ...state, product: { ...state.product, price: value } },
        "info",
        `Preço ajustado para ${money(value)}`,
      );
    }),
  improveQuality: () =>
    set((state) => {
      if (!state.company || state.summary || isOver(state) || state.product.quality >= 95)
        return state;
      const cost = qualityUpgradeCost(state.product, state.company);
      if (state.cash < cost) return state;
      const product = {
        ...state.product,
        quality: Math.min(95, state.product.quality + 5),
        qualityLevel: state.product.qualityLevel + 1,
      };
      return pushLog(
        { ...state, cash: state.cash - cost, product },
        "info",
        `P&D concluído: qualidade +5 (−${money(cost)})`,
      );
    }),
  upgradeCapacity: () =>
    set((state) => {
      if (
        !state.company ||
        state.summary ||
        isOver(state) ||
        state.product.capacityLevel >= maxCapacityLevel(state.phase)
      )
        return state;
      const cost = capacityUpgradeCost(state.product, state.company);
      if (state.cash < cost) return state;
      const product = { ...state.product, capacityLevel: state.product.capacityLevel + 1 };
      const next = syncCapacity({ ...state, cash: state.cash - cost, product });
      return pushLog(
        next,
        "info",
        `Capacidade da sede ampliada para ${next.today.capacity} ${economyFor(state.company.sector, state.company.realCompanyId).unit}/dia (−${money(cost)})`,
      );
    }),
  setSupplier: (supplier) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state) || supplier === state.product.supplier)
        return state;
      const product = { ...state.product, supplier };
      return pushLog(
        syncCapacity({ ...state, product }),
        "info",
        "Fornecedor atualizado no Produto",
      );
    }),
  takeLoan: (amount) =>
    set((state) => {
      if (
        !state.company ||
        state.summary ||
        isOver(state) ||
        !loanOptionsFor(state.company).includes(amount)
      )
        return state;
      if (state.insolvency.level === "recuperacao") return state;
      if (debtFor(state.loans) + amount > creditLimit(state.company, state.phase)) return state;
      const live = liveImpactFor(state);
      const rate = clamp(
        state.macro.selic +
          rulesFor(state.company.difficulty).interestSpread +
          (live?.selicDelta ?? 0),
        0.04,
        0.24,
      );
      const loan = makeLoan(
        `loan-${state.day}-${state.loans.length + 1}`,
        amount,
        12,
        rate,
        state.day,
      );
      const next = pushMail(
        { ...state, cash: state.cash + amount, loans: [...state.loans, loan] },
        {
          sender: "Finanças",
          subject: `Crédito de ${money(amount)} aprovado`,
          body: `O valor entrou no caixa. O contrato tem 12 parcelas, juros anuais de ${(rate * 100).toFixed(2).replace(".", ",")}% e amortização mensal no fechamento.`,
        },
        { kind: "finance" },
      );
      return pushLog(next, "finance", `Crédito recebido: +${money(amount)}`);
    }),
  markMailRead: (id) =>
    set((state) => ({
      emails: state.emails.map((mail) => (mail.id === id ? { ...mail, read: true } : mail)),
    })),
  resolveEvent: (instanceId, choiceId) =>
    set((state) => {
      if (!state.company || isOver(state)) return state;
      const instance = state.events.find((event) => event.id === instanceId);
      const event = instance ? eventById(instance.eventId) : undefined;
      const choice = event?.choices.find((item) => item.id === choiceId);
      let next = syncCapacity(resolveEventState(state, instanceId, choiceId));
      if (next === state || !event || !choice) return state;
      const stats = { ...next.stats };
      if (isCrisisEvent(event)) stats.crises += 1;
      if (choice.effects.some((effect) => effect.equity)) stats.investments += 1;
      next = { ...next, stats };
      if (isCrisisEvent(event))
        next = addTimeline(
          next,
          "crise",
          `Crise resolvida: ${event.title}`,
          `Decisão: ${choice.label}.`,
        );
      return withUnlockedQueue(state, next);
    }),
  hire: (area) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const cost =
        HIRE_COST_MONTHS *
        areaSalary(state.company, state.team, area, state.macro.index) *
        state.team.unit;
      if (state.cash < cost) return state;
      const synced = syncPeopleWithHeadcount({
        team: addHeadcount(state.team, area, 1),
        day: state.day,
        morale: state.morale,
        rng: state.rng,
      });
      const next = syncCapacity({
        ...state,
        cash: state.cash - cost,
        team: synced.team,
        rng: synced.rng,
        morale: clamp(state.morale + 1, 0, 100),
        stats: { ...state.stats, hires: state.stats.hires + 1 },
      });
      const hiredName = synced.added[0]?.name;
      const label = hiredName
        ? `Contratação em ${areaById(area).name}: ${hiredName} (−${money(cost)})`
        : `Contratação em ${areaById(area).name}: +${Math.round(state.team.unit)} ${state.team.unit === 1 ? "pessoa" : "pessoas"} (−${money(cost)})`;
      return withUnlockedQueue(state, pushLog(next, "info", label));
    }),
  dismiss: (area) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state) || state.team.headcount[area] <= 0)
        return state;
      const cost =
        SEVERANCE_MONTHS *
        areaSalary(state.company, state.team, area, state.macro.index) *
        state.team.unit;
      const synced = syncPeopleWithHeadcount({
        team: addHeadcount(state.team, area, -1),
        day: state.day,
        morale: state.morale,
        rng: state.rng,
        recordDismissal: true,
      });
      const next = syncCapacity({
        ...state,
        cash: state.cash - cost,
        team: synced.team,
        rng: synced.rng,
        morale: clamp(state.morale - 6, 0, 100),
        stats: { ...state.stats, dismissals: state.stats.dismissals + 1 },
      });
      const removedName = synced.removed[0]?.name;
      const label = removedName
        ? `Demissão em ${areaById(area).name}: ${removedName} (−${money(cost)})`
        : `Demissão em ${areaById(area).name}: −${Math.round(state.team.unit)} ${state.team.unit === 1 ? "pessoa" : "pessoas"} (−${money(cost)})`;
      return withUnlockedQueue(state, pushLog(next, "warning", label));
    }),
  setWageLevel: (level) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state) || !Number.isFinite(level)) return state;
      const wageLevel = clamp(Math.round(level * 100) / 100, WAGE_MIN, WAGE_MAX);
      if (wageLevel === state.team.wageLevel) return state;
      return pushLog(
        { ...state, team: { ...state.team, wageLevel } },
        "info",
        `Nível salarial ajustado para ${Math.round(wageLevel * 100)}% do salário de referência`,
      );
    }),
  talkPerson: (personId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const utilization = state.today.capacity > 0 ? state.today.demand / state.today.capacity : 0;
      const result = talkToPerson(state.team, personId, state.day, { utilization });
      if (!result.ok || !result.person || !result.concern) return state;
      const reasonLabel = reasonDetails[result.concern].label;
      const morale = companyMoraleFromPeople(result.team, state.morale);
      let next: GameData = syncCapacity({
        ...state,
        team: result.team,
        morale,
        stats: { ...state.stats, talks: state.stats.talks + 1 },
      });
      next = addTimeline(
        next,
        "equipe",
        `Conversa com ${result.person.name}`,
        `${areaById(result.person.area).name} · Foco principal: ${reasonLabel}. Moral subiu para ${Math.round(result.person.morale)}.`,
      );
      next = pushLog(
        next,
        "info",
        `Conversa com ${result.person.name}: foco em ${reasonLabel.toLowerCase()}`,
      );
      return withUnlockedQueue(state, next);
    }),
  adjustPersonSalary: (personId, deltaSteps) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const result = adjustPersonSalaryEngine(state.team, personId, deltaSteps, state.day);
      if (!result.ok || !result.person) return state;
      const salary = personSalary(state.company, result.team, result.person, state.macro.index);
      const pct = Math.round((result.person.wageLevel ?? result.team.wageLevel) * 100);
      const morale = companyMoraleFromPeople(result.team, state.morale);
      let next: GameData = syncCapacity({ ...state, team: result.team, morale });
      next = addTimeline(
        next,
        "equipe",
        `Salário ajustado: ${result.person.name}`,
        `${areaById(result.person.area).name} · ${pct}% da referência (${money(salary)}/mês).`,
      );
      next = pushLog(
        next,
        "info",
        `Salário de ${result.person.name} ajustado para ${pct}% (${money(salary)}/mês)`,
      );
      return next;
    }),
  promoteLeader: (personId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const result = promotePersonToLeader(state.team, personId, state.day);
      if (!result.ok || !result.person) return state;
      const areaName = areaById(result.person.area).name;
      const salary = personSalary(state.company, result.team, result.person, state.macro.index);
      const morale = companyMoraleFromPeople(result.team, state.morale);
      let next: GameData = syncCapacity({
        ...state,
        team: result.team,
        morale,
        stats: { ...state.stats, promotions: state.stats.promotions + 1 },
      });
      next = addTimeline(
        next,
        "equipe",
        `Nova liderança em ${areaName}: ${result.person.name}`,
        `Bônus de +5% no efeito do setor e salário ajustado para ${money(salary)}/mês.`,
      );
      next = pushLog(next, "info", `${result.person.name} promovida(o) a líder de ${areaName}`);
      return withUnlockedQueue(state, next);
    }),
  transferPerson: (personId, targetArea) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const result = transferPersonEngine(state.team, personId, targetArea, state.day);
      if (!result.ok || !result.person || !result.fromArea) return state;
      const fromName = areaById(result.fromArea).name;
      const toName = areaById(targetArea).name;
      const morale = companyMoraleFromPeople(result.team, state.morale);
      let next: GameData = syncCapacity({
        ...state,
        team: result.team,
        morale,
        stats: { ...state.stats, transfers: state.stats.transfers + 1 },
      });
      next = addTimeline(
        next,
        "equipe",
        `Transferência: ${result.person.name}`,
        `Moveu de ${fromName} para ${toName} (adaptação de 10 dias).`,
      );
      next = pushLog(
        next,
        "info",
        `${result.person.name} transferida(o) de ${fromName} para ${toName}`,
      );
      return withUnlockedQueue(state, next);
    }),
  dismissPerson: (personId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const result = dismissPersonEngine(
        state.team,
        personId,
        state.company,
        state.day,
        state.macro.index,
      );
      if (!result.ok || !result.person) return state;
      const areaName = areaById(result.person.area).name;
      const morale = clamp(companyMoraleFromPeople(result.team, state.morale) - 4, 0, 100);
      let next: GameData = syncCapacity({
        ...state,
        cash: state.cash - result.cost,
        team: result.team,
        morale,
        stats: { ...state.stats, dismissals: state.stats.dismissals + 1 },
      });
      next = addTimeline(
        next,
        "equipe",
        `Desligamento: ${result.person.name}`,
        `Saiu de ${areaName}. Rescisão de ${money(result.cost)}.`,
      );
      next = pushLog(
        next,
        "warning",
        `Desligamento de ${result.person.name} (${areaName}, −${money(result.cost)})`,
      );
      return withUnlockedQueue(state, next);
    }),
  startCampaign: (id) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const config = campaignById(id);
      const cost = config.costMonths * monthlyRevenue(state);
      if (state.cash < cost) return state;
      if (state.campaigns.some((campaign) => campaign.id === id && campaign.endsDay > state.day))
        return state;
      const lastStart = state.campaigns.reduce(
        (latest, campaign) => Math.max(latest, campaign.startedDay),
        -CAMPAIGN_GAP_DAYS,
      );
      if (state.day - lastStart < CAMPAIGN_GAP_DAYS) return state;
      const roll = rngNext(state.rng);
      let next: GameData = {
        ...state,
        rng: roll.state,
        cash: state.cash - cost,
        campaigns: [
          ...state.campaigns,
          { id, startedDay: state.day, endsDay: state.day + config.days },
        ],
        stats: { ...state.stats, campaigns: state.stats.campaigns + 1 },
      };
      if (
        id === "influenciadores" &&
        state.reputation < BACKLASH_REPUTATION &&
        roll.value < BACKLASH_CHANCE
      ) {
        next = {
          ...next,
          scheduled: [
            ...next.scheduled,
            {
              id: next.scheduledId,
              dueDay: next.day + 3,
              chance: 1,
              effects: [
                { reputation: -4 },
                {
                  mail: {
                    sender: "Marketing",
                    subject: "Reação negativa nas redes",
                    body: "A campanha com influenciadores não caiu bem. A marca fraca amplificou as críticas.",
                  },
                },
              ],
              followUp: null,
              origin: "campanha",
            },
          ],
          scheduledId: next.scheduledId + 1,
        };
      }
      return withUnlockedQueue(
        state,
        pushLog(
          next,
          "finance",
          `Campanha ${config.name} iniciada por ${config.days} dias (−${money(cost)})`,
        ),
      );
    }),
  spyBot: (botId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const bot = state.bots.find((item) => item.id === botId && item.active);
      if (!bot) return state;
      const rev = monthlyRevenue(state);
      const cost = spyCostFor(rev);
      if (state.cash < cost) return state;
      const hq = headquartersRegion(state.company.city);
      const config = economyFor(state.company.sector, state.company.realCompanyId);
      const staff = staffingFor(
        state.product,
        state.team,
        state.morale,
        branchLevels(state),
        state.day,
      );
      const shares = marketShares({
        bots: state.bots,
        regionId: hq.id,
        elasticity: config.elasticity,
        b2bShare: config.b2bShare,
        regionCompetition: hq.competition,
        player: {
          b2b: profileAttraction(
            "b2b",
            state.company,
            state.product,
            state.reputation,
            staff.qualityBonus,
          ),
          b2c: profileAttraction(
            "b2c",
            state.company,
            state.product,
            state.reputation,
            staff.qualityBonus,
          ),
        },
        counterCampaigns: state.marketTactics.counterCampaigns,
        day: state.day,
      });
      const report = spyOnBot(bot, state.day, shares.bots[bot.id] ?? 0, state.rng);
      const intel = [...state.marketTactics.intel.filter((item) => item.botId !== bot.id), report];
      let next: GameData = {
        ...state,
        cash: state.cash - cost,
        marketTactics: {
          ...state.marketTactics,
          intel,
          espionageCount: state.marketTactics.espionageCount + 1,
          lastActionDay: { ...state.marketTactics.lastActionDay, [`spy:${bot.id}`]: state.day },
        },
      };
      next = pushMail(
        next,
        {
          sender: "Inteligência de Mercado",
          subject: `Dossiê confidencial: ${bot.name}`,
          body: `Saúde estimada: ${report.health}. Próximo movimento provável: ${report.nextMove} ${report.vulnerableToMA ? "Janela aberta para proposta de aquisição (M&A) com 12% de desconto." : "Estrutura resistente a M&A no momento."}`,
        },
        { kind: "info", category: "noticia" },
      );
      next = pushLog(
        next,
        "info",
        `Consultoria levantou dossiê sobre ${bot.name} (−${money(cost)})`,
      );
      return withUnlockedQueue(state, next);
    }),
  counterBot: (botId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const bot = state.bots.find((item) => item.id === botId && item.active);
      if (!bot) return state;
      const lastDay = state.marketTactics.lastActionDay[`counter:${bot.id}`];
      if (lastDay !== undefined && state.day - lastDay < COUNTER_COOLDOWN_DAYS) return state;
      const cost = counterCostFor(monthlyRevenue(state));
      if (state.cash < cost) return state;
      const campaign = counterAttackBot(bot.id, state.day);
      const counterCampaigns = [
        ...state.marketTactics.counterCampaigns.filter((item) => item.botId !== bot.id),
        campaign,
      ];
      let next: GameData = {
        ...state,
        cash: state.cash - cost,
        marketTactics: {
          ...state.marketTactics,
          counterCampaigns,
          counterCount: state.marketTactics.counterCount + 1,
          lastActionDay: { ...state.marketTactics.lastActionDay, [`counter:${bot.id}`]: state.day },
        },
      };
      next = addTimeline(
        next,
        "mercado",
        `Contra-ataque sobre ${bot.name}`,
        `Campanha comercial focada reduz a tração da ${bot.name} por 20 dias.`,
      );
      next = pushLog(
        next,
        "finance",
        `Contra-ataque lançado contra ${bot.name} por 20 dias (−${money(cost)})`,
      );
      return withUnlockedQueue(state, next);
    }),
  acquireBot: (botId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const bot = state.bots.find((item) => item.id === botId && item.active);
      if (!bot) return state;
      const hq = headquartersRegion(state.company.city);
      const config = economyFor(state.company.sector, state.company.realCompanyId);
      const staff = staffingFor(
        state.product,
        state.team,
        state.morale,
        branchLevels(state),
        state.day,
      );
      const shares = marketShares({
        bots: state.bots,
        regionId: hq.id,
        elasticity: config.elasticity,
        b2bShare: config.b2bShare,
        regionCompetition: hq.competition,
        player: {
          b2b: profileAttraction(
            "b2b",
            state.company,
            state.product,
            state.reputation,
            staff.qualityBonus,
          ),
          b2c: profileAttraction(
            "b2c",
            state.company,
            state.product,
            state.reputation,
            staff.qualityBonus,
          ),
        },
        counterCampaigns: state.marketTactics.counterCampaigns,
        day: state.day,
      });
      const intel = state.marketTactics.intel.find((item) => item.botId === bot.id);
      const check = acquisitionCheck({
        bot,
        share: shares.bots[bot.id] ?? 0,
        monthlyRevenue: monthlyRevenue(state),
        intel,
        day: state.day,
      });
      if (!check.eligible || state.cash < check.price) return state;
      const { bots, acquired } = acquireBotInList(state.bots, bot.id, state.day);
      if (!acquired) return state;
      playSound("cashRegister");
      let next: GameData = {
        ...state,
        cash: state.cash - check.price,
        bots,
        reputation: clamp(state.reputation + 4, 0, 100),
        modifiers: [
          ...state.modifiers,
          {
            id: state.modifierId,
            label: `Carteira da ${acquired.name}`,
            untilDay: state.day + 45,
            demandPct: 0.14,
            capacityPct: 0,
            costPct: 0,
          },
        ],
        modifierId: state.modifierId + 1,
        marketTactics: {
          ...state.marketTactics,
          intel: state.marketTactics.intel.filter((item) => item.botId !== acquired.id),
          counterCampaigns: state.marketTactics.counterCampaigns.filter(
            (item) => item.botId !== acquired.id,
          ),
          acquisitions: state.marketTactics.acquisitions + 1,
        },
      };
      next = addTimeline(
        next,
        "mercado",
        `Aquisição (M&A): ${acquired.name}`,
        `Carteira incorporada por ${money(check.price)}. Reputação +4 e demanda +14% por 45 dias.`,
      );
      next = pushMail(
        next,
        {
          sender: "M&A & Estratégia",
          subject: `Aquisição da ${acquired.name} concluída`,
          body: `O contrato foi assinado por ${money(check.price)}. A ${acquired.name} saiu do mercado e a carteira ativa migra para a ${state.company.name} com impulso de +14% na demanda pelos próximos 45 dias.`,
        },
        { kind: "finance", category: "noticia" },
      );
      next = pushLog(
        next,
        "finance",
        `M&A concluído: ${acquired.name} adquirida por ${money(check.price)}`,
      );
      return withUnlockedQueue(state, next);
    }),
  resolveMoment: (momentId) =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      const moment = state.moments.find((item) => item.id === momentId);
      if (!moment) return state;
      playSound(moment.cashDelta > 0 ? "cashRegister" : "moment");
      const next: GameData = {
        ...state,
        cash: state.cash + moment.cashDelta,
        reputation: clamp(state.reputation + moment.reputationDelta, 0, 100),
        morale: clamp(state.morale + moment.moraleDelta, 0, 100),
      };
      const logged = pushLog(
        next,
        moment.cashDelta > 0 ? "sale" : "info",
        `${moment.title} (${moment.rewardHint})`,
      );
      return {
        ...logged,
        moments: state.moments.filter((item) => item.id !== momentId),
      };
    }),
  dismissNotice: (id) =>
    set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) })),
  dismissAchievementToast: (id) =>
    set((state) => ({
      achievementQueue: state.achievementQueue.filter((item) => item !== id),
    })),
  applyLiveMarket: (snapshot) =>
    set((state) => {
      if (!state.company || !state.company.macro || snapshot.status === "offline") {
        return { liveMarket: snapshot, liveMarketLoading: false };
      }
      return {
        liveMarket: snapshot,
        liveMarketLoading: false,
        macro: blendMacroWithLiveMarket(state.macro, snapshot),
      };
    }),
  setLiveMarketLoading: (loading) => set({ liveMarketLoading: loading }),
  openBranch: (regionId, mode) =>
    set((state) => {
      const company = state.company;
      if (!company || state.summary || isOver(state) || !canOpenBranches(state.phase)) return state;
      const region = regionById(regionId);
      if (
        !region ||
        region.id === headquartersRegion(company.city).id ||
        state.branches.some((branch) => branch.regionId === region.id)
      )
        return state;
      const cost = branchOpenCost(company, region, mode);
      if (state.cash < cost) return state;
      let team = state.team;
      const staff = branchStaff();
      for (const area of areaIds) if (staff[area] > 0) team = addHeadcount(team, area, staff[area]);
      const syncedOpen = syncPeopleWithHeadcount({
        team,
        day: state.day,
        morale: state.morale,
        rng: state.rng,
      });
      team = syncedOpen.team;
      const branch: Branch = { id: state.branchId, regionId, mode, openedDay: state.day, level: 1 };
      let next = syncCapacity({
        ...state,
        cash: state.cash - cost,
        branches: [...state.branches, branch],
        branchId: state.branchId + 1,
        team,
        rng: syncedOpen.rng,
      });
      next = addTimeline(
        next,
        "filial",
        `Filial em ${region.name}`,
        `${mode === "compra" ? "Imóvel próprio" : "Aluguel"} em ${region.city}.`,
      );
      return withUnlockedQueue(
        state,
        pushLog(next, "finance", `Filial aberta em ${region.name} (−${money(cost)})`),
      );
    }),
  upgradeBranch: (id) =>
    set((state) => {
      const branch = state.branches.find((item) => item.id === id);
      if (
        !state.company ||
        state.summary ||
        isOver(state) ||
        !branch ||
        branch.level >= MAX_BRANCH_LEVEL
      )
        return state;
      const cost = branchUpgradeCost(state.company, branch);
      if (state.cash < cost) return state;
      const branches = state.branches.map((item) =>
        item.id === id ? { ...item, level: item.level + 1 } : item,
      );
      return syncCapacity(
        pushLog(
          { ...state, cash: state.cash - cost, branches },
          "info",
          `Capacidade da filial ampliada para o nível ${branch.level + 1} (−${money(cost)})`,
        ),
      );
    }),
  renegotiate: () =>
    set((state) => {
      if (!state.company || state.summary || isOver(state)) return state;
      if (
        state.insolvency.level !== "recuperacao" ||
        state.insolvency.renegotiated ||
        state.loans.length === 0
      )
        return state;
      const next = pushMail(
        {
          ...state,
          loans: renegotiateLoans(state.loans),
          insolvency: { ...state.insolvency, renegotiated: true },
        },
        {
          sender: "Finanças",
          subject: "Dívidas renegociadas",
          body: "O prazo de cada empréstimo foi dobrado, com 2 pontos percentuais a mais de juros ao ano. A parcela mensal caiu.",
        },
        { kind: "finance" },
      );
      return pushLog(next, "finance", "Dívidas renegociadas na recuperação judicial");
    }),
  closeBranch: (id) =>
    set((state) => {
      const company = state.company;
      const branch = state.branches.find((item) => item.id === id);
      if (!company || state.summary || isOver(state) || !branch) return state;
      const region = regionById(branch.regionId);
      if (!region) return state;
      const balance = branchCloseBalance(company, branch, state.macro.index);
      let team = state.team;
      const staff = branchStaff();
      for (const area of areaIds)
        if (staff[area] > 0) team = addHeadcount(team, area, -staff[area]);
      const syncedClose = syncPeopleWithHeadcount({
        team,
        day: state.day,
        morale: state.morale,
        rng: state.rng,
        recordDismissal: true,
      });
      team = syncedClose.team;
      let next = syncCapacity({
        ...state,
        cash: state.cash + balance,
        branches: state.branches.filter((item) => item.id !== id),
        team,
        rng: syncedClose.rng,
        morale: clamp(state.morale - 3, 0, 100),
      });
      next = addTimeline(
        next,
        "filial",
        `Filial fechada em ${region.name}`,
        branch.mode === "compra"
          ? `Imóvel vendido por ${money(balance)}.`
          : `Multa de rescisão de ${money(-balance)}.`,
      );
      return pushLog(
        next,
        "warning",
        `Filial fechada em ${region.name} (${balance >= 0 ? `+${money(balance)}` : money(balance)})`,
      );
    }),
  reorganize: () =>
    set((state) => {
      const company = state.company;
      if (!company || company.permanentFailure || state.insolvency.level !== "falencia")
        return state;
      const result = reorganizeCompany({
        company,
        cash: state.cash,
        team: state.team,
        reputation: state.reputation,
        morale: state.morale,
        product: state.product,
        cumulativeRevenue: state.cumulativeRevenue,
      });
      const syncedReorg = syncPeopleWithHeadcount({
        team: result.team,
        day: state.day,
        morale: result.morale,
        rng: state.rng,
      });
      let next: GameData = syncCapacity({
        ...state,
        cash: result.cash,
        loans: [],
        branches: [],
        team: syncedReorg.team,
        rng: syncedReorg.rng,
        reputation: result.reputation,
        morale: result.morale,
        product: result.product,
        phase: result.phase,
        profitableMonths: 0,
        campaigns: [],
        modifiers: [],
        insolvency: { ...emptyInsolvency(), recoveries: state.insolvency.recoveries },
        goalState: {
          ...state.goalState,
          counters: {
            ...state.goalState.counters,
            leaderMonths: 0,
            marginMonths: 0,
            revenueMonths: 0,
            daysWithoutBankruptcy: 0,
          },
        },
      });
      next = addTimeline(
        next,
        "recuperacao",
        "Empresa reorganizada",
        "Dívidas perdoadas, filiais fechadas, equipe reduzida e marca abalada.",
      );
      next = pushMail(
        next,
        {
          sender: "Diretoria",
          subject: "Recomeço",
          body: "A empresa foi reorganizada: as dívidas foram perdoadas, as filiais foram fechadas e a equipe ficou menor. O caixa está zerado e o crédito, liberado. Recomece devagar.",
        },
        { kind: "info" },
      );
      return pushLog(next, "info", "Empresa reorganizada após a falência");
    }),
  investTreasury: (amount) =>
    set((state) => {
      const company = state.company;
      const clean = Math.floor(amount);
      if (!company || clean < 1000 || state.cash < clean) return state;
      const next: GameData = {
        ...state,
        cash: state.cash - clean,
        capital: {
          ...state.capital,
          treasuryBalance: state.capital.treasuryBalance + clean,
        },
      };
      return withUnlockedQueue(
        state,
        pushLog(next, "finance", `Tesouraria: aplicado ${money(clean)} em Tesouro Selic`),
      );
    }),
  redeemTreasury: (amount) =>
    set((state) => {
      const company = state.company;
      const clean = Math.min(state.capital.treasuryBalance, Math.floor(amount));
      if (!company || clean <= 0) return state;
      const next: GameData = {
        ...state,
        cash: state.cash + clean,
        capital: {
          ...state.capital,
          treasuryBalance: Math.max(0, state.capital.treasuryBalance - clean),
        },
      };
      return withUnlockedQueue(
        state,
        pushLog(next, "finance", `Tesouraria: resgatado ${money(clean)} para o caixa`),
      );
    }),
  raiseVcRound: (roundId) =>
    set((state) => {
      const company = state.company;
      if (!company) return state;
      const valuation = companyValuation({
        company,
        history: state.history,
        today: state.today,
        loans: state.loans,
        reputation: state.reputation,
      });
      const offer = vcRoundOffers({
        day: state.day,
        phase: state.phase,
        valuation,
        cumulativeRevenue: state.cumulativeRevenue,
        equity: state.equity,
        insolvencyLevel: state.insolvency.level,
        capital: state.capital,
      }).find((item) => item.id === roundId);
      if (!offer || !offer.eligible) return state;

      let next: GameData = {
        ...state,
        cash: state.cash + offer.raiseAmount,
        equity: offer.nextEquity,
        reputation: Math.min(100, state.reputation + 4),
        stats: { ...state.stats, investments: state.stats.investments + 1 },
        capital: {
          ...state.capital,
          rounds: [
            ...state.capital.rounds,
            {
              id: offer.id,
              name: offer.name,
              investor: offer.investor,
              day: state.day,
              raised: offer.raiseAmount,
              dilutionPct: offer.dilutionPct,
              postMoney: offer.postMoney,
            },
          ],
        },
      };
      next = addTimeline(
        next,
        "marco",
        `${offer.name} captada`,
        `${money(offer.raiseAmount)} com ${offer.investor} (${offer.dilutionPct}% de diluição · post-money ${money(offer.postMoney)}).`,
      );
      next = pushMail(
        next,
        {
          sender: offer.investor,
          subject: `Cheque da ${offer.name} na conta`,
          body: `Assinatura concluída: ${money(offer.raiseAmount)} entraram no caixa da ${company.name} em avaliação post-money de ${money(offer.postMoney)}. Sua participação societária agora é de ${offer.nextEquity}%.`,
        },
        { kind: "finance" },
      );
      return withUnlockedQueue(
        state,
        pushLog(next, "finance", `${offer.name} concluída: +${money(offer.raiseAmount)} no caixa`),
      );
    }),
  launchIpo: (tickerInput) =>
    set((state) => {
      const company = state.company;
      if (!company) return state;
      const valuation = companyValuation({
        company,
        history: state.history,
        today: state.today,
        loans: state.loans,
        reputation: state.reputation,
      });
      const readiness = ipoReadiness({
        company,
        phase: state.phase,
        valuation,
        profitableMonths: state.profitableMonths,
        cumulativeRevenue: state.cumulativeRevenue,
        equity: state.equity,
        insolvencyLevel: state.insolvency.level,
        capital: state.capital,
      });
      if (!readiness.eligible) return state;

      const ticker = normalizeTicker(tickerInput ?? "", company.name);
      const ipo = createIpoState({
        ticker,
        day: state.day,
        initialPrice: readiness.initialPrice,
      });
      let next: GameData = {
        ...state,
        cash: state.cash + readiness.proceeds,
        equity: readiness.postIpoEquity,
        reputation: Math.min(100, state.reputation + 10),
        stats: { ...state.stats, investments: state.stats.investments + 1 },
        capital: { ...state.capital, ipo },
      };
      next = addTimeline(
        next,
        "marco",
        `IPO na B3 (${ticker})`,
        `Abertura de capital a R$ ${ipo.ipoPrice.toFixed(2).replace(".", ",")}/ação captando ${money(readiness.proceeds)}.`,
      );
      next = pushMail(
        next,
        {
          sender: "B3 · Novo Mercado",
          subject: `Campainha tocada: ${ticker} estreia na Bolsa`,
          body: `A ${company.name} abriu capital na B3 sob o código ${ticker} com oferta primária de ${money(readiness.proceeds)} e free float inicial de ${readiness.freeFloatPct}%. Agora a cotação acompanha seus resultados, reputação, política de dividendos e o humor do Ibovespa.`,
        },
        { kind: "finance" },
      );
      return withUnlockedQueue(
        state,
        pushLog(next, "finance", `IPO na B3 (${ticker}): +${money(readiness.proceeds)} no caixa`),
      );
    }),
  setDividendPolicy: (policy) =>
    set((state) => {
      if (!state.company || !state.capital.ipo || state.capital.ipo.dividendPolicy === policy) {
        return state;
      }
      const next: GameData = {
        ...state,
        capital: {
          ...state.capital,
          ipo: { ...state.capital.ipo, dividendPolicy: policy },
        },
      };
      const label =
        policy === 0 ? "0% (reinvestimento total)" : `${Math.round(policy * 100)}% do lucro`;
      return pushLog(next, "finance", `Política de dividendos ajustada: ${label}`);
    }),
  buybackShares: (pct) =>
    set((state) => {
      const company = state.company;
      if (!company || !state.capital.ipo) return state;
      const quote = buybackQuote({
        ipo: state.capital.ipo,
        equity: state.equity,
        cash: state.cash,
        pct,
      });
      if (!quote || !quote.canAfford) return state;
      const boostedPrice = Number((state.capital.ipo.sharePrice * 1.03).toFixed(2));
      const nextIpo = {
        ...state.capital.ipo,
        sharePrice: boostedPrice,
        freeFloatPct: quote.nextFreeFloatPct,
        buybackSpent: state.capital.ipo.buybackSpent + quote.cost,
        priceHistory: [
          ...state.capital.ipo.priceHistory.filter((point) => point.day !== state.day),
          { day: state.day, price: boostedPrice },
        ].slice(-60),
      };
      let next: GameData = {
        ...state,
        cash: state.cash - quote.cost,
        equity: quote.nextEquity,
        capital: { ...state.capital, ipo: nextIpo },
      };
      next = addTimeline(
        next,
        "marco",
        `Recompra de ações (${nextIpo.ticker})`,
        `Recomprou ${quote.pct}% do free float por ${money(quote.cost)}, elevando controle para ${quote.nextEquity}%.`,
      );
      return withUnlockedQueue(
        state,
        pushLog(
          next,
          "finance",
          `Recompra de ${quote.pct}% de ${nextIpo.ticker}: −${money(quote.cost)}`,
        ),
      );
    }),
  setTaxRegime: (regime) =>
    set((state) => {
      const company = state.company;
      if (!company || state.summary || isOver(state) || state.taxRegime === regime) {
        return state;
      }
      if (regime === "simples") {
        const estimatedAnnual = monthlyRevenue(state) * 12;
        if (estimatedAnnual > SIMPLES_ANNUAL_CAP) return state;
      }
      playSound("click");
      let next: GameData = {
        ...state,
        taxRegime: regime,
      };
      next = addTimeline(
        next,
        "marco",
        `Regime tributário: ${regimeLabel(regime)}`,
        `Enquadramento fiscal ajustado para ${regimeLabel(regime)} com reflexo no próximo fechamento mensal.`,
      );
      return pushLog(next, "finance", `Regime tributário alterado para ${regimeLabel(regime)}`);
    }),
  closeDialog: (dialog) =>
    set((state) =>
      dialog === "week"
        ? { weekReport: null }
        : dialog === "board"
          ? { boardMeeting: null }
          : dialog === "year"
            ? { yearReview: null }
            : dialog === "recovery"
              ? { recoveryDialog: false }
              : { phaseCutscene: null },
    ),
}));
