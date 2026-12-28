// Motor combinatório determinístico de 2.450 eventos econômicos e setoriais.
// 14 domínios × 5 gatilhos × 7 contextos × 5 enquadramentos estratégicos = 2.450 eventos únicos.
// Zero Math.random(): toda geração e seleção usa IDs estáveis (eco-0001..eco-2450) e o PRNG do jogo.

import type { Effect, EventCategory, EventChoice, GameEvent } from "./events";
import { rngInt, rngNext } from "@/engine/rng";

export type EconomicDomainId =
  | "combustivel"
  | "cambio"
  | "juros"
  | "inflacao"
  | "energia"
  | "bolsa"
  | "cripto"
  | "pib"
  | "commodities"
  | "logistica"
  | "tributario"
  | "consumo"
  | "fornecedores"
  | "trabalho";

type DomainDef = {
  id: EconomicDomainId;
  category: EventCategory;
  sender: string;
  noun: string;
  headlineBase: string;
  pressureLine: string;
  modifierLabel: string;
  macroBias: { selic?: number; inflation?: number; exchangePct?: number };
  costImpact: number;
  demandImpact: number;
  capacityImpact: number;
};

type TriggerDef = {
  key: string;
  shortTag: string;
  causePhrase: string;
  weightDelta: number;
};

type ContextDef = {
  key: string;
  sectors?: string[];
  scopeLabel: string;
  operationalNote: string;
};

type FrameDef = {
  key: string;
  angleTitle: string;
  urgencyDays: number;
  intensity: number;
  opportunity: boolean;
  dilemmaSuffix: string;
};

