import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanyById } from "@/config/realCompanies";
import { headquartersRegion } from "@/config/regions";
import { totalPeople } from "@/engine/people";
import { useGame } from "./game";
import { createSave, parseSave, serializeSave } from "./persistence";
import { SAVE_VERSION } from "./save";
import type { GameData } from "./save";

const pristine = useGame.getState();

function fresh(overrides: Partial<GameData> = {}) {
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Fase 4" });
  useGame.setState({ rng: 42, ...overrides });
  return useGame.getState();
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("Fase 4 no store", () => {
  it("começa na garagem com o elenco de bots da dificuldade", () => {
    const state = fresh();
    expect(state.phase).toBe("garagem");
    expect(state.bots).toHaveLength(4);
    expect(state.bots.every((bot) => !bot.active)).toBe(true);
    expect(state.timeline[0]?.title).toBe("Fundação");
  });

  it("cenário real começa como grande empresa", () => {
    useGame.setState(pristine, true);
    useGame.getState().start(companyFromReal(realCompanyById("itau")!));
    expect(useGame.getState().phase).toBe("grande");
  });

  it("filiais só abrem a partir de PME e aumentam equipe e capacidade", () => {
    fresh();
    useGame.getState().openBranch("cp-barao", "aluguel");
    expect(useGame.getState().branches).toHaveLength(0);

    useGame.setState({ phase: "pme", cash: 100000 });
    const capacity = useGame.getState().today.capacity;
    const people = totalPeople(useGame.getState().team);
    useGame.getState().openBranch("cp-barao", "aluguel");
    let next = useGame.getState();
    expect(next.branches).toHaveLength(1);
    expect(next.cash).toBeLessThan(100000);
    expect(totalPeople(next.team)).toBe(people + 2);
    expect(next.today.capacity).toBeGreaterThan(capacity);
    expect(next.timeline.some((entry) => entry.kind === "filial")).toBe(true);

    useGame.getState().openBranch("cp-barao", "compra");
    useGame.getState().openBranch(headquartersRegion("Campinas").id, "aluguel");
    expect(useGame.getState().branches).toHaveLength(1);

    useGame.getState().upgradeBranch(next.branches[0]!.id);
    next = useGame.getState();
    expect(next.branches[0]?.level).toBe(2);
    expect(next.today.capacity).toBeGreaterThan(capacity + 4);
  });

  it("sobe de fase, registra na linha do tempo e abre a cutscene", () => {
    fresh({ cumulativeRevenue: 120000 });
    useGame.getState().finish();
    let next = useGame.getState();
    expect(next.phase).toBe("startup");
    expect(next.phaseCutscene).toBe("startup");
    expect(next.timeline.some((entry) => entry.kind === "fase")).toBe(true);
    useGame.getState().closeDialog("phase");
    next = useGame.getState();
    expect(next.phaseCutscene).toBeNull();
  });

  it("relatório semanal no dia 7 e conselho no dia 90", () => {
    fresh({ day: 7 });
    useGame.getState().finish();
    let next = useGame.getState();
    expect(next.weekReport?.week).toBe(1);
    expect(next.emails.some((mail) => mail.subject.includes("Relatório da semana"))).toBe(true);
    useGame.getState().closeDialog("week");
    useGame.getState().next();

    useGame.setState({
      day: 90,
      quarterRevenue: 100000,
      quarterProfit: 20000,
      previousQuarterRevenue: 80000,
    });
    useGame.getState().finish();
    next = useGame.getState();
    expect(next.boardMeeting?.goals).toHaveLength(4);
    expect(next.boardMeeting?.outcome).toBe("aprovado");
    expect(next.quarterRevenue).toBe(0);
    expect(next.board.lastMeetingDay).toBe(90);
    expect(next.timeline.some((entry) => entry.kind === "conselho")).toBe(true);
  });

  it("no Hardcore, duas advertências seguidas demitem o CEO", () => {
    useGame.setState(pristine, true);
    useGame.getState().start({ ...defaultCompany, name: "Hard", difficulty: "Hardcore" });
    const trouble = {
      cash: -5000,
      reputation: 20,
      quarterRevenue: 1000,
      quarterProfit: -5000,
      previousQuarterRevenue: 5000,
    };
    useGame.setState({ day: 90, ...trouble });
    useGame.getState().finish();
    expect(useGame.getState().boardMeeting?.outcome).toBe("advertencia");
    expect(useGame.getState().board.dismissed).toBe(false);
    useGame.getState().next();
    useGame.setState({ day: 180, ...trouble });
    useGame.getState().finish();
    expect(useGame.getState().board.dismissed).toBe(true);
  });

  it("retrospectiva anual no dia 360", () => {
    fresh({
      day: 360,
      monthly: Array.from({ length: 11 }, (_, index) => ({
        month: index + 1,
        revenue: 50000,
        result: 5000,
      })),
    });
    useGame.getState().finish();
    const next = useGame.getState();
    expect(next.yearReview?.year).toBe(1);
    expect(next.yearReview?.revenue).toBeGreaterThanOrEqual(550000);
    expect(next.yearReview?.awards).toContain("Ano lucrativo");
  });

  it("conquistas e notícias dos bots entram no jogo", () => {
    fresh();
    useGame.getState().finish();
    let next = useGame.getState();
    expect(next.achievements).toContain("primeira-venda");
    expect(next.timeline.some((entry) => entry.kind === "conquista")).toBe(true);
    for (let day = 2; day <= 45; day += 1) {
      useGame.getState().next();
      useGame.getState().finish();
    }
    next = useGame.getState();
    expect(next.bots.filter((bot) => bot.active).length).toBeGreaterThanOrEqual(3);
    expect(next.emails.some((mail) => mail.category === "noticia")).toBe(true);
    expect(next.timeline.some((entry) => entry.kind === "bot")).toBe(true);
  });

  it("salva e carrega a versão 3 e migra um save da versão 2", () => {
    fresh();
    useGame.getState().hire("dev");
    const parsed = parseSave(serializeSave(useGame.getState()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.version).toBe(SAVE_VERSION);
    expect(parsed.save.state.bots).toHaveLength(4);
    expect(parsed.save.state.team.headcount.dev).toBe(2);

    const legacy = createSave(useGame.getState(), 1);
    const state = legacy.state as unknown as Record<string, unknown>;
    const v2 = {
      app: legacy.app,
      version: 2,
      savedAt: 1,
      state: {
        ...state,
        bots: undefined,
        branches: undefined,
        branchId: undefined,
        phase: undefined,
        cumulativeRevenue: undefined,
        profitableMonths: undefined,
        monthly: undefined,
        quarterRevenue: undefined,
        quarterProfit: undefined,
        previousQuarterRevenue: undefined,
        previousYearRevenue: undefined,
        lastWeekShare: undefined,
        timeline: undefined,
        timelineId: undefined,
        achievements: undefined,
        stats: undefined,
        board: undefined,
        valuationHistory: undefined,
        today: { ...(state["today"] as object), byRegion: undefined },
        lastDay: null,
        history: [],
      },
    };
    const migrated = parseSave(JSON.stringify(v2));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.save.version).toBe(SAVE_VERSION);
    expect(migrated.save.state.bots.length).toBeGreaterThan(0);
    expect(migrated.save.state.branches).toEqual([]);
    expect(migrated.save.state.phase).toBe("garagem");
    expect(migrated.save.state.timeline[0]?.kind).toBe("marco");
  });
});
