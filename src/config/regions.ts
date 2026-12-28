// Regiões de cada cidade. A empresa nasce na primeira região da cidade (o Centro) e pode abrir
// filiais nas demais. Cada região tem demanda, concorrência, custo de imóvel e impostos próprios.

export type Region = {
  id: string;
  city: string;
  name: string;
  /** Multiplicador da demanda de mercado. */
  demand: number;
  /** Multiplicador do aluguel da cidade. */
  rent: number;
  /** Multiplicador da força dos concorrentes na região. */
  competition: number;
  /** Multiplicador da alíquota de impostos sobre a receita da região. */
  tax: number;
  /** Posição no mapa da cidade, em porcentagem. */
  x: number;
  y: number;
};

export const regions: Region[] = [
  {
    id: "sp-centro",
    city: "São Paulo",
    name: "Centro",
    demand: 1.3,
    rent: 1.6,
    competition: 1,
    tax: 1.1,
    x: 50,
    y: 50,
  },
  {
    id: "sp-norte",
    city: "São Paulo",
    name: "Zona Norte",
    demand: 1.0,
    rent: 0.9,
    competition: 0.9,
    tax: 1.0,
    x: 46,
    y: 20,
  },
  {
    id: "sp-sul",
    city: "São Paulo",
    name: "Zona Sul",
    demand: 1.15,
    rent: 1.3,
    competition: 0.95,
    tax: 1.05,
    x: 54,
    y: 80,
  },
  {
    id: "sp-leste",
    city: "São Paulo",
    name: "Zona Leste",
    demand: 1.05,
    rent: 0.7,
    competition: 0.8,
    tax: 0.95,
    x: 82,
    y: 46,
  },
  {
    id: "sp-oeste",
    city: "São Paulo",
    name: "Zona Oeste",
    demand: 0.95,
    rent: 1.1,
    competition: 0.9,
    tax: 1.0,
    x: 18,
    y: 52,
  },

  {
    id: "cp-centro",
    city: "Campinas",
    name: "Centro",
    demand: 1.2,
    rent: 1.3,
    competition: 1,
    tax: 1.05,
    x: 50,
    y: 50,
  },
  {
    id: "cp-barao",
    city: "Campinas",
    name: "Barão Geraldo",
    demand: 1.0,
    rent: 1.0,
    competition: 0.8,
    tax: 0.95,
    x: 28,
    y: 26,
  },
  {
    id: "cp-cambui",
    city: "Campinas",
    name: "Cambuí",
    demand: 1.1,
    rent: 1.5,
    competition: 0.95,
    tax: 1.05,
    x: 62,
    y: 30,
  },
  {
    id: "cp-prado",
    city: "Campinas",
    name: "Parque Prado",
    demand: 0.9,
    rent: 0.8,
    competition: 0.75,
    tax: 0.95,
    x: 32,
    y: 74,
  },
  {
    id: "cp-swiss",
    city: "Campinas",
    name: "Swiss Park",
    demand: 0.85,
    rent: 1.2,
    competition: 0.7,
    tax: 1.0,
    x: 74,
    y: 72,
  },

  {
    id: "ct-centro",
    city: "Curitiba",
    name: "Centro",
    demand: 1.2,
    rent: 1.3,
    competition: 1,
    tax: 1.05,
    x: 50,
    y: 50,
  },
  {
    id: "ct-batel",
    city: "Curitiba",
    name: "Batel",
    demand: 1.1,
    rent: 1.5,
    competition: 0.95,
    tax: 1.05,
    x: 42,
    y: 32,
  },
  {
    id: "ct-agua",
    city: "Curitiba",
    name: "Água Verde",
    demand: 1.0,
    rent: 1.0,
    competition: 0.85,
    tax: 1.0,
    x: 60,
    y: 68,
  },
  {
    id: "ct-boqueirao",
    city: "Curitiba",
    name: "Boqueirão",
    demand: 0.95,
    rent: 0.75,
    competition: 0.75,
    tax: 0.95,
    x: 80,
    y: 56,
  },
  {
    id: "ct-felicidade",
    city: "Curitiba",
    name: "Santa Felicidade",
    demand: 0.85,
    rent: 0.9,
    competition: 0.7,
    tax: 0.95,
    x: 22,
    y: 28,
  },

  {
    id: "bh-centro",
    city: "Belo Horizonte",
    name: "Centro",
    demand: 1.2,
    rent: 1.3,
    competition: 1,
    tax: 1.05,
    x: 50,
    y: 50,
  },
  {
    id: "bh-savassi",
    city: "Belo Horizonte",
    name: "Savassi",
    demand: 1.15,
    rent: 1.5,
    competition: 0.95,
    tax: 1.05,
    x: 62,
    y: 58,
  },
  {
    id: "bh-pampulha",
    city: "Belo Horizonte",
    name: "Pampulha",
    demand: 0.95,
    rent: 1.0,
    competition: 0.8,
    tax: 0.95,
    x: 38,
    y: 20,
  },
  {
    id: "bh-barreiro",
    city: "Belo Horizonte",
    name: "Barreiro",
    demand: 0.9,
    rent: 0.7,
    competition: 0.7,
    tax: 0.9,
    x: 20,
    y: 72,
  },
  {
    id: "bh-venda",
    city: "Belo Horizonte",
    name: "Venda Nova",
    demand: 0.85,
    rent: 0.65,
    competition: 0.65,
    tax: 0.9,
    x: 78,
    y: 26,
  },
];

export const regionById = (id: string): Region | undefined =>
  regions.find((region) => region.id === id);

export const regionsOfCity = (city: string): Region[] =>
  regions.filter((region) => region.city === city);

/** Região-sede: a primeira da cidade. */
export const headquartersRegion = (city: string): Region => regionsOfCity(city)[0] ?? regions[0]!;
