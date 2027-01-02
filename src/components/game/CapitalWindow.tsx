import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  Circle,
  Landmark,
  Minus,
  PiggyBank,
  Repeat,
  TrendingUp,
} from "lucide-react";
import { money, type Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import {
  buybackQuote,
  capTableFor,
  defaultTickerFor,
  ipoReadiness,
  monthlyTreasuryYield,
  normalizeTicker,
  treasuryAnnualRate,
  treasuryPresets,
  vcRoundOffers,
  type DividendPolicy,
} from "@/engine/capital";
import { companyValuation } from "@/engine/finance";
import type { GameState } from "@/store/game";
import { Metric, WindowFrame } from "./WindowFrame";
import { percent } from "./format";

type CapitalTab = "treasury" | "vc" | "ipo";

const shareMoney = (value: number) => `R$ ${value.toFixed(2).replace(".", ",")}`;

function formatBig(value: number, useCompact: boolean): string {
  if (useCompact && Math.abs(value) >= 1_000_000) return compactMoney(value);
  return money(value);
}

export function CapitalWindow({ state, company }: { state: GameState; company: Company }) {
  const [tab, setTab] = useState<CapitalTab>(state.capital.ipo ? "ipo" : "treasury");
  const [customInvest, setCustomInvest] = useState("");
  const [tickerDraft, setTickerDraft] = useState(() => defaultTickerFor(company.name));

  const valuation = useMemo(
    () =>
      companyValuation({
        company,
        history: state.history,
        today: state.today,
        loans: state.loans,
        reputation: state.reputation,
      }),
    [company, state.history, state.today, state.loans, state.reputation],
  );

  const ipo = state.capital.ipo;
  const marketCap = ipo ? ipo.sharePrice * ipo.totalShares : valuation;
  const useCompact = Boolean(
    company.realCompanyId || marketCap >= 10_000_000 || state.cash >= 10_000_000,
  );

  const annualYieldRate = treasuryAnnualRate(state.macro.selic);
  const projectedMonthlyYield = monthlyTreasuryYield(
    state.capital.treasuryBalance,
    state.macro.selic,
  );
  const investPresets = treasuryPresets(Math.max(0, state.cash));
  const redeemPresets = treasuryPresets(state.capital.treasuryBalance);

  const capTable = capTableFor(state.equity, state.capital);
  const rounds = useMemo(
    () =>
      vcRoundOffers({
        day: state.day,
        phase: state.phase,
        valuation,
        cumulativeRevenue: state.cumulativeRevenue,
        equity: state.equity,
        insolvencyLevel: state.insolvency.level,
        capital: state.capital,
      }),
    [
      state.day,
      state.phase,
      valuation,
      state.cumulativeRevenue,
      state.equity,
      state.insolvency.level,
      state.capital,
    ],
  );

  const readiness = useMemo(
    () =>
      ipoReadiness({
        company,
        phase: state.phase,
        valuation,
        profitableMonths: state.profitableMonths,
        cumulativeRevenue: state.cumulativeRevenue,
        equity: state.equity,
        insolvencyLevel: state.insolvency.level,
        capital: state.capital,
      }),
    [
      company,
      state.phase,
      valuation,
      state.profitableMonths,
      state.cumulativeRevenue,
      state.equity,
      state.insolvency.level,
      state.capital,
    ],
  );

  const metChecks = readiness.checks.filter((item) => item.met).length;
  const normalizedTicker = normalizeTicker(tickerDraft, company.name);

  const buyback2 = buybackQuote({ ipo, equity: state.equity, cash: state.cash, pct: 2 });
  const buyback5 = buybackQuote({ ipo, equity: state.equity, cash: state.cash, pct: 5 });

  const ipoChangePct = ipo && ipo.ipoPrice > 0 ? (ipo.sharePrice - ipo.ipoPrice) / ipo.ipoPrice : 0;

  const handleCustomInvest = (event: React.FormEvent) => {
    event.preventDefault();
    const numeric = Number(customInvest.replace(/[^\d]/g, ""));
    if (!Number.isFinite(numeric) || numeric < 1000) return;
    state.investTreasury(Math.min(state.cash, numeric));
    setCustomInvest("");
  };

  return (
    <WindowFrame
      eyebrow="MERCADO DE CAPITAIS · TESOURARIA & B3"
      title={ipo ? `${company.name} (${ipo.ticker})` : "Alocação de capital e expansão."}
      description="Faça o caixa ocioso render na Selic, capte rodadas de Venture Capital e prepare a companhia para tocar a campainha na B3."
    >
      <div className="computer-metrics four">
        <Metric
          label="TESOURARIA SELIC"
          value={formatBig(state.capital.treasuryBalance, useCompact)}
          tone={state.capital.treasuryBalance > 0 ? "positive" : ""}
          detail={`${percent(annualYieldRate)} a.a. · +${formatBig(projectedMonthlyYield, useCompact)}/mês`}
        />
        <Metric
          label="CONTROLE DOS SÓCIOS"
          value={`${state.equity}%`}
          detail={
            ipo
              ? `Free float B3: ${ipo.freeFloatPct}% · VC: ${capTable.vcPct}%`
              : capTable.vcPct > 0
                ? `Investidores VC: ${capTable.vcPct}%`
                : "Capital fechado"
          }
        />
        <Metric
          label={ipo ? "VALOR DE MERCADO" : "VALUATION ESTIMADO"}
          value={formatBig(marketCap, useCompact)}
          tone="positive"
          detail={ipo ? `${ipo.ticker} · ${shareMoney(ipo.sharePrice)}/ação` : "Base para rodadas"}
        />
        <Metric
          label={ipo ? "DESEMPENHO B3" : "PRONTIDÃO IPO"}
          value={
            ipo
              ? `${ipoChangePct >= 0 ? "+" : "−"}${Math.abs(ipoChangePct * 100)
                  .toFixed(1)
                  .replace(".", ",")}%`
              : `${metChecks}/${readiness.checks.length} critérios`
          }
          tone={
            ipo
              ? ipoChangePct < 0
                ? "negative"
                : "positive"
              : readiness.eligible
                ? "positive"
                : ""
          }
          detail={
            ipo
              ? `Desde o IPO (${shareMoney(ipo.ipoPrice)})`
              : readiness.eligible
                ? "Pronta para abrir capital"
                : "Evolua porte e valuation"
          }
        />
      </div>

      <div className="capital-tabs" role="tablist" aria-label="Seções de Mercado de Capitais">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "treasury"}
          className={`capital-tab-btn ${tab === "treasury" ? "active" : ""}`}
          onClick={() => setTab("treasury")}
        >
          <PiggyBank size={14} aria-hidden="true" />
          Tesouraria Selic
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vc"}
          className={`capital-tab-btn ${tab === "vc" ? "active" : ""}`}
          onClick={() => setTab("vc")}
        >
          <TrendingUp size={14} aria-hidden="true" />
          Rodadas VC ({state.capital.rounds.length}/3)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ipo"}
          className={`capital-tab-btn ${tab === "ipo" ? "active" : ""}`}
          onClick={() => setTab("ipo")}
        >
          <Landmark size={14} aria-hidden="true" />
          {ipo ? `B3 · ${ipo.ticker}` : "IPO na B3"}
        </button>
      </div>

      {tab === "treasury" && (
        <div className="capital-grid" role="tabpanel" aria-label="Tesouraria e renda fixa">
          <section className="window-panel">
            <div className="panel-heading">
              <div>
                <h3>Aplicar caixa ocioso</h3>
                <p>
                  Liquidez imediata · rendimento creditado automaticamente no fechamento mensal.
                </p>
              </div>
              <span>{percent(annualYieldRate)} a.a.</span>
            </div>
            <div className="finance-rows">
              <div>
                <span>Caixa livre em conta</span>
                <b className={state.cash < 0 ? "negative" : "positive"}>
                  {formatBig(state.cash, useCompact)}
                </b>
              </div>
              <div>
                <span>Saldo em Tesouro Selic / CDB</span>
                <b>{formatBig(state.capital.treasuryBalance, useCompact)}</b>
              </div>
              <div>
                <span>Rendimento mensal estimado</span>
                <b className="positive">+{formatBig(projectedMonthlyYield, useCompact)}</b>
              </div>
              <div>
                <span>Rendimento acumulado na partida</span>
                <b className="positive">
                  +{formatBig(state.capital.treasuryYieldTotal, useCompact)}
                </b>
              </div>
            </div>
            <div className="capital-action-group">
              <span className="capital-action-label">Aplicação rápida (mínimo R$ 1.000)</span>
              <div className="capital-preset-row">
                {investPresets.length > 0 ? (
                  investPresets.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      className="secondary-button"
                      disabled={state.cash < amount}
                      onClick={() => state.investTreasury(amount)}
                    >
                      Aplicar {formatBig(amount, useCompact)}
                    </button>
                  ))
                ) : (
                  <span className="capital-muted">
                    Mantenha pelo menos R$ 1.000 livres em caixa para aplicar na Tesouraria.
                  </span>
                )}
              </div>
              <form className="capital-custom-form" onSubmit={handleCustomInvest}>
                <input
                  type="text"
                  inputMode="numeric"
                  className="capital-input"
                  aria-label="Valor personalizado para aplicar na Tesouraria"
                  placeholder="Valor em R$ (ex.: 25000)"
                  value={customInvest}
                  onChange={(e) => setCustomInvest(e.target.value)}
                />
                <button
                  type="submit"
                  className="secondary-button"
                  disabled={state.cash < 1000 || !customInvest.trim()}
                >
                  Aplicar valor
                </button>
              </form>
            </div>
          </section>

          <section className="window-panel">
            <div className="panel-heading">
              <div>
                <h3>Resgate imediato</h3>
                <p>Sem carência: traga o recurso de volta ao caixa operacional quando precisar.</p>
              </div>
              <span>D+0</span>
            </div>
            <div className="capital-reserve-box">
              <small>Reserva financeira total (Caixa + Tesouraria)</small>
              <strong>{formatBig(state.cash + state.capital.treasuryBalance, useCompact)}</strong>
              <span>
                {state.capital.lastTreasuryYield > 0
                  ? `Último fechamento creditou +${formatBig(state.capital.lastTreasuryYield, useCompact)}`
                  : "Taxa indexada à Selic atual do jogo e às atualizações do BCB."}
              </span>
            </div>
            <div className="capital-action-group">
              <span className="capital-action-label">Resgatar para o caixa</span>
              <div className="capital-preset-row">
                {redeemPresets.length > 0 ? (
                  <>
                    {redeemPresets.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        className="secondary-button"
                        onClick={() => state.redeemTreasury(amount)}
                      >
                        Resgatar {formatBig(amount, useCompact)}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => state.redeemTreasury(state.capital.treasuryBalance)}
                    >
                      Resgatar tudo
                    </button>
                  </>
                ) : (
                  <span className="capital-muted">
                    Nenhum valor aplicado na Tesouraria no momento.
                  </span>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === "vc" && (
        <div className="capital-stack" role="tabpanel" aria-label="Rodadas de Venture Capital">
          <section className="window-panel">
            <div className="panel-heading">
              <div>
                <h3>Quadro societário (Cap Table)</h3>
                <p>Troque participação acionária por caixa sem juros para acelerar expansão.</p>
              </div>
              <span>100% do capital</span>
            </div>
            <div className="cap-table-bar" role="img" aria-label="Distribuição societária">
              <div className="cap-seg cap-founder" style={{ width: `${capTable.founderPct}%` }} />
              {capTable.vcPct > 0 && (
                <div className="cap-seg cap-vc" style={{ width: `${capTable.vcPct}%` }} />
              )}
              {capTable.angelPct > 0 && (
                <div className="cap-seg cap-angel" style={{ width: `${capTable.angelPct}%` }} />
              )}
              {capTable.freeFloatPct > 0 && (
                <div className="cap-seg cap-b3" style={{ width: `${capTable.freeFloatPct}%` }} />
              )}
            </div>
            <div className="cap-table-legend">
              <span>
                <i className="cap-swatch cap-founder" aria-hidden="true" />
                Fundador / Sócios <b>{capTable.founderPct}%</b>
              </span>
              {capTable.vcPct > 0 && (
                <span>
                  <i className="cap-swatch cap-vc" aria-hidden="true" />
                  Fundos VC <b>{capTable.vcPct}%</b>
                </span>
              )}
              {capTable.angelPct > 0 && (
                <span>
                  <i className="cap-swatch cap-angel" aria-hidden="true" />
                  Investidor-anjo <b>{capTable.angelPct}%</b>
                </span>
              )}
              {capTable.freeFloatPct > 0 && (
                <span>
                  <i className="cap-swatch cap-b3" aria-hidden="true" />
                  Mercado B3 <b>{capTable.freeFloatPct}%</b>
                </span>
              )}
            </div>
          </section>

          <div className="vc-grid">
            {rounds.map((offer) => (
              <section
                key={offer.id}
                className={`window-panel vc-card ${offer.raised ? "done" : ""}`}
              >
                <div className="vc-card-head">
                  <div>
                    <h3>{offer.name}</h3>
                    <span className="vc-investor">{offer.investor}</span>
                  </div>
                  <span className="vc-dilution">−{offer.dilutionPct}% equity</span>
                </div>
                <p className="vc-thesis">{offer.thesis}</p>
                <div className="finance-rows dre-rows">
                  <div>
                    <span>Valuation pré-money</span>
                    <b>{formatBig(offer.preMoney, useCompact)}</b>
                  </div>
                  <div>
                    <span>Cheque no caixa</span>
                    <b className="positive">+{formatBig(offer.raiseAmount, useCompact)}</b>
                  </div>
                  <div>
                    <span>Valuation post-money</span>
                    <b>{formatBig(offer.postMoney, useCompact)}</b>
                  </div>
                  <div>
                    <span>Sua participação após</span>
                    <b>{offer.raised ? `${state.equity}% atual` : `${offer.nextEquity}%`}</b>
                  </div>
                </div>
                <p className="panel-footnote">{offer.requirement}</p>
                <button
                  type="button"
                  className={
                    offer.eligible ? "dre-primary-btn full-button" : "secondary-button full-button"
                  }
                  disabled={!offer.eligible}
                  onClick={() => state.raiseVcRound(offer.id)}
                >
                  {offer.raised
                    ? "Rodada concluída"
                    : offer.eligible
                      ? `Captar ${offer.name} (+${formatBig(offer.raiseAmount, useCompact)})`
                      : "Critérios pendentes"}
                </button>
              </section>
            ))}
          </div>
        </div>
      )}

      {tab === "ipo" && (
        <div
          className="capital-stack"
          role="tabpanel"
          aria-label="IPO na B3 e Relações com Investidores"
        >
          {!ipo ? (
            <div className="capital-grid">
              <section className="window-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Requisitos para listagem na B3</h3>
                    <p>Novo Mercado · abertura primária de {readiness.freeFloatPct}% do capital.</p>
                  </div>
                  <span>
                    {metChecks}/{readiness.checks.length}
                  </span>
                </div>
                <ul className="ipo-checklist">
                  {readiness.checks.map((item) => (
                    <li key={item.id} className={item.met ? "met" : ""}>
                      {item.met ? (
                        <Check size={15} aria-hidden="true" />
                      ) : (
                        <Circle size={15} aria-hidden="true" />
                      )}
                      <div>
                        <strong>{item.label}</strong>
                        <span>{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="window-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Estrutura da oferta pública (IPO)</h3>
                    <p>Defina seu código de negociação na Bolsa brasileira.</p>
                  </div>
                  <Building2 size={18} aria-hidden="true" />
                </div>
                <div className="ipo-ticker-row">
                  <label htmlFor="ipo-ticker-input">Código na B3 (Ticker)</label>
                  <input
                    id="ipo-ticker-input"
                    type="text"
                    maxLength={6}
                    className="capital-input ipo-ticker-input"
                    value={tickerDraft}
                    onChange={(e) => setTickerDraft(e.target.value.toUpperCase())}
                    placeholder={defaultTickerFor(company.name)}
                  />
                  <span className="capital-muted">Código final: {normalizedTicker}</span>
                </div>
                <div className="finance-rows dre-rows">
                  <div>
                    <span>Oferta primária (entrada no caixa)</span>
                    <b className="positive">+{formatBig(readiness.proceeds, useCompact)}</b>
                  </div>
                  <div>
                    <span>Preço indicativo por ação</span>
                    <b>{shareMoney(readiness.initialPrice)}</b>
                  </div>
                  <div>
                    <span>Free float inicial na B3</span>
                    <b>{readiness.freeFloatPct}%</b>
                  </div>
                  <div>
                    <span>Participação dos sócios pós-IPO</span>
                    <b>{readiness.postIpoEquity}%</b>
                  </div>
                </div>
                <button
                  type="button"
                  className={
                    readiness.eligible
                      ? "dre-primary-btn full-button ipo-launch-btn"
                      : "secondary-button full-button ipo-launch-btn"
                  }
                  disabled={!readiness.eligible}
                  onClick={() => state.launchIpo(normalizedTicker)}
                >
                  <Landmark size={15} aria-hidden="true" />
                  {readiness.eligible
                    ? `Realizar IPO na B3 (${normalizedTicker})`
                    : "Cumpra os 4 requisitos para abrir capital"}
                </button>
              </section>
            </div>
          ) : (
            <div className="capital-stack">
              <section className="window-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Pregão B3 · {ipo.ticker}</h3>
                    <p>
                      Abertura no dia {ipo.ipoDay} a {shareMoney(ipo.ipoPrice)} ·{" "}
                      {ipo.totalShares.toLocaleString("pt-BR")} ações emitidas.
                    </p>
                  </div>
                  <div className="ipo-price-readout">
                    <strong>{shareMoney(ipo.sharePrice)}</strong>
                    <span
                      className={`dre-delta ${
                        Math.abs(ipoChangePct) < 0.001
                          ? "dre-delta-neutral"
                          : ipoChangePct > 0
                            ? "dre-delta-positive"
                            : "dre-delta-negative"
                      }`}
                    >
                      {Math.abs(ipoChangePct) < 0.001 ? (
                        <Minus size={12} aria-hidden="true" />
                      ) : ipoChangePct > 0 ? (
                        <ArrowUpRight size={12} aria-hidden="true" />
                      ) : (
                        <ArrowDownRight size={12} aria-hidden="true" />
                      )}
                      {ipoChangePct > 0 ? "+" : ipoChangePct < 0 ? "−" : ""}
                      {Math.abs(ipoChangePct * 100)
                        .toFixed(1)
                        .replace(".", ",")}
                      % vs. IPO
                    </span>
                  </div>
                </div>
                <StockSparkline history={ipo.priceHistory} ipoPrice={ipo.ipoPrice} />
              </section>

              <div className="capital-grid">
                <section className="window-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Política de dividendos</h3>
                      <p>
                        Distribuídos no fechamento dos meses lucrativos. Dividendos sustentam a
                        cotação e a reputação no mercado.
                      </p>
                    </div>
                    <span>{Math.round(ipo.dividendPolicy * 100)}% payout</span>
                  </div>
                  <div
                    className="dividend-options"
                    role="group"
                    aria-label="Política de dividendos"
                  >
                    {(
                      [
                        {
                          value: 0 as DividendPolicy,
                          title: "0% · Reinvestir",
                          detail: "Retém todo o lucro no caixa",
                        },
                        {
                          value: 0.25 as DividendPolicy,
                          title: "25% · Padrão B3",
                          detail: "Equilíbrio entre caixa e cotação",
                        },
                        {
                          value: 0.5 as DividendPolicy,
                          title: "50% · Proventos",
                          detail: "Prêmio de valuation no pregão",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={ipo.dividendPolicy === opt.value}
                        className={`dividend-opt ${ipo.dividendPolicy === opt.value ? "active" : ""}`}
                        onClick={() => state.setDividendPolicy(opt.value)}
                      >
                        <strong>{opt.title}</strong>
                        <small>{opt.detail}</small>
                      </button>
                    ))}
                  </div>
                  <p className="panel-footnote">
                    Total de dividendos já pagos aos acionistas:{" "}
                    <strong>{formatBig(ipo.totalDividendsPaid, useCompact)}</strong>.
                  </p>
                </section>

                <section className="window-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Recompra de ações (Buyback)</h3>
                      <p>
                        Use caixa excedente para recomprar ações na B3, recuperar controle acionário
                        e sustentar a cotação (+3% imediato).
                      </p>
                    </div>
                    <Repeat size={17} aria-hidden="true" />
                  </div>
                  <div className="finance-rows dre-rows">
                    <div>
                      <span>Free float atual na B3</span>
                      <b>{ipo.freeFloatPct}%</b>
                    </div>
                    <div>
                      <span>Total investido em recompras</span>
                      <b>{formatBig(ipo.buybackSpent, useCompact)}</b>
                    </div>
                  </div>
                  <div className="capital-preset-row buyback-row">
                    {[buyback2, buyback5].map((quote) =>
                      quote ? (
                        <button
                          key={quote.pct}
                          type="button"
                          className="secondary-button"
                          disabled={!quote.canAfford}
                          onClick={() => state.buybackShares(quote.pct)}
                        >
                          Recomprar {quote.pct}% · {formatBig(quote.cost, useCompact)}
                        </button>
                      ) : null,
                    )}
                    {!buyback2 && !buyback5 && (
                      <span className="capital-muted">
                        Free float atingiu o mínimo regulatório de 5% na B3.
                      </span>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
    </WindowFrame>
  );
}

function StockSparkline({
  history,
  ipoPrice,
}: {
  history: Array<{ day: number; price: number }>;
  ipoPrice: number;
}) {
  if (history.length < 2) {
    return (
      <p className="empty-copy">
        O gráfico de cotação será traçado automaticamente a cada fechamento de pregão diário.
      </p>
    );
  }
  const width = 640;
  const height = 110;
  const pad = 10;
  const prices = [...history.map((p) => p.price), ipoPrice];
  const min = Math.min(...prices) * 0.96;
  const max = Math.max(...prices) * 1.04;
  const span = Math.max(0.01, max - min);
  const toX = (i: number) => pad + (i / (history.length - 1)) * (width - pad * 2);
  const toY = (price: number) => height - pad - ((price - min) / span) * (height - pad * 2);
  const points = history
    .map((p, idx) => `${toX(idx).toFixed(1)},${toY(p.price).toFixed(1)}`)
    .join(" ");
  const ipoY = toY(ipoPrice);
  const latest = history[history.length - 1]!.price;
  const stroke = latest >= ipoPrice ? "var(--positive)" : "var(--destructive)";

  return (
    <div className="stock-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="stock-chart-svg"
        role="img"
        aria-label="Histórico de cotação na B3"
      >
        <line
          x1={pad}
          y1={ipoY}
          x2={width - pad}
          y2={ipoY}
          stroke="var(--border)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polyline fill="none" stroke={stroke} strokeWidth="2.2" points={points} />
      </svg>
      <div className="stock-chart-meta">
        <span>Dia {history[0]!.day}</span>
        <span>Linha tracejada: IPO ({shareMoney(ipoPrice)})</span>
        <span>Dia {history[history.length - 1]!.day}</span>
      </div>
    </div>
  );
}
