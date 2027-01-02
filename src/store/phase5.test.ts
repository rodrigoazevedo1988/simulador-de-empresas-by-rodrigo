import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanyById } from "@/config/realCompanies";
import { RECOVERY_DAYS, RED_DAYS } from "@/engine/insolvency";
import { totalPeople } from "@/engine/people";
import { goalProgressOf, isOver, useGame } from "./game";
import { createSave, parseSave, serializeSave } from "./persistence";
import { SAVE_VERSION } from "./save";
import type { GameData } from "./save";

const pristine = useGame.getState();

/** Caixa tão negativo que as vendas do dia não o trazem de volta. */
const BROKE = -1_000_000_000;

function fresh(overrides: Partial<GameData> = {}, company = { ...defaultCompany, name: "Fase 5" }) {
  useGame.setState(pristine, true);
  useGame.getState().start(company);
  useGame.setState({ rng: 42, ...overrides });
  return useGame.getState();
}

function runDays(days: number) {
  for (let step = 0; step < days; step += 1) {
    if (useGame.getState().summary) useGame.getState().next();
    useGame.getState().finish();
  }
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("Fase 5 no store", () => {
  it("abre a recuperação judicial depois de 30 dias de caixa negativo", () => {
    fresh({ cash: BROKE });
    runDays(RED_DAYS - 1);
    let state = useGame.getState();
    expect(state.insolvency.level).toBe("vermelho");
    expect(state.insolvency.negativeDays).toBe(RED_DAYS - 1);
    expect(state.recoveryDialog).toBe(false);
    useGame.getState().next();
    useGame.getState().finish();
    state = useGame.getState();
    expect(state.insolvency.level).toBe("recuperacao");
    expect(state.recoveryDialog).toBe(true);
    expect(state.emails.some((mail) => mail.subject === "Recuperação judicial deferida")).toBe(
      true,
    );
    expect(state.timeline.some((entry) => entry.kind === "recuperacao")).toBe(true);
    useGame.getState().closeDialog("recovery");
    expect(useGame.getState().recoveryDialog).toBe(false);
  });

  it("bloqueia crédito novo e permite renegociar as dívidas uma vez", () => {
    fresh({ cash: BROKE }, { ...defaultCompany, name: "Fase 5", funding: 1 });
    runDays(RED_DAYS);
    expect(useGame.getState().insolvency.level).toBe("recuperacao");
    useGame.getState().next();
    useGame.getState().takeLoan(10000);
    expect(useGame.getState().loans).toHaveLength(1);
    useGame.getState().renegotiate();
    let state = useGame.getState();
    expect(state.loans[0]?.monthsLeft).toBe(46);
    expect(state.insolvency.renegotiated).toBe(true);
    useGame.getState().renegotiate();
    state = useGame.getState();
    expect(state.loans[0]?.monthsLeft).toBe(46);
  });

  it("sai da recuperação quando o caixa volta ao azul", () => {
    fresh({ cash: BROKE });
    runDays(RED_DAYS + 5);
    expect(useGame.getState().insolvency.level).toBe("recuperacao");
    useGame.setState({ cash: 50000 });
    useGame.getState().next();
    useGame.getState().finish();
    const state = useGame.getState();
    expect(state.insolvency.level).not.toBe("recuperacao");
    expect(state.insolvency.recoveries).toBe(1);
    expect(state.achievements).toContain("recuperacao");
  });

  it("decreta a falência no fim do prazo e reorganiza quando ela não é permanente", () => {
    fresh({ cash: BROKE });
    runDays(RED_DAYS + RECOVERY_DAYS);
    let state = useGame.getState();
    expect(state.insolvency.level).toBe("falencia");
    expect(state.stats.bankruptcies).toBe(1);
    expect(isOver(state)).toBe(true);
    const day = state.day;
    useGame.getState().next();
    expect(useGame.getState().day).toBe(day);
    useGame.getState().reorganize();
    state = useGame.getState();
    expect(state.insolvency.level).toBe("estavel");
    expect(state.cash).toBe(0);
    expect(state.loans).toEqual([]);
    expect(isOver(state)).toBe(false);
    expect(state.timeline.some((entry) => entry.title === "Empresa reorganizada")).toBe(true);
    useGame.getState().next();
    expect(useGame.getState().day).toBe(day + 1);
  });

  it("com falência permanente, a reorganização não é permitida", () => {
    fresh({ cash: BROKE }, { ...defaultCompany, name: "Fase 5", permanentFailure: true });
    runDays(RED_DAYS + RECOVERY_DAYS);
    expect(useGame.getState().insolvency.level).toBe("falencia");
    useGame.getState().reorganize();
    expect(useGame.getState().insolvency.level).toBe("falencia");
  });

  it("fechar filial: imóvel próprio é vendido, aluguel tem multa", () => {
    fresh({ phase: "pme", cash: 500000 });
    useGame.getState().openBranch("cp-barao", "compra");
    const owned = useGame.getState().branches[0]!;
    const cashBefore = useGame.getState().cash;
    const people = totalPeople(useGame.getState().team);
    useGame.getState().closeBranch(owned.id);
    let state = useGame.getState();
    expect(state.branches).toHaveLength(0);
    expect(state.cash).toBeGreaterThan(cashBefore);
    expect(totalPeople(state.team)).toBe(people - 2);
    useGame.getState().openBranch("cp-barao", "aluguel");
    const rented = useGame.getState().branches[0]!;
    const cashRented = useGame.getState().cash;
    useGame.getState().closeBranch(rented.id);
    state = useGame.getState();
    expect(state.cash).toBeLessThan(cashRented);
    expect(state.timeline.some((entry) => entry.title.startsWith("Filial fechada"))).toBe(true);
  });

  it("metas: registra a meta alcançada e a conquista", () => {
    fresh(
      {
        goalState: {
          counters: {
            leaderMonths: 0,
            marginMonths: 0,
            revenueMonths: 0,
            daysWithoutBankruptcy: 1079,
          },
          reached: [],
          initialAnnualRevenue: 0,
        },
      },
      { ...defaultCompany, name: "Fase 5", goal: "Sobrevivência" },
    );
    useGame.getState().finish();
    const state = useGame.getState();
    expect(state.goalState.counters.daysWithoutBankruptcy).toBe(1080);
    expect(state.goalState.reached).toContain("sobrevivencia-anos");
    expect(state.timeline.some((entry) => entry.kind === "meta")).toBe(true);
    expect(state.achievements).toContain("meta");
    expect(goalProgressOf(state)?.reached).toBe(true);
  });

  it("cenário real guarda a escala inicial nas metas", () => {
    useGame.setState(pristine, true);
    useGame.getState().start(companyFromReal(realCompanyById("itau")!));
    expect(useGame.getState().goalState.initialAnnualRevenue).toBe(
      realCompanyById("itau")!.annualRevenue,
    );
  });

  it("salva na versão 4 e migra um save da versão 3", () => {
    fresh();
    const parsed = parseSave(serializeSave(useGame.getState()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.version).toBe(SAVE_VERSION);
    expect(parsed.save.state.insolvency.level).toBe("estavel");

    const legacy = createSave(useGame.getState(), 1);
    const data = legacy.state as unknown as Record<string, unknown>;
    const v3 = {
      app: legacy.app,
      version: 3,
      savedAt: 1,
      state: {
        ...data,
        insolvency: undefined,
        goalState: undefined,
        stats: { ...(data["stats"] as object), bankruptcies: undefined },
      },
    };
    const migrated = parseSave(JSON.stringify(v3));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.save.version).toBe(SAVE_VERSION);
    expect(migrated.save.state.insolvency.level).toBe("estavel");
    expect(migrated.save.state.goalState.reached).toEqual([]);
    expect(migrated.save.state.stats.bankruptcies).toBe(0);
  });
});