const DOMAINS: DomainDef[] = [
  {
    id: "combustivel",
    category: "macro",
    sender: "Operações & Logística",
    noun: "crise de combustíveis",
    headlineBase: "Choque nos combustíveis",
    pressureLine:
      "O diesel e a gasolina subiram forte nas distribuidoras, encarecendo o frete e pressionando o preço final de venda.",
    modifierLabel: "Frete e combustível em alta",
    macroBias: { inflation: 0.003 },
    costImpact: 0.06,
    demandImpact: -0.04,
    capacityImpact: -0.05,
  },
  {
    id: "cambio",
    category: "macro",
    sender: "Tesouraria",
    noun: "disparada do dólar",
    headlineBase: "Pressão cambial (USD/BRL)",
    pressureLine:
      "A oscilação do dólar alterou o custo de componentes, licenças e contratos indexados à moeda americana.",
    modifierLabel: "Pressão do câmbio",
    macroBias: { exchangePct: 0.03 },
    costImpact: 0.055,
    demandImpact: -0.02,
    capacityImpact: 0,
  },
  {
    id: "juros",
    category: "macro",
    sender: "Finanças",
    noun: "reprecificação da Selic",
    headlineBase: "Crédito mais seletivo (Selic)",
    pressureLine:
      "Os bancos ajustaram as taxas de capital de giro e antecipação de recebíveis acompanhando a curva de juros.",
    modifierLabel: "Crédito apertado",
    macroBias: { selic: 0.0025 },
    costImpact: 0.035,
    demandImpact: -0.045,
    capacityImpact: 0,
  },
  {
    id: "inflacao",
    category: "macro",
    sender: "Controladoria",
    noun: "repasse da inflação (IPCA)",
    headlineBase: "Pressão de custos (IPCA)",
    pressureLine:
      "Os reajustes em cadeia de insumos e serviços forçaram a revisão da tabela de vendas para preservar a margem.",
    modifierLabel: "Repasse inflacionário",
    macroBias: { inflation: 0.0025 },
    costImpact: 0.05,
    demandImpact: -0.035,
    capacityImpact: 0,
  },
  {
    id: "energia",
    category: "noticia",
    sender: "Infraestrutura",
    noun: "bandeira tarifária de energia",
    headlineBase: "Reajuste na tarifa de energia",
    pressureLine:
      "O acionamento da bandeira tarifária elevou a conta de luz da operação e exigiu revisão de turnos e equipamentos.",
    modifierLabel: "Tarifa elétrica elevada",
    macroBias: { inflation: 0.0015 },
    costImpact: 0.045,
    demandImpact: -0.015,
    capacityImpact: -0.03,
  },
  {
    id: "bolsa",
    category: "macro",
    sender: "Relações com Investidores",
    noun: "oscilação do Ibovespa",
    headlineBase: "Humor da B3 (Ibovespa)",
    pressureLine:
      "A movimentação recente na bolsa alterou o apetite de clientes corporativos, parceiros e fundos setoriais.",
    modifierLabel: "Humor da bolsa",
    macroBias: {},
    costImpact: 0.02,
    demandImpact: 0.055,
    capacityImpact: 0,
  },
  {
    id: "cripto",
    category: "noticia",
    sender: "Inovação & Pagamentos",
    noun: "volatilidade do Bitcoin e ativos digitais",
    headlineBase: "Ondas no mercado cripto (BTC)",
    pressureLine:
      "O rali e a volatilidade do Bitcoin puxaram debates sobre meios de pagamento digitais, liquidez e apetite de clientes tech.",
    modifierLabel: "Efeito liquidez digital",
    macroBias: {},
    costImpact: 0.02,
    demandImpact: 0.045,
    capacityImpact: 0,
  },
  {
    id: "pib",
    category: "macro",
    sender: "Economia & Estratégia",
    noun: "revisão do PIB trimestral",
    headlineBase: "Pulso do PIB nacional",
    pressureLine:
      "Os números recentes de atividade econômica mudaram a projeção de pedidos e o ritmo de investimento dos clientes.",
    modifierLabel: "Ciclo do PIB",
    macroBias: {},
    costImpact: 0.025,
    demandImpact: 0.06,
    capacityImpact: 0,
  },
  {
    id: "commodities",
    category: "noticia",
    sender: "Compras",
    noun: "alta de commodities e matérias-primas",
    headlineBase: "Rally de commodities",
    pressureLine:
      "As cotações de aço, embalagens, resinas e insumos básicos dispararam nas bolsas de mercadorias.",
    modifierLabel: "Matéria-prima pressionada",
    macroBias: { inflation: 0.002 },
    costImpact: 0.065,
    demandImpact: -0.02,
    capacityImpact: -0.02,
  },
  {
    id: "logistica",
    category: "noticia",
    sender: "Supply Chain",
    noun: "gargalo rodoviário e portuário",
    headlineBase: "Gargalo na malha logística",
    pressureLine:
      "Filas em corredores logísticos e reajuste de pedágios aumentaram o prazo médio de entrega aos clientes.",
    modifierLabel: "Malha logística lenta",
    macroBias: {},
    costImpact: 0.045,
    demandImpact: -0.03,
    capacityImpact: -0.07,
  },
  {
    id: "tributario",
    category: "governo",
    sender: "Jurídico & Fiscal",
    noun: "atualização de alíquotas e ICMS",
    headlineBase: "Virada tributária estadual",
    pressureLine:
      "Mudanças na substituição tributária e nas regras de crédito fiscal exigiram recalibrar preços e faturamento.",
    modifierLabel: "Ajuste tributário",
    macroBias: {},
    costImpact: 0.05,
    demandImpact: -0.025,
    capacityImpact: 0,
  },
  {
    id: "consumo",
    category: "noticia",
    sender: "Inteligência Comercial",
    noun: "mudança no crédito ao consumidor",
    headlineBase: "Termômetro do consumo",
    pressureLine:
      "O nível de comprometimento de renda das famílias alterou a sensibilidade a preço e a taxa de conversão.",
    modifierLabel: "Ciclo de consumo",
    macroBias: {},
    costImpact: 0.015,
    demandImpact: -0.055,
    capacityImpact: 0,
  },
  {
    id: "fornecedores",
    category: "proposta",
    sender: "Suprimentos",
    noun: "renegociação da cadeia de fornecedores",
    headlineBase: "Revisão de contratos de suprimento",
    pressureLine:
      "Fornecedores estratégicos abriram janela de revisão contratual diante da nova realidade de custos do país.",
    modifierLabel: "Contrato de suprimentos",
    macroBias: {},
    costImpact: 0.045,
    demandImpact: 0,
    capacityImpact: -0.04,
  },
  {
    id: "trabalho",
    category: "equipe",
    sender: "Gente & Gestão",
    noun: "pressão salarial do mercado",
    headlineBase: "Aquecimento do mercado de trabalho",
    pressureLine:
      "Convenções setoriais e disputa por profissionais qualificados elevaram o custo de retenção na praça.",
    modifierLabel: "Mercado de talentos aquecido",
    macroBias: {},
    costImpact: 0.04,
    demandImpact: 0.02,
    capacityImpact: -0.03,
  },
];

