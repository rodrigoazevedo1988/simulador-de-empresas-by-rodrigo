import { BarChart3, Building2, Target, TrendingUp } from "lucide-react";
import { sectors, type Company } from "@/config/game";
import { botProfiles } from "@/config/bots";
import { realCompanyById } from "@/config/realCompanies";
import { headquartersRegion } from "@/config/regions";
import { marketShares } from "@/engine/bots";
import { economyFor, profileAttraction, qualityFor } from "@/engine/economy";
import { companyValuation } from "@/engine/finance";
import { staffingFor } from "@/engine/people";
import type { GameState } from "@/store/game";
import { Metric, WindowFrame } from "./WindowFrame";
import { cash, percent, quantity } from "./format";

const index = (value: number) => `${value.toFixed(2).replace(".", ",")}x`;
const compact = (value: number) =>
  new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);

export function MarketWindow({ state, company }: { state: GameState; company: Company }) {
  const real = realCompanyById(company.realCompanyId);
  const sector = sectors.find((item) => item.id === company.sector) ?? sectors[0]!;
  const config = economyFor(company.sector, company.realCompanyId);
  const hq = headquartersRegion(company.city);
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    state.branches.map((branch) => branch.level),
  );
  const shares = marketShares({
    bots: state.bots,
    regionId: hq.id,
    elasticity: config.elasticity,
    b2bShare: config.b2bShare,
    regionCompetition: hq.competition,
    player: {
      b2b: profileAttraction("b2b", company, state.product, state.reputation, staff.qualityBonus),
      b2c: profileAttraction("b2c", company, state.product, state.reputation, staff.qualityBonus),
    },
  });
  const rows = [
    {
      id: "player",
      name: company.name,
      symbol: company.symbol,
      color: company.color,
      profile: "Você",
      share: shares.player,
      price: state.product.price / config.referencePrice,
      quality: qualityFor(state.product) + staff.qualityBonus,
      reputation: state.reputation,
      active: true,
    },
    ...state.bots
      .filter((bot) => (bot.presence[hq.id] ?? 0) > 0)
      .map((bot) => ({
        id: bot.id,
        name: bot.name,
        symbol: bot.symbol,
        color: bot.color,
        profile: botProfiles[bot.profile].name,
        share: shares.bots[bot.id] ?? 0,
        price: bot.price,
        quality: bot.quality,
        reputation: bot.reputation,
        active: bot.active,
      })),
  ].sort((a, b) => b.share - a.share);

  const valuation = companyValuation({
    company,
    history: state.history,
    today: state.today,
    loans: state.loans,
    reputation: state.reputation,
  });
  const points = state.valuationHistory.slice(-30);
  const first = points[0]?.value ?? valuation;
  const delta = first > 0 ? valuation / first - 1 : 0;
  const max = Math.max(valuation, ...points.map((point) => point.value), 1);
  const min = Math.min(valuation, ...points.map((point) => point.value));
  const chart =
    points.length > 1
      ? points
          .map(
            (point, position) =>
              `${(position / (points.length - 1)) * 100},${100 - ((point.value - min) / Math.max(1, max - min)) * 100}`,
          )
          .join(" ")
      : "";
  const position = rows.findIndex((row) => row.id === "player") + 1;

  return (
    <WindowFrame
      eyebrow="MERCADO · CONCORRÊNCIA"
      title="O mercado está se movendo."
      description={`Ranking da região-sede (${hq.name}, ${company.city}). Preço, qualidade e reputação disputam a mesma demanda.`}
    >
      <div className="computer-metrics four">
        <Metric
          label="MERCADO HOJE"
          value={quantity(state.today.marketDemand)}
          detail={real?.niche ?? sector.name}
        />
        <Metric
          label="SUA DEMANDA"
          value={quantity(state.today.demand)}
          detail="Depois da atratividade"
        />
        <Metric
          label="PARTICIPAÇÃO"
          value={percent(shares.player)}
          detail={`${position}º de ${rows.length} na região`}
        />
        <Metric
          label="SELIC"
          value={percent(state.macro.selic)}
          detail={`Inflação ${percent(state.macro.inflation)}`}
        />
      </div>
      <div className="market-grid">
        <section className="window-panel">
          <div className="panel-heading">
            <h3>Ranking da região-sede</h3>
            <span>PARTICIPAÇÃO</span>
          </div>
          <div className="ranking-list">
            {rows.map((row, place) => (
              <div
                key={row.id}
                className={`ranking-row ${row.id === "player" ? "me" : ""} ${row.active ? "" : "gone"}`}
              >
                <span className="ranking-place">{place + 1}º</span>
                <span className="ranking-symbol" style={{ color: row.color }}>
                  {row.symbol}
                </span>
                <div className="ranking-name">
                  <strong title={row.name}>{row.name}</strong>
                  <small>{row.active ? row.profile : `${row.profile} · fora do mercado`}</small>
                </div>
                <div className="ranking-share">
                  <div className="progress-track">
                    <span style={{ width: `${Math.min(100, row.share * 100)}%` }} />
                  </div>
                  <b>{percent(row.share)}</b>
                </div>
                <div className="ranking-stats">
                  <span title="Preço em relação à referência do setor">
                    preço {index(row.price)}
                  </span>
                  <span title="Qualidade percebida">qual. {Math.round(row.quality)}</span>
                  <span title="Reputação da marca">rep. {Math.round(row.reputation)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="window-panel">
          <div className="panel-heading">
            <h3>Cotação da empresa</h3>
            <TrendingUp size={18} />
          </div>
          <div className="valuation-live">
            <strong>{cash(valuation, compact)}</strong>
            <span className={delta >= 0 ? "positive" : "negative"}>
              {delta >= 0 ? "+" : "−"}
              {Math.abs(Math.round(delta * 100))}% em {points.length} dia(s)
            </span>
          </div>
          {chart ? (
            <svg
              className="valuation-chart"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-label="Histórico do valuation"
            >
              <polyline
                points={chart}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : (
            <p className="empty-copy">A cotação aparece depois do primeiro dia fechado.</p>
          )}
          <div className="market-signals">
            <p>
              <span className="signal-dot green" />
              Capacidade usada:{" "}
              <strong>
                {quantity(state.today.sales)} / {quantity(state.today.capacity)}
              </strong>
            </p>
            <p>
              <span className={`signal-dot ${state.today.unmet > 0 ? "red" : "green"}`} />
              Demanda reprimida: <strong>{quantity(state.today.unmet)}</strong>
            </p>
            <p>
              <span className="signal-dot orange" />
              Concorrentes ativos: <strong>{state.bots.filter((bot) => bot.active).length}</strong>
            </p>
          </div>
        </section>
      </div>
      <div className="market-profiles">
        <div>
          <span>
            <Building2 size={16} />
            B2B · Empresas
          </span>
          <strong>{quantity(state.today.b2bSales)}</strong>
          <small>{quantity(state.today.b2bDemand)} de demanda atraída</small>
        </div>
        <div>
          <span>
            <Target size={16} />
            B2C · Consumidores
          </span>
          <strong>{quantity(state.today.b2cSales)}</strong>
          <small>{quantity(state.today.b2cDemand)} de demanda atraída</small>
        </div>
        <div>
          <span>
            <BarChart3 size={16} />
            Valuation
          </span>
          <strong>{cash(valuation, compact)}</strong>
          <small>Lucro anualizado − dívida</small>
        </div>
      </div>
    </WindowFrame>
  );
}
