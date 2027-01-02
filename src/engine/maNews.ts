// Motor puro de notícias em tempo real sobre movimentações de M&A, fusões e mercado de capitais.
// Combina operações reais da partida (aquisições do jogador, IPO, rodadas VC, rivais) com fluxo dinâmico setorial.

import { sectors, type Company, type SectorId } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import type { Bot } from "./bots";
import type { CapitalState } from "./capital";
import type { MacroState } from "./macro";
import { END, START } from "./time";

export type MaNewsCategory = "fusao" | "aquisicao" | "rodada" | "regulatorio";

export type MaDealStatus =
  "Em negociação" | "Aprovado CADE" | "Concluído" | "Oferta hostil" | "Rumor de mercado";

export type MaImpactTone = "positivo" | "neutro" | "atencao";

export type MaNewsItem = {
  id: string;
  category: MaNewsCategory;
  categoryLabel: string;
  headline: string;
  summary: string;
  acquirer: string;
  target: string;
  dealValueBrl: number;
  multipleLabel: string;
  status: MaDealStatus;
  impactTone: MaImpactTone;
  impactText: string;
  sameSector: boolean;
  sectorId: SectorId;
  sectorLabel: string;
  day: number;
  minute: number;
  isPlayerDeal: boolean;
  isBreaking: boolean;
};

export type MaNewsInput = {
  company: Company;
  day: number;
  minute: number;
  bots: Bot[];
  capital: CapitalState;
  macro: MacroState;
  /** Incremento de fluxo em tempo real (atualizações manuais ou por relógio do terminal). */
  liveTick?: number;
  limit?: number;
};

const CATEGORY_LABELS: Record<MaNewsCategory, string> = {
  fusao: "Fusão",
  aquisicao: "Aquisição",
  rodada: "Rodada & IPO",
  regulatorio: "CADE & Mercado",
};

type DealTemplate = {
  sectorId: SectorId;
  category: MaNewsCategory;
  acquirer: string;
  target: string;
  baseValueM: number;
  multiple: string;
  status: MaDealStatus;
  impactTone: MaImpactTone;
  headline: (valueText: string, selicPct: string) => string;
  summary: (selicPct: string) => string;
  impactText: string;
};

const SECTOR_NAMES: Record<SectorId, string> = {
  tech: "Tecnologia",
  retail: "Varejo",
  food: "Alimentação",
  industry: "Indústria",
};

