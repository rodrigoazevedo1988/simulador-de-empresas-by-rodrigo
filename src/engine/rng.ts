// PRNG determinístico (mulberry32). O estado é um único inteiro sem sinal que acompanha a
// partida: salvar e carregar reproduz a mesma sequência, e os testes ficam determinísticos.
// O motor nunca usa Math.random(); a semente é escolhida fora dele (ao criar a partida).

export type RngState = number;

/** Converte qualquer número em uma semente válida (inteiro sem sinal de 32 bits). */
export function rngSeed(value: number): RngState {
  return Number.isFinite(value) ? Math.floor(value) >>> 0 : 0;
}

/** Avança o gerador e devolve o novo estado junto de um número uniforme em [0, 1). */
export function rngNext(state: RngState): { value: number; state: RngState } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/** Número real uniforme em [min, max). */
export function rngRange(state: RngState, min: number, max: number) {
  const step = rngNext(state);
  return { value: min + step.value * (max - min), state: step.state };
}

/** Inteiro uniforme em [min, max], com as duas pontas incluídas. */
export function rngInt(state: RngState, min: number, max: number) {
  const step = rngNext(state);
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return { value: low + Math.floor(step.value * (high - low + 1)), state: step.state };
}

/** Verdadeiro com probabilidade p (0 a 1). */
export function rngChance(state: RngState, probability: number) {
  const step = rngNext(state);
  return { value: step.value < probability, state: step.state };
}

/** Sorteia um item de uma lista não vazia. */
export function rngPick<T>(state: RngState, items: readonly T[]): { value: T; state: RngState } {
  const step = rngInt(state, 0, items.length - 1);
  return { value: items[step.value] as T, state: step.state };
}
