// Catálogo de eventos. Cada evento tem gatilho (aleatório, sazonal, condição ou cadeia),
// 2 a 4 escolhas com efeitos imediatos e, quando faz sentido, consequências atrasadas e prazo.
// Valores de caixa são dados em meses de receita para valerem em qualquer escala de empresa.

import type { AreaId } from "./team";
import { ECONOMIC_EVENT_COUNT, economicEventById } from "./economicEvents";

export type EventCategory =
  "cliente" | "proposta" | "equipe" | "noticia" | "crise" | "governo" | "macro";

export type EventTrigger = "aleatorio" | "sazonal" | "condicao" | "cadeia";
export type Risk = "baixo" | "médio" | "alto";

export type MailDraft = { sender: string; subject: string; body: string };

export type Effect = {
  /** Caixa em meses de receita: positivo entra, negativo sai. */
  cashMonths?: number | undefined;
  reputation?: number | undefined;
  morale?: number | undefined;
  quality?: number | undefined;
  /** Ajuste permanente do nível salarial (0,1 = +10%). */
  wage?: number | undefined;
  /** Reajuste salarial individual do funcionário envolvido no evento (0,1 = +10%). */
  personWage?: number | undefined;
  /** Variação na moral individual do funcionário envolvido no evento. */
  personMorale?: number | undefined;
  /** Dias de férias remuneradas concedidos ao funcionário envolvido no evento. */
  personVacationDays?: number | undefined;
  /** Funcionário envolvido pede demissão. */
  personQuit?: boolean | undefined;
  /** Participação societária cedida, em pontos percentuais (20 = 20%). */
  equity?: number | undefined;
  hire?: { area: AreaId; count: number } | undefined;
  dismiss?: { area: AreaId; count: number } | undefined;
  modifier?:
    | {
        days: number;
        label: string;
        demandPct?: number | undefined;
        capacityPct?: number | undefined;
        costPct?: number | undefined;
      }
    | undefined;
  /** Macroeconomia: pontos percentuais para Selic e inflação, percentual para o câmbio. */
  selic?: number | undefined;
  inflation?: number | undefined;
  exchangePct?: number | undefined;
  mail?: MailDraft | undefined;
};

export type DelayedEffect = {
  inDays: number;
  chance?: number | undefined;
  effects: Effect[];
  followUp?: string | undefined;
};

export type EventChoice = {
  id: string;
  label: string;
  hint?: string | undefined;
  risk?: Risk | undefined;
  /** Caixa mínimo, em meses de receita, para a escolha estar disponível. */
  requiresCashMonths?: number | undefined;
  effects: Effect[];
  later?: DelayedEffect[] | undefined;
};

export type EventContext = {
  company: {
    sector: string;
    difficulty: string;
    macro: boolean;
    realCompanyId?: string | undefined;
  };
  day: number;
  month: number;
  dayOfMonth: number;
  /** Caixa disponível, em meses de receita. */
  cashMonths: number;
  reputation: number;
  morale: number;
  quality: number;
  capacityLevel: number;
  /** Total de pessoas sobre o total inicial (1 = equipe do começo). */
  headcountRatio: number;
  selic: number;
  inflation: number;
  exchange: number;
  /** Dívida em meses de receita. */
  debtMonths: number;
  /** Demanda reprimida do último dia sobre a demanda do dia. */
  unmetShare: number;
  activeCampaigns: number;
  resolved: string[];
};

export type GameEvent = {
  id: string;
  category: EventCategory;
  trigger: EventTrigger;
  title: string;
  sender: string;
  body: string;
  sectors?: string[] | undefined;
  weight?: number | undefined;
  minDay?: number | undefined;
  once?: boolean | undefined;
  cooldownDays?: number | undefined;
  crisis?: boolean | undefined;
  when?: ((ctx: EventContext) => boolean) | undefined;
  month?: number | undefined;
  dayOfMonth?: number | undefined;
  /** Prazo em dias; ao expirar, os efeitos de `ignore` são aplicados. */
  expiryDays?: number | undefined;
  ignore?: Effect[] | undefined;
  choices: EventChoice[];
};

const none: Effect[] = [];

/**
 * Os valores de caixa do catálogo são escritos para leitura fácil (0,5 = meio mês de receita)
 * e multiplicados por esta escala, para que um evento não valha meses de lucro líquido.
 */
export const EVENT_CASH_SCALE = 0.6;

