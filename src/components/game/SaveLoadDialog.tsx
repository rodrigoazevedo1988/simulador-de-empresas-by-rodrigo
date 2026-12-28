import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Download, HardDrive, Trash2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { money } from "@/config/game";
import { compactMoney, realCompanyById } from "@/config/realCompanies";
import { encodeChallengeCode } from "@/engine/challenges";
import { useGame } from "@/store/game";
import {
  deleteSlot,
  downloadSave,
  listSlots,
  readAutosave,
  readSaveFile,
  writeSlot,
  type SaveResult,
  type SlotId,
} from "@/store/persistence";
import type { SaveFile } from "@/store/save";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "home" só carrega; "game" também salva, exporta e substitui a partida atual. */
  mode: "home" | "game";
  onLoaded?: () => void;
};

type Status = { tone: "ok" | "error"; text: string };
type SlotEntry = { slot: SlotId; save: SaveFile | null };

const savedAtLabel = (value: number) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
    new Date(value),
  );

export function SaveLoadDialog({ open, onOpenChange, mode, onLoaded }: Props) {
  const [slots, setSlots] = useState<SlotEntry[]>(() => listSlots());
  const [autosave, setAutosave] = useState<SaveFile | null>(() => readAutosave());
  const [status, setStatus] = useState<Status | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const currentCompany = useGame((s) => s.company);
  const currentSeed = useGame((s) => s.seed);
  const challengeCode =
    mode === "game" && currentCompany
      ? encodeChallengeCode({ company: currentCompany, seed: currentSeed })
      : null;

  useEffect(() => {
    if (!open) return;
    setSlots(listSlots());
    setAutosave(readAutosave());
    setStatus(null);
    setPending(null);
  }, [open]);

  const refresh = () => {
    setSlots(listSlots());
    setAutosave(readAutosave());
  };

  const load = (save: SaveFile) => {
    useGame.getState().load(save.state);
    setPending(null);
    onLoaded?.();
  };

  const requestLoad = (key: string, save: SaveFile) => {
    if (mode === "game" && pending !== key) {
      setPending(key);
      setStatus({
        tone: "ok",
        text: "Carregar esta partida substitui a empresa atual. Clique em Confirmar.",
      });
      return;
    }
    load(save);
  };

  const saveTo = (slot: SlotId, occupied: boolean) => {
    if (occupied && pending !== `save-${slot}`) {
      setPending(`save-${slot}`);
      setStatus({ tone: "ok", text: `Substituir o save do slot ${slot}? Clique em Confirmar.` });
      return;
    }
    const result = writeSlot(slot, useGame.getState());
    setPending(null);
    report(result, `Partida salva no slot ${slot}.`);
  };

  const remove = (slot: SlotId) => {
    if (pending !== `delete-${slot}`) {
      setPending(`delete-${slot}`);
      setStatus({ tone: "ok", text: `Excluir o save do slot ${slot}? Clique em Confirmar.` });
      return;
    }
    deleteSlot(slot);
    setPending(null);
    refresh();
    setStatus({ tone: "ok", text: `Slot ${slot} liberado.` });
  };

  const report = (result: SaveResult, okText: string) => {
    setStatus(result.ok ? { tone: "ok", text: okText } : { tone: "error", text: result.error });
    if (result.ok) refresh();
    return result.ok;
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const result = await readSaveFile(file);
    if (result.ok) load(result.save);
    else setStatus({ tone: "error", text: result.error });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="saves-dialog">
        <div className="eyebrow">PARTIDAS SALVAS</div>
        <DialogTitle>Salve e carregue sua empresa.</DialogTitle>
        <DialogDescription>
          {mode === "game"
            ? "O autosave guarda o fim de cada dia. Use os slots para guardar capítulos separados ou exporte um arquivo."
            : "Continue de onde parou ou abra um dos três slots manuais."}
        </DialogDescription>
        {challengeCode && (
          <div className="share-card-strip compact">
            <div className="share-seed-meta">
              <small>SEMENTE DESTA PARTIDA</small>
              <code>{challengeCode}</code>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                void navigator.clipboard?.writeText(challengeCode);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 2000);
              }}
            >
              {copiedCode ? <Check size={14} /> : <Copy size={14} />}
              {copiedCode ? "Copiado" : "Copiar código"}
            </button>
          </div>
        )}
        <div className="save-list">
          <SaveRow
            label="Autosave"
            save={autosave}
            actions={
              autosave && mode === "home" ? (
                <button
                  className="secondary-button"
                  aria-label="Carregar o autosave"
                  onClick={() => requestLoad("load-auto", autosave)}
                >
                  Carregar
                </button>
              ) : null
            }
          />
          {slots.map(({ slot, save }) => (
            <SaveRow
              key={slot}
              label={`Slot ${slot}`}
              save={save}
              actions={
                <>
                  {mode === "game" && (
                    <button
                      className="secondary-button"
                      aria-label={`Salvar no slot ${slot}`}
                      onClick={() => saveTo(slot, save !== null)}
                    >
                      {save && pending !== `save-${slot}`
                        ? "Substituir"
                        : pending === `save-${slot}`
                          ? "Confirmar"
                          : "Salvar aqui"}
                    </button>
                  )}
                  {save && (
                    <button
                      className="secondary-button"
                      aria-label={`Carregar o slot ${slot}`}
                      onClick={() => requestLoad(`load-${slot}`, save)}
                    >
                      {pending === `load-${slot}` ? "Confirmar" : "Carregar"}
                    </button>
                  )}
                  {save && (
                    <button
                      className="secondary-button save-danger"
                      aria-label={`Excluir o slot ${slot}`}
                      onClick={() => remove(slot)}
                    >
                      <Trash2 size={13} />
                      {pending === `delete-${slot}` ? "Confirmar" : "Excluir"}
                    </button>
                  )}
                </>
              }
            />
          ))}
        </div>
        {status && (
          <p className={`save-status ${status.tone}`} role="status">
            {status.text}
          </p>
        )}
        <div className="save-footer">
          {mode === "game" && (
            <button className="secondary-button" onClick={() => downloadSave(useGame.getState())}>
              <Download size={14} />
              Exportar JSON
            </button>
          )}
          <button className="secondary-button" onClick={() => fileInput.current?.click()}>
            <Upload size={14} />
            Importar JSON
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="save-file-input"
            aria-label="Importar arquivo de save"
            onChange={(event) => {
              void importFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button className="quiet-button" onClick={() => onOpenChange(false)}>
            Fechar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SaveRow({
  label,
  save,
  actions,
}: {
  label: string;
  save: SaveFile | null;
  actions: ReactNode;
}) {
  const company = save?.state.company;
  const real = realCompanyById(company?.realCompanyId);
  return (
    <div className="save-row">
      <span className="save-row-icon">
        <HardDrive size={16} />
      </span>
      <div className="save-row-info">
        <small>
          {label}
          {save ? ` · ${savedAtLabel(save.savedAt)}` : ""}
        </small>
        {save && company ? (
          <>
            <strong>{company.name}</strong>
            <span>
              {company.city} · {company.difficulty} · Dia {save.state.day} ·{" "}
              {real ? compactMoney(save.state.cash) : money(save.state.cash)}
            </span>
          </>
        ) : (
          <span>{save ? "Save sem empresa" : "Vazio"}</span>
        )}
      </div>
      <div className="save-row-actions">{actions}</div>
    </div>
  );
}
