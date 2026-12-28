// Conquistas estilo Steam: marcos da empresa com raridade, emblema e progresso mensurável.

import { phaseRank, type PhaseId } from "./phases";

export type AchievementRarity = "comum" | "rara" | "epica" | "lendaria";

export type AchievementCategory = "financas" | "escala" | "gestao" | "mercado";

export type AchievementEmblemKind =
  | "spark"
  | "coin"
  | "million"
  | "billion"
  | "units"
  | "unitsElite"
  | "crown"
  | "shield"
  | "phoenix"
  | "rocket"
  | "users"
  | "building"
  | "map"
  | "flame"
  | "megaphone"
  | "handshake"
  | "eye"
  | "scale"
  | "calendar"
  | "medal"
  | "globe"
  | "compass";

export type AchievementContext = {
  day: number;
  cash: number;
  reputation: number;
  morale: number;
  people: number;
  phase: PhaseId;
  branches: number;
  cumulativeRevenue: number;
  /** Total acumulado de unidades vendidas na partida. */
  cumulativeUnits?: number;
  loans: number;
  capacityLevel: number;
  profitableMonths: number;
  marketPosition: number;
  hires: number;
  dismissals: number;
  campaigns: number;
  investments: number;
  crises: number;
  wasNegative: boolean;
  /** Recuperações judiciais concluídas com sucesso. */
  recoveries: number;
  /** Metas de longo prazo já alcançadas. */
  goalsReached: number;
  /** Conversas individuais realizadas com pessoas da equipe. */
  talks?: number;
  /** Quantidade de setores com líder promovido. */
  leaders?: number;
  /** Transferências de setor concluídas. */
  transfers?: number;
  /** Ações de inteligência competitiva ou contra-ataque. */
  marketActions?: number;
  /** Concorrentes adquiridos via M&A. */
  acquisitions?: number;
  /** Eventos do motor econômico (2.450 cenários) resolvidos. */
  economicEventsResolved?: number;
  /** Indicadores macro atuais para marcos econômicos. */
  selic?: number;
  exchange?: number;
};

export type AchievementProgress = {
  current: number;
  target: number;
  ratio: number;
  label: string;
};

export type Achievement = {
  id: string;
  name: string;
  description: string;
  rarity: AchievementRarity;
  category: AchievementCategory;
  emblem: AchievementEmblemKind;
  test: (ctx: AchievementContext) => boolean;
  progress: (ctx: AchievementContext) => AchievementProgress;
};

export const rarityMeta: Record<
  AchievementRarity,
  { label: string; badgeTitle: string; order: number }
> = {
  comum: { label: "COMUM", badgeTitle: "Bronze", order: 0 },
  rara: { label: "RARA", badgeTitle: "Prata", order: 1 },
  epica: { label: "ÉPICA", badgeTitle: "Ouro", order: 2 },
  lendaria: { label: "LENDÁRIA", badgeTitle: "Platina", order: 3 },
};

export const categoryMeta: Record<AchievementCategory, string> = {
  financas: "Finanças",
  escala: "Escala & Vendas",
  gestao: "Gestão & Equipe",
  mercado: "Mercado & Macro",
};

const compactNumber = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: value >= 10_000 ? 1 : 0,
  }).format(Math.max(0, Math.floor(value)));

const compactBRL = (value: number) =>
  `R$ ${new Intl.NumberFormat("pt-BR", {
    notation: value >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: value >= 10_000 ? 1 : 0,
  }).format(Math.max(0, value))}`;

function countProgress(current: number, target: number, unit: string): AchievementProgress {
  const safe = Math.max(0, Math.min(current, target));
  return {
    current: safe,
    target,
    ratio: target > 0 ? Math.min(1, Math.max(0, safe / target)) : 0,
    label: `${compactNumber(safe)} / ${compactNumber(target)} ${unit}`,
  };
}

