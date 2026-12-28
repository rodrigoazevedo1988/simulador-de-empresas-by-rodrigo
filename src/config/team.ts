// Equipe: quatro áreas, cada uma com efeito próprio na operação. A quantidade de cada área é
// contada em "postos": 1 pessoa na empresa fundada, 100 ou 1.000 pessoas nos cenários reais.

export type AreaId = "dev" | "comercial" | "operacoes" | "atendimento";

export type PersonRole = "junior" | "pleno" | "senior" | "lider";

export type PersonReason = "salario" | "carga" | "lideranca" | "carreira";

export type PersonTrait =
  | "estagiario-proativo"
  | "senior-estrela"
  | "veterano-pragmatico"
  | "relacionamento"
  | "articulador";

export type PersonMoodCue = "calmo" | "cafe" | "nuvem";

export type TraitInfo = {
  id: PersonTrait;
  label: string;
  shortLabel: string;
  summary: string;
  upside: string;
  downside: string;
  salaryFactor: number;
  productivityBonus: number;
};

export const traitDetails: Record<PersonTrait, TraitInfo> = {
  "estagiario-proativo": {
    id: "estagiario-proativo",
    label: "Estagiário Proativo",
    shortLabel: "Estagiário Proativo",
    summary: "Custa metade do salário e entra em toda frente — inclusive onde não deveria mexer.",
    upside: "−50% no salário individual",
    downside: "Risco ocasional de derrubar o servidor ou travar a entrega por 1–2 dias",
    salaryFactor: 0.5,
    productivityBonus: -0.04,
  },
  "senior-estrela": {
    id: "senior-estrela",
    label: "Sênior Estrela",
    shortLabel: "Sênior Estrela",
    summary: "Entrega muito acima da curva, mas cobra reconhecimento compatível com o ego.",
    upside: "+22% de produtividade individual",
    downside: "Drena a moral dos colegas do setor se o salário ficar abaixo de 110%",
    salaryFactor: 1,
    productivityBonus: 0.22,
  },
  "veterano-pragmatico": {
    id: "veterano-pragmatico",
    label: "Veterano Pragmático",
    shortLabel: "Veterano Pragmático",
    summary: "Já viu três planos econômicos e não entra em pânico na primeira queda de caixa.",
    upside: "+3 pontos na moral-alvo do setor e +6% de produtividade",
    downside: "Pouco sensível a discursos motivacionais genéricos",
    salaryFactor: 1,
    productivityBonus: 0.06,
  },
  relacionamento: {
    id: "relacionamento",
    label: "Bom de Cafezinho",
    shortLabel: "Bom de Cafezinho",
    summary: "Resolve impasse com cliente em dez minutos de conversa e abre portas no mercado.",
    upside: "+4% no alcance comercial ou na força de atendimento do setor",
    downside: "Rende menos quando isolado em tarefas puramente internas",
    salaryFactor: 1,
    productivityBonus: 0.08,
  },
  articulador: {
    id: "articulador",
    label: "Articulador de Corredor",
    shortLabel: "Articulador",
    summary:
      "Sabe de tudo antes do anúncio oficial; amplifica o humor da sala para o bem ou para o mal.",
    upside: "+2 pontos de moral no setor quando está acima de 65",
    downside: "Espalha fofoca e reduz a moral do setor quando cai abaixo de 45",
    salaryFactor: 1,
    productivityBonus: 0.02,
  },
};

export const traitIds: PersonTrait[] = [
  "estagiario-proativo",
  "senior-estrela",
  "veterano-pragmatico",
  "relacionamento",
  "articulador",
];

export type Area = {
  id: AreaId;
  name: string;
  shortName: string;
  floor: 1 | 2 | 3 | 4;
  subtitle: string;
  accent: string;
  salaryMultiplier: number;
  effect: string;
};

export const areas: Area[] = [
  {
    id: "dev",
    name: "Desenvolvimento",
    shortName: "Dev",
    floor: 1,
    subtitle: "Engenharia, produto e infraestrutura",
    accent: "#7d99b8",
    salaryMultiplier: 1.15,
    effect: "Sustenta a qualidade do produto e reduz incidentes.",
  },
  {
    id: "comercial",
    name: "Comercial",
    shortName: "Comercial",
    floor: 2,
    subtitle: "Prospecção, metas e fechamento",
    accent: "#c9a45c",
    salaryMultiplier: 1,
    effect: "Amplia o alcance das vendas.",
  },
  {
    id: "operacoes",
    name: "Operações",
    shortName: "Operações",
    floor: 3,
    subtitle: "Entrega, estoque e capacidade instalada",
    accent: "#b8845a",
    salaryMultiplier: 0.9,
    effect: "Entrega a capacidade instalada.",
  },
  {
    id: "atendimento",
    name: "Atendimento",
    shortName: "Atendimento",
    floor: 4,
    subtitle: "Suporte, chamados e retenção",
    accent: "#73a58c",
    salaryMultiplier: 0.85,
    effect: "Cuida da reputação e da retenção de clientes.",
  },
];

