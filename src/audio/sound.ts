// Sons sutis sintetizados com Web Audio API (sem arquivos externos).
// Preferência de som persistida no localStorage (ativo por padrão, respeitando o gesto do usuário).

export type SoundKind =
  | "sale"
  | "cashRegister"
  | "moment"
  | "click"
  | "mail"
  | "alert"
  | "crisis"
  | "day"
  | "achievement";

const KEY = "simulador-de-empresas:som";
const MASTER_GAIN = 0.85;
const listeners = new Set<() => void>();

/** Intervalo mínimo (ms) entre disparos repetidos do mesmo som para manter sutileza. */
const COOLDOWN_MS: Record<SoundKind, number> = {
  click: 45,
  sale: 420,
  cashRegister: 650,
  moment: 350,
  mail: 350,
  alert: 900,
  crisis: 1400,
  day: 800,
  achievement: 600,
};

function readPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(KEY) !== "desligado";
  } catch {
    return true;
  }
}

let enabled = readPreference();
let context: AudioContext | null = null;
let masterGain: GainNode | null = null;
const lastPlayedAt = new Map<SoundKind, number>();

export function soundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
  try {
    window.localStorage.setItem(KEY, value ? "ligado" : "desligado");
  } catch {
    /* armazenamento indisponível: a preferência vale só para esta sessão */
  }
  listeners.forEach((listener) => listener());
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reinicia o cache interno do motor de áudio (usado em testes automatizados). */
export function resetSoundEngine(): void {
  context = null;
  masterGain = null;
  lastPlayedAt.clear();
  enabled = readPreference();
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!context) {
    context = new AudioContextClass();
    masterGain = context.createGain();
    masterGain.gain.setValueAtTime(MASTER_GAIN, context.currentTime);
    masterGain.connect(context.destination);
  }
  if (context.state === "suspended") {
    void context.resume();
  }
  return context;
}

function tone(input: {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  delay?: number;
  slide?: number;
  filterHz?: number;
}) {
  if (!context || !masterGain) return;
  const start = context.currentTime + (input.delay ?? 0);
  const attack = Math.min(input.attack ?? 0.01, input.duration * 0.45);
  const oscillator = context.createOscillator();
  const envelope = context.createGain();

  oscillator.type = input.type ?? "sine";
  oscillator.frequency.setValueAtTime(input.frequency, start);
  if (input.slide) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, input.frequency * input.slide),
      start + input.duration,
    );
  }

  const peak = input.gain ?? 0.025;
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(peak, start + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + input.duration);

  if (input.filterHz && typeof context.createBiquadFilter === "function") {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(input.filterHz, start);
    oscillator.connect(filter).connect(envelope).connect(masterGain);
  } else {
    oscillator.connect(envelope).connect(masterGain);
  }

  oscillator.start(start);
  oscillator.stop(start + input.duration + 0.025);
}