const DEAL_TEMPLATES: DealTemplate[] = [
  {
    sectorId: "tech",
    category: "fusao",
    acquirer: "Vértice Cloud",
    target: "Nexa Dados",
    baseValueM: 420,
    multiple: "8,2x EBITDA",
    status: "Em negociação",
    impactTone: "atencao",
    headline: (v) => `Vértice Cloud negocia fusão de ${v} com Nexa Dados para liderar SaaS B2B`,
    summary: (selic) =>
      `A combinação une infraestrutura em nuvem e analytics corporativo buscando sinergias de 18% em P&D mesmo com Selic em ${selic}.`,
    impactText: "Consolidação eleva a barra de qualidade exigida por contas B2B.",
  },
  {
    sectorId: "tech",
    category: "aquisicao",
    acquirer: "Grupo Alvorada Digital",
    target: "Koda Pagamentos",
    baseValueM: 290,
    multiple: "6,9x EBITDA",
    status: "Aprovado CADE",
    impactTone: "neutro",
    headline: (v) => `CADE aprova sem restrições aquisição da Koda Pagamentos por ${v}`,
    summary: () =>
      "O órgão antitruste considerou a sobreposição regional reduzida e liberou a integração imediata da carteira de clientes PME.",
    impactText: "Aumenta o apetite de compradores estratégicos por ativos de software recorrente.",
  },
  {
    sectorId: "tech",
    category: "rodada",
    acquirer: "Kaszek & Monashees",
    target: "Orbita AI",
    baseValueM: 185,
    multiple: "Série B · 5,4x ARR",
    status: "Concluído",
    impactTone: "positivo",
    headline: (v) => `Orbita AI levanta Série B de ${v} e aquece múltiplos de tecnologia no Brasil`,
    summary: () =>
      "O cheque sinaliza reabertura da janela de venture capital para empresas com margem bruta acima de 60% e geração de caixa disciplinada.",
    impactText: "Expande múltiplos de valuation de referência para empresas de tecnologia.",
  },
  {
    sectorId: "retail",
    category: "fusao",
    acquirer: "Rede Atlântica Varejo",
    target: "Casa Sul Comércio",
    baseValueM: 680,
    multiple: "5,8x EBITDA",
    status: "Em negociação",
    impactTone: "atencao",
    headline: (v) => `Rede Atlântica e Casa Sul discutem fusão avaliada em ${v} no varejo nacional`,
    summary: (selic) =>
      `A operação busca ganhar poder de barganha com fornecedores e diluir frete diante do custo de capital com Selic a ${selic}.`,
    impactText: "Pressão competitiva em preço no varejo pode intensificar promoções regionais.",
  },
  {
    sectorId: "retail",
    category: "aquisicao",
    acquirer: "Bandeira Logística",
    target: "Expresso Urbano",
    baseValueM: 215,
    multiple: "6,1x EBITDA",
    status: "Concluído",
    impactTone: "positivo",
    headline: (v) =>
      `Bandeira Logística adquire Expresso Urbano por ${v} para entregas no mesmo dia`,
    summary: () =>
      "A compra integra 14 centros de distribuição urbanos e reduz em 22% o prazo médio de entrega para e-commerce e lojas físicas.",
    impactText: "Melhora a oferta de parceiros logísticos e abre espaço para expansão de filiais.",
  },
  {
    sectorId: "retail",
    category: "regulatorio",
    acquirer: "Consórcio Paulista",
    target: "Atacarejo Serra",
    baseValueM: 540,
    multiple: "4,9x EBITDA",
    status: "Aprovado CADE",
    impactTone: "neutro",
    headline: (v) =>
      `CADE impõe desinvestimento de 6 lojas para aprovar compra do Atacarejo Serra (${v})`,
    summary: () =>
      "O remédio estrutural evita concentração excessiva no Sudeste e coloca pontos comerciais maduros à venda no mercado secundário.",
    impactText: "Abre oportunidade pontual para redes médias capturarem clientes na transição.",
  },
  {
    sectorId: "food",
    category: "fusao",
    acquirer: "Sabor Brasil Holding",
    target: "Empório Mantiqueira",
    baseValueM: 340,
    multiple: "7,1x EBITDA",
    status: "Concluído",
    impactTone: "atencao",
    headline: (v) => `Sabor Brasil e Empório Mantiqueira concluem fusão de ${v} em food service`,
    summary: () =>
      "A nova gigante controlará 190 pontos próprios e cozinha central automatizada, reduzindo custos de insumos perecíveis em 11%.",
    impactText: "Eleva a competição por pontos nobres e fornecedores certificados.",
  },
  {
    sectorId: "food",
    category: "aquisicao",
    acquirer: "Fundo Cerrado PE",
    target: "Torrefação Horizonte",
    baseValueM: 145,
    multiple: "6,4x EBITDA",
    status: "Em negociação",
    impactTone: "positivo",
    headline: (v) => `Private equity Cerrado negocia controle da Torrefação Horizonte por ${v}`,
    summary: () =>
      "O fundo pretende acelerar a expansão de marcas premium para o canal B2B e dobrar a capacidade de distribuição em 18 meses.",
    impactText: "Valida teses de marcas autorais com alta reputação no setor de alimentação.",
  },
  {
    sectorId: "food",
    category: "rodada",
    acquirer: "Investidores Institucionais B3",
    target: "Frescor Alimentos",
    baseValueM: 510,
    multiple: "IPO · 9,2x EBITDA",
    status: "Rumor de mercado",
    impactTone: "positivo",
    headline: (v) => `Frescor Alimentos contrata bancos para potencial IPO de ${v} na B3`,
    summary: (selic) =>
      `A oferta primária mira quitar dívidas atreladas à Selic (${selic}) e financiar aquisições de marcas regionais.`,
    impactText: "Reaquece o apetite institucional por companhias lucrativas de consumo.",
  },
  {
    sectorId: "industry",
    category: "fusao",
    acquirer: "Metalúrgica Planalto",
    target: "Polímeros do Sul",
    baseValueM: 890,
    multiple: "5,6x EBITDA",
    status: "Em negociação",
    impactTone: "neutro",
    headline: (v) => `Metalúrgica Planalto e Polímeros do Sul estudam fusão industrial de ${v}`,
    summary: () =>
      "A combinação busca verticalizar componentes e ampliar contratos de exportação protegidos pela receita em dólar.",
    impactText: "Pode alongar prazos de entrega no curto prazo enquanto as plantas se integram.",
  },
  {
    sectorId: "industry",
    category: "aquisicao",
    acquirer: "Energia & Motores S.A.",
    target: "Automação Leste",
    baseValueM: 470,
    multiple: "7,8x EBITDA",
    status: "Aprovado CADE",
    impactTone: "positivo",
    headline: (v) => `CADE libera aquisição da Automação Leste por ${v} pela Energia & Motores`,
    summary: () =>
      "A incorporação acelera projetos de indústria 4.0 e manutenção preditiva, com sinergia estimada em R$ 48M anuais.",
    impactText: "Fortalece a demanda por fornecedores industriais de maior qualidade técnica.",
  },
  {
    sectorId: "industry",
    category: "regulatorio",
    acquirer: "Grupo Minerva Industrial",
    target: "Componentes Vale",
    baseValueM: 360,
    multiple: "Oferta +28% prêmio",
    status: "Oferta hostil",
    impactTone: "atencao",
    headline: (v) => `Grupo Minerva lança oferta hostil de ${v} pela rival Componentes Vale`,
    summary: () =>
      "O conselho da alvo rejeitou a primeira abordagem por considerá-la subavaliada e contratou assessores para defesa societária.",
    impactText:
      "Sinaliza ciclo agressivo de M&A — manter controle acionário acima de 50% é crucial.",
  },
  {
    sectorId: "tech",
    category: "regulatorio",
    acquirer: "CADE · Tribunal",
    target: "Fusões de plataformas digitais",
    baseValueM: 750,
    multiple: "Nova diretriz",
    status: "Aprovado CADE",
    impactTone: "neutro",
    headline: () =>
      "CADE atualiza guia de análise rápida para aquisições de empresas médias até R$ 750M",
    summary: () =>
      "Operações com baixa sobreposição horizontal passam a ter rito sumário em até 30 dias, reduzindo custo jurídico de M&A.",
    impactText: "Agiliza futuras aquisições de concorrentes vulneráveis na janela de Mercado.",
  },
  {
    sectorId: "retail",
    category: "rodada",
    acquirer: "Fundo Sul-Americano Growth",
    target: "Mercado Ágil",
    baseValueM: 240,
    multiple: "Série C · 4,2x EBITDA",
    status: "Concluído",
    impactTone: "neutro",
    headline: (v) => `Mercado Ágil capta ${v} em Série C para comprar redes de bairro no interior`,
    summary: () =>
      "O capital será direcionado à estratégia de roll-up, consolidando operações familiares com sistemas centralizados de compras.",
    impactText: "Rivais capitalizados tendem a acelerar expansão regional nos próximos trimestres.",
  },
];

