// Sons sintetizados com Web Audio: sem arquivos de áudio. A preferência fica no localStorage.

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
const listeners = new Set<() => void>();

function readPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) === "ligado";
  } catch {
    return false;
  }
}

let enabled = readPreference();
let context: AudioContext | null = null;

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

function tone(input: {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  slide?: number;
}) {
  if (!context) return;
  const start = context.currentTime + (input.delay ?? 0);
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = input.type ?? "sine";
  oscillator.frequency.setValueAtTime(input.frequency, start);
  if (input.slide) {
    oscillator.frequency.exponentialRampToValueAtTime(
      input.frequency * input.slide,
      start + input.duration,
    );
  }
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(input.gain ?? 0.04, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + input.duration);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + input.duration + 0.02);
}

const recipes: Record<SoundKind, () => void> = {
  sale: () => tone({ frequency: 880, duration: 0.07, type: "triangle", gain: 0.02 }),
  cashRegister: () => {
    tone({ frequency: 1318, duration: 0.08, type: "triangle", gain: 0.032 });
    tone({ frequency: 1976, duration: 0.14, type: "sine", gain: 0.036, delay: 0.055 });
    tone({ frequency: 2637, duration: 0.22, type: "sine", gain: 0.022, delay: 0.07 });
  },
  moment: () => {
    tone({ frequency: 740, duration: 0.08, type: "sine", gain: 0.028 });
    tone({ frequency: 1108, duration: 0.14, type: "triangle", gain: 0.032, delay: 0.07 });
  },
  click: () => tone({ frequency: 520, duration: 0.05, type: "square", gain: 0.012 }),
  mail: () => {
    tone({ frequency: 660, duration: 0.1, gain: 0.035 });
    tone({ frequency: 990, duration: 0.14, gain: 0.035, delay: 0.09 });
  },
  alert: () => {
    tone({ frequency: 440, duration: 0.16, type: "triangle", gain: 0.045 });
    tone({ frequency: 392, duration: 0.2, type: "triangle", gain: 0.045, delay: 0.16 });
  },
  crisis: () => {
    tone({ frequency: 220, duration: 0.3, type: "sawtooth", gain: 0.035, slide: 0.7 });
    tone({ frequency: 196, duration: 0.4, type: "sawtooth", gain: 0.035, delay: 0.28, slide: 0.7 });
  },
  day: () => {
    tone({ frequency: 523, duration: 0.18, gain: 0.035 });
    tone({ frequency: 659, duration: 0.18, gain: 0.035, delay: 0.12 });
    tone({ frequency: 784, duration: 0.26, gain: 0.035, delay: 0.24 });
  },
  achievement: () => {
    tone({ frequency: 659, duration: 0.12, type: "triangle", gain: 0.045 });
    tone({ frequency: 784, duration: 0.12, type: "triangle", gain: 0.045, delay: 0.1 });
    tone({ frequency: 1047, duration: 0.3, type: "triangle", gain: 0.045, delay: 0.2 });
  },
};

/** Toca um som se a preferência estiver ligada. Nunca lança: áudio é um extra. */
export function playSound(kind: SoundKind): void {
  if (!enabled || typeof window === "undefined") return;
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    context ??= new AudioContextClass();
    if (context.state === "suspended") void context.resume();
    recipes[kind]();
  } catch {
    /* áudio indisponível neste navegador */
  }
}
