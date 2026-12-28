// Filiais: cada unidade atende uma região, com capacidade, aluguel ou imóvel próprio e equipe mínima.

import type { Company } from "@/config/game";
import { headquartersRegion, regionById, type Region } from "@/config/regions";
import type { AreaId } from "@/config/team";
import {
  cityFor,
  economyFor,
  investmentScale,
  supplierFor,
  type ProductState,
  type ServedRegion,
} from "./economy";

export type Branch = {
  id: number;
  regionId: string;
  mode: "aluguel" | "compra";
  openedDay: number;
  /** Nível de capacidade da unidade, de 1 a 5. */
  level: number;
};

export const MAX_BRANCH_LEVEL = 5;

export function branchRent(company: Company, region: Region, priceIndex = 1): number {
  const distance = region.city === company.city ? 1 : 1.5;
  return Math.round(
    cityFor(region.city).rent * region.rent * distance * investmentScale(company) * priceIndex,
  );
}

/** Aluguel: dois meses de caução. Compra: sessenta meses de aluguel, sem mensalidade depois. */
export function branchOpenCost(company: Company, region: Region, mode: Branch["mode"]): number {
  const rent = branchRent(company, region);
  return mode === "aluguel" ? rent * 2 : rent * 60;
}

/** Fechar uma filial: aluguel tem multa de um mês; imóvel próprio é vendido por metade do valor de compra. */
export function branchCloseBalance(company: Company, branch: Branch, priceIndex = 1): number {
  const region = regionById(branch.regionId);
  if (!region) return 0;
  const rent = branchRent(company, region, priceIndex);
  return branch.mode === "aluguel" ? -rent : Math.round(rent * 30);
}

export function branchCapacity(company: Company, branch: Branch, product: ProductState): number {
  const config = economyFor(company.sector, company.realCompanyId);
  const multiplier = supplierFor(product.supplier).capacityMultiplier;
  return Math.max(
    1,
    Math.round(config.baseCapacity * 0.5 * (1 + (branch.level - 1) * 0.25) * multiplier),
  );
}

export function branchUpgradeCost(company: Company, branch: Branch): number {
  return Math.round(1800 * branch.level * investmentScale(company));
}

/** Pessoas que cada filial acrescenta à equipe: uma em Comercial e uma em Operações. */
export function branchStaff(): Record<AreaId, number> {
  return { dev: 0, comercial: 1, operacoes: 1, atendimento: 0 };
}

/** Regiões atendidas: a sede e as filiais. */
export function servedRegions(company: Company, branches: Branch[]): ServedRegion[] {
  const hq = headquartersRegion(company.city);
  const list: ServedRegion[] = [
    { id: hq.id, demand: hq.demand, competition: hq.competition, tax: hq.tax },
  ];
  for (const branch of branches) {
    const region = regionById(branch.regionId);
    if (region && !list.some((item) => item.id === region.id)) {
      list.push({
        id: region.id,
        demand: region.demand,
        competition: region.competition,
        tax: region.tax,
      });
    }
  }
  return list;
}

export function branchRents(company: Company, branches: Branch[], priceIndex = 1): number {
  return branches.reduce((total, branch) => {
    const region = regionById(branch.regionId);
    return (
      total + (region && branch.mode === "aluguel" ? branchRent(company, region, priceIndex) : 0)
    );
  }, 0);
}

/** Alíquota efetiva: média dos impostos das regiões, ponderada pela demanda de cada uma. */
export function taxFactor(regions: ServedRegion[], demandByRegion: Record<string, number>): number {
  let total = 0;
  let weighted = 0;
  for (const region of regions) {
    const demand = demandByRegion[region.id] ?? 0;
    total += demand;
    weighted += demand * region.tax;
  }
  return total > 0 ? weighted / total : 1;
}