const TRIGGERS: TriggerDef[] = [
  {
    key: "refinaria-mercado",
    shortTag: "Choque de oferta",
    causePhrase: "após reajuste inesperado na cadeia de abastecimento",
    weightDelta: 1,
  },
  {
    key: "exterior",
    shortTag: "Cenário global",
    causePhrase: "puxado por volatilidade nos mercados internacionais",
    weightDelta: 1,
  },
  {
    key: "copom-bc",
    shortTag: "Boletim macro",
    causePhrase: "na esteira das projeções divulgadas pelo mercado financeiro",
    weightDelta: 1,
  },
  {
    key: "sazonal-praça",
    shortTag: "Pulso regional",
    causePhrase: "em meio ao pico de movimentação comercial da região",
    weightDelta: 0.9,
  },
  {
    key: "setorial",
    shortTag: "Relatório setorial",
    causePhrase: "apontado no boletim executivo das associações do setor",
    weightDelta: 0.95,
  },
];

const CONTEXTS: ContextDef[] = [
  {
    key: "geral",
    scopeLabel: "Operação nacional",
    operationalNote: "O impacto atinge toda a margem operacional nas próximas duas semanas.",
  },
  {
    key: "b2b",
    scopeLabel: "Contas corporativas",
    operationalNote: "Clientes empresariais já pediram revisão de prazos e condições comerciais.",
  },
  {
    key: "b2c",
    scopeLabel: "Vendas diretas",
    operationalNote: "O consumidor final está mais atento ao preço na ponta e às promoções.",
  },
  {
    key: "tech",
    sectors: ["tech"],
    scopeLabel: "Nuvem & SaaS",
    operationalNote: "Infraestrutura em nuvem e licenças técnicas sentem o ajuste imediatamente.",
  },
  {
    key: "retail",
    sectors: ["retail"],
    scopeLabel: "Lojas & E-commerce",
    operationalNote: "Reposição de estoque, entregas expressas e giro de loja ficam sob pressão.",
  },
  {
    key: "food",
    sectors: ["food"],
    scopeLabel: "Cozinha & Distribuição",
    operationalNote: "Insumos perecíveis e frete refrigerado exigem decisão rápida.",
  },
  {
    key: "industry",
    sectors: ["industry"],
    scopeLabel: "Chão de fábrica",
    operationalNote:
      "Custo de lote industrial e entrega para distribuidores precisam de recalibragem.",
  },
];

const FRAMES: FrameDef[] = [
  {
    key: "repasse",
    angleTitle: "dilema de repasse de preço",
    urgencyDays: 4,
    intensity: 1,
    opportunity: false,
    dilemmaSuffix:
      "Você pode repassar ao preço de venda, absorver a margem ou otimizar a operação.",
  },
  {
    key: "margem",
    angleTitle: "aperto súbito de margem",
    urgencyDays: 3,
    intensity: 1.15,
    opportunity: false,
    dilemmaSuffix: "Segurar a margem sem perder clientes vai exigir sangue-frio no caixa.",
  },
  {
    key: "renegociacao",
    angleTitle: "janela de renegociação",
    urgencyDays: 5,
    intensity: 0.9,
    opportunity: false,
    dilemmaSuffix: "Há espaço para travar contratos antecipados antes de uma nova alta.",
  },
  {
    key: "oportunidade",
    angleTitle: "brecha contra-cíclica",
    urgencyDays: 5,
    intensity: 1,
    opportunity: true,
    dilemmaSuffix: "Enquanto concorrentes recuam, dá para investir e capturar participação.",
  },
  {
    key: "liquidez",
    angleTitle: "teste de liquidez e caixa",
    urgencyDays: 4,
    intensity: 1.05,
    opportunity: false,
    dilemmaSuffix: "A diretoria financeira recomenda decidir logo para proteger o fluxo do mês.",
  },
];

export const ECONOMIC_EVENT_COUNT =
  DOMAINS.length * TRIGGERS.length * CONTEXTS.length * FRAMES.length; // 14 * 5 * 7 * 5 = 2.450

const ECO_ID_RE = /^eco-(\d{4})$/;

export function isEconomicEventId(id: string): boolean {
  const match = ECO_ID_RE.exec(id);
  if (!match) return false;
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1 && num <= ECONOMIC_EVENT_COUNT;
}

