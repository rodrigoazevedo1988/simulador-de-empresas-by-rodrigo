import { z } from "zod";
import type { Company } from "@/config/game";
import type { Effect, EventCategory } from "@/config/events";
import { headquartersRegion } from "@/config/regions";
import type { Bot, CounterCampaign, MarketIntel, MarketTacticsState } from "@/engine/bots";
import { createBots, emptyMarketTactics } from "@/engine/bots";
import type { Branch } from "@/engine/branches";
import { emptyCapitalState, type CapitalState } from "@/engine/capital";
import { normalizeChallengeSeed } from "@/engine/challenges";
import type { BoardQuarterRecord } from "@/engine/boardGoals";
import type { MonthRecord } from "@/engine/cycles";
import type { ProductState, RegionResult, TodayEconomy } from "@/engine/economy";
import type { Loan, MonthStatement, MonthTotals } from "@/engine/finance";
import { emptyGoalState, type GoalState } from "@/engine/goals";
import { emptyInsolvency, type InsolvencyState } from "@/engine/insolvency";
import type { MacroState } from "@/engine/macro";
import { defaultMacro } from "@/engine/macro";
import type { ActiveCampaign } from "@/engine/marketing";
import type { Modifier } from "@/engine/modifiers";
import {
  defaultTeam,
  generatePeopleFromHeadcount,
  pickTraitForPerson,
  totalPeople,
  type DepartureRecord,
  type Person,
  type TeamState,
} from "@/engine/people";
import { phaseFor, type PhaseId } from "@/engine/phases";
import { defaultTaxRegimeFor, type TaxRegimeId } from "@/engine/taxRegime";
import type { Speed } from "@/engine/time";
import { realCompanyById } from "@/config/realCompanies";

export const SAVE_APP_ID = "simulador-de-empresas";
export const SAVE_VERSION = 11;

export type LogEntry = {
  id: number;
  day: number;
  minute: number;
  kind: "sale" | "warning" | "info" | "finance";
  text: string;
};

export type MailMessage = {
  id: number;
  day: number;
  minute: number;
  sender: string;
  subject: string;
  body: string;
  kind: "info" | "warning" | "finance";
  read: boolean;
  /** Evento ao qual a mensagem pertence, quando houver. */
  eventId: number | null;
  category: EventCategory | null;
};

export type DayResult = {
  day: number;
  sales: number;
  revenue: number;
  variableCosts: number;
  operatingResult: number;
  demand: number;
  unmet: number;
  cashAfter: number;
  monthClose: MonthStatement | null;
  byRegion: Record<string, RegionResult>;
};

export type EventStatus = "agendado" | "pendente" | "resolvido" | "expirado";

export type EventInstance = {
  id: number;
  eventId: string;
  day: number;
  /** Minuto do expediente em que o evento chega. */
  minute: number;
  expiresDay: number | null;
  status: EventStatus;
  choiceId: string | null;
  resolvedDay: number | null;
  /** Funcionário envolvido no evento, quando aplicável (ex.: férias ou aumento individual). */
  personId?: number | null | undefined;
};

export type ScheduledItem = {
  id: number;
  dueDay: number;
  chance: number;
  effects: Effect[];
  followUp: string | null;
  origin: string;
  /** Funcionário envolvido na consequência agendada, quando aplicável. */
  personId?: number | null | undefined;
};

export type EventRecord = { eventId: string; day: number; choiceId: string };

export type TimelineKind =
  | "marco"
  | "crise"
  | "fase"
  | "conquista"
  | "filial"
  | "conselho"
  | "bot"
  | "recuperacao"
  | "falencia"
  | "meta"
  | "equipe"
  | "mercado";

export type TimelineEntry = {
  id: number;
  day: number;
  kind: TimelineKind;
  title: string;
  detail: string;
};

export type CompanyStats = {
  hires: number;
  dismissals: number;
  campaigns: number;
  investments: number;
  crises: number;
  wasNegative: boolean;
  bankruptcies: number;
  talks: number;
  promotions: number;
  transfers: number;
};

export type BoardState = {
  warnings: number;
  dismissed: boolean;
  lastMeetingDay: number | null;
  lastOutcome: string | null;
  /** Histórico de metas trimestrais do Conselho com bônus e penalidades liquidadas. */
  history: BoardQuarterRecord[];
};

export type ValuationPoint = { day: number; value: number };

