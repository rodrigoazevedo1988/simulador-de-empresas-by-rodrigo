import type { Company } from '@/config/game';
import { cities } from '@/config/game';
import { difficultyRules, sectorEconomy, suppliers, type SupplierId } from '@/config/economy';
import { realCompanyById } from '@/config/realCompanies';
import { END, START, isWeekend } from './time';

export type ProductState = {
  price: number;
  quality: number;
  qualityLevel: number;
  capacityLevel: number;
  supplier: SupplierId;
};

export type ProfileSales = { market: number; demand: number; sales: number };

/** Resultado de uma região atendida (sede ou filial) em um período ou no dia. */
export type RegionResult = { demand: number; sales: number; unmet: number };

export type PeriodResult = {
  minute: number;
  sales: number;
  revenue: number;
  variableCosts: number;
  demand: number;
  marketDemand: number;
  unmet: number;
  b2b: ProfileSales;
  b2c: ProfileSales;
  byRegion: Record<string, RegionResult>;
};

export type TodayEconomy = {
  sales: number;
  revenue: number;
  variableCosts: number;
  demand: number;
  marketDemand: number;
  unmet: number;
  capacity: number;
  b2bSales: number;
  b2cSales: number;
  b2bDemand: number;
  b2cDemand: number;
  byRegion: Record<string, RegionResult>;
};

export function economyFor(sector: string, realCompanyId?: string) {
  const base = sectorEconomy[sector] ?? sectorEconomy['tech']!;
  const real = realCompanyById(realCompanyId);
  if (!real) return base;
  const dailyUnits = real.annualRevenue / 360 / real.referencePrice;
  return {
    ...base,
    productName: real.productName,
    unit: real.unit,
    referencePrice: real.referencePrice,
    unitCost: real.referencePrice * real.variableCostRatio,
    quality: real.quality,
    baseCapacity: Math.max(1, Math.round(dailyUnits * 1.25)),
    baseDemand: Math.max(1, dailyUnits / 0.75),
    b2bShare: real.b2bShare,
    utilities: real.annualRevenue / 12 * 0.008,
  };
}

export function supplierFor(id: SupplierId) {
  return suppliers.find((supplier) => supplier.id === id) ?? suppliers[1]!;
}

export function rulesFor(difficulty: string) {
  return difficultyRules[difficulty] ?? difficultyRules['Carreira']!;
}

export function cityFor(name: string) {
  return cities.find((city) => city.name === name) ?? cities[1]!;
}

export function createProduct(sector: string, realCompanyId?: string): ProductState {
  const config = economyFor(sector, realCompanyId);
  return { price: config.referencePrice, quality: config.quality, qualityLevel: 1, capacityLevel: 1, supplier: 'balanced' };
}

export type StaffingInput = { delivery?: number | undefined; morale?: number | undefined };

export function capacityFor(sector: string, product: ProductState, realCompanyId?: string, staffing?: StaffingInput) {
  const config = economyFor(sector, realCompanyId);
  const supplier = supplierFor(product.supplier);
  const staff = (staffing?.delivery ?? 1) * (staffing?.morale ?? 1);
  return Math.max(1, Math.round(config.baseCapacity * (1 + (product.capacityLevel - 1) * 0.25) * supplier.capacityMultiplier * staff));
}

export function unitCostFor(company: Company, product: ProductState) {
  return economyFor(company.sector, company.realCompanyId).unitCost * supplierFor(product.supplier).costMultiplier * rulesFor(company.difficulty).costMultiplier;
}

export function qualityFor(product: ProductState) {
  return Math.max(0, Math.min(100, product.quality + supplierFor(product.supplier).qualityModifier));
}

export function investmentScale(company?: Company) {
  const real = realCompanyById(company?.realCompanyId);
  return real ? Math.max(1, real.annualRevenue / 50_000_000) : 1;
}

export function qualityUpgradeCost(product: ProductState, company?: Company) {
  return Math.round(2200 * product.qualityLevel * investmentScale(company));
}

export function capacityUpgradeCost(product: ProductState, company?: Company) {
  return Math.round(2800 * product.capacityLevel * investmentScale(company));
}

