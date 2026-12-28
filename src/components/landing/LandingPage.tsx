import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  FolderOpen,
  Globe2,
  Landmark,
  Mail,
  Pause,
  Play,
  SlidersHorizontal,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Office } from "@/scenes/Office";
import { cities, sectors } from "@/config/game";
import { compactMoney, realCompanies, type RealCompany } from "@/config/realCompanies";
import { maxCapacityLevel, phases, type PhaseId } from "@/engine/phases";
import type { Company } from "@/config/game";

type LandingPageProps = {
  ready: boolean;
  company: Company | null;
  day: number;
  motionPaused: boolean;
  onToggleMotion: () => void;
  onNewCustom: () => void;
  onNewReal: (realCompanyId?: string) => void;
  onContinue: () => void;
  onOpenSaves: () => void;
};

type PreviewTab = "finance" | "product" | "mail" | "market";
type CompanyFilter = "all" | "tech" | "retail" | "industry-food";

const easeEditorial = [0.16, 1, 0.3, 1] as const;

const phasePeopleCount: Record<PhaseId, number> = {
  garagem: 3,
  startup: 5,
  pme: 7,
  grande: 8,
};

const phaseCreditLabel: Record<PhaseId, string> = {
  garagem: "Crédito até R$ 150 mil",
  startup: "Crédito até R$ 300 mil",
  pme: "Crédito até R$ 1 milhão",
  grande: "Crédito até R$ 5 milhões",
};

const phaseStory: Record<PhaseId, string> = {
  garagem:
    "Duas mesas, caixa enxuto e foco total em validar preço, qualidade e fluxo de vendas diário.",
  startup:
    "Equipe em expansão, área de convivência, investidores-anjo e primeiras disputas de reputação.",
  pme: "Painel de mercado ao vivo, filiais liberadas pelo país e reuniões trimestrais de conselho.",
  grande:
    "Infraestrutura corporativa completa, servidores dedicados, crédito ampliado e liderança setorial.",
};

const terminalTabs: { id: PreviewTab; label: string; icon: typeof Wallet }[] = [
  { id: "finance", label: "Finanças & DRE", icon: Wallet },
  { id: "product", label: "Produto & Preço", icon: SlidersHorizontal },
  { id: "mail", label: "Crises & E-mails", icon: Mail },
  { id: "market", label: "Mercado & Rivais", icon: BarChart3 },
];

const companyFilters: { id: CompanyFilter; label: string }[] = [
  { id: "all", label: "Todas (10)" },
  { id: "tech", label: "Finanças & Dados" },
  { id: "retail", label: "Varejo & Marketplace" },
  { id: "industry-food", label: "Indústria & Consumo" },
];

function matchesFilter(scenario: RealCompany, filter: CompanyFilter): boolean {
  if (filter === "all") return true;
  if (filter === "tech") return scenario.sector === "tech";
  if (filter === "retail") return scenario.sector === "retail";
  return scenario.sector === "industry" || scenario.sector === "food";
}

