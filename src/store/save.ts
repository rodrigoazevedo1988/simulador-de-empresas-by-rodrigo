import { z } from "zod";
import type { Company } from "@/config/game";
import type { ProductState, TodayEconomy } from "@/engine/economy";
import type { Loan, MonthStatement, MonthTotals } from "@/engine/finance";
import type { Speed } from "@/engine/time";

export const SAVE_APP_ID = "simulador-de-empresas";
export const SAVE_VERSION = 1;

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

const mailSchema: z.ZodType<MailMessage> = z.object({
  id: z.number(),
  day: z.number(),
  minute: z.number(),
  sender: z.string(),
  subject: z.string(),
  body: z.string(),
  kind: z.enum(["info", "warning", "finance"]),
  read: z.boolean(),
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
