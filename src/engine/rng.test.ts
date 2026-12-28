import { describe, expect, it } from "vitest";
import { rngChance, rngInt, rngNext, rngPick, rngRange, rngSeed } from "./rng";

function sequence(seed: number, length: number) {
  let state = rngSeed(seed);
  return Array.from({ length }, () => {
    const step = rngNext(state);
    state = step.state;
    return step.value;
  });
}

describe("PRNG com semente", () => {
  it("reproduz a sequência de referência do mulberry32", () => {
    expect(sequence(12345, 3).map((value) => value.toFixed(12))).toEqual([
      "0.979728267761",
      "0.306752264500",
      "0.484205421526",
    ]);
  });

  it("devolve números em [0, 1) e mantém o estado como inteiro sem sinal", () => {
    let state = rngSeed(0);
    for (let i = 0; i < 2000; i += 1) {
      const step = rngNext(state);
      expect(step.value).toBeGreaterThanOrEqual(0);
      expect(step.value).toBeLessThan(1);
      expect(Number.isInteger(step.state)).toBe(true);
      expect(step.state).toBeGreaterThanOrEqual(0);
      expect(step.state).toBeLessThanOrEqual(4294967295);
      state = step.state;
    }
  });

  it("a mesma semente gera a mesma sequência e sementes diferentes divergem", () => {
    expect(sequence(42, 5)).toEqual(sequence(42, 5));
    expect(sequence(42, 5)).not.toEqual(sequence(43, 5));
  });

  it("distribui de forma aproximadamente uniforme", () => {
    const buckets = new Array<number>(10).fill(0);
    for (const value of sequence(2026, 10000)) {
      const index = Math.floor(value * 10);
      buckets[index] = (buckets[index] ?? 0) + 1;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it("rngSeed normaliza números fora do intervalo", () => {
    expect(rngSeed(1.9)).toBe(1);
    expect(rngSeed(-1)).toBe(4294967295);
    expect(rngSeed(Number.NaN)).toBe(0);
    expect(rngSeed(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("rngRange, rngInt, rngChance e rngPick respeitam os limites", () => {
    expect(rngRange(7, 10, 20)).toEqual({
      value: 10 + rngNext(7).value * 10,
      state: rngNext(7).state,
    });
    let state = rngSeed(99);
    for (let i = 0; i < 500; i += 1) {
      const int = rngInt(state, 3, 5);
      expect([3, 4, 5]).toContain(int.value);
      const chance = rngChance(int.state, 0.5);
      expect(typeof chance.value).toBe("boolean");
      const pick = rngPick(chance.state, ["a", "b", "c"]);
      expect(["a", "b", "c"]).toContain(pick.value);
      state = pick.state;
    }
    expect(rngChance(1, 0).value).toBe(false);
    expect(rngChance(1, 1).value).toBe(true);
  });
});