/** Dados persistidos de uma partida. As ações do store ficam de fora do save. */
export type GameData = {
  company: Company | null;
  day: number;
  minute: number;
  speed: Speed;
  cash: number;
  summary: boolean;
  product: ProductState;
  reputation: number;
  morale: number;
  equity: number;
  loans: Loan[];
  today: TodayEconomy;
  month: MonthTotals;
  history: DayResult[];
  lastDay: DayResult | null;
  lastStatement: MonthStatement | null;
  /** Histórico completo de demonstrativos mensais (DRE) fechados — até 36 meses. */
  statements: MonthStatement[];
  logs: LogEntry[];
  logId: number;
  emails: MailMessage[];
  mailId: number;
  rng: number;
  team: TeamState;
  macro: MacroState;
  modifiers: Modifier[];
  modifierId: number;
  campaigns: ActiveCampaign[];
  scheduled: ScheduledItem[];
  scheduledId: number;
  events: EventInstance[];
  eventId: number;
  eventHistory: EventRecord[];
  /** Dias até o próximo evento aleatório. */
  eventGap: number;
  lastEventDay: number;
  /** Último mês em que o CFO alertou sobre o caixa (amarelo ou vermelho). */
  alertMonth: number;
  bots: Bot[];
  branches: Branch[];
  branchId: number;
  phase: PhaseId;
  cumulativeRevenue: number;
  /** Total acumulado de unidades vendidas na partida. */
  cumulativeUnits: number;
  /** Meses consecutivos fechando com lucro. */
  profitableMonths: number;
  monthly: MonthRecord[];
  quarterRevenue: number;
  quarterProfit: number;
  previousQuarterRevenue: number;
  previousYearRevenue: number;
  lastWeekShare: number;
  timeline: TimelineEntry[];
  timelineId: number;
  achievements: string[];
  /** Dia do jogo em que cada conquista foi desbloqueada. */
  achievementDays: Record<string, number>;
  stats: CompanyStats;
  board: BoardState;
  valuationHistory: ValuationPoint[];
  insolvency: InsolvencyState;
  goalState: GoalState;
  /** Semente inicial determinística usada para gerar o código compartilhável de desafio. */
  seed: number;
  /** Inteligência competitiva, contra-ataques ativos e aquisições (M&A). */
  marketTactics: MarketTacticsState;
  /** Mercado de capitais: tesouraria Selic, rodadas de VC e IPO na B3. */
  capital: CapitalState;
  /** Regime tributário ativo da empresa (Simples Nacional ou Lucro Presumido). */
  taxRegime: TaxRegimeId;
};

// Cada schema é anotado com o tipo do motor: se um campo novo entrar no estado e não no
// schema, o TypeScript acusa. O objeto raiz é declarado sem anotação para expor as chaves.
const speedSchema: z.ZodType<Speed> = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

const companySchema: z.ZodType<Company> = z.object({
  name: z.string(),
  slogan: z.string(),
  color: z.string(),
  symbol: z.string(),
  sector: z.string(),
  city: z.string(),
  funding: z.number(),
  difficulty: z.string(),
  goal: z.string(),
  autoPause: z.boolean(),
  macro: z.boolean(),
  permanentFailure: z.boolean(),
  realCompanyId: z.string().optional(),
});

const productSchema: z.ZodType<ProductState> = z.object({
  price: z.number(),
  quality: z.number(),
  qualityLevel: z.number(),
  capacityLevel: z.number(),
  supplier: z.enum(["economic", "balanced", "reliable"]),
});

const loanSchema: z.ZodType<Loan> = z.object({
  id: z.string(),
  originalAmount: z.number(),
  remaining: z.number(),
  monthsLeft: z.number(),
  monthlyPrincipal: z.number(),
  annualRate: z.number(),
  createdDay: z.number(),
});

const regionResultSchema: z.ZodType<RegionResult> = z.object({
  demand: z.number(),
  sales: z.number(),
  unmet: z.number(),
});

const todaySchema: z.ZodType<TodayEconomy> = z.object({
  sales: z.number(),
  revenue: z.number(),
  variableCosts: z.number(),
  demand: z.number(),
  marketDemand: z.number(),
  unmet: z.number(),
  capacity: z.number(),
  b2bSales: z.number(),
  b2cSales: z.number(),
  b2bDemand: z.number(),
  b2cDemand: z.number(),
  byRegion: z.record(z.string(), regionResultSchema),
});

