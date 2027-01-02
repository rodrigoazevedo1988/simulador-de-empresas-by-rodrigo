import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  CircleDollarSign,
  ClipboardCheck,
  Coins,
  Crown,
  FileSpreadsheet,
  History,
  Landmark,
  Mail,
  Map as MapIcon,
  Megaphone,
  Monitor,
  Package,
  ReceiptText,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { BoardWindow } from "./BoardWindow";
import { CapitalWindow } from "./CapitalWindow";
import { DreModal } from "./DreModal";
import { FiscalWindow } from "./FiscalWindow";
import { LiveLog } from "./LiveLog";
import { HistoryWindow } from "./HistoryWindow";
import { MaNewsFeed } from "./MaNewsFeed";
import { MapWindow } from "./MapWindow";
import { MarketWindow } from "./MarketWindow";
import { ProfitabilityMiniChart } from "./ProfitabilityMiniChart";
import { WhatIfSimulator } from "./WhatIfSimulator";
import { Metric, WindowFrame } from "./WindowFrame";
import { percent, quantity } from "./format";
import {
  capacityNow,
  operationMultipliers,
  projectedCash,
  useGame,
  type GameState,
  type MailMessage,
} from "@/store/game";
import { money, type Company } from "@/config/game";
import { suppliers } from "@/config/economy";
import { eventById, type EventCategory } from "@/config/events";
import { CAMPAIGN_GAP_DAYS, campaignById, campaigns } from "@/config/marketing";
import { compactMoney, realCompanyById } from "@/config/realCompanies";
import {
  areaById,
  areas,
  HIRE_COST_MONTHS,
  roleLabels,
  SEVERANCE_MONTHS,
  WAGE_MAX,
  WAGE_MIN,
  type AreaId,
} from "@/config/team";
import {
  capacityFor,
  capacityUpgradeCost,
  economyFor,
  projectDay,
  qualityFor,
  qualityUpgradeCost,
  rulesFor,
  unitCostFor,
} from "@/engine/economy";
import { monthlyRevenue, pendingDecisions, previewChoice } from "@/engine/events";
import { ipoReadiness, monthlyTreasuryYield, treasuryAnnualRate } from "@/engine/capital";
import { companyValuation, debtFor, loanOptionsFor, payrollFor } from "@/engine/finance";
import { creditLimit, maxCapacityLevel, phaseInfo } from "@/engine/phases";
import { activeCampaigns, reputationTarget } from "@/engine/marketing";
import {
  areaSalary,
  personSalary,
  staffingFor,
  totalPeople,
  turnoverChance,
  vacationDaysLeft,
} from "@/engine/people";
import { regimeLabel } from "@/engine/taxRegime";
import { clock } from "@/engine/time";

export type WindowId =
  | "desktop"
  | "mail"
  | "finance"
  | "fiscal"
  | "board"
  | "capital"
  | "product"
  | "team"
  | "marketing"
  | "market"
  | "map"
  | "historia";
const navItems: Array<{ id: Exclude<WindowId, "desktop">; label: string; icon: LucideIcon }> = [
  { id: "mail", label: "E-mail", icon: Mail },
  { id: "finance", label: "Finanças", icon: Wallet },
  { id: "fiscal", label: "Fiscal", icon: ReceiptText },
  { id: "board", label: "Conselho", icon: ClipboardCheck },
  { id: "capital", label: "Capitais", icon: Landmark },
  { id: "product", label: "Produto", icon: Package },
  { id: "team", label: "Equipe", icon: Users },
  { id: "marketing", label: "Marketing", icon: Megaphone },
  { id: "market", label: "Mercado", icon: BarChart3 },
  { id: "map", label: "Mapa", icon: MapIcon },
  { id: "historia", label: "História", icon: History },
];

const navSubtitles: Record<Exclude<WindowId, "desktop">, string> = {
  mail: "Caixa de entrada",
  finance: "Caixa e DRE",
  fiscal: "Regime e tributos",
  board: "Metas trimestrais",
  capital: "Tesouraria, VC e B3",
  product: "Preço e operação",
  team: "Pessoas e folha",
  marketing: "Marca e reputação",
  market: "Demanda e rivais",
  map: "Cidade e expansão",
  historia: "Linha do tempo e emblemas",
};

