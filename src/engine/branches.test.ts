import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { headquartersRegion, regionsOfCity } from "@/config/regions";
import {
  branchCapacity,
  branchOpenCost,
  branchRent,
  branchRents,
  branchStaff,
  branchUpgradeCost,
  servedRegions,
  taxFactor,
  type Branch,
} from "./branches";
import { canOpenBranches, creditLimit, maxCapacityLevel, phaseFor, phaseRank } from "./phases";

const company = { ...defaultCompany, city: "Campinas" };
const product = {
  price: 160,
  quality: 72,
  qualityLevel: 1,
  capacityLevel: 1,
  supplier: "balanced" as const,
};
const branch = (regionId: string, mode: Branch["mode"] = "aluguel", level = 1): Branch => ({
  id: 1,
  regionId,
  mode,
  openedDay: 10,
  level,
});

describe("Filiais", () => {
  it("atende a sede e as filiais, sem repetir região", () => {
    const hq = headquartersRegion(company.city);
    const regions = servedRegions(company, [
      branch("cp-barao"),
      branch("cp-barao"),
      branch("sp-centro"),
    ]);
    expect(regions.map((region) => region.id)).toEqual([hq.id, "cp-barao", "sp-centro"]);
    expect(regions[0]?.demand).toBe(hq.demand);
  });

  it("aluguel e compra custam dois e sessenta meses de aluguel", () => {
    const region = regionsOfCity("Campinas")[1]!;
    const rent = branchRent(company, region);
    expect(rent).toBe(Math.round(2600 * region.rent));
    expect(branchOpenCost(company, region, "aluguel")).toBe(rent * 2);
    expect(branchOpenCost(company, region, "compra")).toBe(rent * 60);
    expect(branchRent({ ...company, city: "São Paulo" }, region)).toBe(Math.round(rent * 1.5));
    expect(branchRents(company, [branch("cp-barao"), branch("cp-cambui", "compra")])).toBe(rent);
    expect(branchRent(company, region, 1.1)).toBe(Math.round(rent * 1.1));
  });

  it("a capacidade da filial cresce com o nível e o custo acompanha", () => {
    const base = branchCapacity(company, branch("cp-barao"), product);
    const bigger = branchCapacity(company, branch("cp-barao", "aluguel", 3), product);
    expect(base).toBe(9);
    expect(bigger).toBe(Math.round(9 * 1.5));
    expect(branchUpgradeCost(company, branch("cp-barao", "aluguel", 2))).toBe(3600);
    expect(branchStaff()).toEqual({ dev: 0, comercial: 1, operacoes: 1, atendimento: 0 });
  });

  it("a alíquota efetiva é a média das regiões ponderada pela demanda", () => {
    const regions = [
      { id: "a", demand: 1, competition: 1, tax: 1.1 },
      { id: "b", demand: 1, competition: 1, tax: 0.9 },
    ];
    expect(taxFactor(regions, { a: 30, b: 10 })).toBeCloseTo(1.05, 5);
    expect(taxFactor(regions, {})).toBe(1);
  });
});

describe("Fases da empresa", () => {
  it("sobe de fase pelos resultados", () => {
    const base = { cumulativeRevenue: 0, people: 4, profitableMonths: 0, annualRevenue: 0 };
    expect(phaseFor(base)).toBe("garagem");
    expect(phaseFor({ ...base, cumulativeRevenue: 100_000 })).toBe("startup");
    expect(phaseFor({ ...base, cumulativeRevenue: 500_000, people: 15, profitableMonths: 3 })).toBe(
      "pme",
    );
    expect(phaseFor({ ...base, people: 15, profitableMonths: 2 })).toBe("garagem");
    expect(phaseFor({ ...base, annualRevenue: 10_000_000 })).toBe("grande");
    expect(phaseRank("pme")).toBeGreaterThan(phaseRank("startup"));
  });

  it("libera filiais, capacidade e crédito por fase", () => {
    expect(canOpenBranches("garagem")).toBe(false);
    expect(canOpenBranches("startup")).toBe(false);
    expect(canOpenBranches("pme")).toBe(true);
    expect(canOpenBranches("grande")).toBe(true);
    expect(maxCapacityLevel("garagem")).toBe(6);
    expect(maxCapacityLevel("startup")).toBe(8);
    expect(maxCapacityLevel("pme")).toBe(10);
    expect(creditLimit(company, "garagem")).toBe(150_000);
    expect(creditLimit(company, "pme")).toBe(1_000_000);
    expect(creditLimit({ ...company, realCompanyId: "itau" }, "grande")).toBeGreaterThan(
      1_000_000_000,
    );
  });
});