const monthTotalsSchema: z.ZodType<MonthTotals> = z.object({
  revenue: z.number(),
  variableCosts: z.number(),
});

const monthStatementSchema: z.ZodType<MonthStatement> = z.object({
  month: z.number(),
  revenue: z.number(),
  variableCosts: z.number(),
  grossProfit: z.number(),
  payroll: z.number(),
  rent: z.number(),
  utilities: z.number(),
  overhead: z.number().optional(),
  taxes: z.number(),
  interest: z.number(),
  principal: z.number(),
  netResult: z.number(),
  cashAfter: z.number(),
});

const logEntrySchema: z.ZodType<LogEntry> = z.object({
  id: z.number(),
  day: z.number(),
  minute: z.number(),
  kind: z.enum(["sale", "warning", "info", "finance"]),
  text: z.string(),
});

const categorySchema = z.enum([
  "cliente",
  "proposta",
  "equipe",
  "noticia",
  "crise",
  "governo",
  "macro",
]);

const mailSchema: z.ZodType<MailMessage> = z.object({
  id: z.number(),
  day: z.number(),
  minute: z.number(),
  sender: z.string(),
  subject: z.string(),
  body: z.string(),
  kind: z.enum(["info", "warning", "finance"]),
  read: z.boolean(),
  eventId: z.number().nullable(),
  category: categorySchema.nullable(),
});

const dayResultSchema: z.ZodType<DayResult> = z.object({
  day: z.number(),
  sales: z.number(),
  revenue: z.number(),
  variableCosts: z.number(),
  operatingResult: z.number(),
  demand: z.number(),
  unmet: z.number(),
  cashAfter: z.number(),
  monthClose: monthStatementSchema.nullable(),
  byRegion: z.record(z.string(), regionResultSchema),
});

const areaSchema = z.enum(["dev", "comercial", "operacoes", "atendimento"]);
const headcountSchema = z.object({
  dev: z.number(),
  comercial: z.number(),
  operacoes: z.number(),
  atendimento: z.number(),
});

const personRoleSchema = z.enum(["junior", "pleno", "senior", "lider"]);
const personReasonSchema = z.enum(["salario", "carga", "lideranca", "carreira"]);
const personTraitSchema = z.enum([
  "estagiario-proativo",
  "senior-estrela",
  "veterano-pragmatico",
  "relacionamento",
  "articulador",
]);

const personSchema: z.ZodType<Person> = z.object({
  id: z.number(),
  name: z.string(),
  area: areaSchema,
  role: personRoleSchema,
  hiredDay: z.number(),
  morale: z.number(),
  productivity: z.number(),
  wageLevel: z.number().nullable(),
  lastTalkDay: z.number().nullable(),
  concern: personReasonSchema.nullable(),
  transferredUntilDay: z.number().nullable(),
  vacationUntilDay: z.number().nullable().optional(),
  isManager: z.boolean(),
  trait: personTraitSchema.nullable(),
});

const departureSchema: z.ZodType<DepartureRecord> = z.object({
  id: z.number(),
  day: z.number(),
  name: z.string(),
  area: areaSchema,
  kind: z.enum(["demissao", "pedido"]),
});

const teamSchema: z.ZodType<TeamState> = z.object({
  headcount: headcountSchema,
  base: headcountSchema,
  unit: z.number(),
  wageLevel: z.number(),
  names: z.array(z.string()),
  people: z.array(personSchema),
  nextPersonId: z.number(),
  talksToday: z.number(),
  talksDay: z.number(),
  recentDepartures: z.array(departureSchema),
});

const macroSchema: z.ZodType<MacroState> = z.object({
  selic: z.number(),
  inflation: z.number(),
  exchange: z.number(),
  index: z.number(),
});

const modifierSchema: z.ZodType<Modifier> = z.object({
  id: z.number(),
  label: z.string(),
  untilDay: z.number(),
  demandPct: z.number(),
  capacityPct: z.number(),
  costPct: z.number(),
});

const campaignSchema: z.ZodType<ActiveCampaign> = z.object({
  id: z.enum(["redes", "influenciadores", "eventos", "tv"]),
  startedDay: z.number(),
  endsDay: z.number(),
});

