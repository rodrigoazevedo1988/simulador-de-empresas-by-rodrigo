// Objetivos de longo prazo do Novo jogo. O jogo não termina: as metas dão direção e ficam
// registradas na janela História.

export type GoalId = "escala" | "sobrevivencia" | "dominio" | "eficiencia";

export type Goal = { id: GoalId; name: string; detail: string };

export const goals: Goal[] = [
  { id: "escala", name: "Crescimento de escala", detail: "Da garagem a uma grande empresa." },
  {
    id: "sobrevivencia",
    name: "Sobrevivência",
    detail: "Resista e transforme crises em oportunidades.",
  },
  {
    id: "dominio",
    name: "Domínio de mercado",
    detail: "Conquiste seu lugar entre os concorrentes.",
  },
  { id: "eficiencia", name: "Otimização e eficiência", detail: "Faça mais com cada recurso." },
];

export function goalByName(name: string): Goal {
  return goals.find((goal) => goal.name === name) ?? goals[0]!;
}

/**
 * Metas de cada objetivo, calibradas com a sonda de um ano. Nos cenários reais, as metas de
 * receita são relativas à escala inicial.
 */
export const goalRules = {
  escala: { annualRevenue: 5_000_000, months: 3, realGrowth: [1.1, 1.25] as [number, number] },
  sobrevivencia: { days: 1080 },
  dominio: { share: 0.35, months: 3 },
  eficiencia: { margin: 0.15, months: 6, annualRevenue: 1_000_000, realGrowth: 1.1 },
};