export function Computer({
  open,
  onClose,
  focus = null,
  onSelectPerson,
}: {
  open: boolean;
  onClose: () => void;
  focus?: { window: WindowId; mailId: number | null } | null;
  onSelectPerson?: (personId: number) => void;
}) {
  const state = useGame();
  const [activeWindow, setActiveWindow] = useState<WindowId>("desktop");
  const [selectedMailId, setSelectedMailId] = useState<number | null>(null);
  const [railTab, setRailTab] = useState<"log" | "ma">("log");
  const company = state.company;
  useEffect(() => {
    if (open) {
      setActiveWindow(focus?.window ?? "desktop");
      setSelectedMailId(focus?.mailId ?? null);
    }
  }, [open, focus]);
  if (!company) return null;
  const unread = state.emails.filter((mail) => !mail.read).length;
  const pending = pendingDecisions(state).length;
  const openWindow = (id: WindowId) => setActiveWindow(id);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="computer-dialog">
        <div className="computer-shell">
          <header className="computer-topbar">
            <div className="computer-brand">
              <span className="computer-brand-mark" style={{ color: company.color }}>
                {company.symbol}
              </span>
              <div>
                <DialogTitle>{company.name} OS</DialogTitle>
                <DialogDescription>AMBIENTE DE GESTÃO</DialogDescription>
              </div>
            </div>
            <div className="computer-top-metrics">
              <span>
                <CalendarDays size={14} />
                Dia {state.day}
              </span>
              <strong>{clock(state.minute)}</strong>
              <span className={state.cash < 0 ? "negative" : "positive"}>{money(state.cash)}</span>
            </div>
          </header>
          <div className="computer-body">
            <aside className="computer-sidebar">
              <div className="sidebar-caption">SEU COMPUTADOR</div>
              <button
                className={`computer-home-button ${activeWindow === "desktop" ? "selected" : ""}`}
                onClick={() => setActiveWindow("desktop")}
              >
                <Monitor size={16} />
                Painel executivo
              </button>
              <div className="sidebar-divider" />
              {navItems.map((item) => (
                <button
                  key={item.id}
                  className={`computer-nav-button ${activeWindow === item.id ? "selected" : ""}`}
                  aria-label={item.label}
                  onClick={() => openWindow(item.id)}
                >
                  <item.icon size={16} />
                  <span>{item.label}</span>
                  {item.id === "mail" && (pending > 0 || unread > 0) && (
                    <b className={`mail-badge ${pending > 0 ? "mail-badge-pending" : ""}`}>
                      {pending > 0 ? pending : unread}
                    </b>
                  )}
                  <ChevronRight size={13} />
                </button>
              ))}
              <div className="sidebar-bottom">
                <span className="live-dot" />
                Sistema operacional<small>Dados salvos neste navegador</small>
              </div>
            </aside>
            <main className="computer-workspace">
              {activeWindow === "desktop" && (
                <DesktopHome state={state} company={company} onOpen={openWindow} />
              )}
              {activeWindow === "mail" && (
                <MailWindow
                  state={state}
                  selectedMailId={selectedMailId}
                  onSelect={(id) => {
                    setSelectedMailId(id);
                    state.markMailRead(id);
                  }}
                  onSelectPerson={onSelectPerson}
                />
              )}
              {activeWindow === "finance" && (
                <FinanceWindow
                  state={state}
                  company={company}
                  onOpenCapital={() => openWindow("capital")}
                  onOpenFiscal={() => openWindow("fiscal")}
                />
              )}
              {activeWindow === "fiscal" && <FiscalWindow state={state} company={company} />}
              {activeWindow === "board" && (
                <BoardWindow state={state} company={company} onOpenWindow={openWindow} />
              )}
              {activeWindow === "capital" && <CapitalWindow state={state} company={company} />}
              {activeWindow === "product" && <ProductWindow state={state} company={company} />}
              {activeWindow === "team" && (
                <TeamWindow state={state} company={company} onSelectPerson={onSelectPerson} />
              )}
              {activeWindow === "marketing" && <MarketingWindow state={state} company={company} />}
              {activeWindow === "market" && <MarketWindow state={state} company={company} />}
              {activeWindow === "map" && <MapWindow state={state} company={company} />}
              {activeWindow === "historia" && <HistoryWindow state={state} />}
            </main>
            <aside className="computer-log">
              <div className="terminal-rail-tabs" role="tablist" aria-label="Fluxos do terminal">
                <button
                  type="button"
                  role="tab"
                  aria-selected={railTab === "log"}
                  className={`terminal-rail-tab ${railTab === "log" ? "active" : ""}`}
                  onClick={() => setRailTab("log")}
                >
                  Log ao vivo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={railTab === "ma"}
                  className={`terminal-rail-tab ${railTab === "ma" ? "active" : ""}`}
                  onClick={() => setRailTab("ma")}
                >
                  M&amp;A &amp; Fusões
                </button>
              </div>
              <div className="terminal-rail-body">
                {railTab === "log" ? (
                  <LiveLog limit={12} />
                ) : (
                  <MaNewsFeed
                    state={state}
                    company={company}
                    variant="rail"
                    onOpenWindow={openWindow}
                  />
                )}
              </div>
            </aside>
          </div>
          <footer className="computer-taskbar">
            <span>
              <span className="live-dot" />O tempo está pausado enquanto você trabalha.
            </span>
            <button className="quiet-button" onClick={onClose}>
              <ArrowLeft size={15} />
              Levantar da mesa
            </button>
          </footer>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DesktopHome({
  state,
  company,
  onOpen,
}: {
  state: GameState;
  company: Company;
  onOpen: (id: WindowId) => void;
}) {
  const result = state.today.revenue - state.today.variableCosts;
  const pending = pendingDecisions(state).length;
  const debt = debtFor(state.loans);
  const projected = projectedCash(state);
  const valuation = companyValuation({
    company,
    history: state.history,
    today: state.today,
    loans: state.loans,
    reputation: state.reputation,
  });
  const ipo = state.capital.ipo;
  const marketCap = ipo ? ipo.sharePrice * ipo.totalShares : valuation;
  const totalReserve = state.cash + state.capital.treasuryBalance;
  const useCompact = Boolean(
    company.realCompanyId || marketCap >= 10_000_000 || totalReserve >= 10_000_000,
  );
  const fmt = (value: number) =>
    useCompact && Math.abs(value) >= 1_000_000 ? compactMoney(value) : money(value);
  const annualRate = treasuryAnnualRate(state.macro.selic);
  const projectedYield = monthlyTreasuryYield(state.capital.treasuryBalance, state.macro.selic);
  const readiness = ipoReadiness({
    company,
    phase: state.phase,
    valuation,
    profitableMonths: state.profitableMonths,
    cumulativeRevenue: state.cumulativeRevenue,
    equity: state.equity,
    insolvencyLevel: state.insolvency.level,
    capital: state.capital,
  });
  const metChecks = readiness.checks.filter((item) => item.met).length;
  const recentHistory = state.history.slice(-7);
  const maxHistory = Math.max(1, ...recentHistory.map((d) => Math.abs(d.operatingResult)));
  const lastStatement = state.lastStatement;
  const lastMarginPct =
    lastStatement && lastStatement.revenue > 0
      ? (lastStatement.netResult / lastStatement.revenue) * 100
      : null;
  const peopleCount = totalPeople(state.team);
  const vcRaisedTotal = state.capital.rounds.reduce((sum, r) => sum + r.raised, 0);

  return (
    <div className="desktop-home">
      <div className="desktop-welcome">
        <div>
          <span className="eyebrow">
            PAINEL EXECUTIVO · DIA {state.day} · {phaseInfo(state.phase).name.toUpperCase()}
          </span>
          <h2>
            {company.name}
            {ipo && (
              <span className="exec-ticker-inline">
                {" "}
                · {ipo.ticker} · R$ {ipo.sharePrice.toFixed(2).replace(".", ",")}
              </span>
            )}
          </h2>
          <p>
            {ipo
              ? "Companhia aberta na B3. Acompanhe reserva, margens e governança de capital."
              : "Visão consolidada de caixa, operação e alavancas de mercado de capitais."}
          </p>
        </div>
        <div className="desktop-clock">
          <Monitor size={22} />
          <strong>{clock(state.minute)}</strong>
          <small>EXPEDIENTE EM PAUSA</small>
        </div>
      </div>

      <div className="computer-metrics four">
        <Metric
          label="RESERVA TOTAL"
          value={fmt(totalReserve)}
          tone={totalReserve < 0 ? "negative" : "positive"}
          detail={
            state.capital.treasuryBalance > 0
              ? `Caixa ${fmt(state.cash)} · Selic ${fmt(state.capital.treasuryBalance)}`
              : "Disponível em caixa"
          }
        />
        <Metric
          label="RESULTADO HOJE"
          value={money(result)}
          tone={result < 0 ? "negative" : "positive"}
          detail={`${quantity(state.today.sales)} vendas · ${money(state.today.revenue)}`}
        />
        <Metric
          label={ipo ? "VALOR DE MERCADO" : "VALUATION"}
          value={fmt(marketCap)}
          tone="positive"
          detail={
            ipo
              ? `${ipo.ticker} · Free float ${ipo.freeFloatPct}%`
              : `Prontidão IPO: ${metChecks}/4 critérios`
          }
        />
        <Metric
          label="CONTROLE & MARCA"
          value={`${state.equity}% · ${Math.round(state.reputation)}/100`}
          detail={`${peopleCount.toLocaleString("pt-BR")} pessoas · moral ${Math.round(state.morale)}`}
        />
      </div>

      <div className="exec-grid">
        <section className="window-panel exec-card">
          <div className="panel-heading">
            <div>
              <h3>Pulso financeiro</h3>
              <p>Desempenho recente e fechamento do período</p>
            </div>
            <button type="button" className="exec-inline-link" onClick={() => onOpen("finance")}>
              Finanças e DRE
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>
          {recentHistory.length > 0 ? (
            <div className="chart-bars exec-bars">
              {recentHistory.map((day) => (
                <div className="chart-bar-column" key={day.day}>
                  <div
                    className={`chart-bar ${day.operatingResult < 0 ? "bar-negative" : ""}`}
                    style={{
                      height: `${Math.max(10, (Math.abs(day.operatingResult) / maxHistory) * 100)}%`,
                    }}
                  />
                  <small>D{day.day}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-copy exec-empty">
              O histórico operacional diário começa a ser traçado ao encerrar o Dia 1.
            </p>
          )}
          <div className="finance-rows dre-rows exec-rows">
            <div>
              <span>Projeção de caixa no mês</span>
              <b className={projected < 0 ? "negative" : "positive"}>{fmt(projected)}</b>
            </div>
            <div>
              <span>Último DRE fechado</span>
              <b
                className={
                  !lastStatement ? "" : lastStatement.netResult < 0 ? "negative" : "positive"
                }
              >
                {lastStatement
                  ? `${fmt(lastStatement.netResult)}${lastMarginPct !== null ? ` (${lastMarginPct.toFixed(1).replace(".", ",")}%)` : ""}`
                  : "Fecha no dia 30"}
              </b>
            </div>
            <div>
              <span>Endividamento bancário</span>
              <b className={debt > 0 ? "negative" : "positive"}>
                {debt > 0 ? fmt(debt) : "Sem dívidas"}
              </b>
            </div>
          </div>
        </section>

        <section className="window-panel exec-card">
          <div className="panel-heading">
            <div>
              <h3>Mercado de capitais</h3>
              <p>Tesouraria Selic, rodadas VC e listagem B3</p>
            </div>
            <button type="button" className="exec-inline-link" onClick={() => onOpen("capital")}>
              Gerir capitais
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>
          <div className="finance-rows dre-rows exec-rows">
            <div>
              <span>Tesouraria Selic ({percent(annualRate)} a.a.)</span>
              <b className={state.capital.treasuryBalance > 0 ? "positive" : ""}>
                {state.capital.treasuryBalance > 0
                  ? `${fmt(state.capital.treasuryBalance)} (+${fmt(projectedYield)}/mês)`
                  : "Não aplicada"}
              </b>
            </div>
            <div>
              <span>Rodadas de Venture Capital</span>
              <b>
                {state.capital.rounds.length > 0
                  ? `${state.capital.rounds.length}/3 · ${fmt(vcRaisedTotal)}`
                  : "0/3 rodadas"}
              </b>
            </div>
            <div>
              <span>Status na B3</span>
              <b className={ipo || readiness.eligible ? "positive" : ""}>
                {ipo
                  ? `${ipo.ticker} · Payout ${Math.round(ipo.dividendPolicy * 100)}%`
                  : readiness.eligible
                    ? "Apta para IPO"
                    : `${metChecks}/4 requisitos`}
              </b>
            </div>
            <div>
              <span>Selic do cenário</span>
              <b>{percent(state.macro.selic)} a.a.</b>
            </div>
          </div>
        </section>
      </div>

      <MaNewsFeed state={state} company={company} variant="full" onOpenWindow={onOpen} />

      {pending > 0 ? (
        <button className="desktop-tip desktop-pending" onClick={() => onOpen("mail")}>
          <CircleAlert size={17} />
          <span>
            <strong>
              {pending} {pending === 1 ? "decisão pendente" : "decisões pendentes"}.
            </strong>{" "}
            Abra o E-mail para ver o impacto de cada escolha antes que o prazo acabe.
          </span>
          <ArrowUpRight size={16} />
        </button>
      ) : !ipo && readiness.eligible ? (
        <button className="desktop-tip" onClick={() => onOpen("capital")}>
          <Landmark size={17} />
          <span>
            <strong>Abertura de capital liberada.</strong> Sua companhia atingiu os 4 requisitos da
            B3 — abra Capitais para definir seu ticker e tocar a campainha.
          </span>
          <ArrowUpRight size={16} />
        </button>
      ) : state.cash >= 10_000 && state.capital.treasuryBalance === 0 ? (
        <button className="desktop-tip" onClick={() => onOpen("capital")}>
          <Sparkles size={17} />
          <span>
            <strong>Caixa ocioso em conta.</strong> Aplique parte da reserva na Tesouraria Selic (
            {percent(annualRate)} a.a.) com liquidez imediata em Capitais.
          </span>
          <ArrowUpRight size={16} />
        </button>
      ) : (
        <div className="desktop-tip">
          <Sparkles size={17} />
          <span>
            <strong>Alavancas de gestão prontas.</strong> Ajuste Produto, Equipe ou Tesouraria para
            ampliar margem e acelerar o valuation.
          </span>
          <ArrowUpRight size={16} />
        </div>
      )}

      <div className="desktop-section-heading">
        <span>APLICATIVOS DA EMPRESA</span>
        <small>Acesso direto às janelas de decisão</small>
      </div>
      <div className="desktop-icons">
        {navItems.map((item) => (
          <button
            key={item.id}
            className="desktop-icon"
            aria-label={`Abrir ${item.label}`}
            onClick={() => onOpen(item.id)}
          >
            <span className="desktop-icon-art">
              <item.icon size={25} />
              {item.id === "mail" && state.emails.some((mail) => !mail.read) && <b />}
            </span>
            <strong>{item.label}</strong>
            <small>{navSubtitles[item.id]}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function FinanceWindow({
  state,
  company,
  onOpenCapital,
  onOpenFiscal,
}: {
  state: GameState;
  company: Company;
  onOpenCapital?: () => void;
  onOpenFiscal?: () => void;
}) {
  const [dreOpen, setDreOpen] = useState(false);
  const real = realCompanyById(company.realCompanyId);
  const debt = debtFor(state.loans);
  const valuation = companyValuation({
    company,
    history: state.history,
    today: state.today,
    loans: state.loans,
    reputation: state.reputation,
  });
  const statement = state.lastStatement;
  const closedMonths = state.statements.length || (statement ? 1 : 0);
  const maxHistory = Math.max(
    1,
    ...state.history.slice(-7).map((day) => Math.abs(day.operatingResult)),
  );
  const spread = rulesFor(company.difficulty).interestSpread;
  const projected = projectedCash(state);
  const recoveryNote =
    state.insolvency.level === "recuperacao" ? (
      <div className="recovery-note">
        <Scale size={16} />
        <div>
          <strong>Recuperação judicial: crédito novo bloqueado.</strong>
          <span>
            Renegocie as dívidas uma vez: o prazo dobra, com 2 p.p. a mais de juros, e a parcela
            mensal cai.
          </span>
        </div>
        <button
          className="secondary-button"
          disabled={state.insolvency.renegotiated || state.loans.length === 0}
          onClick={() => state.renegotiate()}
        >
          {state.insolvency.renegotiated ? "Dívidas renegociadas" : "Renegociar dívidas"}
        </button>
      </div>
    ) : null;
  return (
    <WindowFrame
      eyebrow="FINANÇAS · CONTROLE DO NEGÓCIO"
      title="O caixa conta a história."
      description="Receitas e custos variáveis entram a cada venda. O fechamento mensal reúne as contas da empresa."
    >
      {recoveryNote}
      <div className="computer-metrics four">
        <Metric
          label="CAIXA"
          value={real ? compactMoney(state.cash) : money(state.cash)}
          tone={state.cash < 0 ? "negative" : "positive"}
        />
        <Metric label="RECEITA HOJE" value={money(state.today.revenue)} tone="positive" />
        <Metric
          label="PROJEÇÃO DO MÊS"
          value={real ? compactMoney(projected) : money(projected)}
          tone={projected < 0 ? "negative" : "positive"}
          detail="Caixa no fechamento"
        />
        <Metric
          label="VALUATION ESTIMADO"
          value={money(valuation)}
          detail="Lucro anualizado - dívida"
        />
      </div>
      <ProfitabilityMiniChart state={state} company={company} onOpenDre={() => setDreOpen(true)} />
      <div className="finance-grid">
        <section className="window-panel">
          <div className="panel-heading">
            <h3>Resumo do expediente</h3>
            <span>DIA {state.day}</span>
          </div>
          <div className="finance-rows">
            <div>
              <span>Vendas realizadas</span>
              <b>
                {quantity(state.today.sales)}{" "}
                {economyFor(company.sector, company.realCompanyId).unit}
              </b>
            </div>
            <div>
              <span>Receita</span>
              <b className="positive">+{money(state.today.revenue)}</b>
            </div>
            <div>
              <span>Custos variáveis</span>
              <b className="negative">−{money(state.today.variableCosts)}</b>
            </div>
            <div className="row-total">
              <span>Resultado operacional</span>
              <b
                className={
                  state.today.revenue - state.today.variableCosts < 0 ? "negative" : "positive"
                }
              >
                {money(state.today.revenue - state.today.variableCosts)}
              </b>
            </div>
          </div>
          <div className="cash-chart">
            <div className="panel-heading">
              <h3>Resultado dos últimos dias</h3>
              <span>{state.history.length} DIAS</span>
            </div>
            {state.history.length === 0 ? (
              <p className="empty-copy">Encerrar o primeiro dia cria seu histórico financeiro.</p>
            ) : (
              <div className="chart-bars">
                {state.history.slice(-7).map((day) => (
                  <div className="chart-bar-column" key={day.day}>
                    <div
                      className={`chart-bar ${day.operatingResult < 0 ? "bar-negative" : ""}`}
                      style={{
                        height: `${Math.max(8, (Math.abs(day.operatingResult) / maxHistory) * 100)}%`,
                      }}
                    />
                    <small>D{day.day}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
        <section className="window-panel">
          <div className="panel-heading dre-panel-head">
            <div>
              <h3>Fechamento mensal</h3>
              <span className="dre-panel-meta">
                {statement
                  ? `Mês ${statement.month} · ${closedMonths} ${closedMonths === 1 ? "mês fechado" : "meses fechados"}`
                  : "1º fechamento no dia 30"}
              </span>
            </div>
            <button
              type="button"
              className="secondary-button dre-open-btn"
              onClick={() => setDreOpen(true)}
            >
              <FileSpreadsheet size={14} aria-hidden="true" />
              DRE completo
            </button>
          </div>
          {statement ? (
            <div className="finance-rows dre-rows">
              <div>
                <span>Receita bruta</span>
                <b>{money(statement.revenue)}</b>
              </div>
              <div>
                <span>Custos variáveis</span>
                <b className="negative">−{money(statement.variableCosts)}</b>
              </div>
              <div>
                <span>Lucro bruto</span>
                <b>{money(statement.grossProfit)}</b>
              </div>
              <div>
                <span>Folha de pagamento</span>
                <b className="negative">−{money(statement.payroll)}</b>
              </div>
              <div>
                <span>Aluguel + contas</span>
                <b className="negative">−{money(statement.rent + statement.utilities)}</b>
              </div>
              {(statement.overhead ?? 0) > 0 && (
                <div>
                  <span>Despesas operacionais</span>
                  <b className="negative">−{money(statement.overhead ?? 0)}</b>
                </div>
              )}
              <div>
                <span>Impostos</span>
                <b className="negative">−{money(statement.taxes)}</b>
              </div>
              <div>
                <span>Juros</span>
                <b className="negative">−{money(statement.interest)}</b>
              </div>
              <div className="row-total">
                <span>Resultado líquido</span>
                <b className={statement.netResult < 0 ? "negative" : "positive"}>
                  {money(statement.netResult)}
                </b>
              </div>
              <small className="panel-footnote">
                Parcela de principal paga: {money(statement.principal)} · Caixa após o fechamento:{" "}
                {money(statement.cashAfter)}
              </small>
              <button
                type="button"
                className="secondary-button full-button dre-panel-cta"
                onClick={() => setDreOpen(true)}
              >
                <FileSpreadsheet size={14} aria-hidden="true" />
                Abrir DRE detalhado e comparativo trimestral
              </button>
            </div>
          ) : (
            <div className="empty-state">
              <CircleDollarSign size={26} />
              <strong>O primeiro DRE fecha no dia 30.</strong>
              <p>
                Salários, aluguel, contas, impostos e juros serão consolidados mensalmente. Você já
                pode consultar a projeção ao vivo.
              </p>
              <button type="button" className="secondary-button" onClick={() => setDreOpen(true)}>
                <FileSpreadsheet size={14} aria-hidden="true" />
                Ver projeção do DRE
              </button>
            </div>
          )}
        </section>
      </div>
      <WhatIfSimulator state={state} company={company} />
      <section className="window-panel loan-panel">
        <div className="panel-heading">
          <div>
            <h3>Crédito da empresa</h3>
            <p>
              Selic do jogo: {percent(state.macro.selic)} ao ano · spread do seu modo:{" "}
              {percent(spread)}
            </p>
          </div>
          <span className={debt > 0 ? "negative" : "positive"}>
            {debt > 0 ? `DÍVIDA ${money(debt)}` : "SEM DÍVIDAS"}
          </span>
        </div>
        {state.loans.length > 0 && (
          <div className="loan-list">
            {state.loans.map((loan) => (
              <div className="loan-row" key={loan.id}>
                <Landmark size={16} />
                <div>
                  <strong>{money(loan.remaining)} restantes</strong>
                  <small>
                    {loan.monthsLeft} parcelas · {percent(loan.annualRate)} a.a.
                  </small>
                </div>
                <span>Principal mensal {money(loan.monthlyPrincipal)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="loan-actions">
          <span>Novo empréstimo · 12 meses</span>
          {loanOptionsFor(company).map((amount) => (
            <button
              key={amount}
              className="secondary-button"
              disabled={
                debt + amount > creditLimit(company, state.phase) ||
                state.insolvency.level === "recuperacao"
              }
              onClick={() => state.takeLoan(amount)}
            >
              + {money(amount)}
              <small>
                ≈ {money(amount / 12 + (amount * (state.macro.selic + spread)) / 12)}/mês
              </small>
            </button>
          ))}
        </div>
        <p className="panel-footnote">
          O crédito entra no caixa imediatamente. Juros e principal são cobrados no fechamento
          mensal. Limite total: {money(creditLimit(company, state.phase))}.
        </p>
      </section>
      <div className="equity-note">
        <Building2 size={16} />
        <span>
          Participação dos sócios: <strong>{state.equity}%</strong> · Regime:{" "}
          <strong>{regimeLabel(state.taxRegime)}</strong> ·{" "}
          {state.capital.ipo
            ? `Listada na B3 sob ${state.capital.ipo.ticker} (free float ${state.capital.ipo.freeFloatPct}%).`
            : state.capital.rounds.length > 0
              ? `${state.capital.rounds.length} ${state.capital.rounds.length === 1 ? "rodada VC captada" : "rodadas VC captadas"}.`
              : real
                ? "Cenário real: participação societária inicial preservada."
                : company.funding === 2
                  ? "Investidor-anjo com 20% da empresa."
                  : company.funding === 1
                    ? "Capital próprio + financiamento bancário."
                    : "Capital integralmente próprio."}
        </span>
        <div className="finance-footer-links">
          {onOpenFiscal && (
            <button type="button" className="exec-inline-link" onClick={onOpenFiscal}>
              Painel Fiscal
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          )}
          {onOpenCapital && (
            <button type="button" className="exec-inline-link" onClick={onOpenCapital}>
              Mercado de Capitais
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <DreModal open={dreOpen} onClose={() => setDreOpen(false)} state={state} company={company} />
    </WindowFrame>
  );
}

function ProductWindow({ state, company }: { state: GameState; company: Company }) {
  const config = economyFor(company.sector, company.realCompanyId);
  const [draftPrice, setDraftPrice] = useState(state.product.price);
  useEffect(() => {
    setDraftPrice(state.product.price);
  }, [state.product.price]);
  const options = operationMultipliers(state);
  const staff = staffingFor(state.product, state.team, state.morale);
  const installed = capacityFor(company.sector, state.product, company.realCompanyId);
  const projected = projectDay(
    company,
    { ...state.product, price: draftPrice },
    state.reputation,
    state.day,
    options,
  );
  const current = projectDay(company, state.product, state.reputation, state.day, options);
  const quality = qualityFor(state.product);
  const capacityCost = capacityUpgradeCost(state.product, company);
  const qualityCost = qualityUpgradeCost(state.product, company);
  const nextCapacity = capacityNow({
    ...state,
    product: { ...state.product, capacityLevel: state.product.capacityLevel + 1 },
  });
  return (
    <WindowFrame
      eyebrow="PRODUTO · OPERAÇÕES"
      title={config.productName}
      description="Ajuste a oferta e veja a prévia da demanda antes de comprometer o caixa."
    >
      <div className="product-layout">
        <section className="window-panel price-panel">
          <div className="panel-heading">
            <div>
              <h3>Preço de venda</h3>
              <p>
                Preço atual: {money(state.product.price)} por{" "}
                {config.unit === "vendas" ? "venda" : config.unit.slice(0, -1)}
              </p>
            </div>
            <SlidersHorizontal size={20} />
          </div>
          <div className="price-value">
            {money(draftPrice)}
            <small>por unidade</small>
          </div>
          <Slider
            aria-label="Preço de venda"
            min={Math.round(config.referencePrice * 0.4)}
            max={Math.round(config.referencePrice * 2)}
            step={1}
            value={[draftPrice]}
            onValueChange={(values) => setDraftPrice(values[0] ?? draftPrice)}
          />
          <div className="range-labels">
            <span>{money(config.referencePrice * 0.4)}</span>
            <span>Referência {money(config.referencePrice)}</span>
            <span>{money(config.referencePrice * 2)}</span>
          </div>
          <div className="elasticity-preview">
            <div className="panel-heading">
              <h3>Prévia de elasticidade</h3>
              <span>{draftPrice === state.product.price ? "CENÁRIO ATUAL" : "SIMULAÇÃO"}</span>
            </div>
            <div className="preview-grid">
              <Metric
                label="VENDAS / DIA"
                value={quantity(projected.sales)}
                detail={
                  draftPrice === state.product.price
                    ? "Projeção atual"
                    : `${projected.sales - current.sales >= 0 ? "+" : ""}${quantity(projected.sales - current.sales)} vs. atual`
                }
              />
              <Metric label="RECEITA / DIA" value={money(projected.revenue)} tone="positive" />
              <Metric
                label="DEMANDA REPRIMIDA"
                value={quantity(projected.unmet)}
                tone={projected.unmet > 0 ? "negative" : "positive"}
              />
              <Metric
                label="RESULTADO / DIA"
                value={money(projected.operatingResult)}
                tone={projected.operatingResult < 0 ? "negative" : "positive"}
              />
            </div>
          </div>
          <button
            className="primary-button full-button"
            disabled={draftPrice === state.product.price}
            onClick={() => state.setPrice(draftPrice)}
          >
            Aplicar novo preço
            <ArrowRight size={16} />
          </button>
        </section>
        <section className="product-side">
          <div className="window-panel operation-panel">
            <div className="panel-heading">
              <div>
                <h3>Qualidade do produto</h3>
                <p>Melhoria por P&D · +5 pontos</p>
              </div>
              <Sparkles size={19} />
            </div>
            <div className="big-stat">
              <strong>{quality}</strong>
              <span>/100</span>
            </div>
            <div className="progress-track">
              <span style={{ width: `${quality}%` }} />
            </div>
            <p className="panel-footnote">
              Qualidade maior aumenta a atratividade, principalmente no perfil B2B.
            </p>
            <button
              className="secondary-button full-button"
              disabled={state.product.quality >= 95 || state.cash < qualityCost}
              onClick={state.improveQuality}
            >
              Investir em P&D · {money(qualityCost)}
              <Wrench size={15} />
            </button>
          </div>
          <div className="window-panel operation-panel">
            <div className="panel-heading">
              <div>
                <h3>Capacidade diária</h3>
                <p>
                  {quantity(state.today.sales)} vendidas · {quantity(state.today.unmet)} reprimidas
                </p>
              </div>
              <Package size={19} />
            </div>
            <div className="big-stat">
              <strong>{quantity(state.today.capacity)}</strong>
              <span>{config.unit}/dia</span>
            </div>
            <div className="progress-track">
              <span
                style={{
                  width: `${Math.min(100, (state.today.sales / Math.max(1, state.today.capacity)) * 100)}%`,
                }}
              />
            </div>
            <p className="panel-footnote">
              Capacidade instalada: {quantity(installed)} · entrega da equipe:{" "}
              {Math.round(staff.delivery * staff.productivity * 100)}%
              {staff.delivery < 1 ? " · falta gente em Operações" : ""}
            </p>
            {state.today.unmet > 0 && (
              <p className="warning-copy">
                <CircleAlert size={14} />
                Existe demanda que você não consegue atender.
              </p>
            )}
            <button
              className="secondary-button full-button"
              disabled={
                state.product.capacityLevel >= maxCapacityLevel(state.phase) ||
                state.cash < capacityCost
              }
              onClick={state.upgradeCapacity}
            >
              Ampliar para {quantity(nextCapacity)} · {money(capacityCost)}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </section>
      </div>
      <section className="window-panel supplier-panel">
        <div className="panel-heading">
          <div>
            <h3>Fornecedores</h3>
            <p>
              O custo unitário atual é {money(unitCostFor(company, state.product))}. A escolha
              altera custo, qualidade e capacidade.
            </p>
          </div>
          <Coins size={19} />
        </div>
        <div className="supplier-grid">
          {suppliers.map((supplier) => (
            <button
              key={supplier.id}
              className={`supplier-card ${state.product.supplier === supplier.id ? "selected" : ""}`}
              aria-pressed={state.product.supplier === supplier.id}
              onClick={() => state.setSupplier(supplier.id)}
            >
              <span className="supplier-check">
                {state.product.supplier === supplier.id && <Check size={13} />}
              </span>
              <strong>{supplier.name}</strong>
              <small>{supplier.detail}</small>
            </button>
          ))}
        </div>
      </section>
    </WindowFrame>
  );
}

function TeamWindow({
  state,
  company,
  onSelectPerson,
}: {
  state: GameState;
  company: Company;
  onSelectPerson?: ((personId: number) => void) | undefined;
}) {
  const real = realCompanyById(company.realCompanyId);
  const team = state.team;
  const [areaFilter, setAreaFilter] = useState<AreaId | "todas">("todas");
  const [search, setSearch] = useState("");
  const staff = staffingFor(
    state.product,
    team,
    state.morale,
    state.branches.map((b) => b.level),
    state.day,
  );
  const people = totalPeople(team);
  const payroll = payrollFor(company, team, state.macro.index);
  const unit = Math.round(team.unit);
  const risk = turnoverChance(state.morale, rulesFor(company.difficulty).turnover) * 100;
  const wagePercent = Math.round(team.wageLevel * 100);
  const moraleTone = state.morale < 40 ? "negative" : state.morale >= 70 ? "positive" : "";
  const cost = (area: AreaId, months: number) =>
    months * areaSalary(company, team, area, state.macro.index) * team.unit;

  const filteredPeople = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...team.people]
      .filter((person) => areaFilter === "todas" || person.area === areaFilter)
      .filter((person) => {
        if (!query) return true;
        const roleText = (
          person.isManager ? "gestor do setor" : roleLabels[person.role]
        ).toLowerCase();
        const areaText = areaById(person.area).name.toLowerCase();
        return (
          person.name.toLowerCase().includes(query) ||
          roleText.includes(query) ||
          areaText.includes(query)
        );
      })
      .sort((a, b) => {
        if (a.role === "lider" && b.role !== "lider") return -1;
        if (b.role === "lider" && a.role !== "lider") return 1;
        return a.area.localeCompare(b.area) || a.name.localeCompare(b.name);
      });
  }, [team.people, areaFilter, search]);

  const overflowCount = Math.max(0, people - team.people.length);

  return (
    <WindowFrame
      eyebrow="EQUIPE · PESSOAS"
      title={`${people.toLocaleString("pt-BR")} ${people === 1 ? "pessoa faz" : "pessoas fazem"} a empresa acontecer.`}
      description="Contrate, demita e ajuste o nível salarial. A equipe entrega a capacidade, alcança clientes e sustenta a qualidade."
    >
      <div className="computer-metrics four">
        <Metric
          label="MORAL"
          value={`${Math.round(state.morale)}/100`}
          tone={moraleTone}
          detail={
            state.morale < 45
              ? "Risco de saída"
              : state.morale < 62
                ? "Pedindo atenção"
                : "Equipe estável"
          }
        />
        <Metric
          label="FOLHA MENSAL"
          value={real ? compactMoney(payroll) : money(payroll)}
          detail={`Nível salarial: ${wagePercent}%`}
        />
        <Metric
          label="PRODUTIVIDADE"
          value={percent(staff.productivity)}
          detail="Efeito da moral"
        />
        <Metric
          label="RISCO DE SAÍDA"
          value={`${risk.toFixed(1).replace(".", ",")}%`}
          tone={risk > 0 ? "negative" : "positive"}
          detail="Por área, por dia"
        />
      </div>
      <div className="area-grid">
        {areas.map((area) => {
          const count = Math.round(team.headcount[area.id] * team.unit);
          const salary = areaSalary(company, team, area.id, state.macro.index);
          const missing = area.id === "operacoes" && staff.delivery < 1;
          return (
            <div className="area-card" key={area.id}>
              <div className="area-head">
                <div>
                  <strong>{area.name}</strong>
                  <span>{area.effect}</span>
                </div>
                <b className={missing ? "negative" : ""}>{count.toLocaleString("pt-BR")}</b>
              </div>
              <div className="area-foot">
                <small>{money(salary)}/mês por pessoa</small>
                <div className="area-actions">
                  <button
                    className="secondary-button"
                    aria-label={`Contratar em ${area.name}`}
                    disabled={state.cash < cost(area.id, HIRE_COST_MONTHS)}
                    onClick={() => state.hire(area.id)}
                  >
                    <UserPlus size={13} />
                    Contratar · {money(cost(area.id, HIRE_COST_MONTHS))}
                  </button>
                  <button
                    className="secondary-button"
                    aria-label={`Demitir em ${area.name}`}
                    disabled={team.headcount[area.id] <= 0}
                    onClick={() => state.dismiss(area.id)}
                  >
                    <UserMinus size={13} />
                    Demitir · {money(cost(area.id, SEVERANCE_MONTHS))}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="team-panels">
        <section className="window-panel">
          <div className="panel-heading">
            <div>
              <h3>Nível salarial</h3>
              <p>Acima do mercado a moral sobe; abaixo, ela cai e as saídas aumentam.</p>
            </div>
            <Users size={18} />
          </div>
          <Slider
            aria-label="Nível salarial"
            min={WAGE_MIN}
            max={WAGE_MAX}
            step={0.05}
            value={[team.wageLevel]}
            onValueChange={(values) => state.setWageLevel(values[0] ?? team.wageLevel)}
          />
          <div className="range-labels">
            <span>80%</span>
            <span>Mercado: 100%</span>
            <span>130%</span>
          </div>
        </section>
        <section className="window-panel">
          <div className="panel-heading">
            <div>
              <h3>Efeito da equipe na operação</h3>
              <p>Operações entrega a capacidade; Comercial amplia o alcance.</p>
            </div>
            <Package size={18} />
          </div>
          <div className="finance-rows">
            <div>
              <span>Entrega da capacidade</span>
              <b className={staff.delivery < 1 ? "negative" : "positive"}>
                {Math.round(staff.delivery * 100)}%
              </b>
            </div>
            <div>
              <span>Operações necessárias</span>
              <b>
                {staff.opsNeeded.toFixed(1).replace(".", ",")} {unit === 1 ? "pessoas" : "por área"}
              </b>
            </div>
            <div>
              <span>Alcance comercial</span>
              <b className={staff.reach < 1 ? "negative" : "positive"}>
                {Math.round(staff.reach * 100)}%
              </b>
            </div>
            <div>
              <span>Qualidade sustentada</span>
              <b
                className={
                  staff.qualityBonus < 0 ? "negative" : staff.qualityBonus > 0 ? "positive" : ""
                }
              >
                {staff.qualityBonus > 0 ? "+" : ""}
                {staff.qualityBonus} pontos
              </b>
            </div>
          </div>
        </section>
      </div>

      <section className="window-panel team-directory">
        <div className="panel-heading">
          <div>
            <h3>{real ? "Gestores de setor" : "Pessoas da equipe"}</h3>
            <p>
              {real
                ? `Os 4 gestores representam a liderança dos andares em uma operação de ${people.toLocaleString("pt-BR")} pessoas.`
                : overflowCount > 0
                  ? `${team.people.length} fichas individuais ativas · ${overflowCount.toLocaleString("pt-BR")} pessoas adicionais acompanhadas por setor.`
                  : "Clique em qualquer pessoa para conversar, ajustar salário, promover a líder ou transferir."}
            </p>
          </div>
          <span className="directory-count">
            {filteredPeople.length} {filteredPeople.length === 1 ? "ficha" : "fichas"}
          </span>
        </div>
        <div className="directory-controls">
          <div className="directory-filters" role="tablist" aria-label="Filtrar equipe por setor">
            <button
              type="button"
              className={areaFilter === "todas" ? "active" : ""}
              onClick={() => setAreaFilter("todas")}
            >
              Todos
            </button>
            {areas.map((area) => (
              <button
                key={area.id}
                type="button"
                className={areaFilter === area.id ? "active" : ""}
                onClick={() => setAreaFilter(area.id)}
              >
                {area.shortName}
              </button>
            ))}
          </div>
          <div className="directory-search">
            <Search size={14} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou cargo..."
              aria-label="Buscar pessoa na equipe"
            />
          </div>
        </div>
        {filteredPeople.length === 0 ? (
          <p className="empty-copy">Nenhuma pessoa encontrada com esse filtro.</p>
        ) : (
          <div className="directory-list">
            {filteredPeople.map((person) => {
              const salary = personSalary(company, team, person, state.macro.index);
              const adapting =
                person.transferredUntilDay !== null && person.transferredUntilDay >= state.day;
              const vacDays = vacationDaysLeft(person, state.day);
              return (
                <button
                  key={person.id}
                  type="button"
                  className="directory-row"
                  onClick={() => onSelectPerson?.(person.id)}
                >
                  <span className="directory-avatar">
                    {person.role === "lider" ? <Crown size={14} /> : <User size={14} />}
                  </span>
                  <div className="directory-identity">
                    <strong>{person.name}</strong>
                    <small>
                      {areaById(person.area).name} ·{" "}
                      {person.isManager ? "Gestor do setor" : roleLabels[person.role]}
                      {vacDays > 0 ? ` · Em férias (${vacDays}d)` : ""}
                      {adapting ? " · Em adaptação" : ""}
                    </small>
                  </div>
                  <div className="directory-stats">
                    <span
                      className={
                        person.morale < 40 ? "negative" : person.morale >= 70 ? "positive" : ""
                      }
                    >
                      Moral {Math.round(person.morale)}
                    </span>
                    <b>{money(salary)}/mês</b>
                  </div>
                  <ChevronRight size={14} />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {real && (
        <div className="future-note">
          <Users size={18} />
          <span>
            <strong>Operação de {real.scaleLabel.toLowerCase()}.</strong> Cada posto representa{" "}
            {unit.toLocaleString("pt-BR")} pessoas; o escritório mostra a sede da partida.
          </span>
        </div>
      )}
    </WindowFrame>
  );
}

function MarketingWindow({ state, company }: { state: GameState; company: Company }) {
  const revenue = monthlyRevenue(state);
  const active = activeCampaigns(state.campaigns, state.day);
  const staff = staffingFor(state.product, state.team, state.morale);
  const real = realCompanyById(company.realCompanyId);
  const target = reputationTarget({
    quality: qualityFor(state.product) + staff.qualityBonus,
    service: staff.service,
    brandBase: real ? real.reputation * 0.5 : 0,
  });
  const lastStart = state.campaigns.reduce(
    (latest, campaign) => Math.max(latest, campaign.startedDay),
    -CAMPAIGN_GAP_DAYS,
  );
  const gapLeft = Math.max(0, CAMPAIGN_GAP_DAYS - (state.day - lastStart));
  const trend = target - state.reputation;
  const reputation = Math.round(state.reputation);
  return (
    <WindowFrame
      eyebrow="MARKETING · MARCA"
      title="Sua marca está no mercado."
      description="Campanhas pagas aceleram a reputação e trazem demanda. Sem elas, a marca tende ao que a qualidade e o atendimento sustentam."
    >
      <div className="computer-metrics four">
        <Metric
          label="REPUTAÇÃO"
          value={`${reputation}/100`}
          tone={reputation >= 60 ? "positive" : reputation < 40 ? "negative" : ""}
          detail={trend > 3 ? "Tende a subir" : trend < -3 ? "Tende a cair" : "Estável"}
        />
        <Metric label="EQUILÍBRIO" value={`${Math.round(target)}/100`} detail="Sem campanhas" />
        <Metric
          label="CAMPANHAS ATIVAS"
          value={String(active.length)}
          detail={
            active.length > 0
              ? active.map((campaign) => campaignById(campaign.id).name).join(", ")
              : "Nenhuma"
          }
        />
        <Metric
          label="DEMANDA ATRAÍDA"
          value={quantity(state.today.demand)}
          detail={`${quantity(state.today.marketDemand)} no mercado`}
        />
      </div>
      <div className="reputation-panel window-panel">
        <div className="panel-heading">
          <h3>Força da marca</h3>
          <span>{reputation >= 60 ? "FORTE" : reputation >= 40 ? "EM CONSTRUÇÃO" : "FRÁGIL"}</span>
        </div>
        <div className="reputation-score">
          <strong>{reputation}</strong>
          <span>/100</span>
        </div>
        <div className="progress-track">
          <span style={{ width: `${reputation}%` }} />
        </div>
        <p>
          Uma marca mais forte melhora sua participação na demanda, especialmente entre clientes
          B2C. A reputação converge para o equilíbrio; as campanhas a puxam para cima por um tempo.
        </p>
      </div>
      <div className="campaign-grid">
        {campaigns.map((campaign) => {
          const cost = campaign.costMonths * revenue;
          const running = active.some((item) => item.id === campaign.id);
          const blocked = running
            ? "Em andamento"
            : gapLeft > 0
              ? `Aguarde ${gapLeft} ${gapLeft === 1 ? "dia" : "dias"}`
              : state.cash < cost
                ? "Caixa insuficiente"
                : null;
          return (
            <div className={`campaign-card ${running ? "selected" : ""}`} key={campaign.id}>
              <div className="campaign-head">
                <div>
                  <strong>{campaign.name}</strong>
                  <span>
                    {campaign.channel} · {campaign.days} dias
                  </span>
                </div>
                <Megaphone size={16} />
              </div>
              <p>{campaign.detail}</p>
              <div className="campaign-impact">
                <span className="positive">+{campaign.reputation} reputação</span>
                <span className="positive">demanda +{Math.round(campaign.demandPct * 100)}%</span>
                {campaign.morale > 0 && <span className="positive">moral +{campaign.morale}</span>}
              </div>
              <button
                className="secondary-button full-button"
                disabled={blocked !== null}
                onClick={() => state.startCampaign(campaign.id)}
              >
                {blocked ?? `Iniciar · ${money(cost)}`}
              </button>
            </div>
          );
        })}
      </div>
    </WindowFrame>
  );
}

const categoryLabel: Record<EventCategory, string> = {
  cliente: "Cliente",
  proposta: "Proposta",
  equipe: "Equipe",
  noticia: "Notícia",
  crise: "Crise",
  governo: "Governo",
  macro: "Macro",
};
const riskClass: Record<string, string> = { baixo: "low", médio: "medium", alto: "high" };

function MailWindow({
  state,
  selectedMailId,
  onSelect,
  onSelectPerson,
}: {
  state: GameState;
  selectedMailId: number | null;
  onSelect: (id: number) => void;
  onSelectPerson?: ((personId: number) => void) | undefined;
}) {
  const selected = state.emails.find((mail) => mail.id === selectedMailId) ?? state.emails[0];
  const pending = new Set(pendingDecisions(state).map((event) => event.id));
  return (
    <WindowFrame
      eyebrow="E-MAIL · CAIXA DE ENTRADA"
      title="O que a empresa está dizendo."
      description="Mensagens, notícias e decisões chegam aqui e no log ao vivo."
    >
      <div className="mail-layout">
        <div className="mail-list">
          {state.emails.map((mail) => (
            <button
              key={mail.id}
              className={`mail-list-item ${selected?.id === mail.id ? "selected" : ""} ${!mail.read ? "unread" : ""} ${mail.category ? `mail-cat-${mail.category}` : ""}`}
              onClick={() => onSelect(mail.id)}
            >
              <span className={`mail-kind mail-kind-${mail.kind}`}>
                {mail.kind === "warning" ? (
                  <CircleAlert size={14} />
                ) : mail.kind === "finance" ? (
                  <Wallet size={14} />
                ) : (
                  <Mail size={14} />
                )}
              </span>
              <div>
                <strong>{mail.subject}</strong>
                <small>
                  {mail.sender} · Dia {mail.day}
                </small>
              </div>
              {mail.eventId !== null && pending.has(mail.eventId) && (
                <em className="mail-decision">DECISÃO</em>
              )}
              {!mail.read && <i />}
            </button>
          ))}
        </div>
        <div className="mail-reading">
          {selected ? (
            selected.eventId !== null ? (
              <EventCard state={state} mail={selected} onSelectPerson={onSelectPerson} />
            ) : (
              <MailReading mail={selected} />
            )
          ) : (
            <div className="empty-state">
              <Mail size={27} />
              <strong>Nenhuma mensagem ainda.</strong>
            </div>
          )}
        </div>
      </div>
    </WindowFrame>
  );
}

function EventCard({
  state,
  mail,
  onSelectPerson,
}: {
  state: GameState;
  mail: MailMessage;
  onSelectPerson?: ((personId: number) => void) | undefined;
}) {
  const instance = state.events.find((event) => event.id === mail.eventId);
  const event = instance ? eventById(instance.eventId) : undefined;
  if (!instance || !event) return <MailReading mail={mail} />;
  const chosen = event.choices.find((choice) => choice.id === instance.choiceId);
  const revenue = monthlyRevenue(state);
  const targetPersonId = instance.personId ?? null;
  const targetPerson =
    targetPersonId !== null
      ? state.team.people.find((person) => person.id === targetPersonId)
      : undefined;
  return (
    <article className={`mail-article event-card event-${event.category}`}>
      <div className="mail-article-top">
        <span className={`event-tag event-tag-${event.category}`}>
          {categoryLabel[event.category]}
        </span>
        <span>
          Dia {mail.day} · {clock(mail.minute)}
        </span>
      </div>
      <h3>{mail.subject}</h3>
      <p className="mail-sender">De: {mail.sender}</p>
      {targetPerson && onSelectPerson && (
        <div className="mb-2.5">
          <button
            type="button"
            className="exec-inline-link"
            onClick={() => onSelectPerson(targetPerson.id)}
          >
            <User size={13} aria-hidden="true" />
            Abrir ficha de {targetPerson.name} · Moral {Math.round(targetPerson.morale)}/100
          </button>
        </div>
      )}
      <p className="mail-body">{mail.body}</p>
      {instance.status === "pendente" && (
        <>
          <p className="event-deadline">
            {instance.expiresDay !== null
              ? `Decida até o dia ${instance.expiresDay}. Sem decisão, a empresa arcará com a consequência.`
              : "Sem prazo: a decisão fica com você."}
          </p>
          <div className="event-choices">
            {event.choices.map((choice) => {
              const preview = previewChoice(state, choice, targetPersonId);
              const blocked =
                choice.requiresCashMonths !== undefined &&
                state.cash < choice.requiresCashMonths * revenue;
              const empty = preview.lines.length === 0 && preview.later.length === 0;
              return (
                <button
                  key={choice.id}
                  className="event-choice"
                  disabled={blocked}
                  onClick={() => state.resolveEvent(instance.id, choice.id)}
                >
                  <strong>{choice.label}</strong>
                  {choice.hint && <span className="event-hint">{choice.hint}</span>}
                  <div className="event-impact">
                    {empty ? (
                      <span className="neutral">Sem efeito imediato</span>
                    ) : (
                      preview.lines.map((line, index) => (
                        <span key={index} className={line.tone}>
                          {line.label}
                        </span>
                      ))
                    )}
                    {preview.later.map((later, index) => (
                      <span key={`later-${index}`} className="later">
                        em {later.inDays} dias
                        {later.chance < 1
                          ? ` (${Math.round(later.chance * 100)}% de chance)`
                          : ""}:{" "}
                        {later.lines.length > 0
                          ? later.lines.map((line) => line.label).join(", ")
                          : later.followUp
                            ? "pode abrir um novo evento"
                            : "sem efeito"}
                      </span>
                    ))}
                  </div>
                  {choice.risk && (
                    <small className={`event-risk risk-${riskClass[choice.risk] ?? "low"}`}>
                      risco: {choice.risk}
                    </small>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
      {instance.status === "resolvido" && (
        <div className="event-outcome">
          <Check size={14} />
          Decisão registrada: {chosen?.label ?? "—"}
        </div>
      )}
      {instance.status === "expirado" && (
        <div className="event-outcome expired">
          <CircleAlert size={14} />
          Prazo esgotado sem decisão.
        </div>
      )}
    </article>
  );
}

function MailReading({ mail }: { mail: MailMessage }) {
  return (
    <article className="mail-article">
      <div className="mail-article-top">
        <span className={`mail-kind mail-kind-${mail.kind}`}>
          {mail.kind === "warning" ? (
            <CircleAlert size={17} />
          ) : mail.kind === "finance" ? (
            <Wallet size={17} />
          ) : (
            <Mail size={17} />
          )}
        </span>
        <span>
          Dia {mail.day} · {clock(mail.minute)}
        </span>
      </div>
      <h3>{mail.subject}</h3>
      <p className="mail-sender">De: {mail.sender}</p>
      <p className="mail-body">{mail.body}</p>
      <div className="mail-footer">
        <Check size={14} />
        Mensagem registrada nesta sessão
      </div>
    </article>
  );
}
