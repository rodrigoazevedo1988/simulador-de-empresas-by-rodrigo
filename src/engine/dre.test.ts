import { beforeEach, describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import {
  aggregateQuarters,
  buildDreCsv,
  buildProfitabilitySeries,
  computeDelta,
  dreAllocation,
  profitabilitySummary,
  statementCalendar,
  statementToDrePeriod,
} from "./dre";
import {
  buildExecutiveReportData,
  buildExecutiveReportHtml,
  buildExecutiveReportMarkdown,
  escapeHtml,
} from "./dreReport";
import type { MonthStatement } from "./finance";
import { createSave, parseSave } from "@/store/persistence";
import { SAVE_VERSION } from "@/store/save";
import { useGame } from "@/store/game";

const pristine = useGame.getState();

function makeStatement(month: number, revenue: number, netResult: number): MonthStatement {
  const variableCosts = Math.round(revenue * 0.35);
  const grossProfit = revenue - variableCosts;
  const payroll = 12000;
  const rent = 3000;
  const utilities = 1200;
  const taxes = Math.round(revenue * 0.12);
  const interest = 500;
  const overhead = Math.max(
    0,
    grossProfit - payroll - rent - utilities - taxes - interest - netResult,
  );
  return {
    month,
    revenue,
    variableCosts,
    grossProfit,
    payroll,
    rent,
    utilities,
    overhead,
    taxes,
    interest,
    principal: 1000,
    netResult: grossProfit - payroll - rent - utilities - overhead - taxes - interest,
    cashAfter: 50000 + month * 8000,
  };
}

describe("Motor de DRE mensal e comparativo trimestral", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGame.setState(pristine, true);
  });

  it("mapeia meses para calendário e trimestres corretamente", () => {
    expect(statementCalendar(1)).toMatchObject({
      shortLabel: "Jan/26",
      longLabel: "Janeiro de 2026",
      quarterKey: "2026-T1",
      quarterLabel: "T1 2026",
    });
    expect(statementCalendar(4)).toMatchObject({
      shortLabel: "Abr/26",
      quarterKey: "2026-T2",
      quarterLabel: "T2 2026",
    });
    expect(statementCalendar(13)).toMatchObject({
      shortLabel: "Jan/27",
      quarterKey: "2027-T1",
      quarterLabel: "T1 2027",
    });
  });

  it("reconcilia subtotais contábeis, margens e alocação de receita", () => {
    const raw = makeStatement(1, 100000, 20000);
    const period = statementToDrePeriod(raw);
    expect(period.grossProfit).toBe(65000);
    expect(period.ebit).toBe(period.grossProfit - period.opex);
    expect(period.netResult).toBeCloseTo(period.ebit - period.taxes - period.interest, 2);
    expect(period.cashGeneration).toBeCloseTo(period.netResult - period.principal, 2);
    expect(period.grossMargin).toBeCloseTo(0.65, 4);

    const segments = dreAllocation(period);
    const totalPct = segments.reduce((sum, item) => sum + item.pct, 0);
    expect(totalPct).toBeCloseTo(1, 2);
  });

  it("agrega múltiplos trimestres históricos e calcula deltas QoQ sem NaN", () => {
    const closed = [
      makeStatement(1, 60000, 8000),
      makeStatement(2, 65000, 9500),
      makeStatement(3, 75000, 12500),
      makeStatement(4, 90000, 18000),
      makeStatement(5, 95000, 20000),
      makeStatement(6, 115000, 26000),
    ];
    const quarters = aggregateQuarters(closed);
    expect(quarters).toHaveLength(2);
    expect(quarters[0]).toMatchObject({
      key: "2026-T1",
      label: "T1 2026",
      closedCount: 3,
      isComplete: true,
      revenue: 200000,
    });
    expect(quarters[1]).toMatchObject({
      key: "2026-T2",
      label: "T2 2026",
      closedCount: 3,
      isComplete: true,
      revenue: 300000,
    });
    const revDelta = computeDelta(quarters[1]!.revenue, quarters[0]!.revenue);
    expect(revDelta?.pct).toBeCloseTo(0.5, 4);
    expect(computeDelta(5000, 0)?.pct).toBeNull();

    const csv = buildDreCsv(
      "Empresa Alpha",
      closed.map((s) => statementToDrePeriod(s)),
      quarters,
    );
    expect(csv).toContain("DETALHAMENTO MENSAL");
    expect(csv).toContain("COMPARATIVO TRIMESTRAL");
    expect(csv).toContain("T2 2026");
  });

  it("gera relatório executivo formatado em HTML e Markdown com escape seguro de HTML", () => {
    const closed = [
      makeStatement(1, 60000, 8000),
      makeStatement(2, 65000, 9500),
      makeStatement(3, 75000, 12500),
      makeStatement(4, 90000, 18000),
    ];
    const months = closed.map((item) => statementToDrePeriod(item));
    const quarters = aggregateQuarters(closed);
    const report = buildExecutiveReportData({
      company: { ...defaultCompany, name: 'Nova <script>"Alpha"</script> & Co' },
      day: 120,
      cash: 145000,
      debt: 25000,
      valuation: 920000,
      equity: 100,
      reputation: 74,
      selic: 0.105,
      spread: 0.04,
      selectedMonth: months[3]!,
      previousMonth: months[2]!,
      allMonths: months,
      quarters,
      focusQuarter: quarters[1]!,
      previousQuarter: quarters[0]!,
    });

    expect(report.highlights.length).toBeGreaterThanOrEqual(3);
    expect(report.recommendations.length).toBeGreaterThanOrEqual(1);
    expect(escapeHtml("<script>")).toBe("&lt;script&gt;");

    const html = buildExecutiveReportHtml(report);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("RELATÓRIO EXECUTIVO FINANCEIRO");
    expect(html).toContain("Comparativo de Trimestres Históricos");
    expect(html).toContain("T1 2026");
    expect(html).toContain("T2 2026");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");

    const md = buildExecutiveReportMarkdown(report);
    expect(md).toContain("# Relatório Executivo Financeiro");
    expect(md).toContain("## DRE Mensal Detalhado");
    expect(md).toContain("## Comparativo Histórico Trimestral");
    expect(md).toContain("T1 2026");
  });

  it("persiste cada fechamento mensal em statements e migra saves v7 para v8", () => {
    useGame.getState().start({ ...defaultCompany, name: "DRE Store" });
    for (let day = 1; day <= 60; day++) {
      useGame.getState().finish();
      if (day < 60) useGame.getState().next();
    }
    const state = useGame.getState();
    expect(state.statements).toHaveLength(2);
    expect(state.statements[0]?.month).toBe(1);
    expect(state.statements[1]?.month).toBe(2);

    const legacy = createSave(state, 1);
    const v7State = { ...(legacy.state as unknown as Record<string, unknown>) };
    delete v7State["statements"];
    const v7 = { ...legacy, version: 7, state: v7State };
    const migrated = parseSave(JSON.stringify(v7));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.save.version).toBe(SAVE_VERSION);
    expect(migrated.save.state.statements.length).toBeGreaterThanOrEqual(1);
    expect(migrated.save.state.statements.some((s) => s.month === state.lastStatement?.month)).toBe(
      true,
    );
  });

  it("gera série mensal e trimestral de EBITDA e margem líquida com resumo de variação", () => {
    const closed = [
      makeStatement(1, 60000, 9000),
      makeStatement(2, 70000, 12600),
      makeStatement(3, 80000, 16000),
      makeStatement(4, 100000, 24000),
    ];
    const proj = statementToDrePeriod(makeStatement(5, 110000, 28600), {
      isEstimate: true,
      daysElapsed: 12,
    });

    const monthly = buildProfitabilitySeries(closed, proj, "monthly", 6);
    expect(monthly).toHaveLength(5);
    expect(monthly[0]?.label).toBe("Jan/26");
    expect(monthly[4]?.label).toBe("Mai/26*");
    expect(monthly[4]?.isEstimate).toBe(true);
    expect(monthly[4]?.netMarginPct).toBeCloseTo(26, 1);

    const summary = profitabilitySummary(monthly);
    expect(summary.latest?.id).toBe("est-5");
    expect(summary.previous?.id).toBe("m-4");
    expect(summary.netMarginDeltaPp).toBeCloseTo(2, 1);
    expect(summary.ebitdaDelta?.abs).toBeGreaterThan(0);

    const quarterly = buildProfitabilitySeries(closed, proj, "quarterly", 6);
    expect(quarterly).toHaveLength(2);
    expect(quarterly[0]?.label).toBe("T1 2026");
    expect(quarterly[0]?.isEstimate).toBe(false);
    expect(quarterly[1]?.label).toBe("T2 2026*");
    expect(quarterly[1]?.isEstimate).toBe(true);
  });
});
