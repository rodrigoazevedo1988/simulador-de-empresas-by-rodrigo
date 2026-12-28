import { z } from "zod";
import type { Company } from "@/config/game";
import type { Effect, EventCategory } from "@/config/events";
import type { ProductState, TodayEconomy } from "@/engine/economy";
import type { Loan, MonthStatement, MonthTotals } from "@/engine/finance";
import type { MacroState } from "@/engine/macro";
import type { ActiveCampaign } from "@/engine/marketing";
import type { Modifier } from "@/engine/modifiers";
import { defaultTeam, type TeamState } from "@/engine/people";
import { defaultMacro } from "@/engine/macro";
import type { Speed } from "@/engine/time";

export const SAVE_APP_ID = "simulador-de-empresas";
export const SAVE_VERSION = 2;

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
};

export type ScheduledItem = {
  id: number;
  dueDay: number;
  chance: number;
  effects: Effect[];
  followUp: string | null;
  origin: string;
};

export type EventRecord = { eventId: string; day: number; choiceId: string };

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
});

const areaSchema = z.enum(["dev", "comercial", "operacoes", "atendimento"]);
const headcountSchema = z.object({
  dev: z.number(),
  comercial: z.number(),
  operacoes: z.number(),
  atendimento: z.number(),
});

const teamSchema: z.ZodType<TeamState> = z.object({
  headcount: headcountSchema,
  base: headcountSchema,
  unit: z.number(),
  wageLevel: z.number(),
  names: z.array(z.string()),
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
});

const eventRecordSchema: z.ZodType<EventRecord> = z.object({
  eventId: z.string(),
  day: z.number(),
  choiceId: z.string(),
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

/**
 * Migra saves de versões anteriores para o formato atual. Saves da versão 1 não tinham equipe,
 * macroeconomia nem eventos; esses campos entram com os valores iniciais da empresa.
 */
export function migrateSave(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const save = raw as { version?: unknown; state?: unknown };
  if (save.version !== 1 || !save.state || typeof save.state !== "object") return raw;
  const state = save.state as Record<string, unknown>;
  const company = (state["company"] ?? null) as Company | null;
  const emails = Array.isArray(state["emails"])
    ? state["emails"].map((mail) => ({ ...(mail as object), eventId: null, category: null }))
    : [];
  return {
    ...save,
    version: SAVE_VERSION,
    state: {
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
    },
  };
}