export function economicEventIdFromIndex(zeroBasedIndex: number): string {
  const clamped =
    ((zeroBasedIndex % ECONOMIC_EVENT_COUNT) + ECONOMIC_EVENT_COUNT) % ECONOMIC_EVENT_COUNT;
  return `eco-${String(clamped + 1).padStart(4, "0")}`;
}

function decodeIndex(zeroBasedIndex: number) {
  const fLen = FRAMES.length;
  const cLen = CONTEXTS.length;
  const tLen = TRIGGERS.length;

  const frameIdx = zeroBasedIndex % fLen;
  const rem1 = Math.floor(zeroBasedIndex / fLen);
  const contextIdx = rem1 % cLen;
  const rem2 = Math.floor(rem1 / cLen);
  const triggerIdx = rem2 % tLen;
  const domainIdx = Math.floor(rem2 / tLen) % DOMAINS.length;

  return {
    domain: DOMAINS[domainIdx]!,
    trigger: TRIGGERS[triggerIdx]!,
    context: CONTEXTS[contextIdx]!,
    frame: FRAMES[frameIdx]!,
  };
}

function roundPct(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function buildChoices(domain: DomainDef, frame: FrameDef, id: string): EventChoice[] {
  const k = frame.intensity;
  const days = 12 + frame.urgencyDays * 2;
  const costUp = roundPct(Math.max(0.025, domain.costImpact * k));
  const demandSwing = roundPct(Math.max(0.03, Math.abs(domain.demandImpact) * k));
  const capDown = domain.capacityImpact < 0 ? roundPct(domain.capacityImpact * k) : 0;

  if (frame.opportunity) {
    return [
      {
        id: "acelerar",
        label: "Aproveitar o cenário e acelerar vendas",
        hint: "Exige caixa imediato, mas amplia a demanda nas próximas semanas.",
        risk: "médio",
        effects: [
          { cashMonths: -roundPct(0.18 * k), reputation: 2 },
          {
            modifier: {
              days,
              label: `${domain.modifierLabel} (expansão)`,
              demandPct: roundPct(demandSwing + 0.04),
            },
          },
        ],
      },
      {
        id: "trava-eficiencia",
        label: "Travar custos e melhorar margem",
        hint: "Protege o resultado líquido com baixo risco.",
        risk: "baixo",
        effects: [
          { cashMonths: -roundPct(0.08 * k) },
          {
            modifier: {
              days,
              label: `${domain.modifierLabel} (eficiência)`,
              costPct: -roundPct(Math.min(0.06, costUp * 0.8)),
            },
          },
        ],
      },
      {
        id: "cautela",
        label: "Manter operação conservadora",
        hint: "Sem desembolso agora, ganho moderado de caixa.",
        risk: "baixo",
        effects: [{ cashMonths: roundPct(0.06 * k) }],
      },
    ];
  }

  const macroEffects: Effect[] =
    domain.macroBias.selic || domain.macroBias.inflation || domain.macroBias.exchangePct
      ? [
          {
            selic: domain.macroBias.selic,
            inflation: domain.macroBias.inflation,
            exchangePct: domain.macroBias.exchangePct,
          },
        ]
      : [];

  return [
    {
      id: "repassar-preco",
      label: "Repassar parte do choque ao preço de venda",
      hint: "Protege a margem e alivia o caixa, mas pode frear pedidos temporariamente.",
      risk: "médio",
      effects: [
        { cashMonths: roundPct(0.1 * k), reputation: -1 },
        {
          modifier: {
            days,
            label: `${domain.modifierLabel} (repasse)`,
            demandPct: -roundPct(demandSwing * 0.9),
            costPct: roundPct(costUp * 0.25),
          },
        },
        ...macroEffects,
      ],
    },
    {
      id: "absorver-margem",
      label: "Absorver o impacto para blindar clientes",
      hint: "Reforça a reputação, mas o custo variável sobe durante o ciclo.",
      risk: "baixo",
      effects: [
        { reputation: 2 },
        {
          modifier: {
            days,
            label: domain.modifierLabel,
            costPct: costUp,
            ...(capDown ? { capacityPct: roundPct(capDown * 0.6) } : {}),
          },
        },
        ...macroEffects,
      ],
    },
    {
      id: "plano-contingencia",
      label: "Acionar contingência e renegociar contratos",
      hint: "Investimento pontual para reduzir o estrago operacional.",
      risk: "baixo",
      effects: [
        { cashMonths: -roundPct(0.14 * k), morale: 1 },
        {
          modifier: {
            days,
            label: `${domain.modifierLabel} (contingência)`,
            costPct: roundPct(costUp * 0.35),
          },
        },
      ],
      later:
        id.endsWith("0") || id.endsWith("5")
          ? [
              {
                inDays: 10,
                chance: 0.65,
                effects: [
                  { cashMonths: roundPct(0.12 * k), reputation: 1 },
                  {
                    mail: {
                      sender: domain.sender,
                      subject: `Contingência rendeu alívio (${domain.headlineBase})`,
                      body: `A renegociação ligada à ${domain.noun} trouxe desconto retroativo e preservou o ritmo da operação.`,
                    },
                  },
                ],
              },
            ]
          : undefined,
    },
  ];
}

export function economicEventById(id: string): GameEvent | undefined {
  const match = ECO_ID_RE.exec(id);
  if (!match) return undefined;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1 || num > ECONOMIC_EVENT_COUNT) return undefined;

  const zeroBased = num - 1;
  const { domain, trigger, context, frame } = decodeIndex(zeroBased);
  const title = `${domain.headlineBase} · ${context.scopeLabel}`;
  const body = `${domain.pressureLine} Movimento registrado ${trigger.causePhrase} (${trigger.shortTag.toLowerCase()}, ${frame.angleTitle}). ${context.operationalNote} ${frame.dilemmaSuffix}`;

  return {
    id,
    category: domain.category,
    trigger: "aleatorio",
    title,
    sender: domain.sender,
    body,
    sectors: context.sectors,
    weight: trigger.weightDelta,
    minDay: 5,
    cooldownDays: 60,
    expiryDays: frame.urgencyDays,
    ignore: [
      { reputation: -2 },
      {
        modifier: {
          days: 10,
          label: domain.modifierLabel,
          costPct: roundPct(Math.max(0.03, domain.costImpact)),
        },
      },
    ],
    choices: buildChoices(domain, frame, id),
  };
}

