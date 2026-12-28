import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
});
