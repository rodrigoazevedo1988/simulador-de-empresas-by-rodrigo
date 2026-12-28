import {
  SAVE_APP_ID,
  SAVE_VERSION,
  gameDataKeys,
  migrateSave,
  saveSchema,
  type GameData,
  type SaveFile,
} from "./save";

const STORAGE_PREFIX = "simulador-de-empresas";
const AUTOSAVE_KEY = `${STORAGE_PREFIX}:autosave`;
const slotKey = (slot: SlotId) => `${STORAGE_PREFIX}:slot:${slot}`;

export const SLOTS = [1, 2, 3] as const;
export type SlotId = (typeof SLOTS)[number];

export type SaveResult = { ok: true; save: SaveFile } | { ok: false; error: string };

/** Fica só com os dados da partida, descartando as ações do store. */
export function pickGameData(state: GameData): GameData {
  const data: Record<string, unknown> = {};
  for (const key of gameDataKeys) data[key] = state[key];
  return data as GameData;
}

export function createSave(state: GameData, now: number = Date.now()): SaveFile {
  return { app: SAVE_APP_ID, version: SAVE_VERSION, savedAt: now, state: pickGameData(state) };
}

export function serializeSave(state: GameData, now?: number): string {
  return JSON.stringify(createSave(state, now), null, 2);
}

/** Valida um save vindo de fora (arquivo importado ou armazenamento do navegador). */
export function parseSave(text: string): SaveResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "O arquivo não é um JSON válido." };
  }
  const candidate = raw as { version?: unknown } | null;
  if (candidate && typeof candidate.version === "number" && candidate.version > SAVE_VERSION) {
    return { ok: false, error: "Este save veio de uma versão mais nova do jogo." };
  }
  const parsed = saveSchema.safeParse(migrateSave(raw));
  if (!parsed.success) return { ok: false, error: "O arquivo não é um save válido deste jogo." };
  if (parsed.data.version !== SAVE_VERSION) {
    return { ok: false, error: "Este save é de uma versão antiga e não pode ser aberto." };
  }
  return { ok: true, save: parsed.data };
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function write(key: string, state: GameData): SaveResult {
  const store = storage();
  if (!store) return { ok: false, error: "Este navegador não permite salvar partidas." };
  const save = createSave(state);
  try {
    store.setItem(key, JSON.stringify(save));
  } catch {
    return {
      ok: false,
      error: "Não foi possível gravar: o armazenamento do navegador está cheio ou bloqueado.",
    };
  }
  return { ok: true, save };
}

function read(key: string): SaveFile | null {
  const store = storage();
  if (!store) return null;
  let text: string | null = null;
  try {
    text = store.getItem(key);
  } catch {
    return null;
  }
  if (!text) return null;
  const result = parseSave(text);
  return result.ok ? result.save : null;
}

export const writeAutosave = (state: GameData) => write(AUTOSAVE_KEY, state);
export const readAutosave = () => read(AUTOSAVE_KEY);

export const writeSlot = (slot: SlotId, state: GameData) => write(slotKey(slot), state);
export const readSlot = (slot: SlotId) => read(slotKey(slot));

export function deleteSlot(slot: SlotId): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.removeItem(slotKey(slot));
    return true;
  } catch {
    return false;
  }
}

export function listSlots(): Array<{ slot: SlotId; save: SaveFile | null }> {
  return SLOTS.map((slot) => ({ slot, save: readSlot(slot) }));
}

export function saveFileName(state: GameData, now: Date = new Date()): string {
  const slug =
    (state.company?.name ?? "partida")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "partida";
  return `simulador-de-empresas-${slug}-dia-${state.day}-${now.toISOString().slice(0, 10)}.json`;
}

export function downloadSave(state: GameData): void {
  const blob = new Blob([serializeSave(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = saveFileName(state);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readSaveFile(file: File): Promise<SaveResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(parseSave(typeof reader.result === "string" ? reader.result : ""));
    reader.onerror = () => resolve({ ok: false, error: "Não foi possível ler o arquivo." });
    reader.readAsText(file);
  });
}