export const eventCatalog: GameEvent[] = [
  // ------------------------------------------------------------------ gerais
  {
    id: "cliente-pedido-grande",
    category: "cliente",
    trigger: "aleatorio",
    minDay: 4,
    cooldownDays: 45,
    title: "Pedido grande para esta semana",
    sender: "Comercial",
    body: "Um cliente quer comprar 500 unidades com entrega em 10 dias. O volume é quase um mês de vendas, mas o prazo exige a operação inteira.",
    choices: [
      {
        id: "desconto",
        label: "Aceitar com 10% de desconto",
        hint: "Margem menor, cliente satisfeito e operação apertada.",
        risk: "baixo",
        effects: [
          { cashMonths: 0.4, reputation: 2 },
          { modifier: { days: 10, label: "Pedido grande em andamento", capacityPct: -0.15 } },
        ],
      },
      {
        id: "integral",
        label: "Aceitar pelo preço cheio",
        hint: "Mais receita, com risco de atraso e reclamação.",
        risk: "alto",
        effects: [{ cashMonths: 0.5, reputation: -2 }],
        later: [
          {
            inDays: 5,
            chance: 0.5,
            effects: [
              { reputation: -4 },
              {
                mail: {
                  sender: "Atendimento",
                  subject: "Cliente reclama de atraso",
                  body: "O pedido grande atrasou e o cliente já está falando mal da empresa. A reputação sentiu.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "metade",
        label: "Negociar metade do volume",
        risk: "baixo",
        effects: [{ cashMonths: 0.2, reputation: 1 }],
      },
      {
        id: "recusar",
        label: "Recusar o pedido",
        hint: "Sem risco e sem receita.",
        effects: none,
      },
    ],
  },
  {
    id: "cliente-reclamacao",
    category: "cliente",
    trigger: "aleatorio",
    cooldownDays: 30,
    expiryDays: 3,
    ignore: [{ reputation: -5 }],
    title: "Cliente insatisfeito nas redes",
    sender: "Atendimento",
    body: "Um cliente publicou uma reclamação sobre atraso e qualidade. O post está ganhando compartilhamentos.",
    choices: [
      {
        id: "resolver",
        label: "Resolver e pedir desculpas",
        risk: "baixo",
        effects: [{ cashMonths: -0.08, reputation: 2 }],
      },
      {
        id: "reembolso",
        label: "Reembolsar integralmente",
        risk: "baixo",
        effects: [{ cashMonths: -0.2, reputation: 4 }],
      },
      { id: "ignorar", label: "Não responder", risk: "médio", effects: [{ reputation: -5 }] },
    ],
  },
  {
    id: "cliente-parceria",
    category: "cliente",
    trigger: "aleatorio",
    minDay: 10,
    cooldownDays: 60,
    title: "Parceria de longo prazo",
    sender: "Comercial",
    body: "Uma rede quer incluir seu produto no catálogo dela. O contrato exige desconto, mas garante demanda estável por um tempo.",
    choices: [
      {
        id: "fechar",
        label: "Fechar a parceria",
        risk: "baixo",
        effects: [
          { cashMonths: 0.2, reputation: 1 },
          { modifier: { days: 30, label: "Parceria comercial", demandPct: 0.12 } },
        ],
      },
      { id: "recusar", label: "Manter o preço cheio", effects: none },
    ],
  },
  {
    id: "cliente-renovacao",
    category: "cliente",
    trigger: "condicao",
    cooldownDays: 60,
    when: (ctx) => ctx.reputation >= 55 && ctx.day >= 15,
    title: "Renovação de contrato anual",
    sender: "Comercial",
    body: "Um dos seus maiores clientes quer renovar por mais um ano. Pedem um desconto para fechar agora.",
    choices: [
      {
        id: "desconto",
        label: "Renovar com desconto",
        risk: "baixo",
        effects: [{ cashMonths: 0.8, reputation: 1 }],
      },
      {
        id: "cheio",
        label: "Renovar pelo preço cheio",
        risk: "médio",
        effects: [{ cashMonths: 0.6, reputation: -2 }],
        later: [{ inDays: 8, chance: 0.4, effects: [{ reputation: -2 }] }],
      },
      { id: "recusar", label: "Não renovar", effects: none },
    ],
  },
  {
    id: "cliente-inadimplencia",
    category: "cliente",
    trigger: "aleatorio",
    minDay: 12,
    cooldownDays: 50,
    title: "Cliente atrasa o pagamento",
    sender: "Finanças",
    body: "Um cliente não pagou a fatura vencida na semana passada. O valor representa quase meio mês de receita.",
    choices: [
      {
        id: "cobrar",
        label: "Cobrar com firmeza",
        risk: "médio",
        effects: none,
        later: [
          {
            inDays: 6,
            chance: 0.7,
            effects: [
              { cashMonths: 0.3 },
              {
                mail: {
                  sender: "Finanças",
                  subject: "Pagamento recebido",
                  body: "O cliente quitou a fatura em atraso depois da cobrança.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "renegociar",
        label: "Renegociar em parcelas",
        risk: "baixo",
        effects: [{ cashMonths: 0.12, reputation: 1 }],
      },
      {
        id: "esperar",
        label: "Esperar mais alguns dias",
        risk: "médio",
        effects: none,
        later: [{ inDays: 10, chance: 0.4, effects: [{ cashMonths: 0.25 }] }],
      },
    ],
  },
  {
    id: "proposta-investidor",
    category: "proposta",
    trigger: "condicao",
    cooldownDays: 90,
    when: (ctx) => ctx.day >= 25 && ctx.cashMonths < 2.5,
    title: "Fundo quer entrar na sua empresa",
    sender: "Investidor",
    body: "Um fundo oferece capital para acelerar o crescimento. Em troca, quer uma participação na empresa.",
    choices: [
      {
        id: "aceitar",
        label: "Aceitar o aporte",
        hint: "Caixa folgado, menos da empresa é sua.",
        risk: "baixo",
        effects: [{ cashMonths: 1.5, equity: 15, morale: 3 }],
      },
      {
        id: "contra",
        label: "Fazer contra-proposta",
        risk: "médio",
        effects: [{ cashMonths: 0.8, equity: 6 }],
        later: [
          {
            inDays: 5,
            chance: 0.5,
            effects: [
              {
                mail: {
                  sender: "Investidor",
                  subject: "Fundo recusou a contra-proposta",
                  body: "O fundo considerou o valor pedido alto demais e desistiu do negócio.",
                },
              },
            ],
          },
        ],
      },
      { id: "recusar", label: "Recusar e seguir sozinho", risk: "baixo", effects: [{ morale: 2 }] },
    ],
  },
  {
    id: "proposta-sociedade",
    category: "proposta",
    trigger: "aleatorio",
    minDay: 30,
    cooldownDays: 90,
    title: "Sócio estratégico",
    sender: "Investidor",
    body: "Um executivo experiente quer entrar como sócio e ajudar na operação. Pede participação e promete resultados em duas semanas.",
    choices: [
      {
        id: "aceitar",
        label: "Aceitar o sócio",
        risk: "médio",
        effects: [{ equity: 10, morale: 4, quality: 2 }],
        later: [{ inDays: 15, effects: [], followUp: "equipe-conflito" }],
      },
      { id: "recusar", label: "Recusar", effects: none },
    ],
  },
  {
    id: "proposta-credito",
    category: "proposta",
    trigger: "aleatorio",
    minDay: 8,
    cooldownDays: 60,
    title: "Linha de crédito pré-aprovada",
    sender: "Banco",
    body: "Seu banco oferece um crédito ponte com desconto na taxa. O valor ajuda o caixa, mas a parcela vence em 30 dias.",
    choices: [
      {
        id: "pegar",
        label: "Pegar o crédito",
        risk: "médio",
        effects: [{ cashMonths: 0.6 }],
        later: [
          {
            inDays: 30,
            effects: [
              { cashMonths: -0.7 },
              {
                mail: {
                  sender: "Banco",
                  subject: "Parcela do crédito ponte debitada",
                  body: "A parcela do crédito ponte foi debitada do caixa.",
                },
              },
            ],
          },
        ],
      },
      { id: "recusar", label: "Recusar", effects: none },
    ],
  },
  {
    id: "equipe-aumento",
    category: "equipe",
    trigger: "condicao",
    cooldownDays: 45,
    when: (ctx) => ctx.morale < 62 && ctx.day >= 10,
    title: "Pedido de aumento",
    sender: "Equipe",
    body: "Uma das pessoas mais experientes da equipe pediu aumento. Sem ele, a saída é uma possibilidade real.",
    choices: [
      {
        id: "conceder",
        label: "Conceder 10% a todos",
        risk: "baixo",
        effects: [{ wage: 0.1, morale: 10 }],
      },
      {
        id: "individual",
        label: "Aumentar só quem pediu",
        risk: "médio",
        effects: [{ wage: 0.04, morale: 4 }],
        later: [
          {
            inDays: 7,
            chance: 0.5,
            effects: [
              { morale: -5 },
              {
                mail: {
                  sender: "RH",
                  subject: "Descontentamento no time",
                  body: "O aumento individual gerou comparação e ressentimento na equipe.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "negar",
        label: "Negar o aumento",
        risk: "alto",
        effects: [{ morale: -8 }],
        later: [
          {
            inDays: 10,
            chance: 0.5,
            effects: [{ dismiss: { area: "dev", count: 1 }, morale: -3 }],
          },
        ],
      },
      {
        id: "prometer",
        label: "Prometer para o próximo trimestre",
        risk: "alto",
        effects: [{ morale: 2 }],
        later: [
          {
            inDays: 30,
            effects: [
              { morale: -10 },
              {
                mail: {
                  sender: "RH",
                  subject: "Promessa não cumprida",
                  body: "O aumento prometido não veio e a equipe se sentiu enganada.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "equipe-projeto",
    category: "equipe",
    trigger: "aleatorio",
    minDay: 6,
    cooldownDays: 50,
    title: "Projeto paralelo da equipe",
    sender: "Equipe",
    body: "O time quer testar uma ideia nova nas horas livres. Pode melhorar o produto, mas dispersa o foco.",
    choices: [
      {
        id: "apoiar",
        label: "Apoiar o projeto",
        risk: "baixo",
        effects: [{ cashMonths: -0.15, quality: 3, morale: 4 }],
      },
      {
        id: "tarde",
        label: "Liberar uma tarde por semana",
        risk: "baixo",
        effects: [{ quality: 1, morale: 2 }],
      },
      { id: "foco", label: "Manter o foco no atual", risk: "baixo", effects: [{ morale: -3 }] },
    ],
  },
  {
    id: "equipe-treinamento",
    category: "equipe",
    trigger: "aleatorio",
    cooldownDays: 60,
    title: "Treinamento da equipe",
    sender: "RH",
    body: "Uma consultoria oferece um treinamento técnico de uma semana. O custo é alto, mas a equipe ganha produtividade por um tempo.",
    choices: [
      {
        id: "investir",
        label: "Investir no treinamento",
        risk: "baixo",
        effects: [
          { cashMonths: -0.25, morale: 6 },
          { modifier: { days: 30, label: "Equipe treinada", capacityPct: 0.06 } },
        ],
      },
      { id: "adiar", label: "Adiar para o próximo ano", risk: "baixo", effects: [{ morale: -2 }] },
    ],
  },
  {
    id: "equipe-conflito",
    category: "equipe",
    trigger: "aleatorio",
    cooldownDays: 45,
    title: "Conflito entre áreas",
    sender: "RH",
    body: "Comercial e Operações estão em disputa por prioridades. O clima azedou e as entregas atrasam.",
    choices: [
      { id: "mediar", label: "Mediar a conversa", risk: "baixo", effects: [{ morale: 3 }] },
      {
        id: "trocar",
        label: "Trocar a liderança de uma área",
        risk: "médio",
        effects: [{ morale: -4 }],
        later: [{ inDays: 12, effects: [{ morale: 7, quality: 1 }] }],
      },
      {
        id: "ignorar",
        label: "Deixar resolverem sozinhos",
        risk: "médio",
        effects: [
          { morale: -8 },
          { modifier: { days: 7, label: "Conflito interno", capacityPct: -0.08 } },
        ],
      },
    ],
  },
  {
    id: "equipe-greve",
    category: "equipe",
    trigger: "condicao",
    crisis: true,
    cooldownDays: 40,
    expiryDays: 2,
    when: (ctx) => ctx.morale < 30,
    ignore: [{ reputation: -3 }, { modifier: { days: 5, label: "Greve", capacityPct: -0.5 } }],
    title: "Greve na operação",
    sender: "Equipe",
    body: "A equipe parou. A produção está reduzida e os clientes já percebem o atraso.",
    choices: [
      {
        id: "conceder",
        label: "Conceder aumento de 15%",
        risk: "baixo",
        effects: [{ wage: 0.15, morale: 18, cashMonths: -0.1 }],
      },
      {
        id: "negociar",
        label: "Negociar aos poucos",
        risk: "médio",
        effects: none,
        later: [
          {
            inDays: 4,
            chance: 0.55,
            effects: [
              { morale: 10 },
              {
                mail: {
                  sender: "RH",
                  subject: "Acordo fechado",
                  body: "A negociação funcionou e a equipe voltou ao trabalho.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "esperar",
        label: "Aguardar a volta ao trabalho",
        risk: "alto",
        effects: [{ reputation: -4 }, { modifier: { days: 8, label: "Greve", capacityPct: -0.5 } }],
      },
    ],
  },
  {
    id: "noticia-aquecido",
    category: "noticia",
    trigger: "aleatorio",
    cooldownDays: 70,
    title: "Setor aquecido",
    sender: "Mercado",
    body: "Uma onda de demanda está aquecendo o setor. Quem tiver capacidade e estoque vende mais nas próximas semanas.",
    choices: [
      {
        id: "aproveitar",
        label: "Preparar a operação para vender mais",
        risk: "baixo",
        effects: [
          { cashMonths: -0.12 },
          { modifier: { days: 14, label: "Setor aquecido", demandPct: 0.18, capacityPct: 0.1 } },
        ],
      },
      {
        id: "observar",
        label: "Apenas observar",
        risk: "baixo",
        effects: [{ modifier: { days: 14, label: "Setor aquecido", demandPct: 0.08 } }],
      },
    ],
  },
  {
    id: "noticia-concorrente",
    category: "noticia",
    trigger: "aleatorio",
    minDay: 10,
    cooldownDays: 60,
    title: "Concorrente corta preços",
    sender: "Mercado",
    body: "Um concorrente reduziu os preços em 15% e está fazendo campanha. Parte dos seus clientes pode migrar.",
    choices: [
      {
        id: "reagir",
        label: "Reagir com promoção",
        risk: "médio",
        effects: [
          { reputation: 1 },
          { modifier: { days: 15, label: "Guerra de preços", demandPct: 0.1, costPct: 0.06 } },
        ],
      },
      {
        id: "qualidade",
        label: "Reforçar a qualidade",
        risk: "baixo",
        effects: [{ cashMonths: -0.15, quality: 2, reputation: 2 }],
      },
      {
        id: "manter",
        label: "Manter preço e posicionamento",
        risk: "médio",
        effects: [{ modifier: { days: 15, label: "Concorrente agressivo", demandPct: -0.1 } }],
      },
    ],
  },
  {
    id: "noticia-inovacao",
    category: "noticia",
    trigger: "aleatorio",
    minDay: 20,
    cooldownDays: 90,
    title: "Nova tecnologia no setor",
    sender: "Mercado",
    body: "Uma ferramenta nova promete cortar custos de produção. Ainda é cara e instável, mas quem adotar cedo ganha eficiência.",
    choices: [
      {
        id: "adotar",
        label: "Adotar agora",
        risk: "médio",
        effects: [
          { cashMonths: -0.4, quality: 2 },
          { modifier: { days: 45, label: "Nova tecnologia", costPct: -0.08 } },
        ],
      },
      {
        id: "testar",
        label: "Testar em pequena escala",
        risk: "baixo",
        effects: [{ cashMonths: -0.1 }],
        later: [
          {
            inDays: 15,
            chance: 0.6,
            effects: [
              { quality: 2 },
              { modifier: { days: 30, label: "Nova tecnologia", costPct: -0.04 } },
            ],
          },
        ],
      },
      { id: "esperar", label: "Esperar amadurecer", effects: none },
    ],
  },
  {
    id: "noticia-midia",
    category: "noticia",
    trigger: "aleatorio",
    cooldownDays: 80,
    title: "Repórter quer entrevistar você",
    sender: "Imprensa",
    body: "Um veículo do setor quer publicar um perfil da sua empresa. A entrevista pode ser uma vitrine ou um risco, dependendo do que você disser.",
    choices: [
      {
        id: "entrevistar",
        label: "Dar a entrevista",
        risk: "médio",
        effects: none,
        later: [
          {
            inDays: 5,
            chance: 0.65,
            effects: [
              { reputation: 6 },
              {
                mail: {
                  sender: "Imprensa",
                  subject: "Matéria elogiosa",
                  body: "O perfil da sua empresa foi publicado com destaque positivo.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "assessoria",
        label: "Levar a assessoria",
        risk: "baixo",
        effects: [{ cashMonths: -0.08, reputation: 3 }],
      },
      { id: "recusar", label: "Recusar", effects: none },
    ],
  },
  {
    id: "crise-sistema",
    category: "crise",
    trigger: "aleatorio",
    minDay: 10,
    cooldownDays: 45,
    expiryDays: 1,
    ignore: [
      { reputation: -4 },
      { modifier: { days: 3, label: "Sistema fora do ar", capacityPct: -0.5 } },
    ],
    title: "Sistema fora do ar",
    sender: "Operações",
    body: "A operação parou no meio do expediente. Pedidos estão acumulando e os clientes começam a reclamar.",
    choices: [
      {
        id: "suporte",
        label: "Contratar suporte emergencial",
        risk: "baixo",
        effects: [{ cashMonths: -0.3, reputation: -1 }],
      },
      {
        id: "interno",
        label: "Resolver com a equipe interna",
        risk: "médio",
        effects: [
          { morale: -5 },
          { modifier: { days: 2, label: "Sistema instável", capacityPct: -0.4 } },
        ],
      },
      {
        id: "compensar",
        label: "Compensar os clientes",
        risk: "baixo",
        effects: [{ cashMonths: -0.45, reputation: 2 }],
      },
    ],
  },
  {
    id: "crise-vazamento",
    category: "crise",
    trigger: "aleatorio",
    minDay: 40,
    once: true,
    expiryDays: 2,
    ignore: [{ cashMonths: -0.5, reputation: -8 }],
    title: "Vazamento de dados de clientes",
    sender: "Segurança",
    body: "Dados de clientes foram expostos. A notificação é obrigatória e o prazo legal já está correndo.",
    choices: [
      {
        id: "notificar",
        label: "Notificar e corrigir",
        risk: "baixo",
        effects: [{ cashMonths: -0.6, reputation: -3 }],
      },
      {
        id: "seguro",
        label: "Acionar o seguro",
        risk: "médio",
        effects: [{ cashMonths: -0.2, reputation: -6 }],
      },
      {
        id: "silenciar",
        label: "Tentar conter sem notificar",
        risk: "alto",
        effects: none,
        later: [{ inDays: 15, chance: 0.6, effects: [], followUp: "cadeia-processo" }],
      },
    ],
  },
  {
    id: "crise-fornecedor",
    category: "crise",
    trigger: "aleatorio",
    minDay: 8,
    cooldownDays: 50,
    expiryDays: 2,
    ignore: [{ modifier: { days: 7, label: "Falta de insumo", capacityPct: -0.3 } }],
    title: "Fornecedor atrasa a entrega",
    sender: "Operações",
    body: "O fornecedor principal avisou que não entrega esta semana. Sem insumo, a operação perde capacidade.",
    choices: [
      {
        id: "trocar",
        label: "Trocar de fornecedor às pressas",
        risk: "médio",
        effects: [{ modifier: { days: 20, label: "Fornecedor emergencial", costPct: 0.08 } }],
      },
      {
        id: "expresso",
        label: "Pagar frete expresso",
        risk: "baixo",
        effects: [{ cashMonths: -0.25 }],
      },
      {
        id: "aguardar",
        label: "Aguardar a entrega",
        risk: "médio",
        effects: [{ modifier: { days: 7, label: "Falta de insumo", capacityPct: -0.25 } }],
      },
    ],
  },
  {
    id: "crise-fraude",
    category: "crise",
    trigger: "aleatorio",
    minDay: 30,
    cooldownDays: 120,
    expiryDays: 3,
    ignore: [{ cashMonths: -0.4 }],
    title: "Suspeita de fraude interna",
    sender: "Finanças",
    body: "Uma auditoria encontrou lançamentos suspeitos. Alguém da equipe pode estar desviando recursos.",
    choices: [
      {
        id: "demitir",
        label: "Demitir os envolvidos",
        risk: "médio",
        effects: [{ dismiss: { area: "comercial", count: 1 }, morale: -5, cashMonths: -0.15 }],
      },
      {
        id: "investigar",
        label: "Investigar com calma",
        risk: "médio",
        effects: [{ cashMonths: -0.1 }],
        later: [
          {
            inDays: 10,
            chance: 0.5,
            effects: [
              { cashMonths: 0.3 },
              {
                mail: {
                  sender: "Finanças",
                  subject: "Valores recuperados",
                  body: "A investigação terminou e parte do desvio foi recuperada.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "abafar",
        label: "Abafar o caso",
        risk: "alto",
        effects: none,
        later: [{ inDays: 20, chance: 0.5, effects: [], followUp: "cadeia-auditoria" }],
      },
    ],
  },
  {
    id: "governo-licitacao",
    category: "governo",
    trigger: "aleatorio",
    minDay: 15,
    cooldownDays: 75,
    title: "Licitação aberta",
    sender: "Governo",
    body: "Um órgão público abriu licitação para fornecer seu produto. A documentação exige preparo e o resultado sai em duas semanas.",
    choices: [
      {
        id: "participar",
        label: "Participar da licitação",
        risk: "médio",
        effects: [{ cashMonths: -0.15 }],
        later: [
          {
            inDays: 14,
            chance: 0.6,
            effects: [
              { cashMonths: 1.0, reputation: 3 },
              {
                mail: {
                  sender: "Governo",
                  subject: "Licitação vencida",
                  body: "Sua empresa venceu a licitação. O contrato entra em vigor neste mês.",
                },
              },
            ],
          },
        ],
      },
      { id: "nao", label: "Não participar", effects: none },
    ],
  },
  {
    id: "governo-fiscalizacao",
    category: "governo",
    trigger: "aleatorio",
    minDay: 20,
    cooldownDays: 90,
    expiryDays: 2,
    ignore: [{ cashMonths: -0.5 }],
    title: "Fiscalização do trabalho",
    sender: "Governo",
    body: "Uma fiscalização está na recepção. Há pendências menores que podem ser regularizadas na hora.",
    choices: [
      {
        id: "regularizar",
        label: "Regularizar agora",
        risk: "baixo",
        effects: [{ cashMonths: -0.25, morale: 3 }],
      },
      {
        id: "recorrer",
        label: "Recorrer",
        risk: "médio",
        effects: none,
        later: [
          {
            inDays: 15,
            chance: 0.5,
            effects: [
              { cashMonths: -0.5 },
              {
                mail: {
                  sender: "Governo",
                  subject: "Multa aplicada",
                  body: "O recurso foi negado e a multa foi aplicada.",
                },
              },
            ],
          },
        ],
      },
      { id: "multa", label: "Aceitar a multa", risk: "baixo", effects: [{ cashMonths: -0.35 }] },
    ],
  },
  {
    id: "governo-incentivo",
    category: "governo",
    trigger: "aleatorio",
    minDay: 12,
    cooldownDays: 100,
    title: "Incentivo fiscal",
    sender: "Governo",
    body: "Um programa de incentivo oferece crédito para empresas do setor. A adesão exige manter os empregos.",
    choices: [
      {
        id: "aderir",
        label: "Aderir ao programa",
        risk: "baixo",
        effects: [{ cashMonths: 0.3, morale: 2 }],
      },
      { id: "nao", label: "Não aderir", effects: none },
    ],
  },

  // ------------------------------------------------------------------ tecnologia
  {
    id: "tech-bug",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["tech"],
    minDay: 6,
    cooldownDays: 40,
    expiryDays: 1,
    ignore: [{ reputation: -6 }],
    title: "Bug em produção",
    sender: "Desenvolvimento",
    body: "Um erro no sistema está afetando clientes. Cada hora de espera custa mais reclamações.",
    choices: [
      {
        id: "hotfix",
        label: "Parar tudo para corrigir",
        risk: "baixo",
        effects: [{ cashMonths: -0.1, morale: -3 }],
      },
      {
        id: "rollback",
        label: "Voltar para a versão anterior",
        risk: "médio",
        effects: [{ modifier: { days: 3, label: "Versão anterior", capacityPct: -0.2 } }],
      },
      { id: "ignorar", label: "Corrigir depois", risk: "alto", effects: [{ reputation: -6 }] },
    ],
  },
  {
    id: "tech-seguranca",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["tech"],
    minDay: 25,
    cooldownDays: 90,
    title: "Vulnerabilidade crítica",
    sender: "Segurança",
    body: "Pesquisadores divulgaram uma falha grave que afeta seu produto. A correção é simples, mas exige divulgação.",
    choices: [
      {
        id: "patch",
        label: "Corrigir e divulgar",
        risk: "baixo",
        effects: [{ cashMonths: -0.2, quality: 1 }],
      },
      {
        id: "bounty",
        label: "Pagar recompensa e auditar",
        risk: "baixo",
        effects: [{ cashMonths: -0.3, reputation: 2 }],
      },
      { id: "adiar", label: "Adiar a correção", risk: "alto", effects: [{ reputation: -7 }] },
    ],
  },
  {
    id: "tech-churn",
    category: "cliente",
    trigger: "condicao",
    sectors: ["tech"],
    cooldownDays: 50,
    when: (ctx) => ctx.reputation < 48,
    title: "Churn de assinantes",
    sender: "Comercial",
    body: "Mais clientes estão cancelando do que o normal. A causa parece ser a experiência nos primeiros dias de uso.",
    choices: [
      {
        id: "retencao",
        label: "Campanha de retenção",
        risk: "baixo",
        effects: [{ cashMonths: -0.2, reputation: 4 }],
      },
      {
        id: "onboarding",
        label: "Melhorar o onboarding",
        risk: "baixo",
        effects: [{ quality: 2, morale: -3 }],
      },
      {
        id: "nada",
        label: "Não fazer nada",
        risk: "médio",
        effects: [
          { reputation: -4 },
          { modifier: { days: 15, label: "Churn elevado", demandPct: -0.08 } },
        ],
      },
    ],
  },
  {
    id: "tech-rodada",
    category: "proposta",
    trigger: "condicao",
    sectors: ["tech"],
    cooldownDays: 120,
    when: (ctx) => ctx.day >= 30 && ctx.reputation >= 55,
    title: "Rodada de investimento",
    sender: "Investidor",
    body: "A tração da sua empresa chamou atenção. Um fundo quer liderar uma rodada para acelerar o produto.",
    choices: [
      {
        id: "aceitar",
        label: "Aceitar a rodada",
        risk: "baixo",
        effects: [{ cashMonths: 2, equity: 20 }],
      },
      {
        id: "anjo",
        label: "Buscar um investidor-anjo",
        risk: "médio",
        effects: [{ cashMonths: 1, equity: 8 }],
      },
      { id: "recusar", label: "Recusar", risk: "baixo", effects: [{ morale: 2 }] },
    ],
  },
  {
    id: "tech-usuarios",
    category: "noticia",
    trigger: "aleatorio",
    sectors: ["tech"],
    cooldownDays: 70,
    title: "Crescimento de usuários",
    sender: "Mercado",
    body: "O interesse pelo seu produto disparou. A infraestrutura atual pode não dar conta do novo volume.",
    choices: [
      {
        id: "escalar",
        label: "Escalar a infraestrutura",
        risk: "baixo",
        effects: [
          { cashMonths: -0.3 },
          { modifier: { days: 20, label: "Crescimento de usuários", demandPct: 0.12 } },
        ],
      },
      {
        id: "manter",
        label: "Manter como está",
        risk: "médio",
        effects: [{ modifier: { days: 20, label: "Crescimento de usuários", demandPct: 0.05 } }],
      },
    ],
  },
  {
    id: "tech-ia",
    category: "noticia",
    trigger: "aleatorio",
    sectors: ["tech"],
    minDay: 35,
    cooldownDays: 120,
    title: "Nova IA generativa",
    sender: "Mercado",
    body: "Uma nova ferramenta de IA promete acelerar o desenvolvimento. Integrar agora dá vantagem, mas o custo é alto.",
    choices: [
      {
        id: "integrar",
        label: "Integrar ao produto",
        risk: "médio",
        effects: [{ cashMonths: -0.45, quality: 4 }],
      },
      {
        id: "testar",
        label: "Testar internamente",
        risk: "baixo",
        effects: [{ cashMonths: -0.1 }],
        later: [{ inDays: 12, chance: 0.6, effects: [{ quality: 2 }] }],
      },
      { id: "ignorar", label: "Ignorar por enquanto", effects: none },
    ],
  },
  {
    id: "tech-open-source",
    category: "proposta",
    trigger: "aleatorio",
    sectors: ["tech"],
    minDay: 15,
    cooldownDays: 90,
    title: "Comunidade open source",
    sender: "Desenvolvimento",
    body: "A comunidade quer que parte do código seja aberta. Isso atrai talentos e confiança, mas expõe o produto.",
    choices: [
      {
        id: "abrir",
        label: "Abrir parte do código",
        risk: "médio",
        effects: [{ reputation: 5, morale: 4, quality: -1 }],
      },
      {
        id: "fechado",
        label: "Manter o código fechado",
        risk: "baixo",
        effects: [{ reputation: -1 }],
      },
    ],
  },

  // ------------------------------------------------------------------ varejo
  {
    id: "retail-black-friday",
    category: "noticia",
    trigger: "sazonal",
    sectors: ["retail"],
    month: 11,
    dayOfMonth: 20,
    title: "Black Friday chegando",
    sender: "Comercial",
    body: "A Black Friday é a maior data do ano para o varejo. Estoque e campanha definem quanto você vai vender.",
    choices: [
      {
        id: "estoque",
        label: "Estoque extra e campanha forte",
        risk: "médio",
        effects: [
          { cashMonths: -0.5 },
          { modifier: { days: 10, label: "Black Friday", demandPct: 0.3, capacityPct: 0.1 } },
        ],
      },
      {
        id: "campanha",
        label: "Só a campanha",
        risk: "baixo",
        effects: [
          { cashMonths: -0.2 },
          { modifier: { days: 10, label: "Black Friday", demandPct: 0.15 } },
        ],
      },
      { id: "nada", label: "Não fazer nada especial", effects: none },
    ],
  },
  {
    id: "retail-natal",
    category: "noticia",
    trigger: "sazonal",
    sectors: ["retail"],
    month: 12,
    dayOfMonth: 10,
    title: "Temporada de Natal",
    sender: "Comercial",
    body: "As vendas de Natal começam a aparecer. A equipe já está no limite e a loja pode estender o horário.",
    choices: [
      {
        id: "temporarios",
        label: "Contratar temporários",
        risk: "baixo",
        effects: [
          { cashMonths: -0.3, morale: -2 },
          {
            modifier: { days: 15, label: "Temporada de Natal", demandPct: 0.2, capacityPct: 0.15 },
          },
        ],
      },
      {
        id: "horario",
        label: "Estender o horário da loja",
        risk: "médio",
        effects: [
          { morale: -5 },
          { modifier: { days: 15, label: "Temporada de Natal", demandPct: 0.12 } },
        ],
      },
      { id: "manter", label: "Manter a operação normal", effects: none },
    ],
  },
  {
    id: "retail-estoque",
    category: "crise",
    trigger: "condicao",
    sectors: ["retail"],
    cooldownDays: 30,
    when: (ctx) => ctx.unmetShare > 0.2,
    title: "Estoque insuficiente",
    sender: "Operações",
    body: "As prateleiras estão vazias e os clientes estão indo embora. A reposição leva alguns dias.",
    choices: [
      {
        id: "comprar",
        label: "Comprar reposição urgente",
        risk: "baixo",
        effects: [
          { cashMonths: -0.3 },
          { modifier: { days: 20, label: "Estoque reforçado", capacityPct: 0.15 } },
        ],
      },
      { id: "racionar", label: "Racionar as vendas", risk: "médio", effects: [{ reputation: -3 }] },
      {
        id: "aguardar",
        label: "Aguardar a reposição normal",
        risk: "médio",
        effects: [{ modifier: { days: 10, label: "Estoque baixo", capacityPct: -0.1 } }],
      },
    ],
  },
  {
    id: "retail-frete",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["retail"],
    cooldownDays: 60,
    title: "Greve dos caminhoneiros",
    sender: "Operações",
    body: "As estradas estão paradas e as entregas atrasaram. Sem frete, os pedidos não chegam aos clientes.",
    choices: [
      {
        id: "alternativo",
        label: "Contratar frete alternativo",
        risk: "baixo",
        effects: [{ cashMonths: -0.2 }],
      },
      {
        id: "renegociar",
        label: "Renegociar prazos com os clientes",
        risk: "médio",
        effects: [
          { reputation: -3 },
          { modifier: { days: 7, label: "Greve dos caminhoneiros", capacityPct: -0.1 } },
        ],
      },
      {
        id: "aguardar",
        label: "Aguardar a greve terminar",
        risk: "alto",
        effects: [{ modifier: { days: 7, label: "Greve dos caminhoneiros", capacityPct: -0.25 } }],
      },
    ],
  },
  {
    id: "retail-furto",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["retail"],
    minDay: 15,
    cooldownDays: 80,
    title: "Furto no estoque",
    sender: "Operações",
    body: "O inventário não fecha. A diferença é grande e ninguém sabe explicar.",
    choices: [
      {
        id: "seguranca",
        label: "Contratar segurança e monitorar",
        risk: "baixo",
        effects: [{ cashMonths: -0.15 }],
      },
      { id: "perda", label: "Aceitar como perda", risk: "médio", effects: [{ cashMonths: -0.25 }] },
      {
        id: "auditar",
        label: "Auditar a equipe",
        risk: "médio",
        effects: [{ cashMonths: -0.05, morale: -6 }],
      },
    ],
  },
  {
    id: "retail-avaliacao",
    category: "cliente",
    trigger: "aleatorio",
    sectors: ["retail"],
    cooldownDays: 45,
    title: "Avaliação no marketplace",
    sender: "Atendimento",
    body: "Sua loja recebeu uma avaliação de duas estrelas. O comentário cita atendimento lento e produto diferente do anunciado.",
    choices: [
      {
        id: "resolver",
        label: "Resolver e responder",
        risk: "baixo",
        effects: [{ cashMonths: -0.05, reputation: 3 }],
      },
      {
        id: "pedir",
        label: "Pedir uma nova avaliação",
        risk: "baixo",
        effects: [{ reputation: 1 }],
        later: [{ inDays: 7, chance: 0.5, effects: [{ reputation: 3 }] }],
      },
      { id: "ignorar", label: "Ignorar", risk: "médio", effects: [{ reputation: -3 }] },
    ],
  },
  {
    id: "retail-baixa-temporada",
    category: "noticia",
    trigger: "condicao",
    sectors: ["retail"],
    cooldownDays: 120,
    when: (ctx) => ctx.month === 2 || ctx.month === 7,
    title: "Baixa temporada",
    sender: "Mercado",
    body: "As vendas do setor caem nesta época do ano. É hora de promoções ou de cortar custos.",
    choices: [
      {
        id: "promocao",
        label: "Fazer promoções",
        risk: "baixo",
        effects: [
          { cashMonths: -0.1 },
          { modifier: { days: 15, label: "Promoções", demandPct: 0.1 } },
        ],
      },
      {
        id: "custos",
        label: "Cortar custos",
        risk: "médio",
        effects: [
          { morale: -3 },
          { modifier: { days: 15, label: "Custos reduzidos", costPct: -0.03 } },
        ],
      },
      { id: "manter", label: "Manter como está", effects: none },
    ],
  },

  // ------------------------------------------------------------------ alimentação
  {
    id: "food-validade",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["food"],
    cooldownDays: 50,
    title: "Lote próximo do vencimento",
    sender: "Operações",
    body: "Um lote de insumos vence em poucos dias. Se não for usado, vira perda.",
    choices: [
      {
        id: "descartar",
        label: "Descartar o lote",
        risk: "baixo",
        effects: [{ cashMonths: -0.2 }],
      },
      {
        id: "doar",
        label: "Doar para uma instituição",
        risk: "baixo",
        effects: [{ cashMonths: -0.05, reputation: 4, morale: 2 }],
      },
      {
        id: "desconto",
        label: "Vender com desconto",
        risk: "alto",
        effects: [{ cashMonths: 0.1 }],
        later: [{ inDays: 5, chance: 0.5, effects: [{ reputation: -6 }] }],
      },
    ],
  },
  {
    id: "food-vigilancia",
    category: "governo",
    trigger: "aleatorio",
    sectors: ["food"],
    minDay: 10,
    cooldownDays: 80,
    expiryDays: 2,
    ignore: [{ reputation: -3 }, { modifier: { days: 5, label: "Interdição", capacityPct: -0.6 } }],
    title: "Vigilância sanitária",
    sender: "Governo",
    body: "Uma equipe de fiscalização chegou para uma vistoria. Há pontos a corrigir na cozinha.",
    choices: [
      {
        id: "adequar",
        label: "Adequar tudo agora",
        risk: "baixo",
        effects: [{ cashMonths: -0.3, reputation: 2 }],
      },
      {
        id: "recurso",
        label: "Recorrer do auto",
        risk: "médio",
        effects: none,
        later: [{ inDays: 12, chance: 0.5, effects: [{ cashMonths: -0.4 }] }],
      },
      {
        id: "fechar",
        label: "Fechar temporariamente",
        risk: "médio",
        effects: [
          { reputation: -3 },
          { modifier: { days: 5, label: "Interdição", capacityPct: -0.6 } },
        ],
      },
    ],
  },
  {
    id: "food-avaliacao",
    category: "cliente",
    trigger: "aleatorio",
    sectors: ["food"],
    cooldownDays: 40,
    title: "Avaliação ruim de cliente",
    sender: "Atendimento",
    body: "Um cliente publicou uma foto do prato e escreveu que não voltaria. A avaliação já tem dezenas de curtidas.",
    choices: [
      {
        id: "ingrediente",
        label: "Trocar o ingrediente",
        risk: "baixo",
        effects: [{ cashMonths: -0.1, quality: 2 }],
      },
      {
        id: "treinar",
        label: "Treinar a equipe",
        risk: "baixo",
        effects: [{ cashMonths: -0.08, morale: 2, quality: 1 }],
      },
      {
        id: "responder",
        label: "Responder com educação",
        risk: "baixo",
        effects: [{ reputation: 1 }],
      },
      { id: "ignorar", label: "Ignorar", risk: "médio", effects: [{ reputation: -4 }] },
    ],
  },
  {
    id: "food-festival",
    category: "noticia",
    trigger: "sazonal",
    sectors: ["food"],
    month: 6,
    dayOfMonth: 12,
    title: "Festival gastronômico",
    sender: "Mercado",
    body: "A cidade recebe um festival gastronômico. Participar custa caro, mas coloca sua marca na frente de muita gente.",
    choices: [
      {
        id: "participar",
        label: "Participar do festival",
        risk: "baixo",
        effects: [
          { cashMonths: -0.2, reputation: 3 },
          { modifier: { days: 7, label: "Festival gastronômico", demandPct: 0.25 } },
        ],
      },
      { id: "nao", label: "Não participar", effects: none },
    ],
  },
  {
    id: "food-insumo",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["food"],
    cooldownDays: 55,
    title: "Alta do insumo",
    sender: "Operações",
    body: "O preço do insumo principal subiu 20%. Repassar ao preço pode afastar clientes.",
    choices: [
      {
        id: "trocar",
        label: "Trocar de fornecedor",
        risk: "médio",
        effects: [
          { quality: -2 },
          { modifier: { days: 20, label: "Fornecedor mais barato", costPct: -0.05 } },
        ],
      },
      {
        id: "absorver",
        label: "Absorver o custo",
        risk: "baixo",
        effects: [{ modifier: { days: 20, label: "Insumo caro", costPct: 0.08 } }],
      },
      {
        id: "reajustar",
        label: "Reajustar o preço",
        risk: "médio",
        effects: [
          { reputation: -3 },
          { modifier: { days: 15, label: "Preço reajustado", demandPct: -0.06 } },
        ],
      },
    ],
  },
  {
    id: "food-delivery",
    category: "proposta",
    trigger: "aleatorio",
    sectors: ["food"],
    minDay: 12,
    cooldownDays: 90,
    title: "Plataforma de delivery",
    sender: "Comercial",
    body: "Uma plataforma quer listar seu negócio. As vendas aumentam, mas a comissão é alta.",
    choices: [
      {
        id: "aderir",
        label: "Aderir à plataforma",
        risk: "baixo",
        effects: [{ modifier: { days: 30, label: "Delivery", demandPct: 0.15, costPct: 0.06 } }],
      },
      { id: "recusar", label: "Recusar", effects: none },
    ],
  },
  {
    id: "food-chef",
    category: "equipe",
    trigger: "aleatorio",
    sectors: ["food"],
    minDay: 15,
    cooldownDays: 70,
    title: "Chef pede aumento",
    sender: "Equipe",
    body: "A pessoa responsável pela cozinha recebeu uma proposta e quer um aumento para ficar.",
    choices: [
      {
        id: "conceder",
        label: "Conceder o aumento",
        risk: "baixo",
        effects: [{ wage: 0.08, morale: 6 }],
      },
      {
        id: "dividir",
        label: "Dividir a função",
        risk: "médio",
        effects: [{ wage: 0.03, morale: 2 }],
      },
      {
        id: "negar",
        label: "Negar",
        risk: "alto",
        effects: [{ morale: -6 }],
        later: [
          { inDays: 8, chance: 0.5, effects: [{ dismiss: { area: "operacoes", count: 1 } }] },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ indústria
  {
    id: "industry-manutencao",
    category: "crise",
    trigger: "condicao",
    sectors: ["industry"],
    cooldownDays: 45,
    when: (ctx) => ctx.capacityLevel >= 3,
    title: "Manutenção de máquina",
    sender: "Operações",
    body: "A máquina principal está fazendo barulho. Parar agora custa pouco; parar depois custa a produção.",
    choices: [
      {
        id: "preventiva",
        label: "Fazer a manutenção preventiva",
        risk: "baixo",
        effects: [
          { cashMonths: -0.2 },
          { modifier: { days: 3, label: "Manutenção", capacityPct: -0.1 } },
        ],
      },
      {
        id: "corretiva",
        label: "Esperar e consertar quando quebrar",
        risk: "médio",
        effects: none,
        later: [
          {
            inDays: 5,
            effects: [{ modifier: { days: 5, label: "Máquina parada", capacityPct: -0.4 } }],
          },
        ],
      },
      {
        id: "adiar",
        label: "Adiar indefinidamente",
        risk: "alto",
        effects: none,
        later: [
          {
            inDays: 15,
            chance: 0.5,
            effects: [
              { cashMonths: -0.3 },
              { modifier: { days: 7, label: "Máquina parada", capacityPct: -0.5 } },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "industry-materia",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["industry"],
    cooldownDays: 50,
    title: "Falta de matéria-prima",
    sender: "Operações",
    body: "O fornecedor de matéria-prima não tem estoque. A produção pode parar em uma semana.",
    choices: [
      {
        id: "importar",
        label: "Importar com custo maior",
        risk: "baixo",
        effects: [
          { cashMonths: -0.3 },
          { modifier: { days: 15, label: "Matéria-prima importada", costPct: 0.05 } },
        ],
      },
      {
        id: "substituto",
        label: "Usar um substituto",
        risk: "médio",
        effects: [{ quality: -3 }, { modifier: { days: 15, label: "Substituto", costPct: -0.03 } }],
      },
      {
        id: "parar",
        label: "Parar a produção",
        risk: "alto",
        effects: [{ modifier: { days: 10, label: "Produção parada", capacityPct: -0.35 } }],
      },
    ],
  },
  {
    id: "industry-acidente",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["industry"],
    minDay: 20,
    cooldownDays: 120,
    expiryDays: 2,
    ignore: [{ reputation: -8, morale: -8 }],
    title: "Acidente de trabalho",
    sender: "Operações",
    body: "Um trabalhador se machucou na linha de produção. A segurança da planta está em xeque.",
    choices: [
      {
        id: "corrigir",
        label: "Investigar e corrigir",
        risk: "baixo",
        effects: [{ cashMonths: -0.35, morale: 2 }],
      },
      {
        id: "indenizar",
        label: "Indenizar e revisar tudo",
        risk: "baixo",
        effects: [{ cashMonths: -0.5, morale: 1 }],
      },
      {
        id: "minimizar",
        label: "Minimizar o caso",
        risk: "alto",
        effects: [{ reputation: -8, morale: -8 }],
        later: [{ inDays: 20, chance: 0.5, effects: [{ cashMonths: -0.8 }] }],
      },
    ],
  },
  {
    id: "industry-certificacao",
    category: "governo",
    trigger: "aleatorio",
    sectors: ["industry"],
    minDay: 25,
    cooldownDays: 120,
    title: "Certificação ISO",
    sender: "Governo",
    body: "Uma certificadora oferece auditoria para a norma ISO. A certificação abre portas para clientes maiores.",
    choices: [
      {
        id: "certificar",
        label: "Certificar",
        risk: "baixo",
        effects: [{ cashMonths: -0.45, reputation: 5, quality: 2 }],
      },
      { id: "adiar", label: "Adiar", effects: none },
    ],
  },
  {
    id: "industry-exportacao",
    category: "proposta",
    trigger: "aleatorio",
    sectors: ["industry"],
    minDay: 30,
    cooldownDays: 100,
    title: "Pedido de exportação",
    sender: "Comercial",
    body: "Um comprador estrangeiro quer um lote grande. O pedido ocupa a planta e o pagamento demora.",
    choices: [
      {
        id: "aceitar",
        label: "Aceitar o pedido",
        risk: "médio",
        effects: [
          { cashMonths: 0.7 },
          { modifier: { days: 20, label: "Pedido de exportação", capacityPct: -0.15 } },
        ],
        later: [{ inDays: 25, chance: 0.4, effects: [{ reputation: 4 }] }],
      },
      { id: "recusar", label: "Recusar", effects: none },
    ],
  },
  {
    id: "industry-energia",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["industry"],
    cooldownDays: 60,
    title: "Alta da energia",
    sender: "Operações",
    body: "A conta de energia subiu e a margem da planta está apertando.",
    choices: [
      {
        id: "solar",
        label: "Investir em energia solar",
        risk: "baixo",
        effects: [
          { cashMonths: -0.6 },
          { modifier: { days: 60, label: "Energia solar", costPct: -0.06 } },
        ],
      },
      {
        id: "turno",
        label: "Reduzir o turno da noite",
        risk: "médio",
        effects: [
          { modifier: { days: 15, label: "Turno reduzido", capacityPct: -0.12, costPct: -0.04 } },
        ],
      },
      {
        id: "absorver",
        label: "Absorver o custo",
        risk: "baixo",
        effects: [{ modifier: { days: 30, label: "Energia cara", costPct: 0.07 } }],
      },
    ],
  },
  {
    id: "industry-lote",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["industry"],
    minDay: 15,
    cooldownDays: 70,
    title: "Lote com defeito",
    sender: "Qualidade",
    body: "A inspeção encontrou defeitos em um lote já produzido. Parte dele já foi enviada aos clientes.",
    choices: [
      {
        id: "recolher",
        label: "Recolher o lote",
        risk: "baixo",
        effects: [{ cashMonths: -0.4, reputation: 1 }],
      },
      {
        id: "retrabalhar",
        label: "Retrabalhar internamente",
        risk: "médio",
        effects: [{ cashMonths: -0.2, morale: -5 }],
      },
      {
        id: "enviar",
        label: "Enviar assim mesmo",
        risk: "alto",
        effects: none,
        later: [{ inDays: 10, chance: 0.6, effects: [{ cashMonths: -0.5, reputation: -10 }] }],
      },
    ],
  },

  // ------------------------------------------------------------------ macroeconomia
  {
    id: "macro-selic-alta",
    category: "macro",
    trigger: "aleatorio",
    minDay: 20,
    cooldownDays: 120,
    weight: 0.6,
    title: "Banco Central sobe a Selic",
    sender: "Banco Central",
    body: "O Banco Central elevou a taxa básica em 0,75 ponto percentual. O crédito fica mais caro para todos.",
    choices: [
      {
        id: "manter",
        label: "Seguir com o plano atual",
        risk: "baixo",
        effects: [{ selic: 0.0075 }],
      },
      {
        id: "caixa",
        label: "Reforçar o caixa agora",
        risk: "médio",
        effects: [{ selic: 0.0075, cashMonths: 0.4 }],
        later: [{ inDays: 30, effects: [{ cashMonths: -0.5 }] }],
      },
    ],
  },
  {
    id: "macro-selic-baixa",
    category: "macro",
    trigger: "aleatorio",
    minDay: 20,
    cooldownDays: 120,
    weight: 0.6,
    title: "Banco Central corta a Selic",
    sender: "Banco Central",
    body: "A taxa básica caiu 0,5 ponto percentual. É uma janela para investir com crédito mais barato.",
    choices: [
      {
        id: "investir",
        label: "Tomar crédito para investir",
        risk: "médio",
        effects: [{ selic: -0.005, cashMonths: 0.5 }],
        later: [{ inDays: 60, effects: [{ cashMonths: -0.6 }] }],
      },
      { id: "manter", label: "Manter o caixa", risk: "baixo", effects: [{ selic: -0.005 }] },
    ],
  },
  {
    id: "macro-inflacao",
    category: "macro",
    trigger: "aleatorio",
    minDay: 30,
    cooldownDays: 150,
    weight: 0.6,
    title: "Inflação acelera",
    sender: "Banco Central",
    body: "Os preços subiram acima do esperado. Salários, aluguel e contas ficam mais caros nos próximos meses.",
    choices: [
      {
        id: "reajustar",
        label: "Reajustar os preços",
        risk: "médio",
        effects: [
          { inflation: 0.015 },
          { modifier: { days: 20, label: "Preços reajustados", demandPct: -0.05 } },
        ],
      },
      {
        id: "absorver",
        label: "Absorver o custo",
        risk: "baixo",
        effects: [{ inflation: 0.015, morale: -2 }],
      },
    ],
  },
  {
    id: "macro-cambio",
    category: "macro",
    trigger: "aleatorio",
    minDay: 30,
    cooldownDays: 150,
    weight: 0.6,
    title: "Dólar dispara",
    sender: "Mercado",
    body: "O câmbio subiu 12% em poucas semanas. Insumos importados ficam mais caros.",
    choices: [
      {
        id: "hedge",
        label: "Fazer hedge cambial",
        risk: "baixo",
        effects: [{ exchangePct: 0.12, cashMonths: -0.15 }],
      },
      {
        id: "absorver",
        label: "Absorver o custo",
        risk: "médio",
        effects: [{ exchangePct: 0.12 }],
      },
    ],
  },
  {
    id: "macro-crise",
    category: "macro",
    trigger: "aleatorio",
    minDay: 45,
    cooldownDays: 240,
    weight: 0.4,
    crisis: true,
    title: "Recessão à vista",
    sender: "Mercado",
    body: "Os indicadores pioraram e o mercado está pessimista. A demanda deve cair nas próximas semanas.",
    choices: [
      {
        id: "fieis",
        label: "Focar nos clientes fiéis",
        risk: "médio",
        effects: [
          { reputation: 2 },
          { modifier: { days: 30, label: "Recessão", demandPct: -0.1 } },
        ],
      },
      {
        id: "custos",
        label: "Cortar custos",
        risk: "alto",
        effects: [
          { morale: -6 },
          { modifier: { days: 30, label: "Recessão", demandPct: -0.18, costPct: -0.05 } },
        ],
      },
    ],
  },
  {
    id: "macro-recuperacao",
    category: "macro",
    trigger: "aleatorio",
    minDay: 45,
    cooldownDays: 240,
    weight: 0.4,
    title: "Economia volta a crescer",
    sender: "Mercado",
    body: "O consumo está se recuperando e o setor deve vender mais nos próximos meses.",
    choices: [
      {
        id: "expandir",
        label: "Investir na recuperação",
        risk: "baixo",
        effects: [
          { cashMonths: -0.2 },
          { modifier: { days: 30, label: "Recuperação", demandPct: 0.12 } },
        ],
      },
      {
        id: "manter",
        label: "Manter o ritmo",
        risk: "baixo",
        effects: [{ modifier: { days: 30, label: "Recuperação", demandPct: 0.06 } }],
      },
    ],
  },

  // ------------------------------------------------------------------ cadeias
  {
    id: "cadeia-auditoria",
    category: "crise",
    trigger: "cadeia",
    expiryDays: 3,
    ignore: [{ cashMonths: -0.6, reputation: -8 }],
    title: "Auditoria externa",
    sender: "Auditoria",
    body: "O caso de fraude veio a público. Uma auditoria externa foi contratada e os clientes estão de olho.",
    choices: [
      {
        id: "colaborar",
        label: "Colaborar com a auditoria",
        risk: "baixo",
        effects: [{ cashMonths: -0.3, reputation: -3 }],
      },
      {
        id: "resistir",
        label: "Resistir à auditoria",
        risk: "alto",
        effects: [{ cashMonths: -0.6, reputation: -8 }],
      },
    ],
  },
  {
    id: "cadeia-processo",
    category: "crise",
    trigger: "cadeia",
    expiryDays: 3,
    ignore: [{ cashMonths: -1, reputation: -10 }],
    title: "Processo judicial",
    sender: "Jurídico",
    body: "A autoridade abriu um processo pelo vazamento não notificado. A empresa pode sofrer multa e perder clientes.",
    choices: [
      {
        id: "acordo",
        label: "Fazer um acordo",
        risk: "médio",
        effects: [{ cashMonths: -0.7, reputation: -5 }],
      },
      {
        id: "disputar",
        label: "Disputar na justiça",
        risk: "alto",
        effects: none,
        later: [{ inDays: 30, chance: 0.5, effects: [{ cashMonths: -1.2, reputation: -12 }] }],
      },
    ],
  },

  // --------------------------------------------------- tempero brasileiro e dilemas éticos
  {
    id: "br-greve-caminhoneiros",
    category: "crise",
    trigger: "aleatorio",
    sectors: ["industry", "retail"],
    minDay: 35,
    cooldownDays: 180,
    weight: 0.4,
    expiryDays: 4,
    ignore: [
      { reputation: -6 },
      { modifier: { days: 12, label: "Rodovias travadas", capacityPct: -0.22, costPct: 0.14 } },
    ],
    title: "Greve de caminhoneiros trava as rodovias",
    sender: "Logística",
    body: "Bloqueios nas principais estradas paralisaram as transportadoras. O frete disparou e clientes já mandam áudios de quatro minutos perguntando pelo pedido.",
    choices: [
      {
        id: "frete-emergencial",
        label: "Pagar rota alternativa emergencial",
        hint: "Preserva prazo e reputação, mas pesa no caixa.",
        risk: "baixo",
        effects: [{ cashMonths: -0.08, reputation: 2 }],
      },
      {
        id: "transparencia",
        label: "Comunicar atraso com transparência",
        hint: "Evita gasto emergencial, mas reduz entregas por alguns dias.",
        risk: "médio",
        effects: [
          { reputation: -2 },
          { modifier: { days: 10, label: "Logística reduzida", capacityPct: -0.15 } },
        ],
      },
      {
        id: "atalho-segurar-frete",
        label: "Atalho: segurar entregas e culpar a transportadora",
        hint: "Protege o caixa hoje, mas pode explodir em reclamações depois.",
        risk: "alto",
        effects: [{ cashMonths: 0.12 }],
        later: [
          {
            inDays: 16,
            chance: 0.65,
            effects: [
              { reputation: -7, morale: -3 },
              {
                mail: {
                  sender: "Atendimento",
                  subject: "Clientes descobriram o atraso deliberado",
                  body: "Capturas de tela dos códigos de rastreio não despachados circularam em grupos do setor. A conta chegou na reputação.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "br-apagao-black-friday",
    category: "crise",
    trigger: "sazonal",
    sectors: ["tech", "retail"],
    month: 11,
    dayOfMonth: 21,
    expiryDays: 2,
    ignore: [{ reputation: -7, morale: -5, cashMonths: -0.15 }],
    title: "Apagão de rede no pico da Black Friday",
    sender: "Infraestrutura",
    body: "Justamente no horário de maior tráfego do ano, o link principal e o servidor de pagamento oscilaram. O comercial chama de 'oportunidade de resiliência'; os clientes chamam de queda.",
    choices: [
      {
        id: "redundancia",
        label: "Ativar nuvem redundante de emergência",
        hint: "Salva a data e reforça a imagem de confiabilidade.",
        risk: "baixo",
        effects: [
          { cashMonths: -0.12, reputation: 3 },
          { modifier: { days: 6, label: "Operação blindada", demandPct: 0.1 } },
        ],
      },
      {
        id: "fila-manual",
        label: "Assumir a instabilidade e abrir fila de espera",
        hint: "Segura parte das vendas sem estourar o caixa.",
        risk: "médio",
        effects: [
          { reputation: -2, morale: -2 },
          { modifier: { days: 4, label: "Fila de espera", capacityPct: -0.12 } },
        ],
      },
      {
        id: "atalho-maquiar",
        label: "Atalho: publicar 'manutenção programada' e segurar estornos",
        hint: "Evita desembolso imediato, mas arrisca desgaste público severo.",
        risk: "alto",
        effects: [{ cashMonths: 0.15 }],
        later: [
          {
            inDays: 14,
            chance: 0.7,
            effects: [
              { reputation: -9, cashMonths: -0.25 },
              {
                mail: {
                  sender: "Imprensa",
                  subject: "Reclamações da Black Friday ganham tração",
                  body: "Consumidores apontaram a 'manutenção programada' no meio da sexta-feira. Foi preciso liberar estornos e notas de esclarecimento.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "br-copom-surpresa",
    category: "macro",
    trigger: "aleatorio",
    minDay: 35,
    cooldownDays: 180,
    weight: 0.4,
    expiryDays: 4,
    ignore: [{ selic: 0.005, morale: -2 }],
    title: "Copom surpreende o mercado às 18h30",
    sender: "Tesouraria",
    body: "O comunicado veio mais duro que o consenso da Faria Lima e a taxa básica sobe de surpresa. Planilhas de valuation estão sendo refeitas à meia-noite.",
    choices: [
      {
        id: "caixa-defensivo",
        label: "Adotar postura defensiva de caixa",
        hint: "Enxuga custos temporariamente para atravessar juros mais altos.",
        risk: "baixo",
        effects: [
          { selic: 0.005 },
          { modifier: { days: 20, label: "Disciplina de caixa", costPct: -0.06 } },
        ],
      },
      {
        id: "manter-plano",
        label: "Absorver o aperto sem frear a operação",
        hint: "Mantém a demanda intacta, mas o crédito fica mais caro.",
        risk: "médio",
        effects: [{ selic: 0.005 }],
      },
    ],
  },
  {
    id: "br-processo-trabalhista",
    category: "equipe",
    trigger: "aleatorio",
    minDay: 45,
    cooldownDays: 160,
    weight: 0.4,
    expiryDays: 5,
    ignore: [{ cashMonths: -0.45, morale: -5 }],
    title: "Processo trabalhista surpresa na mesa do jurídico",
    sender: "Jurídico",
    body: "Um antigo prestador protocolou ação anexando mensagens de domingo à noite com 'só um alinhamento rápido'. O escritório de advocacia pede direção ainda esta semana.",
    choices: [
      {
        id: "acordo-rapido",
        label: "Fechar acordo na primeira audiência",
        hint: "Encerra o assunto rápido e evita ruído interno.",
        risk: "baixo",
        effects: [{ cashMonths: -0.12, morale: 1 }],
      },
      {
        id: "politica-desconexao",
        label: "Fazer acordo e instituir política de desconexão",
        hint: "Custa um pouco mais agora, mas eleva a moral do time.",
        risk: "baixo",
        effects: [{ cashMonths: -0.24, morale: 5, reputation: 2 }],
      },
      {
        id: "empurrar-justica",
        label: "Contestar tudo e empurrar o processo",
        hint: "Não sai caixa hoje, mas a condenação futura pode dobrar.",
        risk: "alto",
        effects: [{ morale: -3 }],
        later: [
          {
            inDays: 35,
            chance: 0.6,
            effects: [
              { cashMonths: -0.85, reputation: -4 },
              {
                mail: {
                  sender: "Jurídico",
                  subject: "Sentença desfavorável na ação trabalhista",
                  body: "O juiz manteve o pedido com juros e honorários. O custo ficou bem acima do acordo inicial.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "br-cafezinho-b2b",
    category: "cliente",
    trigger: "aleatorio",
    minDay: 15,
    cooldownDays: 95,
    weight: 0.5,
    expiryDays: 4,
    ignore: [{ reputation: -2 }],
    title: "O cafezinho estratégico com o diretor B2B",
    sender: "Comercial",
    body: "Depois de dois áudios longos e um 'vamos tomar um café sem compromisso na terça', um comprador relevante quer fechar um contrato anual — mas exige resposta hoje.",
    choices: [
      {
        id: "ir-cafe",
        label: "Ir pessoalmente e negociar com calma",
        hint: "Constrói relação sólida com margem saudável.",
        risk: "baixo",
        effects: [
          { cashMonths: 0.22, reputation: 3 },
          { modifier: { days: 20, label: "Conta B2B alinhada", demandPct: 0.08 } },
        ],
      },
      {
        id: "proposta-seca",
        label: "Enviar proposta padrão por e-mail",
        hint: "Sem custo de agenda, mas conversão menor.",
        risk: "baixo",
        effects: [{ cashMonths: 0.08 }],
      },
      {
        id: "atalho-prometer-prazo",
        label: "Atalho: prometer entrega impossível para assinar na hora",
        hint: "Adiantamento gordo hoje, mas a operação pode não aguentar.",
        risk: "alto",
        effects: [{ cashMonths: 0.55 }],
        later: [
          {
            inDays: 18,
            chance: 0.65,
            effects: [
              { reputation: -8, morale: -5, cashMonths: -0.3 },
              {
                mail: {
                  sender: "Comercial",
                  subject: "Cláusula de multa acionada pelo cliente B2B",
                  body: "Não conseguimos cumprir o prazo prometido no café. O cliente aplicou multa contratual e esfriou futuras indicações.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "br-vigilancia-sanitaria",
    category: "governo",
    trigger: "aleatorio",
    sectors: ["food"],
    minDay: 20,
    cooldownDays: 120,
    weight: 0.5,
    expiryDays: 3,
    ignore: [{ cashMonths: -0.5, reputation: -8 }],
    title: "Fiscalização surpresa da Vigilância Sanitária",
    sender: "Operações",
    body: "Os fiscais chegaram antes da abertura pedindo registros de temperatura, validade e higienização da cozinha. O relatório sai até o fim da semana.",
    choices: [
      {
        id: "adequacao-total",
        label: "Fazer adequação completa e transformar em selo",
        hint: "Exige investimento rápido, mas vira argumento de confiança.",
        risk: "baixo",
        effects: [{ cashMonths: -0.18, quality: 3, reputation: 4 }],
      },
      {
        id: "ajuste-minimo",
        label: "Cumprir apenas as exigências básicas",
        hint: "Resolve sem abalo, sem ganho extra de imagem.",
        risk: "baixo",
        effects: [{ cashMonths: -0.1 }],
      },
      {
        id: "atalho-adiar-reforma",
        label: "Atalho: maquiar planilhas e adiar o conserto da câmara fria",
        hint: "Economiza hoje, mas a reinspeção pode interditar a operação.",
        risk: "alto",
        effects: [{ cashMonths: 0.1 }],
        later: [
          {
            inDays: 20,
            chance: 0.7,
            effects: [
              { cashMonths: -0.65, reputation: -10 },
              { modifier: { days: 8, label: "Interdição parcial", capacityPct: -0.25 } },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "etica-materia-prima",
    category: "proposta",
    trigger: "aleatorio",
    minDay: 20,
    cooldownDays: 110,
    weight: 0.4,
    expiryDays: 4,
    ignore: [{ morale: -2 }],
    title: "Fornecedor oferece insumo 'quase idêntico' 30% mais barato",
    sender: "Compras",
    body: "Um representante apareceu com um lote fora de especificação e garantiu, em voz baixa, que 'o cliente final só percebe se olhar com lupa'. O alívio de margem é imediato.",
    choices: [
      {
        id: "manter-padrao",
        label: "Recusar e preservar o padrão de qualidade",
        hint: "Mantém a marca limpa e a equipe orgulhosa do produto.",
        risk: "baixo",
        effects: [
          { reputation: 2, morale: 1 },
          { modifier: { days: 20, label: "Fornecedor fidelizado", costPct: -0.03 } },
        ],
      },
      {
        id: "negociar-legitimo",
        label: "Negociar desconto legítimo por volume no fornecedor atual",
        hint: "Ganho modesto e seguro de custo sem risco ético.",
        risk: "baixo",
        effects: [{ modifier: { days: 25, label: "Desconto negociado", costPct: -0.05 } }],
      },
      {
        id: "atalho-insumo-inferior",
        label: "Atalho: comprar o lote inferior para reforçar o caixa",
        hint: "Caixa e margem sobem já, mas qualidade e reputação ficam sob risco.",
        risk: "alto",
        effects: [
          { cashMonths: 0.32, quality: -3 },
          { modifier: { days: 20, label: "Insumo segunda linha", costPct: -0.16 } },
        ],
        later: [
          {
            inDays: 22,
            chance: 0.65,
            effects: [
              { reputation: -9, quality: -4, cashMonths: -0.35 },
              {
                mail: {
                  sender: "Atendimento",
                  subject: "Onda de devoluções pelo lote alternativo",
                  body: "O famoso 'ninguém percebe' durou três semanas. As devoluções cresceram e clientes pedem explicações públicas.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "etica-marketing-agressivo",
    category: "proposta",
    trigger: "aleatorio",
    minDay: 24,
    cooldownDays: 120,
    weight: 0.4,
    expiryDays: 4,
    ignore: [{ reputation: -2 }],
    title: "Agência sugere campanha com promessas no limite",
    sender: "Marketing",
    body: "A apresentação veio cheia de gráficos em inglês e uma peça agressiva: promessas amplas no título e todas as exceções em corpo 7 no rodapé.",
    choices: [
      {
        id: "campanha-honesta",
        label: "Cortar exageros e rodar mensagem transparente",
        hint: "Crescimento menor no curto prazo, mas reputação sólida.",
        risk: "baixo",
        effects: [
          { cashMonths: -0.06, reputation: 3 },
          { modifier: { days: 18, label: "Campanha transparente", demandPct: 0.08 } },
        ],
      },
      {
        id: "recusar-agencia",
        label: "Arquivar a proposta",
        hint: "Sem custo e sem exposição.",
        risk: "baixo",
        effects: none,
      },
      {
        id: "atalho-promessa-exagerada",
        label: "Atalho: aprovar a campanha agressiva como está",
        hint: "Dispara a demanda agora, mas pode render notificação e desgaste.",
        risk: "alto",
        effects: [
          { cashMonths: -0.1 },
          { modifier: { days: 16, label: "Campanha hiperbólica", demandPct: 0.24 } },
        ],
        later: [
          {
            inDays: 24,
            chance: 0.65,
            effects: [
              { reputation: -10, cashMonths: -0.35 },
              {
                mail: {
                  sender: "Jurídico",
                  subject: "Notificação por publicidade enganosa",
                  body: "O asterisco no rodapé não convenceu o órgão de defesa do consumidor. Campanha suspensa e multa aplicada.",
                },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "etica-jeitinho-imposto",
    category: "governo",
    trigger: "aleatorio",
    minDay: 45,
    cooldownDays: 160,
    weight: 0.4,
    expiryDays: 5,
    ignore: [{ reputation: -2 }],
    title: "Proposta de 'engenharia tributária criativa'",
    sender: "Consultoria Externa",
    body: "Um consultor indicou um atalho contábil para reclassificar parte da receita e aliviar o caixa imediatamente. Ele garante que 'todo mundo na avenida faz'.",
    choices: [
      {
        id: "recusar-atalho",
        label: "Manter apuração regular e agradecer a visita",
        hint: "Zero exposição fiscal e governança intacta.",
        risk: "baixo",
        effects: [{ reputation: 2 }],
      },
      {
        id: "revisao-legal",
        label: "Contratar revisão tributária conservadora",
        hint: "Custa um pouco agora, mas traz eficiência segura.",
        risk: "baixo",
        effects: [
          { cashMonths: -0.12 },
          { modifier: { days: 45, label: "Eficiência fiscal legal", costPct: -0.04 } },
        ],
      },
      {
        id: "atalho-jeitinho-fiscal",
        label: "Atalho: aplicar o jeitinho no imposto deste ciclo",
        hint: "Alivia forte o caixa hoje, mas pode disparar auditoria externa.",
        risk: "alto",
        effects: [{ cashMonths: 0.55 }],
        later: [
          {
            inDays: 35,
            chance: 0.6,
            effects: [{ reputation: -6, cashMonths: -0.45 }],
            followUp: "cadeia-auditoria",
          },
        ],
      },
    ],
  },
  {
    id: "equipe-assedio-rival",
    category: "equipe",
    trigger: "condicao",
    minDay: 18,
    cooldownDays: 75,
    expiryDays: 4,
    when: (ctx) => ctx.morale < 48,
    ignore: [{ morale: -5 }],
    title: "Fofoca de corredor: concorrente sondou gente da casa",
    sender: "Recursos Humanos",
    body: "O assunto correu na copa antes do almoço: um concorrente abordou gente-chave da operação oferecendo pacote agressivo e promessa de 'cultura mais leve'.",
    choices: [
      {
        id: "reajuste-retencao",
        label: "Aprovar pacote de retenção e abrir conversa franca",
        hint: "Estanca o boato e recupera a moral da equipe.",
        risk: "baixo",
        effects: [{ cashMonths: -0.14, morale: 7 }],
      },
      {
        id: "plano-carreira",
        label: "Apresentar plano claro de metas e reconhecimento",
        hint: "Sem mexer no caixa agora, mas efeito moderado.",
        risk: "médio",
        effects: [{ morale: 3 }],
      },
      {
        id: "ignorar-fofoca",
        label: "Tratar como blefe de mercado",
        hint: "Economiza hoje, mas o clima pode azedar.",
        risk: "alto",
        effects: [{ morale: -4 }],
        later: [
          {
            inDays: 14,
            chance: 0.5,
            effects: [{ morale: -5, reputation: -2 }],
          },
        ],
      },
    ],
  },
  {
    id: "equipe-ferias-desgaste",
    category: "equipe",
    trigger: "condicao",
    minDay: 12,
    cooldownDays: 32,
    expiryDays: 3,
    when: (ctx) => ctx.morale < 60,
    ignore: [{ personMorale: -14, morale: -3 }],
    title: "Pedido de férias por desgaste",
    sender: "Equipe",
    body: "A carga dos últimos dias pesou e um integrante da equipe pediu férias urgentes para descansar antes de atingir o esgotamento.",
    choices: [
      {
        id: "aprovar-10",
        label: "Aprovar 10 dias de férias remuneradas",
        hint: "A pessoa descansa, recupera forte a moral e volta renovada; o setor opera sem ela no período.",
        risk: "baixo",
        effects: [{ personVacationDays: 10, personMorale: 16, morale: 2, cashMonths: -0.04 }],
      },
      {
        id: "negociar-5",
        label: "Conceder 5 dias agora e replanejar o restante",
        hint: "Alivia o desgaste sem desfalcar a área por tanto tempo.",
        risk: "baixo",
        effects: [{ personVacationDays: 5, personMorale: 8, cashMonths: -0.02 }],
      },
      {
        id: "adiar-abono",
        label: "Pagar abono e adiar as férias por um mês",
        hint: "Mantém a pessoa na operação, mas o cansaço pode cobrar preço.",
        risk: "médio",
        effects: [{ cashMonths: -0.07, personMorale: -4 }],
        later: [
          {
            inDays: 10,
            chance: 0.4,
            effects: [
              { personMorale: -10, morale: -2 },
              {
                mail: {
                  sender: "RH",
                  subject: "Sinais de esgotamento na equipe",
                  body: "Adiar as férias agravou o cansaço e a moral voltou a cair no setor.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "negar",
        label: "Negar as férias neste momento",
        hint: "Evita desfalque imediato, mas cria risco real de pedido de demissão.",
        risk: "alto",
        effects: [{ personMorale: -15, morale: -3 }],
        later: [
          {
            inDays: 8,
            chance: 0.45,
            effects: [{ personQuit: true, morale: -2 }],
          },
        ],
      },
    ],
  },
  {
    id: "equipe-ferias-planejadas",
    category: "equipe",
    trigger: "condicao",
    minDay: 22,
    cooldownDays: 38,
    expiryDays: 4,
    when: (ctx) => ctx.morale >= 60,
    ignore: [{ personMorale: -8 }],
    title: "Solicitação de férias programadas",
    sender: "Equipe",
    body: "Com o clima positivo e as entregas em dia, um membro da equipe enviou solicitação de férias programadas para recarregar as energias.",
    choices: [
      {
        id: "aprovar-7",
        label: "Aprovar 7 dias de férias programadas",
        hint: "Reforça a confiança no RH e devolve a pessoa ainda mais engajada.",
        risk: "baixo",
        effects: [{ personVacationDays: 7, personMorale: 12, morale: 2, cashMonths: -0.03 }],
        later: [
          {
            inDays: 7,
            chance: 1,
            effects: [{ morale: 2 }],
          },
        ],
      },
      {
        id: "postergar-bonus",
        label: "Negociar adiamento com bônus de descanso",
        hint: "Segura a escala da semana sem quebrar o clima da equipe.",
        risk: "baixo",
        effects: [{ cashMonths: -0.05, personMorale: 2 }],
      },
      {
        id: "recusar",
        label: "Recusar e manter na escala",
        hint: "Evita ausência agora, mas frustra quem estava motivado.",
        risk: "médio",
        effects: [{ personMorale: -12, morale: -2 }],
      },
    ],
  },
  {
    id: "equipe-aumento-individual",
    category: "equipe",
    trigger: "condicao",
    minDay: 10,
    cooldownDays: 28,
    expiryDays: 3,
    when: (ctx) => ctx.morale < 65,
    ignore: [{ personMorale: -14, morale: -2 }],
    title: "Solicitação individual de aumento salarial",
    sender: "Equipe",
    body: "Pressionado pelo clima atual da equipe e pelo volume de entregas, um colaborador abriu conversa formal pedindo reajuste salarial individual.",
    choices: [
      {
        id: "aprovar-10",
        label: "Conceder aumento individual de +10%",
        hint: "Sobe apenas o salário desta pessoa e recupera o engajamento.",
        risk: "baixo",
        effects: [{ personWage: 0.1, personMorale: 14, morale: 1 }],
      },
      {
        id: "bonus-pontual",
        label: "Oferecer bônus pontual em vez de reajuste fixo",
        hint: "Alivia a tensão agora sem aumentar a folha recorrente.",
        risk: "baixo",
        effects: [{ cashMonths: -0.07, personMorale: 6 }],
      },
      {
        id: "prometer",
        label: "Prometer revisão no próximo ciclo",
        hint: "Ganha tempo hoje, mas pode frustrar se a situação continuar pesada.",
        risk: "médio",
        effects: [{ personMorale: 2 }],
        later: [
          {
            inDays: 15,
            chance: 0.6,
            effects: [
              { personMorale: -12, morale: -2 },
              {
                mail: {
                  sender: "RH",
                  subject: "Cobrança sobre revisão salarial",
                  body: "A revisão salarial prometida ainda não saiu e a frustração voltou a subir na área.",
                },
              },
            ],
          },
        ],
      },
      {
        id: "negar",
        label: "Negar o pedido de aumento",
        hint: "Protege a folha, mas aumenta muito o risco de pedido de demissão.",
        risk: "alto",
        effects: [{ personMorale: -16, morale: -2 }],
        later: [
          {
            inDays: 9,
            chance: 0.5,
            effects: [{ personQuit: true, morale: -2 }],
          },
        ],
      },
    ],
  },
  {
    id: "equipe-aumento-merito",
    category: "equipe",
    trigger: "condicao",
    minDay: 16,
    cooldownDays: 36,
    expiryDays: 4,
    when: (ctx) => ctx.morale >= 65,
    ignore: [{ personMorale: -6 }],
    title: "Pedido de aumento por mérito e entregas",
    sender: "Equipe",
    body: "Embalado pela boa fase do time, um colaborador em destaque apresentou resultados recentes e solicitou revisão salarial por mérito.",
    choices: [
      {
        id: "aprovar-merito",
        label: "Aprovar reajuste individual de +10% por mérito",
        hint: "Reconhece desempenho, eleva a moral e fortalece a qualidade.",
        risk: "baixo",
        effects: [{ personWage: 0.1, personMorale: 10, morale: 2, quality: 1 }],
      },
      {
        id: "premio-metas",
        label: "Conceder premiação por metas (bônus único)",
        hint: "Valoriza a entrega mantendo a folha fixa estável.",
        risk: "baixo",
        effects: [{ cashMonths: -0.06, personMorale: 5, morale: 1 }],
      },
      {
        id: "manter-faixa",
        label: "Manter faixa atual com feedback transparente",
        hint: "Sem custo imediato, mas reduz o entusiasmo individual.",
        risk: "médio",
        effects: [{ personMorale: -7 }],
      },
    ],
  },
];

export const TOTAL_EVENT_CATALOG_COUNT = eventCatalog.length + ECONOMIC_EVENT_COUNT;

export const eventById = (id: string): GameEvent | undefined =>
  eventCatalog.find((event) => event.id === id) ?? economicEventById(id);
