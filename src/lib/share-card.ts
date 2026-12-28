// Renderizador cliente de card editorial PNG (1200x630) via Canvas 2D para compartilhamento.
// Mantém a estética executiva escura (grafite profundo + ouro fosco) da marca FUNDADOR.

export type ShareCardData = {
  kind: "ano" | "falencia";
  companyName: string;
  symbol: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  days: number;
  valuationLabel: string;
  resultLabel: string;
  resultValue: string;
  reputation: number;
  secondaryLabel: string;
  secondaryValue: string;
  highlight: string;
  mistake: string;
  quote: string;
  quoteAuthor: string;
  challengeCode: string;
};

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    const last = lines[maxLines - 1] ?? "";
    lines[maxLines - 1] = `${last.replace(/[.,;:\s]+$/, "")}…`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderShareCardDataUrl(data: ShareCardData): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Fundo grafite executivo com vinheta quente sutil.
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#12100e");
  bg.addColorStop(0.6, "#0d0c0a");
  bg.addColorStop(1, "#17130e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Brilho dourado muito discreto no topo direito.
  const glow = ctx.createRadialGradient(1020, 90, 20, 1020, 90, 420);
  glow.addColorStop(
    0,
    data.kind === "falencia" ? "rgba(196, 86, 75, 0.14)" : "rgba(201, 164, 92, 0.14)",
  );
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  // Moldura editorial fina.
  ctx.strokeStyle = "rgba(201, 164, 92, 0.28)";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 28, 28, 1144, 574, 16);
  ctx.stroke();

  // Cabeçalho da marca + selo da empresa.
  drawRoundedRect(ctx, 64, 62, 54, 54, 10);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fill();
  ctx.strokeStyle = data.accentColor || "#c9a45c";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = data.accentColor || "#c9a45c";
  ctx.font = "700 22px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(data.symbol.slice(0, 4), 91, 90);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#c9a45c";
  ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(
    data.kind === "falencia" ? "AUTÓPSIA EXECUTIVA · FUNDADOR" : "BALANÇO ANUAL · FUNDADOR",
    136,
    80,
  );
  ctx.fillStyle = "#f2ede4";
  ctx.font = "600 28px Georgia, 'Times New Roman', serif";
  ctx.fillText(data.companyName, 136, 112);

  // Código do desafio no topo direito.
  ctx.textAlign = "right";
  ctx.fillStyle = "#9b9384";
  ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("CÓDIGO DO DESAFIO", 1136, 78);
  ctx.fillStyle = "#e6d2a4";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(data.challengeCode, 1136, 106);

  // Linha divisória superior.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(64, 138);
  ctx.lineTo(1136, 138);
  ctx.stroke();

  // Manchete editorial.
  ctx.textAlign = "left";
  ctx.fillStyle = "#f7f3eb";
  ctx.font = "600 34px Georgia, 'Times New Roman', serif";
  ctx.fillText(data.headline, 64, 190);
  ctx.fillStyle = "#a89f90";
  ctx.font = "400 17px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(data.subtitle, 64, 220);

  // 4 colunas de KPIs.
  const kpis = [
    { label: "VALUATION", value: data.valuationLabel },
    { label: data.resultLabel.toUpperCase(), value: data.resultValue },
    { label: "DIAS EM OPERAÇÃO", value: `${data.days} dias` },
    { label: data.secondaryLabel.toUpperCase(), value: data.secondaryValue },
  ];
  const colW = 256;
  kpis.forEach((kpi, idx) => {
    const x = 64 + idx * (colW + 16);
    drawRoundedRect(ctx, x, 248, colW, 96, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#9b9384";
    ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(kpi.label, x + 18, 278);

    ctx.fillStyle = idx === 0 ? "#e6d2a4" : "#f2ede4";
    ctx.font = "600 24px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(kpi.value, x + 18, 318);
  });

  // Acerto + tropeço lado a lado.
  const drawNote = (x: number, title: string, body: string, color: string) => {
    ctx.fillStyle = color;
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(title, x, 382);
    ctx.fillStyle = "#d9d2c5";
    ctx.font = "400 15px ui-sans-serif, system-ui, sans-serif";
    const lines = wrapLines(ctx, body, 510, 2);
    lines.forEach((line, i) => ctx.fillText(line, x, 408 + i * 22));
  };
  drawNote(64, "PONTO FORTE DO CICLO", data.highlight, "#88c091");
  drawNote(612, "PRINCIPAL LIÇÃO", data.mistake, "#df877b");

  // Citação ácida do conselho.
  drawRoundedRect(ctx, 64, 456, 1072, 92, 10);
  ctx.fillStyle = "rgba(201, 164, 92, 0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(201, 164, 92, 0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#f2ede4";
  ctx.font = "italic 18px Georgia, 'Times New Roman', serif";
  const quoteLines = wrapLines(ctx, data.quote, 1020, 2);
  quoteLines.forEach((line, i) => ctx.fillText(line, 88, 490 + i * 24));

  ctx.fillStyle = "#c9a45c";
  ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(`— ${data.quoteAuthor}`, 88, 536);

  // Rodapé institucional.
  ctx.fillStyle = "#7e776a";
  ctx.font = "500 13px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("FUNDADOR · Simulação Executiva · By Rodrigo", 64, 582);
  ctx.textAlign = "right";
  ctx.fillText(
    `Reputação ${Math.round(data.reputation)}/100 · Jogue esta seed: ${data.challengeCode}`,
    1136,
    582,
  );

  return canvas.toDataURL("image/png");
}

export function downloadShareCardPng(data: ShareCardData, filename?: string): boolean {
  const url = renderShareCardDataUrl(data);
  if (!url || typeof document === "undefined") return false;
  const link = document.createElement("a");
  link.href = url;
  const slug = data.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  link.download =
    filename ?? `fundador-${slug || "empresa"}-${data.challengeCode.toLowerCase()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