export function emptyToday(company: Company, product: ProductState, capacity = capacityFor(company.sector, product, company.realCompanyId)): TodayEconomy {
  return { sales: 0, revenue: 0, variableCosts: 0, demand: 0, marketDemand: 0, unmet: 0, capacity, b2bSales: 0, b2cSales: 0, b2bDemand: 0, b2cDemand: 0, byRegion: {} };
}

export function profileAttraction(profile: 'b2b' | 'b2c', company: Company, product: ProductState, reputation: number, qualityBonus = 0) {
  const config = economyFor(company.sector, company.realCompanyId);
  const quality = Math.max(0.1, qualityFor(product) + qualityBonus) / 70;
  const brand = Math.max(0.2, reputation / 50);
  const priceRatio = Math.max(0.2, product.price / config.referencePrice);
  const qualityWeight = profile === 'b2b' ? 1.2 : 0.75;
  const brandWeight = profile === 'b2b' ? 0.65 : 1;
  const elasticity = config.elasticity * (profile === 'b2b' ? 0.75 : 1.15);
  return Math.pow(quality, qualityWeight) * Math.pow(brand, brandWeight) / Math.pow(priceRatio, elasticity);
}

/** A concorrência fica mais forte com o tempo; reputação, qualidade e preço seguram a participação. */
export function competitionIndex(company: Company, day: number) {
  return 1 + Math.min(0.8, rulesFor(company.difficulty).competition * (day - 1));
}

/** Região atendida pela empresa: a sede e cada filial. */
export type ServedRegion = { id: string; demand: number; competition: number; tax: number };
/** Força dos concorrentes numa região e num perfil de cliente. */
export type Competitors = (regionId: string, profile: 'b2b' | 'b2c') => number;
type RegionPeriod = { market: number; demand: number };

function profilePeriod(profile: 'b2b' | 'b2c', input: SimulationInput) {
  const { company, product, reputation, day, fromMinute, toMinute } = input;
  const config = economyFor(company.sector, company.realCompanyId);
  const city = cityFor(company.city);
  const profileShare = profile === 'b2b' ? config.b2bShare : 1 - config.b2bShare;
  const cityProfile = profile === 'b2b' ? city.b2b : city.b2c;
  const weekend = isWeekend(day);
  const seasonality = weekend ? (profile === 'b2b' ? 0.45 : config.weekendB2c) : 1;
  const macro = company.macro ? 1 + Math.sin(day / 6) * 0.04 : 1;
  const hour = Math.floor(fromMinute / 60);
  const intraday = 0.86 + ((hour - 8) % 4) * 0.08;
  const duration = Math.max(0, toMinute - fromMinute) / (END - START);
  const noise = 0.94 + (((day * 11 + hour * 7) % 7) / 50);
  const base = config.baseDemand * city.market * profileShare * cityProfile * seasonality * macro * duration * intraday * noise * rulesFor(company.difficulty).demandMultiplier * (input.demandMultiplier ?? 1);
  const attraction = profileAttraction(profile, company, product, reputation, input.qualityBonus ?? 0);
  const regions = input.regions ?? [{ id: 'sede', demand: 1, competition: 1, tax: 1 }];
  const competitors = input.competitors ?? ((_regionId: string, item: 'b2b' | 'b2c') => (item === 'b2b' ? 1.4 : 1.2) * competitionIndex(company, day));
  let market = 0;
  let demand = 0;
  const byRegion: Record<string, RegionPeriod> = {};
  for (const region of regions) {
    const regionMarket = base * region.demand;
    const regionDemand = regionMarket * (attraction / (attraction + competitors(region.id, profile)));
    byRegion[region.id] = { market: regionMarket, demand: regionDemand };
    market += regionMarket;
    demand += regionDemand;
  }
  return { market, demand, sales: 0, byRegion };
}

export type SimulationInput = {
  company: Company;
  product: ProductState;
  reputation: number;
  day: number;
  fromMinute: number;
  toMinute: number;
  remainingCapacity: number;
  /** Multiplicadores externos: equipe, campanhas, efeitos temporários e câmbio. */
  demandMultiplier?: number | undefined;
  costMultiplier?: number | undefined;
  qualityBonus?: number | undefined;
  /** Regiões atendidas (sede e filiais). Sem lista, vale uma região neutra. */
  regions?: ServedRegion[] | undefined;
  /** Concorrentes por região e perfil. Sem função, vale o índice histórico. */
  competitors?: Competitors | undefined;
};