// Os efeitos são dados puros do catálogo; o schema confere a forma e o resto é validado em uso.
const effectSchema = z
  .object({
    cashMonths: z.number().optional(),
    reputation: z.number().optional(),
    morale: z.number().optional(),
    quality: z.number().optional(),
    wage: z.number().optional(),
    personWage: z.number().optional(),
    personMorale: z.number().optional(),
    personVacationDays: z.number().optional(),
    personQuit: z.boolean().optional(),
    equity: z.number().optional(),
    hire: z.object({ area: areaSchema, count: z.number() }).optional(),
    dismiss: z.object({ area: areaSchema, count: z.number() }).optional(),
    modifier: z
      .object({
        days: z.number(),
        label: z.string(),
        demandPct: z.number().optional(),
        capacityPct: z.number().optional(),
        costPct: z.number().optional(),
      })
      .optional(),
    selic: z.number().optional(),
    inflation: z.number().optional(),
    exchangePct: z.number().optional(),
    mail: z.object({ sender: z.string(), subject: z.string(), body: z.string() }).optional(),
  })
  .strip();

const scheduledSchema: z.ZodType<ScheduledItem> = z.object({
  id: z.number(),
  dueDay: z.number(),
  chance: z.number(),
  effects: z.array(effectSchema),
  followUp: z.string().nullable(),
  origin: z.string(),
  personId: z.number().nullable().optional(),
});

const eventInstanceSchema: z.ZodType<EventInstance> = z.object({
  id: z.number(),
  eventId: z.string(),
  day: z.number(),
  minute: z.number(),
  expiresDay: z.number().nullable(),
  status: z.enum(["agendado", "pendente", "resolvido", "expirado"]),
  choiceId: z.string().nullable(),
  resolvedDay: z.number().nullable(),
  personId: z.number().nullable().optional(),
});

const eventRecordSchema: z.ZodType<EventRecord> = z.object({
  eventId: z.string(),
  day: z.number(),
  choiceId: z.string(),
});

const botSchema: z.ZodType<Bot> = z.object({
  id: z.string(),
  name: z.string(),
  ceo: z.string(),
  symbol: z.string(),
  color: z.string(),
  profile: z.enum(["tubarao", "tradicional", "startup", "premium", "oportunista"]),
  price: z.number(),
  quality: z.number(),
  reputation: z.number(),
  marketing: z.number(),
  presence: z.record(z.string(), z.number()),
  active: z.boolean(),
  enteredDay: z.number(),
  exitedDay: z.number().nullable(),
  acquiredByPlayer: z.boolean().optional(),
});

const marketIntelSchema: z.ZodType<MarketIntel> = z.object({
  botId: z.string(),
  expiresDay: z.number(),
  health: z.enum(["solida", "pressionada", "fragil"]),
  nextMove: z.string(),
  vulnerableToMA: z.boolean(),
});

const counterCampaignSchema: z.ZodType<CounterCampaign> = z.object({
  botId: z.string(),
  untilDay: z.number(),
  penalty: z.number(),
});

const marketTacticsSchema: z.ZodType<MarketTacticsState> = z.object({
  intel: z.array(marketIntelSchema),
  counterCampaigns: z.array(counterCampaignSchema),
  acquisitions: z.number(),
  espionageCount: z.number(),
  counterCount: z.number(),
  lastActionDay: z.record(z.string(), z.number()),
});

const branchSchema: z.ZodType<Branch> = z.object({
  id: z.number(),
  regionId: z.string(),
  mode: z.enum(["aluguel", "compra"]),
  openedDay: z.number(),
  level: z.number(),
});

const phaseSchema: z.ZodType<PhaseId> = z.enum(["garagem", "startup", "pme", "grande"]);

const monthRecordSchema: z.ZodType<MonthRecord> = z.object({
  month: z.number(),
  revenue: z.number(),
  result: z.number(),
});

const timelineSchema = z.object({
  id: z.number(),
  day: z.number(),
  kind: z.enum([
    "marco",
    "crise",
    "fase",
    "conquista",
    "filial",
    "conselho",
    "bot",
    "recuperacao",
    "falencia",
    "meta",
    "equipe",
    "mercado",
  ]),
  title: z.string(),
  detail: z.string(),
});

const statsSchema: z.ZodType<CompanyStats> = z.object({
  hires: z.number(),
  dismissals: z.number(),
  campaigns: z.number(),
  investments: z.number(),
  crises: z.number(),
  wasNegative: z.boolean(),
  bankruptcies: z.number(),
  talks: z.number(),
  promotions: z.number(),
  transfers: z.number(),
});

