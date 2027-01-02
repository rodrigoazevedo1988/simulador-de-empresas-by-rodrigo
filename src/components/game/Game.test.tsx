import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import * as sound from "@/audio/sound";
import { defaultCompany } from "@/config/game";
import { spawnEvent } from "@/engine/events";
import { useGame } from "@/store/game";
import { readSlot } from "@/store/persistence";
import { Game } from "./Game";

const pristine = useGame.getState();

beforeEach(() => {
  window.localStorage.clear();
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Empresa da tela" });
});

describe("Tela do escritório", () => {
  it("mostra relógio, dia e caixa, encerra o dia e começa o seguinte", () => {
    render(<Game onHome={() => {}} />);
    expect(screen.getByTestId("game-clock")).toHaveTextContent("08:00");
    expect(screen.getByText("Dia 1")).toBeInTheDocument();
    expect(screen.getByText("· 1 de jan. de 2026")).toBeInTheDocument();
    expect(screen.getByText("R$ 50.000")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Encerrar dia" }));
    expect(screen.getByText("EXPEDIENTE ENCERRADO · DIA 1")).toBeInTheDocument();
    expect(
      screen.getByText(/A partida é salva automaticamente ao fim de cada dia\./),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Começar dia 2" }));
    expect(screen.getByText("Dia 2")).toBeInTheDocument();
    expect(screen.getByText("· 2 de jan. de 2026")).toBeInTheDocument();
  });

  it("pausa o expediente enquanto o diálogo de salvar está aberto", () => {
    render(<Game onHome={() => {}} />);
    expect(useGame.getState().speed).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Salvar e carregar partida" }));
    expect(useGame.getState().speed).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 1" }));
    expect(readSlot(1)?.state.company?.name).toBe("Empresa da tela");

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(useGame.getState().speed).toBe(1);
  });

  it("avisa o evento no escritório, abre a decisão e resolve", () => {
    const withEvent = spawnEvent(useGame.getState(), "cliente-reclamacao", 600);
    useGame.setState({ events: withEvent.events, eventId: withEvent.eventId });
    render(<Game onHome={() => {}} />);
    act(() => useGame.getState().advance(30000));

    expect(screen.getByText("Cliente insatisfeito nas redes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 decisão pendente" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pular até o próximo evento" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(screen.getByText(/Decida até o dia 4\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Resolver e pedir desculpas/ }));
    expect(useGame.getState().events[0]?.status).toBe("resolvido");
  });

  it("PME abre painel do setor ao clicar na sala e volta para a visão geral", () => {
    useGame.setState({ phase: "pme" });
    render(<Game onHome={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Setor Operações:/ }));
    expect(screen.getByTestId("sector-panel")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Operações" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para visão geral" }));
    expect(screen.queryByTestId("sector-panel")).not.toBeInTheDocument();
  });

  it("Grande Empresa navega entre andares por teclado (1-4 e Esc) e abre cartão de pessoa", () => {
    useGame.setState({ phase: "grande" });
    render(<Game onHome={() => {}} />);
    expect(screen.getByRole("navigation", { name: "Andares da sede" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "1" });
    expect(screen.getByTestId("sector-panel")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();

    // Clica na pessoa do setor dentro do painel e executa a conversa com confirmação
    const devPerson = useGame.getState().team.people.find((p) => p.area === "dev")!;
    fireEvent.click(screen.getAllByRole("button", { name: new RegExp(devPerson.name) })[0]!);
    expect(screen.getByTestId("person-card")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Conversar/ }));
    expect(screen.getByText("Prévia de custo e efeito")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar decisão" }));
    expect(useGame.getState().stats.talks).toBe(1);
    expect(useGame.getState().achievements).toContain("primeira-conversa");
  });

  it("exibe distintivo visual de férias na maquete isométrica, no andar da sede e no painel do setor", () => {
    const state = useGame.getState();
    const target = state.team.people[0]!;
    useGame.setState({
      day: 10,
      team: {
        ...state.team,
        people: state.team.people.map((p) =>
          p.id === target.id ? { ...p, vacationUntilDay: 14 } : p,
        ),
      },
    });

    const { rerender } = render(<Game onHome={() => {}} />);

    const badge = screen.getByTestId("person-vacation-badge");
    expect(badge).toHaveTextContent("FÉRIAS · 5d");

    const personButton = screen.getByRole("button", {
      name: new RegExp(`${target.name}.*Em férias \\(5d\\)`),
    });
    fireEvent.mouseEnter(personButton);
    expect(screen.getByText(/· Em férias \(5d\)/)).toBeInTheDocument();

    act(() => {
      useGame.setState({ phase: "grande" });
    });
    rerender(<Game onHome={() => {}} />);

    expect(screen.getByTestId("floor-vacation-badge")).toHaveTextContent("1 EM FÉRIAS");

    const floorKey =
      target.area === "dev"
        ? "1"
        : target.area === "comercial"
          ? "2"
          : target.area === "ops"
            ? "3"
            : "4";
    fireEvent.keyDown(window, { key: floorKey });
    expect(screen.getByTestId("sector-panel")).toHaveTextContent("Em férias (5d)");
    expect(screen.getByTestId("person-vacation-badge")).toHaveTextContent("FÉRIAS · 5d");
  });

  it("dispara efeitos sonoros sutis em vendas, alertas críticos de crise e respeita o botão de som", () => {
    sound.resetSoundEngine();
    const playSpy = vi.spyOn(sound, "playSound");
    render(<Game onHome={() => {}} />);

    // Sucesso em venda comum -> "sale"
    act(() => {
      const prev = useGame.getState().today;
      useGame.setState({
        today: { ...prev, sales: prev.sales + 3, revenue: prev.revenue + 900 },
      });
    });
    expect(playSpy).toHaveBeenCalledWith("sale");

    // Venda expressiva -> "cashRegister"
    act(() => {
      const prev = useGame.getState().today;
      useGame.setState({
        today: { ...prev, sales: prev.sales + 40, revenue: prev.revenue + 18_000 },
      });
    });
    expect(playSpy).toHaveBeenCalledWith("cashRegister");

    // Entrada em crise crítica (caixa negativo) -> "crisis"
    act(() => {
      useGame.setState({ cash: -5000 });
    });
    expect(playSpy).toHaveBeenCalledWith("crisis");

    // Botão de som no cabeçalho alterna entre ligado e desligado
    const muteBtn = screen.getByRole("button", { name: "Desligar o som" });
    expect(muteBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(muteBtn);
    expect(sound.soundEnabled()).toBe(false);
    expect(screen.getByRole("button", { name: "Ligar o som" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    playSpy.mockRestore();
  });
});
