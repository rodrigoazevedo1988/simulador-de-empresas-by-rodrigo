// Efeitos temporários sobre a operação (demanda, capacidade e custo), com prazo em dias.

export type Modifier = {
  id: number;
  label: string;
  untilDay: number;
  demandPct: number;
  capacityPct: number;
  costPct: number;
};

export type ModifierTotals = { demand: number; capacity: number; cost: number; active: Modifier[] };

export function aggregateModifiers(modifiers: Modifier[], day: number): ModifierTotals {
  const active = modifiers.filter((modifier) => modifier.untilDay >= day);
  return {
    demand: 1 + active.reduce((total, modifier) => total + modifier.demandPct, 0),
    capacity: 1 + active.reduce((total, modifier) => total + modifier.capacityPct, 0),
    cost: 1 + active.reduce((total, modifier) => total + modifier.costPct, 0),
    active,
  };
}