const insolvencySchema: z.ZodType<InsolvencyState> = z.object({
  level: z.enum(["estavel", "amarelo", "vermelho", "recuperacao", "falencia"]),
  negativeDays: z.number(),
  recoverySince: z.number().nullable(),
  recoveryDeadline: z.number().nullable(),
  recoveries: z.number(),
  bankruptDay: z.number().nullable(),
  renegotiated: z.boolean(),
});

const goalStateSchema: z.ZodType<GoalState> = z.object({
  counters: z.object({
    leaderMonths: z.number(),
    marginMonths: z.number(),
    revenueMonths: z.number(),
    daysWithoutBankruptcy: z.number(),
  }),
  reached: z.array(z.string()),
  initialAnnualRevenue: z.number(),
});

const boardQuarterRecordSchema: z.ZodType<BoardQuarterRecord> = z.object({
  quarter: z.number(),
  day: z.number(),
  ebitdaActual: z.number(),
  ebitdaTarget: z.number(),
  ebitdaMet: z.boolean(),
  ebitdaStretch: z.boolean(),
  ebitdaBonus: z.number(),
  ebitdaPenalty: z.number(),
  satisfactionActual: z.number(),
  satisfactionTarget: z.number(),
  satisfactionMet: z.boolean(),
  satisfactionBonus: z.number(),
  satisfactionPenalty: z.number(),
  netCashAdjustment: z.number(),
  reputationDelta: z.number(),
  moraleDelta: z.number(),
  outcome: z.enum(["aprovado", "cobranca", "advertencia"]),
});

const boardSchema: z.ZodType<BoardState> = z.object({
  warnings: z.number(),
  dismissed: z.boolean(),
  lastMeetingDay: z.number().nullable(),
  lastOutcome: z.string().nullable(),
  history: z.array(boardQuarterRecordSchema),
});

const valuationSchema: z.ZodType<ValuationPoint> = z.object({
  day: z.number(),
  value: z.number(),
});

const vcRoundRecordSchema = z.object({
  id: z.enum(["seed", "serie-a", "serie-b"]),
  name: z.string(),
  investor: z.string(),
  day: z.number(),
  raised: z.number(),
  dilutionPct: z.number(),
  postMoney: z.number(),
});

const sharePricePointSchema = z.object({
  day: z.number(),
  price: z.number(),
});

const ipoStateSchema = z.object({
  ticker: z.string(),
  ipoDay: z.number(),
  ipoPrice: z.number(),
  sharePrice: z.number(),
  totalShares: z.number(),
  freeFloatPct: z.number(),
  dividendPolicy: z.union([z.literal(0), z.literal(0.25), z.literal(0.5)]),
  totalDividendsPaid: z.number(),
  buybackSpent: z.number(),
  priceHistory: z.array(sharePricePointSchema),
});

const capitalSchema: z.ZodType<CapitalState> = z.object({
  treasuryBalance: z.number(),
  treasuryYieldTotal: z.number(),
  lastTreasuryYield: z.number(),
  rounds: z.array(vcRoundRecordSchema),
  ipo: ipoStateSchema.nullable(),
});

const gameDataObject = z.object({
  company: companySchema.nullable(),
  day: z.number(),
  minute: z.number(),
  speed: speedSchema,
  cash: z.number(),
  summary: z.boolean(),
  product: productSchema,
  reputation: z.number(),
  morale: z.number(),
  equity: z.number(),
  loans: z.array(loanSchema),
  today: todaySchema,
  month: monthTotalsSchema,
  history: z.array(dayResultSchema),
  lastDay: dayResultSchema.nullable(),
  lastStatement: monthStatementSchema.nullable(),
  statements: z.array(monthStatementSchema),
  logs: z.array(logEntrySchema),
  logId: z.number(),
  emails: z.array(mailSchema),
  mailId: z.number(),
  rng: z.number(),
  team: teamSchema,
  macro: macroSchema,
  modifiers: z.array(modifierSchema),
  modifierId: z.number(),
  campaigns: z.array(campaignSchema),
  scheduled: z.array(scheduledSchema),
  scheduledId: z.number(),
  events: z.array(eventInstanceSchema),
  eventId: z.number(),
  eventHistory: z.array(eventRecordSchema),
  eventGap: z.number(),
  lastEventDay: z.number(),
  alertMonth: z.number(),
  bots: z.array(botSchema),
  branches: z.array(branchSchema),
  branchId: z.number(),
  phase: phaseSchema,
  cumulativeRevenue: z.number(),
  cumulativeUnits: z.number(),
  profitableMonths: z.number(),
  monthly: z.array(monthRecordSchema),
  quarterRevenue: z.number(),
  quarterProfit: z.number(),
  previousQuarterRevenue: z.number(),
  previousYearRevenue: z.number(),
  lastWeekShare: z.number(),
  timeline: z.array(timelineSchema),
  timelineId: z.number(),
  achievements: z.array(z.string()),
  achievementDays: z.record(z.string(), z.number()),
  stats: statsSchema,
  board: boardSchema,
  valuationHistory: z.array(valuationSchema),
  insolvency: insolvencySchema,
  goalState: goalStateSchema,
  seed: z.number(),
  marketTactics: marketTacticsSchema,
  capital: capitalSchema,
  taxRegime: z.enum(["simples", "presumido"]),
});