function deterministicHash(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function clampMinute(value: number): number {
  return Math.max(START, Math.min(END, Math.round(value)));
}

/** Constrói o feed em tempo real de notícias de M&A e fusões para o terminal do computador. */
export function buildMaNewsFeed(input: MaNewsInput): MaNewsItem[] {
  const { company, day, minute, bots, capital, macro, liveTick = 0, limit = 10 } = input;
  const selicPct = `${(macro.selic * 100).toFixed(1).replace(".", ",")}%`;
  const companySectorName =
    sectors.find((s) => s.id === company.sector)?.name ?? SECTOR_NAMES[company.sector];

  const items: MaNewsItem[] = [];

  // 1. Movimentações reais da própria empresa do jogador (M&A, IPO e Rodadas VC)
  if (capital.ipo) {
    const ipoOfferBrl = Math.round(
      capital.ipo.ipoPrice * capital.ipo.totalShares * (capital.ipo.freeFloatPct / 100),
    );
    items.push({
      id: `player-ipo-${capital.ipo.ticker}`,
      category: "rodada",
      categoryLabel: CATEGORY_LABELS.rodada,
      headline: `${company.name} (${capital.ipo.ticker}) conclui IPO na B3 movimentando ${compactMoney(ipoOfferBrl)}`,
      summary: `A estreia em bolsa precificou as ações a R$ ${capital.ipo.ipoPrice.toFixed(2).replace(".", ",")} com free float de ${capital.ipo.freeFloatPct}%, consolidando a companhia entre as listadas do setor.`,
      acquirer: "Investidores B3",
      target: `${company.name} (${capital.ipo.ticker})`,
      dealValueBrl: ipoOfferBrl,
      multipleLabel: `IPO · ${capital.ipo.ticker}`,
      status: "Concluído",
      impactTone: "positivo",
      impactText: "Acesso permanente ao mercado de capitais, dividendos e recompra de ações.",
      sameSector: true,
      sectorId: company.sector,
      sectorLabel: companySectorName,
      day: capital.ipo.ipoDay,
      minute: clampMinute(START + 90),
      isPlayerDeal: true,
      isBreaking: day - capital.ipo.ipoDay <= 2,
    });
  }

  for (const round of capital.rounds) {
    items.push({
      id: `player-vc-${round.id}`,
      category: "rodada",
      categoryLabel: CATEGORY_LABELS.rodada,
      headline: `${company.name} fecha ${round.name} de ${compactMoney(round.raised)} com ${round.investor}`,
      summary: `A rodada avaliou a companhia em ${compactMoney(round.postMoney)} (post-money) por ${round.dilutionPct}% de participação, fortalecendo o caixa para crescimento.`,
      acquirer: round.investor,
      target: company.name,
      dealValueBrl: round.raised,
      multipleLabel: `Post ${compactMoney(round.postMoney)}`,
      status: "Concluído",
      impactTone: "positivo",
      impactText: "Reforço imediato de liquidez e visibilidade entre investidores institucionais.",
      sameSector: true,
      sectorId: company.sector,
      sectorLabel: companySectorName,
      day: round.day,
      minute: clampMinute(START + 140),
      isPlayerDeal: true,
      isBreaking: day - round.day <= 2,
    });
  }

  for (const bot of bots) {
    if (bot.acquiredByPlayer) {
      const exitDay = bot.exitedDay ?? day;
      items.push({
        id: `player-ma-${bot.id}`,
        category: "aquisicao",
        categoryLabel: CATEGORY_LABELS.aquisicao,
        headline: `${company.name} conclui aquisição da rival ${bot.name} e consolida o setor`,
        summary: `A operação incorpora a carteira comercial da ${bot.name} (liderada por ${bot.ceo}), ampliando a base de clientes e reduzindo a fragmentação competitiva.`,
        acquirer: company.name,
        target: bot.name,
        dealValueBrl: Math.round(450_000 * Math.max(1, macro.index)),
        multipleLabel: "M&A Estratégico",
        status: "Concluído",
        impactTone: "positivo",
        impactText: "Ganho de participação de mercado, demanda adicional e +4 de reputação.",
        sameSector: true,
        sectorId: company.sector,
        sectorLabel: companySectorName,
        day: exitDay,
        minute: clampMinute(START + 210),
        isPlayerDeal: true,
        isBreaking: day - exitDay <= 2,
      });
    } else if (!bot.active && bot.exitedDay !== null) {
      items.push({
        id: `rival-exit-${bot.id}`,
        category: "aquisicao",
        categoryLabel: CATEGORY_LABELS.aquisicao,
        headline: `Fundos de reestruturação sondam ativos da ${bot.name} após saída do mercado`,
        summary: `Com o encerramento das operações da ${bot.name} no dia ${bot.exitedDay}, players consolidadores disputam sua base remanescente de contratos.`,
        acquirer: "Consórcio de Ativos",
        target: bot.name,
        dealValueBrl: Math.round(180_000 * Math.max(1, macro.index)),
        multipleLabel: "Distressed M&A",
        status: "Rumor de mercado",
        impactTone: "positivo",
        impactText: "Demanda órfã no seu setor pode migrar para marcas com capacidade disponível.",
        sameSector: true,
        sectorId: company.sector,
        sectorLabel: companySectorName,
        day: bot.exitedDay,
        minute: clampMinute(START + 280),
        isPlayerDeal: false,
        isBreaking: day - bot.exitedDay <= 1,
      });
    }
  }

  // 2. Fluxo dinâmico em tempo real do mercado brasileiro de M&A e fusões
  // O slot avança a cada dia, a cada 2 horas do expediente e a cada atualização em tempo real (liveTick).
  const companySalt = [...company.name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const currentSlot = day * 6 + Math.floor(Math.max(0, minute - START) / 100) + liveTick;
  const wireCount = Math.max(6, limit);

  // Prioriza mistura equilibrada: pelo menos metade do setor do jogador + grandes fusões cross-sector
  const sameSectorTemplates = DEAL_TEMPLATES.filter((t) => t.sectorId === company.sector);
  const otherTemplates = DEAL_TEMPLATES.filter((t) => t.sectorId !== company.sector);
  const usedKeys = new Set<string>();

  for (let offset = 0; offset < wireCount; offset++) {
    const slot = Math.max(0, currentSlot - offset);
    const hash = deterministicHash(slot * 31 + companySalt * 17 + offset * 7);
    const preferOwnSector = offset % 2 === 0;
    const pool =
      preferOwnSector && sameSectorTemplates.length > 0 ? sameSectorTemplates : otherTemplates;
    const template = pool[hash % pool.length] ?? DEAL_TEMPLATES[hash % DEAL_TEMPLATES.length]!;

    const dedupeKey = `${template.acquirer}-${template.target}`;
    if (usedKeys.has(dedupeKey)) continue;
    usedKeys.add(dedupeKey);

    // Ajusta valor da transação levemente pelo índice macro + hash determinístico
    const variance = 0.88 + (hash % 25) / 100;
    const dealValueBrl = Math.round(
      template.baseValueM * 1_000_000 * variance * Math.max(0.85, macro.index),
    );
    const valueText = compactMoney(dealValueBrl);

    const itemDay = Math.max(1, day - Math.floor(offset / 3));
    const minuteBack = (offset % 3) * 42 + (hash % 17);
    const itemMinute =
      itemDay === day ? clampMinute(minute - minuteBack) : clampMinute(END - 30 - minuteBack * 2);

    items.push({
      id: `wire-${slot}-${offset}`,
      category: template.category,
      categoryLabel: CATEGORY_LABELS[template.category],
      headline: template.headline(valueText, selicPct),
      summary: template.summary(selicPct),
      acquirer: template.acquirer,
      target: template.target,
      dealValueBrl,
      multipleLabel: template.multiple,
      status: template.status,
      impactTone: template.impactTone,
      impactText: template.impactText,
      sameSector: template.sectorId === company.sector,
      sectorId: template.sectorId,
      sectorLabel: SECTOR_NAMES[template.sectorId],
      day: itemDay,
      minute: itemMinute,
      isPlayerDeal: false,
      isBreaking: offset === 0,
    });
  }

  return items
    .sort((a, b) => {
      if (a.day !== b.day) return b.day - a.day;
      if (a.minute !== b.minute) return b.minute - a.minute;
      if (a.isPlayerDeal !== b.isPlayerDeal) return a.isPlayerDeal ? -1 : 1;
      return a.id.localeCompare(b.id);
    })
    .slice(0, limit);
}
