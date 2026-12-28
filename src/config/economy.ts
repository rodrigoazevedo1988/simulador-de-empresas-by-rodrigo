export const SELIC = 0.1075;

export type SupplierId = 'economic' | 'balanced' | 'reliable';

export type SectorEconomy = {
  productName: string;
  unit: string;
  referencePrice: number;
  unitCost: number;
  quality: number;
  baseCapacity: number;
  baseDemand: number;
  b2bShare: number;
  elasticity: number;
  weekendB2c: number;
  marketMultiple: number;
  utilities: number;
};

export const sectorEconomy: Record<string, SectorEconomy> = {
  tech: {
    productName: 'Assinatura do software', unit: 'licenças', referencePrice: 160, unitCost: 45,
    quality: 72, baseCapacity: 18, baseDemand: 24, b2bShare: 0.65, elasticity: 1.05,
    weekendB2c: 0.75, marketMultiple: 6, utilities: 1800,
  },
  retail: {
    productName: 'Cesta de produtos', unit: 'vendas', referencePrice: 75, unitCost: 44,
    quality: 70, baseCapacity: 38, baseDemand: 92, b2bShare: 0.2, elasticity: 1.2,
    weekendB2c: 1.3, marketMultiple: 3.5, utilities: 1500,
  },
  food: {
    productName: 'Menu do dia', unit: 'pedidos', referencePrice: 38, unitCost: 16,
    quality: 70, baseCapacity: 50, baseDemand: 124, b2bShare: 0.15, elasticity: 1.25,
    weekendB2c: 1.35, marketMultiple: 3, utilities: 1700,
  },
  industry: {
    productName: 'Lote industrial', unit: 'lotes', referencePrice: 720, unitCost: 430,
    quality: 74, baseCapacity: 9, baseDemand: 13, b2bShare: 0.8, elasticity: 0.85,
    weekendB2c: 0.7, marketMultiple: 4.5, utilities: 2600,
  },
};

export const suppliers: Array<{
  id: SupplierId;
  name: string;
  detail: string;
  costMultiplier: number;
  qualityModifier: number;
  capacityMultiplier: number;
}> = [
  { id: 'economic', name: 'Fornecedor econômico', detail: '−15% no custo · −4 qualidade · capacidade instável', costMultiplier: 0.85, qualityModifier: -4, capacityMultiplier: 0.9 },
  { id: 'balanced', name: 'Fornecedor equilibrado', detail: 'Custo, qualidade e capacidade de referência', costMultiplier: 1, qualityModifier: 0, capacityMultiplier: 1 },
  { id: 'reliable', name: 'Fornecedor confiável', detail: '+15% no custo · +3 qualidade · +5% capacidade', costMultiplier: 1.15, qualityModifier: 3, capacityMultiplier: 1.05 },
];

export const difficultyRules: Record<string, { demandMultiplier: number; costMultiplier: number; taxRate: number; interestSpread: number; reputationDecay: number; eventGap: [number, number]; severity: number; turnover: number; competition: number }> = {
  Arcade: { demandMultiplier: 1.18, costMultiplier: 0.9, taxRate: 0.06, interestSpread: 0.03, reputationDecay: 0.05, eventGap: [4, 8], severity: 0.7, turnover: 0.5, competition: 0.0002 },
  Carreira: { demandMultiplier: 1, costMultiplier: 1, taxRate: 0.08, interestSpread: 0.04, reputationDecay: 0.1, eventGap: [3, 7], severity: 1, turnover: 1, competition: 0.0007 },
  Hardcore: { demandMultiplier: 0.9, costMultiplier: 1.12, taxRate: 0.1, interestSpread: 0.055, reputationDecay: 0.16, eventGap: [2, 6], severity: 1.3, turnover: 1.5, competition: 0.0014 },
};

export const teamRoles = [
  { name: 'Ana', role: 'Desenvolvimento', salaryMultiplier: 1.15 },
  { name: 'Caio', role: 'Comercial', salaryMultiplier: 1 },
  { name: 'Lia', role: 'Operações', salaryMultiplier: 0.9 },
  { name: 'Rui', role: 'Atendimento', salaryMultiplier: 0.85 },
] as const;

export const loanAmounts = [10000, 25000, 50000] as const;
export const MAX_DEBT = 150000;