export const gameDataSchema: z.ZodType<GameData> = gameDataObject;

/** Chaves de dados do estado, derivadas do schema para não ficarem defasadas. */
export const gameDataKeys = gameDataObject.keyof().options;

export const saveSchema = z.object({
  app: z.literal(SAVE_APP_ID),
  version: z.number().int(),
  savedAt: z.number(),
  state: gameDataSchema,
});

export type SaveFile = z.infer<typeof saveSchema>;

const withRegions = (value: unknown) =>
  value && typeof value === "object" ? { ...(value as object), byRegion: {} } : value;

/** Campos que entraram na versão 3: bots, filiais, fases, ciclos, conquistas e linha do tempo. */
function version3Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const company = (state["company"] ?? null) as Company | null;
  const team = (state["team"] ?? defaultTeam(company)) as TeamState;
  const history = Array.isArray(state["history"])
    ? (state["history"] as Array<{ revenue?: number }>)
    : [];
  const recent = history.slice(-30);
  const real = realCompanyById(company?.realCompanyId);
  const cumulativeRevenue = history.reduce((total, item) => total + (item.revenue ?? 0), 0);
  const annualRevenue = real
    ? real.annualRevenue
    : recent.length > 0
      ? (recent.reduce((total, item) => total + (item.revenue ?? 0), 0) / recent.length) * 360
      : 0;
  const hq = headquartersRegion(company?.city ?? "Campinas");
  const created = createBots(
    company?.sector ?? "tech",
    company?.difficulty ?? "Carreira",
    hq.id,
    typeof state["rng"] === "number" ? state["rng"] : 1,
  );
  return {
    bots: created.bots,
    branches: [],
    branchId: 1,
    phase: phaseFor({
      cumulativeRevenue,
      people: totalPeople(team),
      profitableMonths: 0,
      annualRevenue,
    }),
    cumulativeRevenue,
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
        kind: "marco",
        title: "Fundação",
        detail: `A ${company?.name ?? "empresa"} abriu as portas em ${company?.city ?? "Campinas"}.`,
      },
    ],
    timelineId: 2,
    achievements: [],
    stats: {
      hires: 0,
      dismissals: 0,
      campaigns: 0,
      investments: 0,
      crises: 0,
      wasNegative: false,
    },
    board: { warnings: 0, dismissed: false, lastMeetingDay: null, lastOutcome: null, history: [] },
    valuationHistory: [],
  };
}

/** Campos que entraram na versão 4: insolvência e metas de longo prazo. */
function version4Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const company = (state["company"] ?? null) as Company | null;
  const stats = (state["stats"] ?? {}) as Record<string, unknown>;
  return {
    insolvency: emptyInsolvency(),
    goalState: emptyGoalState(realCompanyById(company?.realCompanyId)?.annualRevenue ?? 0),
    stats: { ...stats, bankruptcies: 0 },
  };
}

