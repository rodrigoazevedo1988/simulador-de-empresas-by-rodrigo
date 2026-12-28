import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { defaultCompany } from "@/config/game";
import { useGame } from "@/store/game";
import { readSlot, serializeSave, writeSlot } from "@/store/persistence";
import { SaveLoadDialog } from "./SaveLoadDialog";

const pristine = useGame.getState();

function renderDialog(mode: "home" | "game", onLoaded = vi.fn()) {
  render(<SaveLoadDialog open mode={mode} onOpenChange={() => {}} onLoaded={onLoaded} />);
  return onLoaded;
}

beforeEach(() => {
  window.localStorage.clear();
  useGame.setState(pristine, true);
  useGame.getState().start({ ...defaultCompany, name: "Empresa da UI" });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Diálogo de salvar e carregar", () => {
  it("salva a partida atual em um slot e carrega de volta com confirmação", () => {
    const onLoaded = renderDialog("game");
    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 1" }));
    expect(screen.getByRole("status")).toHaveTextContent("Partida salva no slot 1.");
    expect(readSlot(1)?.state.company?.name).toBe("Empresa da UI");

    useGame.getState().start({ ...defaultCompany, name: "Outra empresa" });
    fireEvent.click(screen.getByRole("button", { name: "Carregar o slot 1" }));
    expect(screen.getByRole("status")).toHaveTextContent("substitui a empresa atual");
    expect(useGame.getState().company?.name).toBe("Outra empresa");

    fireEvent.click(screen.getByRole("button", { name: "Carregar o slot 1" }));
    expect(useGame.getState().company?.name).toBe("Empresa da UI");
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it("substituir um slot ocupado pede confirmação", () => {
    renderDialog("game");
    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 2" }));
    const before = readSlot(2)?.state.cash;
    useGame.getState().improveQuality();

    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 2" }));
    expect(screen.getByRole("status")).toHaveTextContent("Substituir o save do slot 2?");
    expect(readSlot(2)?.state.cash).toBe(before);

    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 2" }));
    expect(screen.getByRole("status")).toHaveTextContent("Partida salva no slot 2.");
    expect(readSlot(2)?.state.cash).not.toBe(before);
  });

  it("excluir um slot pede confirmação", () => {
    renderDialog("game");
    fireEvent.click(screen.getByRole("button", { name: "Salvar no slot 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir o slot 3" }));
    expect(screen.getByRole("status")).toHaveTextContent("Excluir o save do slot 3?");
    expect(readSlot(3)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Excluir o slot 3" }));
    expect(readSlot(3)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Slot 3 liberado.");
  });

  it("importa um arquivo válido e rejeita um inválido", async () => {
    const onLoaded = renderDialog("game");
    const input = screen.getByLabelText("Importar arquivo de save");
    const invalid = new File(["{quebrado"], "quebrado.json", { type: "application/json" });
    fireEvent.change(input, { target: { files: [invalid] } });
    expect(await screen.findByText("O arquivo não é um JSON válido.")).toBeInTheDocument();
    expect(onLoaded).not.toHaveBeenCalled();

    useGame.getState().start({ ...defaultCompany, name: "Empresa importada" });
    const valid = new File([serializeSave(useGame.getState(), 1)], "save.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [valid] } });
    await waitFor(() => expect(onLoaded).toHaveBeenCalledTimes(1));
    expect(useGame.getState().company?.name).toBe("Empresa importada");
  });

  it("no menu inicial carrega direto e não oferece salvar nem exportar", () => {
    expect(writeSlot(1, useGame.getState()).ok).toBe(true);
    const onLoaded = renderDialog("home");
    expect(screen.queryByRole("button", { name: "Salvar no slot 1" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Exportar JSON" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Carregar o slot 1" }));
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(useGame.getState().company?.name).toBe("Empresa da UI");
  });

  it("exporta um arquivo JSON com a partida atual", async () => {
    let exported = "";
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: (blob: Blob) => {
        const reader = new FileReader();
        reader.onload = () => {
          exported = String(reader.result);
        };
        reader.readAsText(blob);
        return "blob:teste";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderDialog("game");
    fireEvent.click(screen.getByRole("button", { name: "Exportar JSON" }));
    await waitFor(() => expect(exported).not.toBe(""));
    expect(JSON.parse(exported).state.company.name).toBe("Empresa da UI");
    expect(click).toHaveBeenCalledTimes(1);
  });
});
