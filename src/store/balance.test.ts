// Invariantes de balanceamento: um ano inteiro nos quatro setores e nos dez cenários reais, sem
// depender de números exatos. A sonda de ajuste fica fora da suíte; aqui só entram as regras que
// o jogo precisa respeitar.

import { describe, expect, it } from "vitest";
import { defaultCompany, type Company } from "@/config/game";
import { eventById } from "@/config/events";
import { companyFromReal, realCompanies } from "@/config/realCompanies";
import { capacityUpgradeCost, qualityUpgradeCost } from "@/engine/economy";
import { monthlyRevenue } from "@/engine/events";
import { reputationTarget } from "@/engine/marketing";
import { staffingFor } from "@/engine/people";
import { useGame } from "./game";

const SECTORS = ["tech", "retail", "food", "industry"];
const DIFFICULTIES = ["Arcade", "Carreira", "Hardcore"];

/** Um jogador atento: responde eventos, investe com folga de caixa e segura a reputação. */
function activeDay() {
  let state = useGame.getState();
  for (const event of state.events) {
    if (event.status !== "pendente") continue;
    const choice = eventById(event.eventId)?.choices[0];
    if (choice) useGame.getState().resolveEvent(event.id, choice.id);
  }
  state = useGame.getState();
  const staff = staffingFor(state.product, state.team, state.morale);
  const revenue = monthlyRevenue(state);
  if (staff.delivery < 1 && state.cash > revenue * 0.4) useGame.getState().hire("operacoes");
  if (
    (state.lastDay?.unmet ?? 0) > 0 &&
    state.cash >= capacityUpgradeCost(state.product, state.company!) * 2.5
  ) {
    useGame.getState().upgradeCapacity();
  } else if (
    state.product.quality < 88 &&
    state.cash >= qualityUpgradeCost(state.product, state.company!) * 5
  ) {
    useGame.getState().improveQuality();
  }
  const now = useGame.getState();
  const target = reputationTarget({
    quality: now.product.quality,
    service: staff.service,
    brandBase: 0,
  });
  if (now.reputation < target + 1 && now.cash > revenue * 1.5)
    useGame.getState().startCampaign("redes");
  if (now.morale < 55 && now.cash > revenue * 0.8)
    useGame.getState().setWageLevel(now.team.wageLevel + 0.05);
}

function playYear(company: Company, policy: "passive" | "active") {
  useGame.getState().start(company, 2026);
  useGame.setState({ rng: 2026 });
  const startCash = useGame.getState().cash;
  for (let day = 1; day <= 360; day += 1) {
    if (policy === "active") activeDay();
    useGame.getState().finish();
    if (day < 360) useGame.getState().next();
  }
  const end = useGame.getState();
  const numbers = [
    end.cash,
    end.reputation,
    end.morale,
    end.product.quality,
    end.lastDay?.revenue ?? 0,
  ];
  return {
    startCash,
    cash: end.cash,
    finite: numbers.every(Number.isFinite),
    bankrupt: end.insolvency.level === "falencia",
    day: end.day,
  };
}

/** Falência permanente: a partida congela na falência, como no jogo de verdade. */
const company = (sector: string, difficulty: string): Company => ({
  ...defaultCompany,
  name: `E ${sector}`,
  sector,
  difficulty,
  permanentFailure: true,
});

describe("Balanceamento de um ano: empresa fundada", () => {
  it.each(SECTORS)(
    "Carreira: jogar passivamente não multiplica o caixa (%s)",
    (sector) => {
      const result = playYear(company(sector, "Carreira"), "passive");
      expect(result.finite).toBe(true);
      expect(result.cash).toBeLessThan(result.startCash * 2.5);
    },
    120000,
  );

  it.each(SECTORS)(
    "Hardcore: jogar passivamente leva à falência (%s)",
    (sector) => {
      const result = playYear(company(sector, "Hardcore"), "passive");
      expect(result.finite).toBe(true);
      expect(result.bankrupt).toBe(true);
      expect(result.cash).toBeLessThan(0);
    },
    120000,
  );

  it.each(SECTORS)(
    "Arcade: jogar passivamente se sustenta (%s)",
    (sector) => {
      const result = playYear(company(sector, "Arcade"), "passive");
      expect(result.finite).toBe(true);
      expect(result.bankrupt).toBe(false);
      expect(result.cash).toBeGreaterThan(result.startCash * 0.8);
    },
    120000,
  );

  it.each(SECTORS)(
    "Carreira: conduzir com cuidado faz o caixa crescer sem falir (%s)",
    (sector) => {
      const result = playYear(company(sector, "Carreira"), "active");
      expect(result.finite).toBe(true);
      expect(result.bankrupt).toBe(false);
      expect(result.cash).toBeGreaterThan(result.startCash * 3);
    },
    120000,
  );

  it.each(SECTORS)(
    "Hardcore: conduzir com cuidado atravessa o ano sem falir (%s)",
    (sector) => {
      const result = playYear(company(sector, "Hardcore"), "active");
      expect(result.finite).toBe(true);
      expect(result.bankrupt).toBe(false);
      expect(result.day).toBe(360);
    },
    120000,
  );

  it.each(SECTORS)(
    "Arcade: conduzir com cuidado cresce mais que o passivo (%s)",
    (sector) => {
      const passive = playYear(company(sector, "Arcade"), "passive");
      const active = playYear(company(sector, "Arcade"), "active");
      expect(active.bankrupt).toBe(false);
      expect(active.cash).toBeGreaterThan(passive.cash * 1.5);
    },
    120000,
  );
});

describe("Balanceamento de um ano: cenários reais", () => {
  const cases = realCompanies.flatMap((scenario) =>
    DIFFICULTIES.map((difficulty) => ({ scenario, difficulty })),
  );

  it.each(cases)(
    "$scenario.id em $difficulty: um ano ativo sem falir e com caixa maior que o inicial",
    ({ scenario, difficulty }) => {
      const result = playYear(
        { ...companyFromReal(scenario), difficulty, permanentFailure: true },
        "active",
      );
      expect(result.finite).toBe(true);
      expect(result.bankrupt).toBe(false);
      expect(result.cash).toBeGreaterThan(result.startCash);
    },
    120000,
  );
});