export function economicDomainOf(id: string): EconomicDomainId | null {
  const match = ECO_ID_RE.exec(id);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1 || num > ECONOMIC_EVENT_COUNT) return null;
  return decodeIndex(num - 1).domain.id;
}

export function pickEconomicEvent(input: {
  rng: number;
  sector: string;
  recentIds: Set<string>;
  preferredDomains?: EconomicDomainId[] | undefined;
  macroEnabled: boolean;
}): { event: GameEvent; rng: number } {
  let rng = input.rng;
  const allowedContexts = CONTEXTS.map((ctx, idx) => ({ ctx, idx })).filter(
    ({ ctx }) => !ctx.sectors || ctx.sectors.includes(input.sector),
  );
  const allowedDomains = DOMAINS.map((dom, idx) => ({ dom, idx })).filter(
    ({ dom }) => input.macroEnabled || dom.category !== "macro",
  );
  const domainsPool =
    allowedDomains.length > 0 ? allowedDomains : DOMAINS.map((dom, idx) => ({ dom, idx }));

  const preferred = new Set(input.preferredDomains ?? []);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    // 55% de chance de priorizar um domínio ligado ao pulso real do mercado quando houver sinal ativo
    const preferRoll = rngNext(rng);
    rng = preferRoll.state;
    const boostedDomains =
      preferred.size > 0 && preferRoll.value < 0.55
        ? domainsPool.filter(({ dom }) => preferred.has(dom.id))
        : domainsPool;
    const domainChoicePool = boostedDomains.length > 0 ? boostedDomains : domainsPool;

    const dPick = rngInt(rng, 0, domainChoicePool.length - 1);
    rng = dPick.state;
    const domainIdx = domainChoicePool[dPick.value]!.idx;

    const tPick = rngInt(rng, 0, TRIGGERS.length - 1);
    rng = tPick.state;

    const cPick = rngInt(rng, 0, allowedContexts.length - 1);
    rng = cPick.state;
    const contextIdx = allowedContexts[cPick.value]!.idx;

    const fPick = rngInt(rng, 0, FRAMES.length - 1);
    rng = fPick.state;

    const flatIndex =
      ((domainIdx * TRIGGERS.length + tPick.value) * CONTEXTS.length + contextIdx) * FRAMES.length +
      fPick.value;
    const id = economicEventIdFromIndex(flatIndex);

    if (!input.recentIds.has(id) || attempt === 7) {
      return { event: economicEventById(id)!, rng };
    }
  }

  return { event: economicEventById("eco-0001")!, rng };
}
