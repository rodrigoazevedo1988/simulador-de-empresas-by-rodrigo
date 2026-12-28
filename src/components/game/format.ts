import { money } from "@/config/game";

export const quantity = (value: number) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(value);

export const percent = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")}%`;

/** Valores grandes em forma compacta; os demais em reais por extenso. */
export const cash = (value: number, compact: (value: number) => string) =>
  Math.abs(value) >= 1_000_000 ? compact(value) : money(value);