export const areaIds: AreaId[] = ["dev", "comercial", "operacoes", "atendimento"];

export const areaById = (id: AreaId): Area => areas.find((area) => area.id === id) ?? areas[0]!;

export const areaByFloor = (floor: number): Area =>
  areas.find((area) => area.floor === floor) ?? areas[0]!;

export const roleLabels: Record<PersonRole, string> = {
  junior: "Júnior",
  pleno: "Pleno",
  senior: "Sênior",
  lider: "Líder de setor",
};

export const roleProductivityBase: Record<PersonRole, number> = {
  junior: 0.92,
  pleno: 1,
  senior: 1.08,
  lider: 1.12,
};

export const reasonDetails: Record<PersonReason, { label: string; summary: string; tip: string }> =
  {
    salario: {
      label: "Remuneração",
      summary: "Sente que o salário está abaixo do mercado para a entrega atual.",
      tip: "Ajustar o salário individual ou o piso da empresa ajuda a estabilizar a moral.",
    },
    carga: {
      label: "Sobrecarga",
      summary: "Relata ritmo puxado e pressão para dar conta da demanda do setor.",
      tip: "Reforçar o setor ou equilibrar a capacidade reduz o desgaste diário.",
    },
    lideranca: {
      label: "Falta de liderança",
      summary: "Sente falta de referência técnica e direção clara no setor.",
      tip: "Promover um líder de setor eleva o efeito da área em +5% e apoia a moral.",
    },
    carreira: {
      label: "Crescimento",
      summary: "Está engajada, mas busca novos desafios e perspectiva de evolução.",
      tip: "Manter conversas periódicas, liderança ou novos projetos sustenta o engajamento.",
    },
  };

/** Pool determinístico com 68 nomes distintos para cobrir o teto individual de 60 + gestores. */
export const teamNames = [
  "Ana",
  "Caio",
  "Lia",
  "Rui",
  "Bia",
  "Tom",
  "Júlia",
  "Pedro",
  "Marina",
  "Rafa",
  "Duda",
  "Igor",
  "Nina",
  "Teo",
  "Luna",
  "Caíque",
  "Sofia",
  "Enzo",
  "Malu",
  "Breno",
  "Clara",
  "Lucas",
  "Beatriz",
  "Thiago",
  "Camila",
  "Bruno",
  "Fernanda",
  "Diego",
  "Helena",
  "Gustavo",
  "Laura",
  "Mateus",
  "Vitória",
  "André",
  "Carolina",
  "Felipe",
  "Isabela",
  "Rodrigo",
  "Patrícia",
  "Marcelo",
  "Larissa",
  "Daniel",
  "Renata",
  "Vinícius",
  "Amanda",
  "Henrique",
  "Natália",
  "Eduardo",
  "Bianca",
  "Leandro",
  "Juliana",
  "Fábio",
  "Priscila",
  "Gabriel",
  "Aline",
  "Danilo",
  "Tatiana",
  "Vitor",
  "Letícia",
  "Murilo",
  "Mônica",
  "Samuel",
  "Raquel",
  "Otávio",
  "Cíntia",
  "Yuri",
  "Elisa",
  "Arthur",
];

/** Limites do nível salarial, em múltiplo do salário de referência da cidade. */
export const WAGE_MIN = 0.8;
export const WAGE_MAX = 1.3;
export const INDIVIDUAL_WAGE_STEP = 0.1;

/** Recrutamento custa 60% de um salário mensal; rescisão custa um salário mensal. */
export const HIRE_COST_MONTHS = 0.6;
export const SEVERANCE_MONTHS = 1;

/** Cada nível de capacidade exige mais gente em Operações para ser entregue por inteiro. */
export const OPS_PER_CAPACITY_LEVEL = 0.35;

/** Teto de fichas individuais em empresas fundadas; excedente segue agregado por setor. */
export const MAX_INDIVIDUAL_PEOPLE = 60;

/** Teto visual de figuras desenhadas por setor na maquete isométrica. */
export const MAX_FIGURES_PER_SECTOR = 12;

/** Regras das ações individuais de RH. */
export const MAX_TALKS_PER_DAY = 3;
export const TALK_COOLDOWN_DAYS = 30;
export const TALK_MORALE_BOOST = 8;
export const LEADER_AREA_BONUS = 0.05;
export const LEADER_SALARY_MULTIPLIER = 1.3;
export const TRANSFER_PENALTY_DAYS = 10;
export const TRANSFER_PRODUCTIVITY_PENALTY = 0.25;