export function simulatePeriod(input: SimulationInput): PeriodResult {
  const b2b = profilePeriod('b2b', input);
  const b2c = profilePeriod('b2c', input);
  const demand = b2b.demand + b2c.demand;
  // Arredondamento sem viés: a fração da hora vem de dia e hora, então a média das vendas
  // acompanha a demanda mesmo quando ela é menor que meia unidade por hora.
  const jitter = (((input.day * 13 + Math.floor(input.fromMinute / 60) * 7) % 10) + 1) / 11;
  const regionIds = Object.keys(b2b.byRegion);
  const wantedByRegion: Record<string, number> = {};
  let wanted = 0;
  for (const id of regionIds) {
    const value = Math.max(0, Math.floor(b2b.byRegion[id]!.demand + b2c.byRegion[id]!.demand + jitter));
    wantedByRegion[id] = value;
    wanted += value;
  }
  const sales = Math.min(wanted, Math.max(0, input.remainingCapacity));
  // As vendas de cada região seguem a proporção da demanda; o maior resto fecha a conta.
  const byRegion: Record<string, RegionResult> = {};
  const remainders: Array<{ id: string; fraction: number }> = [];
  let allocated = 0;
  for (const id of regionIds) {
    const share = wanted > 0 ? (sales * wantedByRegion[id]!) / wanted : 0;
    const whole = Math.floor(share);
    byRegion[id] = { demand: b2b.byRegion[id]!.demand + b2c.byRegion[id]!.demand, sales: whole, unmet: 0 };
    allocated += whole;
    remainders.push({ id, fraction: share - whole });
  }
  remainders.sort((a, b) => b.fraction - a.fraction);
  for (let index = 0; index < sales - allocated && index < remainders.length; index += 1) {
    byRegion[remainders[index]!.id]!.sales += 1;
  }
  for (const id of regionIds) byRegion[id]!.unmet = Math.max(0, wantedByRegion[id]! - byRegion[id]!.sales);
  const b2bSales = demand > 0 ? Math.round(sales * (b2b.demand / demand)) : 0;
  b2b.sales = b2bSales;
  b2c.sales = sales - b2bSales;
  return {
    minute: input.toMinute,
    sales,
    revenue: sales * input.product.price,
    variableCosts: sales * unitCostFor(input.company, input.product) * (input.costMultiplier ?? 1),
    demand,
    marketDemand: b2b.market + b2c.market,
    unmet: Math.max(0, wanted - sales),
    b2b,
    b2c,
    byRegion,
  };
}

export type DayOptions = { demandMultiplier?: number | undefined; costMultiplier?: number | undefined; qualityBonus?: number | undefined; capacity?: number | undefined; regions?: ServedRegion[] | undefined; competitors?: Competitors | undefined };

export function projectDay(company: Company, product: ProductState, reputation: number, day: number, options: DayOptions = {}) {
  const capacity = options.capacity ?? capacityFor(company.sector, product, company.realCompanyId);
  let remainingCapacity = capacity;
  const total = { sales: 0, revenue: 0, variableCosts: 0, demand: 0, marketDemand: 0, unmet: 0 };
  for (let from = START; from < END; from += 60) {
    const result = simulatePeriod({ company, product, reputation, day, fromMinute: from, toMinute: Math.min(END, from + 60), remainingCapacity, demandMultiplier: options.demandMultiplier, costMultiplier: options.costMultiplier, qualityBonus: options.qualityBonus, regions: options.regions, competitors: options.competitors });
    remainingCapacity -= result.sales;
    total.sales += result.sales;
    total.revenue += result.revenue;
    total.variableCosts += result.variableCosts;
    total.demand += result.demand;
    total.marketDemand += result.marketDemand;
    total.unmet += result.unmet;
  }
  return { ...total, operatingResult: total.revenue - total.variableCosts, capacity };
}
