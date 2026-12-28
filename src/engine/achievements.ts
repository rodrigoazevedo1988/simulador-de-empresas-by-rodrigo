// Conquistas: marcos da empresa. Cada uma tem uma condição simples sobre o estado da partida.

import { phaseRank, type PhaseId } from "./phases";

export type AchievementContext = {
  day: number;
  cash: number;
  reputation: number;
  morale: number;
  people: number;
  phase: PhaseId;
  branches: number;
  cumulativeRevenue: number;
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
};

export type Achievement = {
  id: string;
  name: string;
  description: string;
  test: (ctx: AchievementContext) => boolean;
};

export const achievements: Achievement[] = [
  {
    id: "primeira-venda",
    name: "Primeira venda",
    description: "Vendeu a primeira unidade.",
    test: (c) => c.cumulativeRevenue > 0,
  },
  {
    id: "mes-azul",
    name: "Mês no azul",
    description: "Fechou um mês com lucro.",
    test: (c) => c.profitableMonths >= 1,
  },
  {
    id: "primeiro-milhao",
    name: "Primeiro milhão",
    description: "Acumulou R$ 1 milhão em receita.",
    test: (c) => c.cumulativeRevenue >= 1_000_000,
  },
  {
    id: "marca-forte",
    name: "Marca forte",
    description: "Reputação acima de 80.",
    test: (c) => c.reputation >= 80,
  },
  {
    id: "oito-pessoas",
    name: "Time completo",
    description: "Oito pessoas na equipe.",
    test: (c) => c.people >= 8,
  },
  {
    id: "quinze-pessoas",
    name: "Casa cheia",
    description: "Quinze pessoas na equipe.",
    test: (c) => c.people >= 15,
  },
  {
    id: "crise",
    name: "Sobreviveu a uma crise",
    description: "Resolveu um evento crítico.",
    test: (c) => c.crises >= 1,
  },
  {
    id: "fenix",
    name: "Fênix",
    description: "Saiu do caixa negativo.",
    test: (c) => c.wasNegative && c.cash > 0,
  },
  {
    id: "investidor",
    name: "Sócio investidor",
    description: "Recebeu um aporte de investidor.",
    test: (c) => c.investments >= 1,
  },
  {
    id: "campanha",
    name: "Primeira campanha",
    description: "Contratou uma campanha de marketing.",
    test: (c) => c.campaigns >= 1,
  },
  {
    id: "contratacao",
    name: "Contratando",
    description: "Contratou a primeira pessoa.",
    test: (c) => c.hires >= 1,
  },
  {
    id: "demissao",
    name: "Decisão difícil",
    description: "Demitiu alguém da equipe.",
    test: (c) => c.dismissals >= 1,
  },
  {
    id: "capacidade",
    name: "Operação ampliada",
    description: "Capacidade no nível 6.",
    test: (c) => c.capacityLevel >= 6,
  },
  {
    id: "startup",
    name: "Startup",
    description: "Saiu da garagem.",
    test: (c) => phaseRank(c.phase) >= 1,
  },
  {
    id: "pme",
    name: "PME",
    description: "Virou uma pequena empresa.",
    test: (c) => phaseRank(c.phase) >= 2,
  },
  {
    id: "grande",
    name: "Grande empresa",
    description: "Chegou à grande empresa.",
    test: (c) => phaseRank(c.phase) >= 3,
  },
  {
    id: "filial",
    name: "Expansão",
    description: "Abriu a primeira filial.",
    test: (c) => c.branches >= 1,
  },
  {
    id: "rede",
    name: "Rede regional",
    description: "Cinco filiais abertas.",
    test: (c) => c.branches >= 5,
  },
  {
    id: "lider",
    name: "Líder de mercado",
    description: "Maior participação na região-sede.",
    test: (c) => c.marketPosition === 1,
  },
  {
    id: "cem-dias",
    name: "Cem dias",
    description: "Chegou ao dia 100.",
    test: (c) => c.day >= 100,
  },
  {
    id: "um-ano",
    name: "Um ano de empresa",
    description: "Completou 360 dias.",
    test: (c) => c.day >= 360,
  },
  {
    id: "sem-divida",
    name: "Sem dívidas",
    description: "Quitou todos os empréstimos.",
    test: (c) => c.loans === 0 && c.day > 30,
  },
  {
    id: "recuperacao",
    name: "Recuperação judicial superada",
    description: "Voltou ao azul dentro do prazo da recuperação.",
    test: (c) => c.recoveries >= 1,
  },
  {
    id: "meta",
    name: "Meta alcançada",
    description: "Cumpriu uma meta de longo prazo do objetivo.",
    test: (c) => c.goalsReached >= 1,
  },
  {
    id: "primeira-conversa",
    name: "Escuta ativa",
    description: "Conversou individualmente com alguém da equipe.",
    test: (c) => (c.talks ?? 0) >= 1,
  },
  {
    id: "primeiro-lider",
    name: "Liderança formada",
    description: "Promoveu o primeiro líder de setor.",
    test: (c) => (c.leaders ?? 0) >= 1,
  },
  {
    id: "quatro-lideres",
    name: "Diretoria completa",
    description: "Formou um líder em cada um dos quatro setores.",
    test: (c) => (c.leaders ?? 0) >= 4,
  },
  {
    id: "inteligencia-mercado",
    name: "Olho no concorrente",
    description: "Contratou inteligência ou lançou contra-ataque sobre um rival.",
    test: (c) => (c.marketActions ?? 0) >= 1,
  },
  {
    id: "primeira-aquisicao",
    name: "Tubarão do setor",
    description: "Adquiriu um concorrente via M&A.",
    test: (c) => (c.acquisitions ?? 0) >= 1,
  },
];

export function newlyUnlocked(unlocked: string[], ctx: AchievementContext): Achievement[] {
  return achievements.filter(
    (achievement) => !unlocked.includes(achievement.id) && achievement.test(ctx),
  );
}