const recipes: Record<SoundKind, () => void> = {
  // Clique tátil sutil de interface executiva (sem som metálico/estridente)
  click: () => {
    tone({
      frequency: 720,
      duration: 0.036,
      attack: 0.003,
      type: "triangle",
      gain: 0.018,
      slide: 0.52,
      filterHz: 2100,
    });
    tone({
      frequency: 1480,
      duration: 0.018,
      attack: 0.002,
      type: "sine",
      gain: 0.007,
      filterHz: 2400,
    });
  },
  // Sucesso em venda: pequeno intervalo harmônico ascendente suave (Sol5 → Ré6)
  sale: () => {
    tone({
      frequency: 784,
      duration: 0.085,
      attack: 0.008,
      type: "triangle",
      gain: 0.02,
      filterHz: 3200,
    });
    tone({
      frequency: 1174.66,
      duration: 0.13,
      attack: 0.008,
      type: "sine",
      gain: 0.022,
      delay: 0.05,
      filterHz: 3600,
    });
  },
  // Grande venda / fechamento positivo relevante: arpejo maior cristalino e contido
  cashRegister: () => {
    tone({
      frequency: 1046.5,
      duration: 0.09,
      attack: 0.006,
      type: "triangle",
      gain: 0.024,
      filterHz: 3400,
    });
    tone({
      frequency: 1318.5,
      duration: 0.12,
      attack: 0.006,
      type: "sine",
      gain: 0.026,
      delay: 0.055,
      filterHz: 3800,
    });
    tone({
      frequency: 1568,
      duration: 0.2,
      attack: 0.008,
      type: "sine",
      gain: 0.022,
      delay: 0.11,
      filterHz: 4200,
    });
  },
  moment: () => {
    tone({ frequency: 740, duration: 0.08, type: "sine", gain: 0.022, filterHz: 2800 });
    tone({
      frequency: 1108,
      duration: 0.14,
      type: "triangle",
      gain: 0.024,
      delay: 0.065,
      filterHz: 3000,
    });
  },
  mail: () => {
    tone({ frequency: 660, duration: 0.095, type: "sine", gain: 0.024, filterHz: 2600 });
    tone({
      frequency: 987.77,
      duration: 0.14,
      type: "sine",
      gain: 0.024,
      delay: 0.085,
      filterHz: 2900,
    });
  },
  alert: () => {
    tone({ frequency: 440, duration: 0.15, type: "triangle", gain: 0.028, filterHz: 1400 });
    tone({
      frequency: 369.99,
      duration: 0.19,
      type: "triangle",
      gain: 0.028,
      delay: 0.15,
      filterHz: 1200,
    });
  },
  // Alerta crítico de crise: dois pulsos graves filtrados com queda tensa e camada sub
  crisis: () => {
    tone({
      frequency: 311.13,
      duration: 0.22,
      attack: 0.012,
      type: "sawtooth",
      gain: 0.024,
      slide: 0.78,
      filterHz: 860,
    });
    tone({
      frequency: 116.54,
      duration: 0.24,
      attack: 0.015,
      type: "triangle",
      gain: 0.028,
      filterHz: 420,
    });
    tone({
      frequency: 277.18,
      duration: 0.32,
      attack: 0.012,
      type: "sawtooth",
      gain: 0.026,
      delay: 0.24,
      slide: 0.72,
      filterHz: 780,
    });
    tone({
      frequency: 103.83,
      duration: 0.34,
      attack: 0.015,
      type: "triangle",
      gain: 0.03,
      delay: 0.24,
      filterHz: 380,
    });
  },
  day: () => {
    tone({ frequency: 523.25, duration: 0.16, type: "sine", gain: 0.024, filterHz: 2400 });
    tone({
      frequency: 659.25,
      duration: 0.16,
      type: "sine",
      gain: 0.024,
      delay: 0.11,
      filterHz: 2600,
    });
    tone({
      frequency: 783.99,
      duration: 0.24,
      type: "sine",
      gain: 0.024,
      delay: 0.22,
      filterHz: 2800,
    });
  },
  achievement: () => {
    tone({ frequency: 659.25, duration: 0.11, type: "triangle", gain: 0.03, filterHz: 3200 });
    tone({
      frequency: 783.99,
      duration: 0.11,
      type: "triangle",
      gain: 0.03,
      delay: 0.09,
      filterHz: 3400,
    });
    tone({
      frequency: 1046.5,
      duration: 0.28,
      type: "triangle",
      gain: 0.032,
      delay: 0.18,
      filterHz: 3800,
    });
  },
};

/** Toca um efeito sonoro sutil se a preferência estiver ligada. Nunca lança exceções. */
export function playSound(kind: SoundKind): void {
  if (!enabled || typeof window === "undefined") return;
  const now = Date.now();
  const minGap = COOLDOWN_MS[kind] ?? 0;
  const last = lastPlayedAt.get(kind) ?? -Infinity;
  if (now - last < minGap) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    lastPlayedAt.set(kind, now);
    recipes[kind]();
  } catch {
    /* áudio indisponível neste navegador */
  }
}

const CLICK_SELECTOR = 'button, [role="button"], [role="tab"], [role="menuitem"], [role="switch"]';

/**
 * Registra feedback sonoro sutil global para cliques de botões e abas interativas.
 * Botões desabilitados ou marcados com data-sound="none" são ignorados.
 */
export function installButtonClickSound(): () => void {
  if (typeof document === "undefined") return () => {};
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const interactive = target.closest(CLICK_SELECTOR);
    if (!interactive) return;
    if (
      (interactive instanceof HTMLButtonElement && interactive.disabled) ||
      interactive.getAttribute("aria-disabled") === "true" ||
      interactive.getAttribute("data-sound") === "none"
    ) {
      return;
    }
    const customSound = interactive.getAttribute("data-sound") as SoundKind | null;
    playSound(customSound && customSound in recipes ? customSound : "click");
  };
  document.addEventListener("click", onClick, true);
  return () => {
    document.removeEventListener("click", onClick, true);
  };
}
