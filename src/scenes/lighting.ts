// Iluminação natural do escritório conforme o horário do expediente (08:00 às 18:00).
// Agrupada em faixas de 30 minutos para evitar reconstrução do SVG a cada tick do relógio.

export type DayPeriod = "manha" | "meio-dia" | "tarde";

export type WindowLighting = {
  bucket: number;
  period: DayPeriod;
  label: string;
  skyTop: string;
  skyBottom: string;
  beamColor: string;
  beamOpacity: number;
  ambientOpacity: number;
};

export function windowLightingFor(minute: number): WindowLighting {
  const clamped = Math.max(480, Math.min(1080, minute));
  const bucket = Math.floor(clamped / 30);

  if (clamped < 660) {
    // 08:00 – 10:59: manhã clara com luz fria dourada suave
    return {
      bucket,
      period: "manha",
      label: "Manhã",
      skyTop: "#1f2e42",
      skyBottom: "#384d64",
      beamColor: "#e6d2a2",
      beamOpacity: 0.14,
      ambientOpacity: 0.04,
    };
  }
  if (clamped < 900) {
    // 11:00 – 14:59: meio-dia luminoso
    return {
      bucket,
      period: "meio-dia",
      label: "Meio-dia",
      skyTop: "#24374d",
      skyBottom: "#455f78",
      beamColor: "#f0e3c2",
      beamOpacity: 0.19,
      ambientOpacity: 0.02,
    };
  }
  // 15:00 – 18:00: fim de tarde âmbar
  return {
    bucket,
    period: "tarde",
    label: "Fim de tarde",
    skyTop: "#282230",
    skyBottom: "#5c4235",
    beamColor: "#d99b5e",
    beamOpacity: 0.16,
    ambientOpacity: 0.08,
  };
}