/** Campos que entraram na versão 5: fichas individuais por setor, conversas e histórico de saídas. */
function version5Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const company = (state["company"] ?? null) as Company | null;
  const rawTeam = (state["team"] ?? defaultTeam(company)) as Partial<TeamState>;
  const day = typeof state["day"] === "number" ? state["day"] : 1;
  const morale = typeof state["morale"] === "number" ? state["morale"] : 70;
  const rng = typeof state["rng"] === "number" ? state["rng"] : 101;
  const stats = (state["stats"] ?? {}) as Record<string, unknown>;

  const fallback = defaultTeam(company, rng);
  const headcount = rawTeam.headcount ?? fallback.headcount;
  const base = rawTeam.base ?? fallback.base;
  const unit = typeof rawTeam.unit === "number" ? rawTeam.unit : fallback.unit;
  const wageLevel = typeof rawTeam.wageLevel === "number" ? rawTeam.wageLevel : fallback.wageLevel;
  const existingNames = Array.isArray(rawTeam.names) ? rawTeam.names : fallback.names;

  const hasPeople = Array.isArray(rawTeam.people) && rawTeam.people.length > 0;
  const generated = hasPeople
    ? null
    : generatePeopleFromHeadcount({
        headcount,
        unit,
        morale,
        day,
        rng: rng ^ 0x5f3759df,
        seedNames: existingNames,
      });

  const team: TeamState = {
    headcount,
    base,
    unit,
    wageLevel,
    names: generated ? (unit > 1 ? existingNames : generated.names) : existingNames,
    people: generated ? generated.people : (rawTeam.people ?? []),
    nextPersonId:
      typeof rawTeam.nextPersonId === "number"
        ? rawTeam.nextPersonId
        : (generated?.nextPersonId ?? 1),
    talksToday: typeof rawTeam.talksToday === "number" ? rawTeam.talksToday : 0,
    talksDay: typeof rawTeam.talksDay === "number" ? rawTeam.talksDay : day,
    recentDepartures: Array.isArray(rawTeam.recentDepartures) ? rawTeam.recentDepartures : [],
  };

  return {
    team,
    stats: {
      ...stats,
      talks: typeof stats["talks"] === "number" ? stats["talks"] : 0,
      promotions: typeof stats["promotions"] === "number" ? stats["promotions"] : 0,
      transfers: typeof stats["transfers"] === "number" ? stats["transfers"] : 0,
    },
  };
}

/** Campos que entraram na versão 6: traços individuais, seed compartilhável e táticas de mercado (espionagem/M&A). */
function version6Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const rng = typeof state["rng"] === "number" ? state["rng"] : 4821;
  const seed = typeof state["seed"] === "number" ? state["seed"] : normalizeChallengeSeed(rng);
  const rawTeam = state["team"] as TeamState | undefined;
  const team = rawTeam
    ? {
        ...rawTeam,
        people: Array.isArray(rawTeam.people)
          ? rawTeam.people.map((person) => ({
              ...person,
              trait:
                person.trait !== undefined
                  ? person.trait
                  : pickTraitForPerson({
                      id: person.id,
                      role: person.role,
                      area: person.area,
                      seed,
                      isManager: person.isManager,
                    }),
            }))
          : [],
      }
    : rawTeam;
  const rawBots = Array.isArray(state["bots"]) ? (state["bots"] as Bot[]) : [];
  const bots = rawBots.map((bot) => ({
    ...bot,
    acquiredByPlayer: Boolean(bot.acquiredByPlayer),
  }));
  return {
    ...(team ? { team } : {}),
    bots,
    seed,
    marketTactics:
      state["marketTactics"] && typeof state["marketTactics"] === "object"
        ? state["marketTactics"]
        : emptyMarketTactics(),
  };
}

/** Campos que entraram na versão 7: unidades vendidas acumuladas e registro de dia por conquista. */
function version7Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const history = Array.isArray(state["history"])
    ? (state["history"] as Array<{ sales?: number }>)
    : [];
  const cumulativeUnits =
    typeof state["cumulativeUnits"] === "number"
      ? state["cumulativeUnits"]
      : history.reduce((total, item) => total + (item.sales ?? 0), 0);
  const achievementDays =
    state["achievementDays"] && typeof state["achievementDays"] === "object"
      ? state["achievementDays"]
      : {};
  return { cumulativeUnits, achievementDays };
}

/** Campos que entraram na versão 8: histórico completo de DREs mensais para comparativos trimestrais. */
function version8Defaults(state: Record<string, unknown>): Record<string, unknown> {
  if (Array.isArray(state["statements"])) {
    return { statements: state["statements"] };
  }
  const map = new Map<number, MonthStatement>();
  const history = Array.isArray(state["history"])
    ? (state["history"] as Array<{ monthClose?: MonthStatement | null }>)
    : [];
  for (const item of history) {
    if (item && item.monthClose && typeof item.monthClose.month === "number") {
      map.set(item.monthClose.month, item.monthClose);
    }
  }
  const last = state["lastStatement"] as MonthStatement | null | undefined;
  if (last && typeof last.month === "number") {
    map.set(last.month, last);
  }
  const statements = [...map.values()].sort((a, b) => a.month - b.month).slice(-36);
  return { statements };
}

