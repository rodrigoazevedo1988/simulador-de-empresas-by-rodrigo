export const sectors = [
  { id: 'tech', name: 'Tecnologia', detail: 'Software & inovação', difficulty: 'Média', icon: '⌘', area: 'Estúdio de desenvolvimento' },
  { id: 'retail', name: 'Varejo', detail: 'Da loja à grande rede', difficulty: 'Fácil', icon: '▦', area: 'Estoque e expedição' },
  { id: 'food', name: 'Alimentação', detail: 'Sabor que vira negócio', difficulty: 'Fácil', icon: '♨', area: 'Cozinha experimental' },
  { id: 'industry', name: 'Indústria', detail: 'Ideias em produção', difficulty: 'Difícil', icon: '⚙', area: 'Oficina de produção' },
] as const;
export const cities = [
  { name: 'São Paulo', detail: 'Mercado amplo · custo alto', rent: 4200, salary: 4800, market: 1.25, b2b: 1.15, b2c: 1.1 },
  { name: 'Campinas', detail: 'Polo de inovação · custo médio', rent: 2600, salary: 4000, market: 1, b2b: 1.1, b2c: 1 },
  { name: 'Curitiba', detail: 'Qualidade de vida · custo médio', rent: 2300, salary: 3900, market: 0.92, b2b: 0.95, b2c: 1.05 },
  { name: 'Belo Horizonte', detail: 'Mercado em expansão · custo acessível', rent: 2100, salary: 3700, market: 0.98, b2b: 1, b2c: 1.02 },
];
export const funding = [
  { name: 'Economias próprias', amount: 50000, detail: '100% sua empresa. Sem dívidas.', debt: 0, equity: 100 },
  { name: 'Empréstimo bancário', amount: 100000, detail: 'R$ 50 mil próprios + R$ 50 mil de dívida.', debt: 50000, equity: 100 },
  { name: 'Investidor-anjo', amount: 150000, detail: 'Capital inicial em troca de 20% da empresa.', debt: 0, equity: 80 },
];
export type Company = { name: string; slogan: string; color: string; symbol: string; sector: string; city: string; funding: number; difficulty: string; goal: string; autoPause: boolean; macro: boolean; permanentFailure: boolean; realCompanyId?: string | undefined };
export const defaultCompany: Company = { name: '', slogan: '', color: '#c9a45c', symbol: '◈', sector: 'tech', city: 'Campinas', funding: 0, difficulty: 'Carreira', goal: 'Crescimento de escala', autoPause: true, macro: true, permanentFailure: false };
export const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
