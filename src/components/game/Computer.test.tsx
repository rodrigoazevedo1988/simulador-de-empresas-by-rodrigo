import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { defaultCompany } from "@/config/game";
import { spawnEvent } from "@/engine/events";
import { useGame } from "@/store/game";
import { Computer } from "./Computer";

const pristine = useGame.getState();

function open(focus: { window: "mail"; mailId: number | null } | null = null) {
  render(<Computer open onClose={() => {}} focus={focus} />);
}

beforeEach(() => {
  window.localStorage.clear();
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Empresa da tela" });
});

describe("Computador da mesa", () => {
  it("equipe: contratar e demitir mudam o quadro", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Equipe" }));
    expect(screen.getByText("4 pessoas fazem a empresa acontecer.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Contratar em Operações" }));
    expect(screen.getByText("5 pessoas fazem a empresa acontecer.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Demitir em Operações" }));
    expect(screen.getByText("4 pessoas fazem a empresa acontecer.")).toBeInTheDocument();
  });

  it("marketing: inicia uma campanha e sinaliza a que está ativa", () => {
    useGame.setState({ cash: 200000 });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Marketing" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Iniciar · R\$/ })[0]!);
    expect(useGame.getState().campaigns).toHaveLength(1);
    expect(screen.getByText("Em andamento")).toBeInTheDocument();
  });

  it("e-mail: evento pendente mostra escolhas com prévia, prazo e resolve ao clicar", () => {
    const withEvent = spawnEvent(useGame.getState(), "cliente-reclamacao", 600);
    useGame.setState({ events: withEvent.events, eventId: withEvent.eventId, minute: 600 });
    useGame.getState().advance(1);
    const mail = useGame.getState().emails.find((item) => item.eventId !== null);
    expect(mail).toBeDefined();
    open({ window: "mail", mailId: mail?.id ?? null });
    expect(
      screen.getByRole("heading", { name: "Cliente insatisfeito nas redes" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Decida até o dia 4\./)).toBeInTheDocument();
    expect(screen.getByText("+4 reputação")).toBeInTheDocument();
    expect(screen.getAllByText("risco: baixo")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Reembolsar integralmente/ }));
    expect(useGame.getState().events[0]?.status).toBe("resolvido");
    expect(screen.getByText(/Decisão registrada: Reembolsar integralmente/)).toBeInTheDocument();
  });

  it("equipe: lista pessoas por setor, filtra por busca e seleciona ficha individual", () => {
    let picked: number | null = null;
    render(
      <Computer
        open
        onClose={() => {}}
        onSelectPerson={(id) => {
          picked = id;
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir Equipe" }));
    expect(screen.getByText("Pessoas da equipe")).toBeInTheDocument();
    const search = screen.getByLabelText("Buscar pessoa na equipe");
    fireEvent.change(search, { target: { value: "Ana" } });
    fireEvent.click(screen.getByRole("button", { name: /Ana/ }));
    expect(picked).not.toBeNull();
  });

  it("finanças: abre o modal de DRE mensal e alterna para o comparativo trimestral", () => {
    useGame.setState({
      day: 125,
      statements: [
        {
          month: 1,
          revenue: 50000,
          variableCosts: 15000,
          grossProfit: 35000,
          payroll: 10000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 6000,
          interest: 400,
          principal: 1000,
          netResult: 15100,
          cashAfter: 64100,
        },
        {
          month: 2,
          revenue: 58000,
          variableCosts: 17000,
          grossProfit: 41000,
          payroll: 10000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 6960,
          interest: 380,
          principal: 1000,
          netResult: 20160,
          cashAfter: 83260,
        },
        {
          month: 3,
          revenue: 66000,
          variableCosts: 19000,
          grossProfit: 47000,
          payroll: 10000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 7920,
          interest: 360,
          principal: 1000,
          netResult: 25220,
          cashAfter: 107480,
        },
        {
          month: 4,
          revenue: 78000,
          variableCosts: 22000,
          grossProfit: 56000,
          payroll: 12000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 9360,
          interest: 340,
          principal: 1000,
          netResult: 30800,
          cashAfter: 137280,
        },
      ],
      lastStatement: {
        month: 4,
        revenue: 78000,
        variableCosts: 22000,
        grossProfit: 56000,
        payroll: 12000,
        rent: 2500,
        utilities: 1000,
        overhead: 0,
        taxes: 9360,
        interest: 340,
        principal: 1000,
        netResult: 30800,
        cashAfter: 137280,
      },
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Finanças" }));
    fireEvent.click(screen.getByRole("button", { name: "DRE completo" }));

    expect(screen.getByText("DRE — Empresa da tela")).toBeInTheDocument();
    expect(screen.getByText("Receita bruta operacional")).toBeInTheDocument();
    expect(screen.getByText("(=) Resultado operacional (EBIT)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Comparativo trimestral" }));
    expect(screen.getByText("Demonstrativo trimestral")).toBeInTheDocument();
    expect(screen.getAllByText("T1 2026").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("T2 2026").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("tab", { name: "Relatório executivo" }));
    expect(screen.getByText("01. Síntese para o conselho")).toBeInTheDocument();
    expect(screen.getByText("Destaques quantitativos")).toBeInTheDocument();
    expect(screen.getByText("Pontos de atenção e recomendações")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar HTML / PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Baixar Markdown" })).toBeInTheDocument();
  });

  it("painel executivo e mercado de capitais: aplica na Tesouraria Selic e abre capital na B3", () => {
    const strongDays = Array.from({ length: 15 }, (_, idx) => ({
      day: idx + 1,
      sales: 200,
      demand: 200,
      unmet: 0,
      revenue: 25_000,
      variableCosts: 6_000,
      operatingResult: 19_000,
      cashAfter: 500_000 + idx * 15_000,
      monthClose: null,
      byRegion: {},
    }));
    useGame.setState({
      day: 70,
      phase: "pme",
      profitableMonths: 3,
      cumulativeRevenue: 1_500_000,
      cash: 200_000,
      equity: 100,
      reputation: 72,
      history: strongDays,
    });
    open();

    // Verifica o Painel Executivo na tela inicial do Computador
    expect(screen.getByText(/PAINEL EXECUTIVO · DIA 70/)).toBeInTheDocument();
    expect(screen.getByText("Pulso financeiro")).toBeInTheDocument();
    expect(screen.getByText("Mercado de capitais")).toBeInTheDocument();

    // Abre a janela de Capitais e aplica na Tesouraria Selic
    fireEvent.click(screen.getByRole("button", { name: "Abrir Capitais" }));
    expect(screen.getByText("Alocação de capital e expansão.")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Aplicar R\$/ })[0]!);
    expect(useGame.getState().capital.treasuryBalance).toBeGreaterThan(0);

    // Alterna para Rodadas VC e verifica Cap Table
    fireEvent.click(screen.getByRole("tab", { name: /Rodadas VC/ }));
    expect(screen.getByText("Quadro societário (Cap Table)")).toBeInTheDocument();

    // Alterna para IPO na B3, define ticker e abre capital
    fireEvent.click(screen.getByRole("tab", { name: "IPO na B3" }));
    const tickerInput = screen.getByLabelText("Código na B3 (Ticker)");
    fireEvent.change(tickerInput, { target: { value: "EMPR3" } });
    fireEvent.click(screen.getByRole("button", { name: /Realizar IPO na B3 \(EMPR3\)/ }));

    expect(useGame.getState().capital.ipo?.ticker).toBe("EMPR3");
    expect(screen.getByText("Pregão B3 · EMPR3")).toBeInTheDocument();
    expect(screen.getByText("Política de dividendos")).toBeInTheDocument();
    expect(screen.getByText("Recompra de ações (Buyback)")).toBeInTheDocument();
  });

  it("e-mail de equipe: pedido de férias personalizado aprova férias e exibe status na janela Equipe", () => {
    const first = useGame.getState().team.people[0]!;
    useGame.setState((prev) => ({
      day: 15,
      minute: 600,
      morale: 42,
      team: {
        ...prev.team,
        people: prev.team.people.map((p) => (p.id === first.id ? { ...p, morale: 35 } : p)),
      },
    }));
    const withEvent = spawnEvent(useGame.getState(), "equipe-ferias-desgaste", 600, first.id);
    useGame.setState({ events: withEvent.events, eventId: withEvent.eventId });
    useGame.getState().advance(1);

    const mail = useGame.getState().emails.find((item) => item.eventId !== null);
    expect(mail).toBeDefined();
    let openedProfileId: number | null = null;
    render(
      <Computer
        open
        onClose={() => {}}
        focus={{ window: "mail", mailId: mail?.id ?? null }}
        onSelectPerson={(id) => {
          openedProfileId = id;
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: `${first.name} solicita férias por desgaste` }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(`Abrir ficha de ${first.name}`) }),
    );
    expect(openedProfileId).toBe(first.id);

    fireEvent.click(screen.getByRole("button", { name: /Aprovar 10 dias de férias remuneradas/ }));
    expect(
      screen.getByText(/Decisão registrada: Aprovar 10 dias de férias remuneradas/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Equipe" }));
    expect(screen.getByText(/Em férias \(10d\)/)).toBeInTheDocument();
  });

  it("finanças: exibe mini gráfico interativo de margem líquida e EBITDA com alternância mensal/trimestral e séries", () => {
    useGame.setState({
      day: 125,
      statements: [
        {
          month: 1,
          revenue: 50000,
          variableCosts: 15000,
          grossProfit: 35000,
          payroll: 10000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 6000,
          interest: 400,
          principal: 1000,
          netResult: 15100,
          cashAfter: 64100,
        },
        {
          month: 2,
          revenue: 60000,
          variableCosts: 18000,
          grossProfit: 42000,
          payroll: 10000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 7200,
          interest: 380,
          principal: 1000,
          netResult: 20920,
          cashAfter: 84020,
        },
        {
          month: 3,
          revenue: 70000,
          variableCosts: 20000,
          grossProfit: 50000,
          payroll: 11000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 8400,
          interest: 360,
          principal: 1000,
          netResult: 26740,
          cashAfter: 109760,
        },
        {
          month: 4,
          revenue: 82000,
          variableCosts: 23000,
          grossProfit: 59000,
          payroll: 12000,
          rent: 2500,
          utilities: 1000,
          overhead: 0,
          taxes: 9840,
          interest: 340,
          principal: 1000,
          netResult: 33320,
          cashAfter: 142080,
        },
      ],
      lastStatement: {
        month: 4,
        revenue: 82000,
        variableCosts: 23000,
        grossProfit: 59000,
        payroll: 12000,
        rent: 2500,
        utilities: 1000,
        overhead: 0,
        taxes: 9840,
        interest: 340,
        principal: 1000,
        netResult: 33320,
        cashAfter: 142080,
      },
    });

    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Finanças" }));

    const chartSection = screen.getByTestId("profitability-mini-chart");
    expect(chartSection).toBeInTheDocument();
    expect(chartSection).toHaveTextContent("Margem líquida e EBITDA");
    expect(chartSection).toHaveTextContent("4 meses fechados");
    expect(chartSection).toHaveTextContent("Série mensal");

    const ebitdaToggle = screen.getByRole("button", { name: "EBITDA" });
    const marginToggle = screen.getByRole("button", { name: "Margem líquida" });
    expect(ebitdaToggle).toHaveAttribute("aria-pressed", "true");
    expect(marginToggle).toHaveAttribute("aria-pressed", "true");

    // Desabilita EBITDA mantendo Margem líquida ativa
    fireEvent.click(ebitdaToggle);
    expect(ebitdaToggle).toHaveAttribute("aria-pressed", "false");
    expect(marginToggle).toHaveAttribute("aria-pressed", "true");

    // Tentar desabilitar a única série ativa restaura ambas
    fireEvent.click(marginToggle);
    expect(ebitdaToggle).toHaveAttribute("aria-pressed", "true");
    expect(marginToggle).toHaveAttribute("aria-pressed", "true");

    // Alterna para visão trimestral
    fireEvent.click(screen.getByRole("tab", { name: "Trimestral" }));
    expect(chartSection).toHaveTextContent("Série trimestral");

    // Abre modal de DRE pelo atalho do gráfico
    fireEvent.click(screen.getByRole("button", { name: "Detalhar DRE" }));
    expect(screen.getByText("DRE — Empresa da tela")).toBeInTheDocument();
  });

  it("terminal: exibe seção de notícias de M&A e fusões em tempo real com filtros, atualização e aba lateral", () => {
    const state = useGame.getState();
    const firstBot = state.bots[0];
    if (firstBot) {
      useGame.setState({
        day: 18,
        bots: state.bots.map((b, idx) =>
          idx === 0 ? { ...b, active: false, exitedDay: 18, acquiredByPlayer: true } : b,
        ),
      });
    }

    open();

    const section = screen.getByTestId("ma-news-section");
    expect(section).toBeInTheDocument();
    expect(section).toHaveTextContent("Radar de M&A e fusões");
    expect(section).toHaveTextContent("Tempo real");
    if (firstBot) {
      expect(section).toHaveTextContent(
        `Empresa da tela conclui aquisição da rival ${firstBot.name}`,
      );
    }

    // Filtra para Seu setor e depois para Fusões
    fireEvent.click(screen.getByRole("tab", { name: "Seu setor" }));
    expect(screen.getByRole("tab", { name: "Seu setor" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "Todas" }));
    fireEvent.click(screen.getByRole("button", { name: "Atualizar radar" }));
    expect(section).toBeInTheDocument();

    // Alterna a coluna lateral do terminal para o radar de M&A & Fusões
    fireEvent.click(screen.getByRole("tab", { name: "M&A & Fusões" }));
    expect(screen.getByTestId("ma-news-rail")).toBeInTheDocument();

    // Abre Mercado pelo atalho do radar
    fireEvent.click(screen.getByRole("button", { name: "Mercado e M&A" }));
    expect(screen.getByText("O mercado está se movendo.")).toBeInTheDocument();
  });

  it("finanças: simulador What-If testa cortes de custos e aumento de preço na margem líquida e aplica preço direto", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Finanças" }));

    const panel = screen.getByTestId("what-if-simulator");
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveTextContent("Simulador What-If · Margem líquida");

    const initialPrice = useGame.getState().product.price;

    // Ativa preset Corte de custos e valida decomposição de margem
    fireEvent.click(screen.getByRole("button", { name: "Corte de custos" }));
    expect(panel).toHaveTextContent("−10%");
    expect(panel).toHaveTextContent("−15%");
    expect(panel).toHaveTextContent("Cenário favorável:");

    // Ativa preset Reajuste +10% e aplica o preço simulado diretamente na operação
    fireEvent.click(screen.getByRole("button", { name: "Reajuste +10%" }));
    const applyBtn = screen.getByRole("button", { name: /Aplicar preço de R\$/ });
    fireEvent.click(applyBtn);

    expect(useGame.getState().product.price).toBeGreaterThan(initialPrice);
    expect(panel).toHaveTextContent(/Preço atualizado para R\$/);

    // Ativa Choque de margem e depois restaura o cenário base
    fireEvent.click(screen.getByRole("button", { name: "Choque de margem" }));
    const resetBtn = screen.getByRole("button", { name: "Restaurar base" });
    expect(resetBtn).not.toBeDisabled();
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();
  });

  it("fiscal: simula Simples Nacional vs Lucro Presumido no fluxo de caixa e permite trocar de regime", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Fiscal" }));

    expect(
      screen.getByRole("heading", { name: "Simples Nacional vs. Lucro Presumido" }),
    ).toBeInTheDocument();
    const sim = screen.getByTestId("tax-regime-simulator");
    expect(sim).toBeInTheDocument();
    expect(screen.getByTestId("fiscal-cashflow-chart")).toBeInTheDocument();

    // Alterna horizonte para 6 meses e modo do gráfico para Tributos por mês
    const horizon6 = screen.getByRole("button", { name: "6 meses" });
    fireEvent.click(horizon6);
    expect(horizon6).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText(/Comparativo de fluxo de caixa e carga \(6 meses\)/),
    ).toBeInTheDocument();

    const outflowBtn = screen.getByRole("button", { name: "Tributos por mês" });
    fireEvent.click(outflowBtn);
    expect(outflowBtn).toHaveAttribute("aria-pressed", "true");

    // Aplica cenário de expansão e verifica alteração nos controles + restauração
    fireEvent.click(screen.getByRole("button", { name: "Expansão +60%" }));
    expect(sim).toHaveTextContent("+60%");
    const resetBtn = screen.getByRole("button", { name: "Restaurar base" });
    expect(resetBtn).not.toBeDisabled();
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();

    // Adota Lucro Presumido diretamente na empresa
    expect(useGame.getState().taxRegime).toBe("simples");
    fireEvent.click(screen.getByRole("button", { name: "Adotar Lucro Presumido" }));
    expect(useGame.getState().taxRegime).toBe("presumido");
    expect(screen.getByRole("button", { name: "Lucro Presumido (Ativo)" })).toBeDisabled();
    expect(sim).toHaveTextContent("Regime alterado para Lucro Presumido.");
  });

  it("conselho: exibe metas trimestrais de EBITDA e satisfação, regras de bônus/penalidades e histórico liquidado", () => {
    useGame.setState({
      day: 120,
      board: {
        warnings: 0,
        dismissed: false,
        lastMeetingDay: 90,
        lastOutcome: "aprovado",
        history: [
          {
            quarter: 1,
            day: 90,
            ebitdaActual: 58_000,
            ebitdaTarget: 45_000,
            ebitdaMet: true,
            ebitdaStretch: true,
            ebitdaBonus: 8_100,
            ebitdaPenalty: 0,
            satisfactionActual: 74,
            satisfactionTarget: 60,
            satisfactionMet: true,
            satisfactionBonus: 4_500,
            satisfactionPenalty: 0,
            netCashAdjustment: 12_600,
            reputationDelta: 3,
            moraleDelta: 5,
            outcome: "aprovado",
          },
        ],
      },
    });

    open();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Conselho" }));

    expect(
      screen.getByRole("heading", { name: "Metas trimestrais, bônus e penalidades" }),
    ).toBeInTheDocument();
    const goals = screen.getByTestId("board-quarterly-goals");
    expect(goals).toHaveTextContent("Meta 1 · EBITDA trimestral");
    expect(goals).toHaveTextContent("Meta 2 · Satisfação dos clientes (CSAT)");
    expect(goals).toHaveTextContent("Bônus automático (atingir 100%)");
    expect(goals).toHaveTextContent("Penalidade automática (abaixo da meta)");

    // Verifica histórico de fechamento liquidado do T1
    expect(screen.getByText("T1 (Dia 90)")).toBeInTheDocument();
    expect(screen.getByText("74 / 60")).toBeInTheDocument();
  });
});