/** Campos que entraram na versão 9: tesouraria Selic, rodadas de VC e IPO na B3. */
function version9Defaults(state: Record<string, unknown>): Record<string, unknown> {
  if (state["capital"] && typeof state["capital"] === "object") {
    return { capital: state["capital"] };
  }
  return { capital: emptyCapitalState() };
}

/** Campos que entraram na versão 10: regime tributário ativo (Simples Nacional vs. Lucro Presumido). */
function version10Defaults(state: Record<string, unknown>): Record<string, unknown> {
  if (state["taxRegime"] === "simples" || state["taxRegime"] === "presumido") {
    return { taxRegime: state["taxRegime"] };
  }
  const company = (state["company"] ?? null) as Company | null;
  return { taxRegime: defaultTaxRegimeFor(company) };
}

/** Campos que entraram na versão 11: histórico trimestral de metas do Conselho (EBITDA e Satisfação). */
function version11Defaults(state: Record<string, unknown>): Record<string, unknown> {
  const rawBoard = (state["board"] ?? {}) as Record<string, unknown>;
  const history = Array.isArray(rawBoard["history"]) ? rawBoard["history"] : [];
  return {
    board: {
      warnings: typeof rawBoard["warnings"] === "number" ? rawBoard["warnings"] : 0,
      dismissed: Boolean(rawBoard["dismissed"]),
      lastMeetingDay:
        typeof rawBoard["lastMeetingDay"] === "number" ? rawBoard["lastMeetingDay"] : null,
      lastOutcome: typeof rawBoard["lastOutcome"] === "string" ? rawBoard["lastOutcome"] : null,
      history,
    },
  };
}

/**
 * Migra saves de versões anteriores para o formato atual. A versão 1 não tinha equipe,
 * macroeconomia nem eventos; a versão 2 não tinha bots, filiais, fases nem ciclos; a versão 3
 * não tinha insolvência nem metas; a versão 4 não tinha fichas individuais por setor; a versão 5
 * não tinha traços individuais, seed compartilhável nem ações de mercado/M&A; a versão 6 não tinha
 * unidades acumuladas nem metadados de dia por conquista; a versão 7 não guardava o histórico
 * completo de DREs mensais; a versão 8 não incluía tesouraria, rodadas VC nem IPO na B3; a versão
 * 9 não armazenava o regime tributário ativo da empresa; a versão 10 não guardava o histórico
 * trimestral de metas do Conselho.
 */
export function migrateSave(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const save = raw as { version?: unknown; state?: unknown };
  if (
    typeof save.version !== "number" ||
    save.version < 1 ||
    save.version >= SAVE_VERSION ||
    !save.state ||
    typeof save.state !== "object"
  ) {
    return raw;
  }
  let state = save.state as Record<string, unknown>;
  if (save.version === 1) {
    const company = (state["company"] ?? null) as Company | null;
    const emails = Array.isArray(state["emails"])
      ? state["emails"].map((mail) => ({ ...(mail as object), eventId: null, category: null }))
      : [];
    state = {
      ...state,
      emails,
      team: defaultTeam(company),
      macro: defaultMacro,
      modifiers: [],
      modifierId: 1,
      campaigns: [],
      scheduled: [],
      scheduledId: 1,
      events: [],
      eventId: 1,
      eventHistory: [],
      eventGap: 4,
      lastEventDay: 0,
      alertMonth: 0,
    };
  }
  if (save.version < 3) {
    state = {
      ...state,
      today: withRegions(state["today"]),
      lastDay: withRegions(state["lastDay"]),
      history: Array.isArray(state["history"]) ? state["history"].map(withRegions) : [],
      ...version3Defaults(state),
    };
  }
  if (save.version < 4) state = { ...state, ...version4Defaults(state) };
  if (save.version < 5) state = { ...state, ...version5Defaults(state) };
  if (save.version < 6) state = { ...state, ...version6Defaults(state) };
  if (save.version < 7) state = { ...state, ...version7Defaults(state) };
  if (save.version < 8) state = { ...state, ...version8Defaults(state) };
  if (save.version < 9) state = { ...state, ...version9Defaults(state) };
  if (save.version < 10) state = { ...state, ...version10Defaults(state) };
  if (save.version < 11) state = { ...state, ...version11Defaults(state) };
  return { ...save, version: SAVE_VERSION, state };
}
