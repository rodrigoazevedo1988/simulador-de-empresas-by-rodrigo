import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Eye,
  Globe2,
  Handshake,
  Minus,
  RefreshCw,
  Swords,
  Target,
  TrendingUp,
} from "lucide-react";
import { sectors, type Company } from "@/config/game";
import { botProfiles } from "@/config/bots";
import { ECONOMIC_EVENT_COUNT } from "@/config/economicEvents";
import { TOTAL_EVENT_CATALOG_COUNT } from "@/config/events";
import { realCompanyById } from "@/config/realCompanies";
import { headquartersRegion } from "@/config/regions";
import {
  acquisitionCheck,
  COUNTER_COOLDOWN_DAYS,
  counterCostFor,
  marketShares,
  spyCostFor,
} from "@/engine/bots";
import { economyFor, profileAttraction, qualityFor } from "@/engine/economy";
import { monthlyRevenue } from "@/engine/events";
import { companyValuation } from "@/engine/finance";
import { computeLiveMarketImpact } from "@/engine/liveMarket";
import { staffingFor } from "@/engine/people";
import { syncLiveMarket } from "@/lib/liveMarketClient";
import { isOver, type GameState } from "@/store/game";
import { Metric, WindowFrame } from "./WindowFrame";
import { cash, percent, quantity } from "./format";

const index = (value: number) => `${value.toFixed(2).replace(".", ",")}x`;
const compact = (value: number) =>
  new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);

const healthLabels = {
  solida: "Caixa sólido",
  pressionada: "Margem pressionada",
  fragil: "Caixa frágil",
} as const;

