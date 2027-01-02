import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installButtonClickSound,
  playSound,
  resetSoundEngine,
  setSoundEnabled,
  soundEnabled,
} from "./sound";

type MockOscillator = {
  type: OscillatorType;
  frequency: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

type MockGain = {
  gain: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
};

type MockFilter = {
  type: BiquadFilterType;
  frequency: {
    setValueAtTime: ReturnType<typeof vi.fn>;
  };
  connect: ReturnType<typeof vi.fn>;
};

function installMockAudioContext() {
  const oscillators: MockOscillator[] = [];
  const gains: MockGain[] = [];
  const filters: MockFilter[] = [];
  const resume = vi.fn(() => Promise.resolve());

  class FakeAudioContext {
    state: AudioContextState = "suspended";
    currentTime = 1.0;
    destination = {};
    resume = resume;

    createOscillator(): MockOscillator {
      const osc: MockOscillator = {
        type: "sine",
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn((node: unknown) => node),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }

    createGain(): MockGain {
      const gainNode: MockGain = {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn((node: unknown) => node),
      };
      gains.push(gainNode);
      return gainNode;
    }

    createBiquadFilter(): MockFilter {
      const filter: MockFilter = {
        type: "lowpass",
        frequency: {
          setValueAtTime: vi.fn(),
        },
        connect: vi.fn((node: unknown) => node),
      };
      filters.push(filter);
      return filter;
    }
  }

  Object.defineProperty(window, "AudioContext", {
    writable: true,
    configurable: true,
    value: FakeAudioContext,
  });

  return { oscillators, gains, filters, resume };
}

describe("Motor de efeitos sonoros (Web Audio API)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
    window.localStorage.clear();
    resetSoundEngine();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetSoundEngine();
  });

  it("inicia ativo por padrão e respeita silenciamento persistido no localStorage", () => {
    const mock = installMockAudioContext();
    expect(soundEnabled()).toBe(true);

    playSound("click");
    expect(mock.resume).toHaveBeenCalledTimes(1);
    expect(mock.oscillators.length).toBeGreaterThan(0);

    setSoundEnabled(false);
    expect(soundEnabled()).toBe(false);
    expect(window.localStorage.getItem("simulador-de-empresas:som")).toBe("desligado");

    const before = mock.oscillators.length;
    vi.advanceTimersByTime(1000);
    playSound("sale");
    playSound("crisis");
    expect(mock.oscillators.length).toBe(before);
  });

  it("sintetiza clique sutil, sucesso em vendas e alerta crítico de crise com ganho controlado e filtro", () => {
    const mock = installMockAudioContext();

    playSound("click");
    const afterClick = mock.oscillators.length;
    expect(afterClick).toBe(2);

    playSound("sale");
    const afterSale = mock.oscillators.length;
    expect(afterSale - afterClick).toBe(2);

    playSound("crisis");
    const afterCrisis = mock.oscillators.length;
    expect(afterCrisis - afterSale).toBe(4);
    expect(mock.filters.length).toBeGreaterThanOrEqual(8);

    // Todos os envelopes individuais (exceto o masterGain) mantêm ganho sutil (<= 0.05)
    const voiceGains = mock.gains.slice(1);
    expect(voiceGains.length).toBe(afterCrisis);
    for (const voice of voiceGains) {
      const peakCall = voice.gain.linearRampToValueAtTime.mock.calls[0];
      expect(peakCall).toBeDefined();
      expect(peakCall?.[0]).toBeLessThanOrEqual(0.05);
    }
  });

  it("aplica cooldown para evitar excesso de disparos repetidos em vendas e cliques", () => {
    const mock = installMockAudioContext();

    playSound("sale");
    const afterFirst = mock.oscillators.length;
    playSound("sale");
    expect(mock.oscillators.length).toBe(afterFirst);

    vi.advanceTimersByTime(500);
    playSound("sale");
    expect(mock.oscillators.length).toBeGreaterThan(afterFirst);
  });

  it("toca clique tátil em botões e abas ativos via listener global e ignora desabilitados ou data-sound=none", () => {
    const mock = installMockAudioContext();
    const cleanup = installButtonClickSound();

    const btn = document.createElement("button");
    btn.textContent = "Ação";
    const disabledBtn = document.createElement("button");
    disabledBtn.disabled = true;
    const silentBtn = document.createElement("button");
    silentBtn.setAttribute("data-sound", "none");
    const tab = document.createElement("div");
    tab.setAttribute("role", "tab");

    document.body.append(btn, disabledBtn, silentBtn, tab);

    btn.click();
    const afterBtn = mock.oscillators.length;
    expect(afterBtn).toBeGreaterThan(0);

    vi.advanceTimersByTime(100);
    disabledBtn.click();
    silentBtn.click();
    expect(mock.oscillators.length).toBe(afterBtn);

    vi.advanceTimersByTime(100);
    tab.click();
    expect(mock.oscillators.length).toBeGreaterThan(afterBtn);

    cleanup();
    btn.remove();
    disabledBtn.remove();
    silentBtn.remove();
    tab.remove();
  });
});
