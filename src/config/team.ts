// Equipe: quatro áreas, cada uma com efeito próprio na operação. A quantidade de cada área é
// contada em "postos": 1 pessoa na empresa fundada, 100 ou 1.000 pessoas nos cenários reais.

export type AreaId = "dev" | "comercial" | "operacoes" | "atendimento";

export type Area = {
  id: AreaId;
  name: string;
  salaryMultiplier: number;
  effect: string;
};

export const areas: Area[] = [
  {
    id: "dev",
    name: "Desenvolvimento",
    salaryMultiplier: 1.15,
    effect: "Sustenta a qualidade do produto e reduz incidentes.",
  },
  {
    id: "comercial",
    name: "Comercial",
    salaryMultiplier: 1,
    effect: "Amplia o alcance das vendas.",
  },
  {
    id: "operacoes",
    name: "Operações",
    salaryMultiplier: 0.9,
    effect: "Entrega a capacidade instalada.",
  },
  {
    id: "atendimento",
    name: "Atendimento",
    salaryMultiplier: 0.85,
    effect: "Cuida da reputação e da retenção de clientes.",
  },
];

export const areaIds: AreaId[] = ["dev", "comercial", "operacoes", "atendimento"];

export const areaById = (id: AreaId): Area => areas.find((area) => area.id === id) ?? areas[0]!;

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
];

/** Limites do nível salarial, em múltiplo do salário de referência da cidade. */
export const WAGE_MIN = 0.8;
export const WAGE_MAX = 1.3;

/** Recrutamento custa 60% de um salário mensal; rescisão custa um salário mensal. */
export const HIRE_COST_MONTHS = 0.6;
export const SEVERANCE_MONTHS = 1;

/** Cada nível de capacidade exige mais gente em Operações para ser entregue por inteiro. */
export const OPS_PER_CAPACITY_LEVEL = 0.35;
