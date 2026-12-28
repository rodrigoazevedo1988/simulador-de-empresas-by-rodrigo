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
});