function moneyProgress(current: number, target: number): AchievementProgress {
  const safe = Math.max(0, Math.min(current, target));
  return {
    current: safe,
    target,
    ratio: target > 0 ? Math.min(1, Math.max(0, safe / target)) : 0,
    label: `${compactBRL(safe)} / ${compactBRL(target)}`,
  };
}

function booleanProgress(
  done: boolean,
  doneLabel: string,
  pendingLabel: string,
): AchievementProgress {
  return {
    current: done ? 1 : 0,
    target: 1,
    ratio: done ? 1 : 0,
    label: done ? doneLabel : pendingLabel,
  };
}

export const achievements: Achievement[] = [
  {
    id: "primeira-venda",
    name: "Primeira venda",
    description: "Vendeu a primeira unidade.",
    rarity: "comum",
    category: "escala",
    emblem: "spark",
    test: (c) => c.cumulativeRevenue > 0,
    progress: (c) =>
      booleanProgress(c.cumulativeRevenue > 0, "Primeira nota emitida", "0 / 1 venda"),
  },
  {
    id: "mes-azul",
    name: "Mês no azul",
    description: "Fechou um mês com lucro.",
    rarity: "comum",
    category: "financas",
    emblem: "coin",
    test: (c) => c.profitableMonths >= 1,
    progress: (c) => countProgress(c.profitableMonths, 1, "mês"),
  },
  {
    id: "dez-mil-unidades",
    name: "10 mil unidades",
    description: "Vendeu 10.000 unidades acumuladas do seu produto.",
    rarity: "comum",
    category: "escala",
    emblem: "units",
    test: (c) => (c.cumulativeUnits ?? 0) >= 10_000,
    progress: (c) => countProgress(c.cumulativeUnits ?? 0, 10_000, "un."),
  },
  {
    id: "cem-mil-unidades",
    name: "100 mil unidades",
    description: "Vendeu 100.000 unidades acumuladas de um produto.",
    rarity: "rara",
    category: "escala",
    emblem: "units",
    test: (c) => (c.cumulativeUnits ?? 0) >= 100_000,
    progress: (c) => countProgress(c.cumulativeUnits ?? 0, 100_000, "un."),
  },
  {
    id: "um-milhao-unidades",
    name: "1 milhão de unidades",
    description: "Superou a marca histórica de 1.000.000 de unidades vendidas.",
    rarity: "epica",
    category: "escala",
    emblem: "unitsElite",
    test: (c) => (c.cumulativeUnits ?? 0) >= 1_000_000,
    progress: (c) => countProgress(c.cumulativeUnits ?? 0, 1_000_000, "un."),
  },
  {
    id: "primeiro-milhao",
    name: "Primeiro milhão",
    description: "Atingiu R$ 1 milhão em receita acumulada.",
    rarity: "rara",
    category: "financas",
    emblem: "million",
    test: (c) => c.cumulativeRevenue >= 1_000_000,
    progress: (c) => moneyProgress(c.cumulativeRevenue, 1_000_000),
  },
  {
    id: "dez-milhoes-receita",
    name: "Clube dos 10 milhões",
    description: "Acumulou R$ 10 milhões em receita na operação.",
    rarity: "epica",
    category: "financas",
    emblem: "million",
    test: (c) => c.cumulativeRevenue >= 10_000_000,
    progress: (c) => moneyProgress(c.cumulativeRevenue, 10_000_000),
  },
  {
    id: "primeiro-bilhao",
    name: "Primeiro bilhão",
    description: "Ultrapassou R$ 1 bilhão em receita acumulada ou caixa.",
    rarity: "lendaria",
    category: "financas",
    emblem: "billion",
    test: (c) => Math.max(c.cumulativeRevenue, c.cash) >= 1_000_000_000,
    progress: (c) => moneyProgress(Math.max(c.cumulativeRevenue, c.cash), 1_000_000_000),
  },
  {
    id: "marca-forte",
    name: "Marca forte",
    description: "Reputação acima de 80.",
    rarity: "rara",
    category: "mercado",
    emblem: "medal",
    test: (c) => c.reputation >= 80,
    progress: (c) => countProgress(Math.round(c.reputation), 80, "pts"),
  },
  {
    id: "oito-pessoas",
    name: "Time completo",
    description: "Oito pessoas na equipe.",
    rarity: "comum",
    category: "gestao",
    emblem: "users",
    test: (c) => c.people >= 8,
    progress: (c) => countProgress(c.people, 8, "pessoas"),
  },
  {
    id: "quinze-pessoas",
    name: "Casa cheia",
    description: "Quinze pessoas na equipe.",
    rarity: "rara",
    category: "gestao",
    emblem: "users",
    test: (c) => c.people >= 15,
    progress: (c) => countProgress(c.people, 15, "pessoas"),
  },
  {
    id: "crise",
    name: "Sobreviveu a uma crise",
    description: "Resolveu um evento crítico.",
    rarity: "comum",
    category: "gestao",
    emblem: "shield",
    test: (c) => c.crises >= 1,
    progress: (c) => countProgress(c.crises, 1, "crise"),
  },
  {
    id: "fenix",
    name: "Fênix",
    description: "Saiu do caixa negativo.",
    rarity: "rara",
    category: "financas",
    emblem: "phoenix",
    test: (c) => c.wasNegative && c.cash > 0,
    progress: (c) =>
      booleanProgress(
        c.wasNegative && c.cash > 0,
        "Voltou ao azul",
        c.wasNegative ? "Caixa ainda negativo" : "Nunca ficou negativo",
      ),
  },
  {
    id: "investidor",
    name: "Sócio investidor",
    description: "Recebeu um aporte de investidor.",
    rarity: "comum",
    category: "financas",
    emblem: "handshake",
    test: (c) => c.investments >= 1,
    progress: (c) => countProgress(c.investments, 1, "aporte"),
  },
  {
    id: "campanha",
    name: "Primeira campanha",
    description: "Contratou uma campanha de marketing.",
    rarity: "comum",
    category: "mercado",
    emblem: "megaphone",
    test: (c) => c.campaigns >= 1,
    progress: (c) => countProgress(c.campaigns, 1, "campanha"),
  },
  {
    id: "contratacao",
    name: "Contratando",
    description: "Contratou a primeira pessoa.",
    rarity: "comum",
    category: "gestao",
    emblem: "users",
    test: (c) => c.hires >= 1,
    progress: (c) => countProgress(c.hires, 1, "contratação"),
  },
  {
    id: "demissao",
    name: "Decisão difícil",
    description: "Demitiu alguém da equipe.",
    rarity: "comum",
    category: "gestao",
    emblem: "scale",
    test: (c) => c.dismissals >= 1,
    progress: (c) => countProgress(c.dismissals, 1, "desligamento"),
  },
  {
    id: "capacidade",
    name: "Operação ampliada",
    description: "Capacidade no nível 6.",
    rarity: "rara",
    category: "escala",
    emblem: "rocket",
    test: (c) => c.capacityLevel >= 6,
    progress: (c) => countProgress(c.capacityLevel, 6, "nível"),
  },
  {
    id: "startup",
    name: "Startup",
    description: "Saiu da garagem.",
    rarity: "comum",
    category: "escala",
    emblem: "rocket",
    test: (c) => phaseRank(c.phase) >= 1,
    progress: (c) => countProgress(phaseRank(c.phase), 1, "fase"),
  },
  {
    id: "pme",
    name: "PME",
    description: "Virou uma pequena e média empresa.",
    rarity: "rara",
    category: "escala",
    emblem: "building",
    test: (c) => phaseRank(c.phase) >= 2,
    progress: (c) => countProgress(phaseRank(c.phase), 2, "fases"),
  },
  {
    id: "grande",
    name: "Grande empresa",
    description: "Chegou à sede corporativa de grande porte.",
    rarity: "epica",
    category: "escala",
    emblem: "building",
    test: (c) => phaseRank(c.phase) >= 3,
    progress: (c) => countProgress(phaseRank(c.phase), 3, "fases"),
  },
  {
    id: "filial",
    name: "Expansão",
    description: "Abriu a primeira filial.",
    rarity: "comum",
    category: "escala",
    emblem: "map",
    test: (c) => c.branches >= 1,
    progress: (c) => countProgress(c.branches, 1, "filial"),
  },
  {
    id: "rede",
    name: "Rede regional",
    description: "Cinco filiais abertas.",
    rarity: "epica",
    category: "escala",
    emblem: "map",
    test: (c) => c.branches >= 5,
    progress: (c) => countProgress(c.branches, 5, "filiais"),
  },
  {
    id: "lider",
    name: "Líder de mercado",
    description: "Maior participação na região-sede.",
    rarity: "epica",
    category: "mercado",
    emblem: "crown",
    test: (c) => c.marketPosition === 1,
    progress: (c) =>
      booleanProgress(
        c.marketPosition === 1,
        "1º lugar na região",
        `Posição atual: ${c.marketPosition}º`,
      ),
  },
  {
    id: "cem-dias",
    name: "Cem dias",
    description: "Chegou ao dia 100.",
    rarity: "rara",
    category: "gestao",
    emblem: "calendar",
    test: (c) => c.day >= 100,
    progress: (c) => countProgress(c.day, 100, "dias"),
  },
  {
    id: "um-ano",
    name: "Um ano de empresa",
    description: "Completou 360 dias de operação.",
    rarity: "epica",
    category: "gestao",
    emblem: "calendar",
    test: (c) => c.day >= 360,
    progress: (c) => countProgress(c.day, 360, "dias"),
  },
  {
    id: "sem-divida",
    name: "Sem dívidas",
    description: "Quitou todos os empréstimos após o primeiro mês.",
    rarity: "rara",
    category: "financas",
    emblem: "shield",
    test: (c) => c.loans === 0 && c.day > 30,
    progress: (c) =>
      booleanProgress(
        c.loans === 0 && c.day > 30,
        "Zero passivo bancário",
        c.loans > 0 ? `${c.loans} contrato(s) ativo(s)` : `Dia ${c.day} / 31`,
      ),
  },
  {
    id: "recuperacao",
    name: "Recuperação judicial superada",
    description: "Voltou ao azul dentro do prazo da recuperação.",
    rarity: "epica",
    category: "financas",
    emblem: "phoenix",
    test: (c) => c.recoveries >= 1,
    progress: (c) => countProgress(c.recoveries, 1, "recuperação"),
  },
  {
    id: "meta",
    name: "Meta alcançada",
    description: "Cumpriu uma meta de longo prazo do objetivo.",
    rarity: "rara",
    category: "gestao",
    emblem: "medal",
    test: (c) => c.goalsReached >= 1,
    progress: (c) => countProgress(c.goalsReached, 1, "meta"),
  },
  {
    id: "primeira-conversa",
    name: "Escuta ativa",
    description: "Conversou individualmente com alguém da equipe.",
    rarity: "comum",
    category: "gestao",
    emblem: "users",
    test: (c) => (c.talks ?? 0) >= 1,
    progress: (c) => countProgress(c.talks ?? 0, 1, "conversa"),
  },
  {
    id: "primeiro-lider",
    name: "Liderança formada",
    description: "Promoveu o primeiro líder de setor.",
    rarity: "rara",
    category: "gestao",
    emblem: "crown",
    test: (c) => (c.leaders ?? 0) >= 1,
    progress: (c) => countProgress(c.leaders ?? 0, 1, "líder"),
  },
  {
    id: "quatro-lideres",
    name: "Diretoria completa",
    description: "Formou um líder em cada um dos quatro setores.",
    rarity: "epica",
    category: "gestao",
    emblem: "crown",
    test: (c) => (c.leaders ?? 0) >= 4,
    progress: (c) => countProgress(c.leaders ?? 0, 4, "setores"),
  },
  {
    id: "inteligencia-mercado",
    name: "Olho no concorrente",
    description: "Contratou inteligência ou lançou contra-ataque sobre um rival.",
    rarity: "rara",
    category: "mercado",
    emblem: "eye",
    test: (c) => (c.marketActions ?? 0) >= 1,
    progress: (c) => countProgress(c.marketActions ?? 0, 1, "ação"),
  },
  {
    id: "primeira-aquisicao",
    name: "Tubarão do setor",
    description: "Adquiriu um concorrente via M&A.",
    rarity: "epica",
    category: "mercado",
    emblem: "handshake",
    test: (c) => (c.acquisitions ?? 0) >= 1,
    progress: (c) => countProgress(c.acquisitions ?? 0, 1, "M&A"),
  },
  {
    id: "choque-economico",
    name: "Navegador de tempestades",
    description: "Tomou decisões em 5 eventos do motor econômico e setorial.",
    rarity: "rara",
    category: "mercado",
    emblem: "compass",
    test: (c) => (c.economicEventsResolved ?? 0) >= 5,
    progress: (c) => countProgress(c.economicEventsResolved ?? 0, 5, "eventos"),
  },
  {
    id: "escudo-cambial",
    name: "Escudo cambial",
    description: "Manteve caixa positivo e mês no azul com o dólar acima de R$ 5,60.",
    rarity: "epica",
    category: "mercado",
    emblem: "globe",
    test: (c) => (c.exchange ?? 0) >= 5.6 && c.profitableMonths >= 1 && c.cash > 0,
    progress: (c) =>
      booleanProgress(
        (c.exchange ?? 0) >= 5.6 && c.profitableMonths >= 1 && c.cash > 0,
        "Blindagem ativa",
        `US$ ${(c.exchange ?? 5.4).toFixed(2).replace(".", ",")} · meta ≥ R$ 5,60`,
      ),
  },
  {
    id: "sobrevivente-selic",
    name: "Sobrevivente da Selic",
    description: "Acumulou 2 meses consecutivos de lucro com Selic acima de 11,5% a.a.",
    rarity: "epica",
    category: "financas",
    emblem: "flame",
    test: (c) => (c.selic ?? 0) >= 0.115 && c.profitableMonths >= 2,
    progress: (c) =>
      booleanProgress(
        (c.selic ?? 0) >= 0.115 && c.profitableMonths >= 2,
        "Lucro sob juros altos",
        `Selic ${((c.selic ?? 0.1075) * 100).toFixed(2).replace(".", ",")}% · ${c.profitableMonths}/2 meses`,
      ),
  },
  {
    id: "imperio-nacional",
    name: "Império nacional",
    description: "Grande empresa, líder de mercado e R$ 100 milhões em receita acumulada.",
    rarity: "lendaria",
    category: "escala",
    emblem: "crown",
    test: (c) =>
      phaseRank(c.phase) >= 3 && c.marketPosition === 1 && c.cumulativeRevenue >= 100_000_000,
    progress: (c) => {
      const done =
        (phaseRank(c.phase) >= 3 ? 1 : 0) +
        (c.marketPosition === 1 ? 1 : 0) +
        (c.cumulativeRevenue >= 100_000_000 ? 1 : 0);
      return countProgress(done, 3, "pilares");
    },
  },
];

export const achievementById = (id: string): Achievement | undefined =>
  achievements.find((item) => item.id === id);

export function newlyUnlocked(unlocked: string[], ctx: AchievementContext): Achievement[] {
  return achievements.filter(
    (achievement) => !unlocked.includes(achievement.id) && achievement.test(ctx),
  );
}