export function MarketWindow({ state, company }: { state: GameState; company: Company }) {
  const [confirmMaId, setConfirmMaId] = useState<string | null>(null);
  const real = realCompanyById(company.realCompanyId);
  const sector = sectors.find((item) => item.id === company.sector) ?? sectors[0]!;
  const config = economyFor(company.sector, company.realCompanyId);
  const hq = headquartersRegion(company.city);
  const staff = staffingFor(
    state.product,
    state.team,
    state.morale,
    state.branches.map((branch) => branch.level),
    state.day,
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
    counterCampaigns: state.marketTactics.counterCampaigns,
    day: state.day,
  });

  const rev = monthlyRevenue(state);
  const spyCost = spyCostFor(rev);
  const counterCost = counterCostFor(rev);
  const blocked = state.summary || isOver(state);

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
      acquiredByPlayer: false,
      bot: null,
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
        acquiredByPlayer: Boolean(bot.acquiredByPlayer),
        bot,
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
  const live = state.liveMarket;
  const liveImpact = computeLiveMarketImpact(company.macro ? live : null, company.sector);
  const liveConnected = live.status !== "offline";
  const formatDelta = (pct: number) =>
    `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct).toFixed(2).replace(".", ",")}%`;
  const deltaClass = (pct: number) => (pct > 0.05 ? "positive" : pct < -0.05 ? "negative" : "");
  const syncedTime =
    live.fetchedAt > 0
      ? new Date(live.fetchedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      : null;

  return (
    <WindowFrame
      eyebrow="MERCADO · INTELIGÊNCIA, M&A & MUNDO REAL"
      title="O mercado está se movendo."
      description={`Dispute a região-sede (${hq.name}, ${company.city}) ativamente e acompanhe como os indicadores reais do mundo interferem na economia da sua empresa.`}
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

      <section className="window-panel live-market-panel">
        <div className="panel-heading live-market-head">
          <div>
            <h3>
              <Globe2 size={15} />
              Pulso do Mundo Real
            </h3>
            <p className="live-market-sub">
              {liveConnected
                ? `APIs públicas sincronizadas${syncedTime ? ` às ${syncedTime}` : ""} · Impacto equilibrado automático · ${TOTAL_EVENT_CATALOG_COUNT.toLocaleString("pt-BR")} eventos (${ECONOMIC_EVENT_COUNT.toLocaleString("pt-BR")} econômicos)`
                : `Modo simulado offline · Quando houver internet, as cotações reais entram automaticamente · ${TOTAL_EVENT_CATALOG_COUNT.toLocaleString("pt-BR")} eventos disponíveis`}
            </p>
          </div>
          <div className="live-market-controls">
            <span className={`live-market-status status-${live.status}`}>
              {live.status === "online"
                ? "ONLINE · 3 FONTES"
                : live.status === "partial"
                  ? "PARCIAL · ATIVO"
                  : "OFFLINE · SIMULADO"}
            </span>
            <button
              type="button"
              className="quiet-button live-refresh-btn"
              disabled={state.liveMarketLoading}
              onClick={() => void syncLiveMarket()}
            >
              <RefreshCw size={12} className={state.liveMarketLoading ? "spin" : ""} />
              {state.liveMarketLoading ? "Atualizando" : "Atualizar"}
            </button>
          </div>
        </div>

        <div className="live-ticker-grid">
          <div className="live-ticker-cell">
            <small>DÓLAR (USD/BRL)</small>
            <strong>R$ {live.usdBrl.toFixed(2).replace(".", ",")}</strong>
            <span className={`live-delta ${deltaClass(live.usdChangePct)}`}>
              {live.usdChangePct > 0.05 ? (
                <ArrowUpRight size={12} />
              ) : live.usdChangePct < -0.05 ? (
                <ArrowDownRight size={12} />
              ) : (
                <Minus size={12} />
              )}
              {formatDelta(live.usdChangePct)}
            </span>
          </div>
          <div className="live-ticker-cell">
            <small>BITCOIN (BTC/BRL)</small>
            <strong>{cash(live.btcBrl, compact)}</strong>
            <span className={`live-delta ${deltaClass(live.btcChangePct)}`}>
              {live.btcChangePct > 0.05 ? (
                <ArrowUpRight size={12} />
              ) : live.btcChangePct < -0.05 ? (
                <ArrowDownRight size={12} />
              ) : (
                <Minus size={12} />
              )}
              {formatDelta(live.btcChangePct)}
            </span>
          </div>
          <div className="live-ticker-cell">
            <small>IBOVESPA (B3)</small>
            <strong>{Math.round(live.ibovPoints).toLocaleString("pt-BR")} pts</strong>
            <span className={`live-delta ${deltaClass(live.ibovChangePct)}`}>
              {live.ibovChangePct > 0.05 ? (
                <ArrowUpRight size={12} />
              ) : live.ibovChangePct < -0.05 ? (
                <ArrowDownRight size={12} />
              ) : (
                <Minus size={12} />
              )}
              {formatDelta(live.ibovChangePct)}
            </span>
          </div>
          <div className="live-ticker-cell">
            <small>SELIC (COPOM)</small>
            <strong>{(live.selicAnnual * 100).toFixed(2).replace(".", ",")}% a.a.</strong>
            <span className="live-delta">Meta BCB</span>
          </div>
          <div className="live-ticker-cell">
            <small>IPCA (12 MESES)</small>
            <strong>{(live.ipcaAnnual * 100).toFixed(2).replace(".", ",")}%</strong>
            <span className="live-delta">Inflação oficial</span>
          </div>
          <div className="live-ticker-cell">
            <small>PIB (TRIMESTRAL)</small>
            <strong>
              {live.pibQuarterPct >= 0 ? "+" : "−"}
              {Math.abs(live.pibQuarterPct * 100)
                .toFixed(1)
                .replace(".", ",")}
              %
            </strong>
            <span className="live-delta">Atividade BCB</span>
          </div>
        </div>

        <div className="live-impact-strip">
          {liveImpact.summaryLines.map((line) => (
            <div key={line.label} className={`live-impact-item tone-${line.tone}`}>
              <small>{line.label}</small>
              <strong>{line.effect}</strong>
            </div>
          ))}
        </div>
      </section>

      <div className="market-grid">
        <section className="window-panel">
          <div className="panel-heading">
            <h3>Ranking e ações sobre rivais</h3>
            <span>PARTICIPAÇÃO</span>
          </div>
          <div className="ranking-list">
            {rows.map((row, place) => {
              const intel = state.marketTactics.intel.find(
                (item) => item.botId === row.id && item.expiresDay >= state.day,
              );
              const counter = state.marketTactics.counterCampaigns.find(
                (item) => item.botId === row.id && item.untilDay >= state.day,
              );
              const lastCounterDay = state.marketTactics.lastActionDay[`counter:${row.id}`];
              const counterCooldown =
                lastCounterDay !== undefined
                  ? Math.max(0, COUNTER_COOLDOWN_DAYS - (state.day - lastCounterDay))
                  : 0;
              const ma = row.bot
                ? acquisitionCheck({
                    bot: row.bot,
                    share: row.share,
                    monthlyRevenue: rev,
                    intel,
                    day: state.day,
                  })
                : null;

              return (
                <div
                  key={row.id}
                  className={`ranking-item ${row.id === "player" ? "me" : ""} ${row.active ? "" : "gone"}`}
                >
                  <div
                    className={`ranking-row ${row.id === "player" ? "me" : ""} ${row.active ? "" : "gone"}`}
                  >
                    <span className="ranking-place">{place + 1}º</span>
                    <span className="ranking-symbol" style={{ color: row.color }}>
                      {row.symbol}
                    </span>
                    <div className="ranking-name">
                      <strong title={row.name}>{row.name}</strong>
                      <small>
                        {row.active
                          ? counter
                            ? `${row.profile} · contra-ataque (−22% · ${counter.untilDay - state.day + 1}d)`
                            : row.profile
                          : row.acquiredByPlayer
                            ? `${row.profile} · adquirida por você`
                            : `${row.profile} · fora do mercado`}
                      </small>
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

                  {row.bot && row.active && (
                    <div className="rival-tactics">
                      {intel && (
                        <div className="rival-intel-line">
                          <strong>{healthLabels[intel.health]}</strong>
                          <span> · {intel.nextMove}</span>
                        </div>
                      )}

                      <div className="rival-actions-row">
                        <button
                          type="button"
                          className="quiet-button rival-action-btn"
                          disabled={blocked || state.cash < spyCost}
                          onClick={() => state.spyBot(row.id)}
                        >
                          <Eye size={13} />
                          {intel ? "Atualizar dossiê" : "Espionar"} ({cash(spyCost, compact)})
                        </button>

                        <button
                          type="button"
                          className="quiet-button rival-action-btn"
                          disabled={blocked || state.cash < counterCost || counterCooldown > 0}
                          onClick={() => state.counterBot(row.id)}
                        >
                          <Swords size={13} />
                          {counterCooldown > 0
                            ? `Contra-ataque (${counterCooldown}d)`
                            : `Contra-atacar (${cash(counterCost, compact)})`}
                        </button>

                        {ma && (
                          <button
                            type="button"
                            className="quiet-button rival-action-btn accent"
                            disabled={blocked || !ma.eligible || state.cash < ma.price}
                            title={ma.reason}
                            onClick={() =>
                              setConfirmMaId((current) => (current === row.id ? null : row.id))
                            }
                          >
                            <Handshake size={13} />
                            Propor M&A ({cash(ma.price, compact)})
                          </button>
                        )}
                      </div>

                      {ma && confirmMaId === row.id && (
                        <div className="rival-ma-confirm">
                          <p>
                            Adquirir <strong>{row.name}</strong> por{" "}
                            <b>{cash(ma.price, compact)}</b>? {ma.reason} Incorpora a carteira (+14%
                            demanda por 45 dias e +4 reputação) e encerra o rival.
                          </p>
                          <div className="rival-ma-confirm-actions">
                            <button
                              type="button"
                              className="quiet-button"
                              onClick={() => setConfirmMaId(null)}
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              className="primary-button"
                              disabled={blocked || !ma.eligible || state.cash < ma.price}
                              onClick={() => {
                                state.acquireBot(row.id);
                                setConfirmMaId(null);
                              }}
                            >
                              Assinar M&A
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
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
              {state.marketTactics.acquisitions > 0
                ? ` · ${state.marketTactics.acquisitions} adquirida(s)`
                : ""}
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