export function LandingPage({
  ready,
  company,
  day,
  motionPaused,
  onToggleMotion,
  onNewCustom,
  onNewReal,
  onContinue,
  onOpenSaves,
}: LandingPageProps) {
  const [previewPhase, setPreviewPhase] = useState<PhaseId>("startup");
  const [previewSector, setPreviewSector] = useState<string>("tech");
  const [terminalTab, setTerminalTab] = useState<PreviewTab>("finance");
  const [companyFilter, setCompanyFilter] = useState<CompanyFilter>("all");

  const activeSector = sectors.find((item) => item.id === previewSector) ?? sectors[0]!;
  const activePhase = phases.find((item) => item.id === previewPhase) ?? phases[0]!;
  const filteredCompanies = realCompanies.filter((item) => matchesFilter(item, companyFilter));

  const inspectPhaseInHero = (phaseId: PhaseId) => {
    setPreviewPhase(phaseId);
    const el = document.getElementById("escritorio");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div id="topo" className="home-screen lp-page">
      {/* Top Bar Contract: 3 zonas estritas (Wordmark | 4 links | 1 CTA primário) */}
      <header className="lp-header">
        <div className="lp-container lp-header-inner">
          <a href="#topo" className="lp-wordmark whitespace-nowrap shrink-0">
            FUNDADOR
          </a>

          <nav className="lp-nav" aria-label="Navegação principal">
            <a href="#escritorio" className="whitespace-nowrap shrink-0">
              O Escritório
            </a>
            <a href="#sistemas" className="whitespace-nowrap shrink-0">
              Sistemas
            </a>
            <a href="#empresas-reais" className="whitespace-nowrap shrink-0">
              Empresas Reais
            </a>
            <a href="#jornada" className="whitespace-nowrap shrink-0">
              Jornada
            </a>
          </nav>

          <button
            className="lp-cta-header whitespace-nowrap shrink-0"
            disabled={!ready}
            onClick={onNewCustom}
          >
            Fundar empresa
          </button>
        </div>
      </header>

      <main>
        {/* HERO EDITORIAL ASSIMÉTRICO */}
        <section id="escritorio" className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <motion.div
              className="lp-hero-copy"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: easeEditorial }}
            >
              <p className="lp-kicker">
                <span>Simulação Executiva</span>
                <span aria-hidden="true">·</span>
                <span>By Rodrigo</span>
              </p>

              <h1 className="lp-hero-title">
                Construa um império a partir de <em>uma única mesa.</em>
              </h1>

              <p className="lp-hero-lead">
                Funde sua própria companhia do zero ou assuma gigantes brasileiras com dados
                públicos de 2025. Gerencie DRE, elasticidade de preço, crises inesperadas,
                macroeconomia e expansão regional enquanto o seu escritório ganha vida a cada
                expediente.
              </p>

              <div className="lp-hero-actions">
                <button
                  className="lp-btn-primary whitespace-nowrap shrink-0"
                  disabled={!ready}
                  onClick={onNewCustom}
                >
                  <span>Fundar minha empresa</span>
                  <ArrowRight size={17} />
                </button>

                <button
                  className="lp-btn-secondary whitespace-nowrap shrink-0"
                  disabled={!ready}
                  onClick={() => onNewReal()}
                >
                  <span>Assumir empresa real</span>
                </button>
              </div>

              <div className="lp-hero-utility">
                {company && (
                  <button className="lp-text-action" onClick={onContinue}>
                    <Play size={14} />
                    <span>
                      Continuar <strong>{company.name}</strong> · dia {day}
                    </span>
                  </button>
                )}
                <button className="lp-text-action" onClick={onOpenSaves}>
                  <FolderOpen size={14} />
                  <span>Carregar partida salva</span>
                </button>
              </div>
            </motion.div>

            {/* PALCO INTERATIVO DO ESCRITÓRIO VIVO */}
            <motion.div
              className="lp-stage-frame"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.08, ease: easeEditorial }}
            >
              <div className="lp-stage-header">
                <div className="lp-stage-meta">
                  <strong>{activePhase.name}</strong>
                  <span aria-hidden="true">·</span>
                  <span>{activeSector.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSector.area}</span>
                </div>
                <button
                  className="lp-stage-toggle whitespace-nowrap shrink-0"
                  aria-label={motionPaused ? "Ativar animações" : "Pausar animações"}
                  onClick={onToggleMotion}
                >
                  {motionPaused ? <Play size={13} /> : <Pause size={13} />}
                  <span>{motionPaused ? "Retomar cena" : "Pausar cena"}</span>
                </button>
              </div>

              <div className="lp-stage-canvas">
                <Office
                  sector={previewSector}
                  phase={previewPhase}
                  people={phasePeopleCount[previewPhase]}
                  name={previewPhase === "garagem" ? "Dia Um" : `Sede · ${activePhase.name}`}
                  paused={motionPaused}
                />
              </div>

              <div className="lp-stage-controls">
                <div className="lp-control-group">
                  <span className="lp-control-label">Estágio</span>
                  <div
                    className="lp-segmented"
                    role="group"
                    aria-label="Pré-visualizar estágio da sede"
                  >
                    {phases.map((phase) => (
                      <button
                        key={phase.id}
                        type="button"
                        className={`whitespace-nowrap shrink-0 ${previewPhase === phase.id ? "active" : ""}`}
                        aria-pressed={previewPhase === phase.id}
                        onClick={() => setPreviewPhase(phase.id)}
                      >
                        {phase.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lp-control-group">
                  <span className="lp-control-label">Setor</span>
                  <div
                    className="lp-segmented"
                    role="group"
                    aria-label="Pré-visualizar setor no escritório"
                  >
                    {sectors.map((sector) => (
                      <button
                        key={sector.id}
                        type="button"
                        className={`whitespace-nowrap shrink-0 ${previewSector === sector.id ? "active" : ""}`}
                        aria-pressed={previewSector === sector.id}
                        onClick={() => setPreviewSector(sector.id)}
                      >
                        {sector.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="lp-stage-caption">{phaseStory[previewPhase]}</p>
            </motion.div>
          </div>
        </section>

        {/* FAIXA DE PROVAS QUANTIFICADAS (LARGURA TOTAL ABAIXO DO HERO) */}
        <section className="lp-proof-strip" aria-label="Indicadores do simulador">
          <div className="lp-container lp-proof-grid">
            <div>
              <strong className="tabular">{realCompanies.length}</strong>
              <span>Companhias reais modeladas</span>
              <small>Balanços e referências públicas de 2025</small>
            </div>
            <div>
              <strong className="tabular">8</strong>
              <span>Módulos no terminal do CEO</span>
              <small>Finanças, DRE, Produto, Equipe, Marketing e Mapa</small>
            </div>
            <div>
              <strong className="tabular">{cities.length}</strong>
              <span>Polos econômicos brasileiros</span>
              <small>Aluguel, salários e demanda B2B/B2C próprios</small>
            </div>
            <div>
              <strong className="tabular">{phases.length}</strong>
              <span>Estágios evolutivos de sede</span>
              <small>Transformação visual e operacional da garagem à S.A.</small>
            </div>
          </div>
        </section>

        {/* SEÇÃO 01 — SISTEMAS E PRÉVIA INTERATIVA DO TERMINAL DO CEO */}
        <section id="sistemas" className="lp-section">
          <div className="lp-container">
            <motion.div
              className="lp-section-head"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: easeEditorial }}
            >
              <span className="lp-section-index">01. Arquitetura de gestão</span>
              <h2>Um escritório vivo apoiado por economia real.</h2>
              <p>
                Clique na sua mesa durante o expediente para pausar o relógio e abrir o terminal
                executivo. Cada decisão reverbera imediatamente no fluxo de caixa, no humor da
                equipe e na reação dos concorrentes.
              </p>
            </motion.div>

            <div className="lp-bento">
              {/* MARQUEE INTERATIVO (7 COLUNAS) */}
              <motion.div
                className="lp-bento-main"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, ease: easeEditorial }}
              >
                <div className="lp-bento-top">
                  <div>
                    <h3>Terminal Executivo Integrado</h3>
                    <p>
                      Explore abaixo uma amostra dos painéis reais disponíveis no computador da sua
                      mesa.
                    </p>
                  </div>
                </div>

                <div
                  className="lp-terminal-tabs"
                  role="tablist"
                  aria-label="Módulos do terminal do CEO"
                >
                  {terminalTabs.map((tab) => {
                    const TabIcon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={terminalTab === tab.id}
                        className={`whitespace-nowrap shrink-0 ${terminalTab === tab.id ? "active" : ""}`}
                        onClick={() => setTerminalTab(tab.id)}
                      >
                        <TabIcon size={14} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="lp-terminal-stage">
                  <AnimatePresence mode="wait">
                    {terminalTab === "finance" && (
                      <motion.div
                        key="finance"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18, ease: easeEditorial }}
                        className="lp-preview-panel"
                      >
                        <div className="lp-preview-head">
                          <strong>DRE Mensal · Fechamento do Dia 30</strong>
                          <span>Regime simulado em tempo real</span>
                        </div>
                        <div className="lp-ledger">
                          <div>
                            <span>Receita bruta acumulada</span>
                            <b className="positive tabular">R$ 184.600</b>
                          </div>
                          <div>
                            <span>Custos variáveis &amp; fornecedores</span>
                            <b className="tabular">- R$ 62.764</b>
                          </div>
                          <div>
                            <span>Folha salarial, aluguel e operação</span>
                            <b className="tabular">- R$ 48.200</b>
                          </div>
                          <div>
                            <span>Impostos e serviço de dívida</span>
                            <b className="tabular">- R$ 21.480</b>
                          </div>
                          <div className="lp-ledger-total">
                            <span>Resultado líquido do mês</span>
                            <b className="positive tabular">R$ 52.156</b>
                          </div>
                        </div>
                        <p className="lp-preview-note">
                          Linhas de crédito dinâmicas conforme o porte, juros compostos vinculados à
                          SELIC e alerta preventivo de fluxo de caixa antes de entrar no vermelho.
                        </p>
                      </motion.div>
                    )}

                    {terminalTab === "product" && (
                      <motion.div
                        key="product"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18, ease: easeEditorial }}
                        className="lp-preview-panel"
                      >
                        <div className="lp-preview-head">
                          <strong>Elasticidade de Preço &amp; Capacidade</strong>
                          <span>Simulação antes de confirmar</span>
                        </div>
                        <div className="lp-metric-pair">
                          <div>
                            <small>Preço praticado</small>
                            <strong className="tabular">R$ 240</strong>
                            <span>Margem bruta de 66% por venda</span>
                          </div>
                          <div>
                            <small>Demanda estimada / dia</small>
                            <strong className="tabular">34 unidades</strong>
                            <span>Capacidade atual atende 30 (4 reprimidas)</span>
                          </div>
                        </div>
                        <div className="lp-capacity-bar">
                          <div>
                            <span>Utilização operacional</span>
                            <b className="tabular">100% · Gargalo detectado</b>
                          </div>
                          <div className="progress-track">
                            <span style={{ width: "100%" }} />
                          </div>
                        </div>
                        <p className="lp-preview-note">
                          Ajuste preços com curva real de elasticidade, invista em P&amp;D para
                          elevar a qualidade percebida e troque de fornecedor entre custo baixo,
                          equilíbrio ou padrão premium.
                        </p>
                      </motion.div>
                    )}

                    {terminalTab === "mail" && (
                      <motion.div
                        key="mail"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18, ease: easeEditorial }}
                        className="lp-preview-panel"
                      >
                        <div className="lp-preview-head">
                          <strong>Decisão Urgente · Prazo de 3 dias</strong>
                          <span>Crise pausa o relógio automaticamente</span>
                        </div>
                        <div className="lp-mail-mock">
                          <strong>Cliente corporativo ameaça romper contrato após atraso</strong>
                          <p>
                            A entrega do último lote atrasou 48 horas. A diretoria do cliente pediu
                            um posicionamento formal ainda esta semana.
                          </p>
                          <div className="lp-mail-choices">
                            <div>
                              <strong>Assumir o erro e bonificar 15%</strong>
                              <span>- R$ 6.400 caixa · +5 reputação · Risco baixo</span>
                            </div>
                            <div>
                              <strong>Contestar cláusula e manter cobrança</strong>
                              <span>Caixa preservado · -9 reputação · Risco alto</span>
                            </div>
                          </div>
                        </div>
                        <p className="lp-preview-note">
                          Eventos de clientes, equipe, governo, propostas comerciais e crises chegam
                          na caixa de entrada com prazo real e consequências imediatas ou tardias.
                        </p>
                      </motion.div>
                    )}

                    {terminalTab === "market" && (
                      <motion.div
                        key="market"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18, ease: easeEditorial }}
                        className="lp-preview-panel"
                      >
                        <div className="lp-preview-head">
                          <strong>Participação de Mercado &amp; Valuation</strong>
                          <span>Concorrentes autônomos por setor</span>
                        </div>
                        <div className="lp-share-list">
                          <div>
                            <span>Sua Empresa</span>
                            <div className="progress-track">
                              <span style={{ width: "38%" }} />
                            </div>
                            <b className="tabular">38,4%</b>
                          </div>
                          <div>
                            <span>Horizonte Tech S.A.</span>
                            <div className="progress-track">
                              <span style={{ width: "31%" }} />
                            </div>
                            <b className="tabular">31,2%</b>
                          </div>
                          <div>
                            <span>Vértice Sistemas</span>
                            <div className="progress-track">
                              <span style={{ width: "19%" }} />
                            </div>
                            <b className="tabular">19,0%</b>
                          </div>
                        </div>
                        <p className="lp-preview-note">
                          Rivais reagem aos seus cortes de preço, lançam campanhas e disputam cada
                          polo regional. Seu valuation evolui com receita anualizada, margem e
                          reputação.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* PAINÉIS COMPLEMENTARES (5 COLUNAS) */}
              <div className="lp-bento-side">
                <motion.article
                  className="lp-bento-card"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: 0.05, ease: easeEditorial }}
                >
                  <div className="lp-card-icon">
                    <Users size={18} />
                  </div>
                  <h3>Escritório Vivo &amp; Cultura</h3>
                  <p>
                    Contrate em Operações, Comercial, Produto e Suporte. Quando a moral cai abaixo
                    de 40%, o ritmo da equipe desacelera visualmente e o risco de pedidos de
                    demissão sobe.
                  </p>
                </motion.article>

                <motion.article
                  className="lp-bento-card"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: 0.12, ease: easeEditorial }}
                >
                  <div className="lp-card-icon">
                    <Landmark size={18} />
                  </div>
                  <h3>Macroeconomia, Conselho &amp; Sobrevivência</h3>
                  <p>
                    Enfrente variações de juros e inflação, preste contas em reuniões de conselho e
                    negocie recuperação judicial caso acumule 30 dias seguidos de caixa negativo.
                  </p>
                </motion.article>

                <motion.article
                  className="lp-bento-card"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: 0.18, ease: easeEditorial }}
                >
                  <div className="lp-card-icon">
                    <Globe2 size={18} />
                  </div>
                  <h3>Expansão Regional pelo Brasil</h3>
                  <p>
                    Comece em São Paulo, Campinas, Curitiba ou Belo Horizonte e desbloqueie filiais
                    com custos locais, perfis B2B/B2C distintos e mapas de calor de demanda.
                  </p>
                </motion.article>
              </div>
            </div>
          </div>
        </section>

        {/* SEÇÃO 02 — EMPRESAS REAIS COM LANÇAMENTO DIRETO */}
        <section id="empresas-reais" className="lp-section lp-section-alt">
          <div className="lp-container">
            <motion.div
              className="lp-section-head lp-section-head-row"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: easeEditorial }}
            >
              <div>
                <span className="lp-section-index">02. Cenários de grande escala</span>
                <h2>Assuma a cadeira de CEO em companhias reais.</h2>
                <p>
                  Prefere começar administrando bilhões em receita e dezenas de milhares de
                  colaboradores? Selecione uma das dez companhias dimensionadas a partir de
                  relatórios públicos de 2025 e assuma a gestão imediatamente.
                </p>
              </div>

              <div
                className="lp-segmented lp-filter-bar"
                role="group"
                aria-label="Filtrar empresas reais por segmento"
              >
                {companyFilters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`whitespace-nowrap shrink-0 ${companyFilter === item.id ? "active" : ""}`}
                    aria-pressed={companyFilter === item.id}
                    onClick={() => setCompanyFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </motion.div>

            <div className="lp-companies-grid">
              {filteredCompanies.map((scenario, idx) => (
                <motion.article
                  key={scenario.id}
                  className="lp-company-card"
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: 0.42,
                    delay: Math.min(idx * 0.04, 0.2),
                    ease: easeEditorial,
                  }}
                >
                  <div className="lp-company-top">
                    <span className="lp-company-mark" style={{ color: scenario.color }}>
                      {scenario.symbol}
                    </span>
                    <div>
                      <h3>{scenario.name}</h3>
                      <p className="lp-company-meta">
                        <span>{scenario.niche}</span>
                        <span aria-hidden="true">·</span>
                        <span>{scenario.city}</span>
                      </p>
                    </div>
                  </div>

                  <p className="lp-company-desc">{scenario.description}</p>

                  <div className="lp-company-stats">
                    <div>
                      <small>Receita-base anual</small>
                      <strong className="tabular">{compactMoney(scenario.annualRevenue)}</strong>
                    </div>
                    <div>
                      <small>Equipe</small>
                      <strong className="tabular">
                        {scenario.employees.toLocaleString("pt-BR")}
                      </strong>
                    </div>
                  </div>

                  <p className="lp-company-benchmark">{scenario.publicMetric}</p>

                  <button
                    type="button"
                    className="lp-company-action"
                    disabled={!ready}
                    onClick={() => onNewReal(scenario.id)}
                  >
                    <span>Assumir gestão</span>
                    <ArrowUpRight size={15} />
                  </button>
                </motion.article>
              ))}
            </div>

            <p className="lp-disclaimer">
              Nomes, marcas e referências públicas pertencem às respectivas companhias. Todos os
              parâmetros operacionais são modelados para fins de simulação interativa.
            </p>
          </div>
        </section>

        {/* SEÇÃO 03 — PROGRESSÃO DA GARAGEM À GRANDE EMPRESA */}
        <section id="jornada" className="lp-section">
          <div className="lp-container">
            <motion.div
              className="lp-section-head"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: easeEditorial }}
            >
              <span className="lp-section-index">03. Evolução contínua</span>
              <h2>Da primeira sala à grande corporação.</h2>
              <p>
                Sua empresa não cresce apenas em planilhas. A cada marco de faturamento, lucro
                sustentável e equipe, a sede se expande fisicamente e libera novos instrumentos
                financeiros e operacionais.
              </p>
            </motion.div>

            <div className="lp-phases-grid">
              {phases.map((phase, index) => (
                <motion.article
                  key={phase.id}
                  className={`lp-phase-card ${previewPhase === phase.id ? "active" : ""}`}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: index * 0.06, ease: easeEditorial }}
                >
                  <div className="lp-phase-top">
                    <span className="lp-phase-num tabular">0{index + 1}.</span>
                    <span className="lp-phase-cap tabular">
                      Capacidade até nível {maxCapacityLevel(phase.id)}
                    </span>
                  </div>
                  <h3>{phase.name}</h3>
                  <p className="lp-phase-story">{phaseStory[phase.id]}</p>

                  <dl className="lp-phase-specs">
                    <div>
                      <dt>Marco de acesso</dt>
                      <dd>{phase.requirement}</dd>
                    </div>
                    <div>
                      <dt>Desbloqueios</dt>
                      <dd>{phase.unlocks}</dd>
                    </div>
                    <div>
                      <dt>Linha de crédito</dt>
                      <dd className="tabular">{phaseCreditLabel[phase.id]}</dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    className="lp-phase-preview-btn"
                    onClick={() => inspectPhaseInHero(phase.id)}
                  >
                    <span>Ver sede no palco</span>
                    <ArrowUpRight size={14} />
                  </button>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* SEÇÃO 04 — ENCERRAMENTO EDITORIAL */}
        <section className="lp-closing">
          <div className="lp-container">
            <motion.div
              className="lp-closing-box"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: easeEditorial }}
            >
              <span className="lp-section-index">04. Dia 1 · 08:00</span>
              <h2>O café está pronto. O mercado abriu.</h2>
              <p>
                Sem cadastros obrigatórios e com salvamento automático no navegador, três slots
                manuais e exportação em JSON. Escolha o seu ponto de partida e escreva o próximo
                capítulo da sua empresa.
              </p>

              <div className="lp-closing-actions">
                <button
                  className="lp-btn-primary whitespace-nowrap shrink-0"
                  disabled={!ready}
                  onClick={onNewCustom}
                >
                  <Building2 size={16} />
                  <span>Fundar minha empresa</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  className="lp-btn-secondary whitespace-nowrap shrink-0"
                  disabled={!ready}
                  onClick={() => onNewReal()}
                >
                  <TrendingUp size={16} />
                  <span>Assumir empresa real</span>
                </button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* RODAPÉ SILENCIOSO E EDITORIAL */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-brand">
            <span className="lp-wordmark">FUNDADOR</span>
            <span aria-hidden="true">·</span>
            <span>By Rodrigo</span>
          </div>

          <div className="lp-footer-links">
            <a href="#escritorio">O Escritório</a>
            <a href="#sistemas">Sistemas</a>
            <a href="#empresas-reais">Empresas Reais</a>
            <a href="#jornada">Jornada</a>
          </div>

          <p className="lp-footer-note">
            Simulação de gestão um jogador · Progresso salvo localmente no navegador
          </p>
        </div>
      </footer>
    </div>
  );
}
