import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  Database,
  Flag,
  Fingerprint,
  MapPin,
  SlidersHorizontal,
  Trophy,
  Wallet,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { defaultCompany, sectors, cities, funding, money, type Company } from "@/config/game";
import { goals } from "@/config/goals";
import {
  compactMoney,
  companyFromReal,
  realCompanies,
  realCompanyById,
  type RealCompany,
} from "@/config/realCompanies";
import { decodeChallengeCode, weeklyChallenge } from "@/engine/challenges";
import { useGame } from "@/store/game";
import { readAutosave } from "@/store/persistence";
import type { SaveFile } from "@/store/save";

const customSteps = ["Identidade", "Setor", "Cidade", "Capital", "Dificuldade", "Objetivo"];
const realSteps = ["Companhia", "Cenário", "Dificuldade", "Objetivo"];
const customIcons = [Fingerprint, Building2, MapPin, Wallet, SlidersHorizontal, Flag];
const realIcons = [Building2, BarChart3, SlidersHorizontal, Flag];
// Posição aproximada de cada cidade no mapa do Brasil e lado do rótulo.
type CityPin = {
  x: number;
  y: number;
  label: { dx: number; dy: number; anchor: "start" | "end" | "middle" };
};
const cityPositions: Record<string, CityPin> = {
  "Belo Horizonte": { x: 252, y: 206, label: { dx: 0, dy: -13, anchor: "middle" } },
  Campinas: { x: 216, y: 228, label: { dx: 0, dy: -13, anchor: "middle" } },
  "São Paulo": { x: 230, y: 243, label: { dx: 12, dy: 4, anchor: "start" } },
  Curitiba: { x: 214, y: 264, label: { dx: 12, dy: 4, anchor: "start" } },
};
const fallbackPin: CityPin = { x: 170, y: 160, label: { dx: 0, dy: -13, anchor: "middle" } };

export function NewGame({
  open,
  onClose,
  onStart,
  initialMode = "custom",
  initialRealCompanyId,
}: {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  initialMode?: "custom" | "real" | "challenge";
  initialRealCompanyId?: string | undefined;
}) {
  const [mode, setMode] = useState<"custom" | "real" | "challenge">(initialMode);
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState<Company>({ ...defaultCompany });
  const [codeInput, setCodeInput] = useState("");
  const [autosave, setAutosave] = useState<SaveFile | null>(null);
  const start = useGame((s) => s.start);
  const weekly = useMemo(() => weeklyChallenge(), []);
  const decoded = useMemo(
    () => (codeInput.trim() ? decodeChallengeCode(codeInput) : null),
    [codeInput],
  );
  const steps = mode === "real" ? realSteps : customSteps;
  const icons = mode === "real" ? realIcons : customIcons;
  const Icon = icons[step] ?? Fingerprint;
  const selectedReal = realCompanyById(company.realCompanyId) ?? realCompanies[0]!;
  const update = (patch: Partial<Company>) => setCompany((current) => ({ ...current, ...patch }));

  useEffect(() => {
    if (open) {
      const targetReal = initialRealCompanyId ? realCompanyById(initialRealCompanyId) : undefined;
      if (initialMode === "challenge") {
        setMode("challenge");
        setStep(0);
        setCodeInput("");
      } else if (initialMode === "real" || targetReal) {
        const scenario = targetReal ?? realCompanies[0]!;
        setMode("real");
        setStep(targetReal ? 1 : 0);
        setCompany(companyFromReal(scenario));
      } else {
        setMode("custom");
        setStep(0);
        setCompany({ ...defaultCompany });
      }
      setAutosave(readAutosave());
    }
  }, [open, initialMode, initialRealCompanyId]);

  const changeMode = (nextMode: "custom" | "real" | "challenge") => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setStep(0);
    if (nextMode === "real") setCompany(companyFromReal(realCompanies[0]!));
    else if (nextMode === "custom") setCompany({ ...defaultCompany });
  };

  const selectReal = (scenario: RealCompany) => {
    setCompany({
      ...companyFromReal(scenario),
      difficulty: company.difficulty,
      goal: company.goal,
      autoPause: company.autoPause,
      macro: company.macro,
      permanentFailure: company.permanentFailure,
    });
  };

  const difficultyBody = (
    <>
      <div className="difficulty-row">
        {["Arcade", "Carreira", "Hardcore"].map((difficulty) => (
          <button
            className={`choice-card ${company.difficulty === difficulty ? "selected" : ""}`}
            key={difficulty}
            aria-pressed={company.difficulty === difficulty}
            onClick={() => update({ difficulty })}
          >
            <strong>{difficulty}</strong>
            <span>
              {difficulty === "Arcade"
                ? "Leve e descomplicado"
                : difficulty === "Carreira"
                  ? "Realista e acessível"
                  : "Cada decisão pesa"}
            </span>
          </button>
        ))}
      </div>
      <div className="rule-row">
        <label htmlFor="auto-pause">Pausa automática em crises</label>
        <Switch
          id="auto-pause"
          checked={company.autoPause}
          onCheckedChange={(value) => update({ autoPause: value })}
        />
      </div>
      <div className="rule-row">
        <label htmlFor="macro">Macroeconomia dinâmica</label>
        <Switch
          id="macro"
          checked={company.macro}
          onCheckedChange={(value) => update({ macro: value })}
        />
      </div>
      <div className="rule-row">
        <label htmlFor="failure">Falência permanente</label>
        <Switch
          id="failure"
          checked={company.permanentFailure}
          onCheckedChange={(value) => update({ permanentFailure: value })}
        />
      </div>
      <p className="fineprint">
        Preferências da campanha: pausa automática em crises, macroeconomia dinâmica e falência
        permanente. Com a falência permanente ligada, a falência encerra a partida; desligada, a
        empresa é reorganizada e o jogo continua.
      </p>
    </>
  );

  const goalBody = (
    <>
      <div className="choice-grid">
        {goals.map((goal) => (
          <button
            key={goal.name}
            className={`choice-card ${company.goal === goal.name ? "selected" : ""}`}
            aria-pressed={company.goal === goal.name}
            onClick={() => update({ goal: goal.name })}
          >
            <Flag size={21} />
            <strong>{goal.name}</strong>
            <span>{goal.detail}</span>
          </button>
        ))}
      </div>
      <p className="fineprint">
        O objetivo define as metas de longo prazo, que ficam na janela História. O jogo não termina.
      </p>
      <div className="company-preview">
        <span style={{ color: company.color }}>{company.symbol}</span>
        <div>
          <strong>{company.name}</strong>
          <small>
            {company.city} · {company.difficulty} ·{" "}
            {mode === "real"
              ? `${compactMoney(selectedReal.annualRevenue)}/ano`
              : money(funding[company.funding]?.amount ?? 50000)}
          </small>
        </div>
      </div>
      {autosave?.state.company && (
        <p className="fineprint">
          A partida salva de {autosave.state.company.name} (dia {autosave.state.day}) será
          substituída no autosave. Guarde-a em um slot em “Carregar partida” antes, se quiser
          mantê-la.
        </p>
      )}
    </>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className={`wizard-dialog ${mode === "real" ? "real-wizard" : ""}`}>
        <div className="eyebrow">FUNDADOR · PRIMEIRO CAPÍTULO</div>
        <DialogTitle className="wizard-title">
          {mode === "real"
            ? "Assuma uma empresa que já existe."
            : mode === "challenge"
              ? "Mesma semente, mesmo mercado."
              : "Uma grande empresa começa com você."}
        </DialogTitle>
        <DialogDescription>
          {mode === "real"
            ? "Escolha uma companhia real e conduza uma operação dimensionada a partir de dados públicos."
            : mode === "challenge"
              ? "Entre no Desafio da Semana ou cole um código compartilhado para disputar exatamente os mesmos eventos."
              : "Defina as bases do seu negócio. Cada escolha conta."}
        </DialogDescription>
        <div className="game-mode-switch" role="group" aria-label="Tipo de partida">
          <button
            className={mode === "custom" ? "active" : ""}
            aria-pressed={mode === "custom"}
            onClick={() => changeMode("custom")}
          >
            <Fingerprint size={15} />
            Fundar empresa
          </button>
          <button
            className={mode === "real" ? "active" : ""}
            aria-pressed={mode === "real"}
            onClick={() => changeMode("real")}
          >
            <Database size={15} />
            Assumir empresa real
          </button>
          <button
            className={mode === "challenge" ? "active" : ""}
            aria-pressed={mode === "challenge"}
            onClick={() => changeMode("challenge")}
          >
            <Trophy size={15} />
            Desafio / Código
          </button>
        </div>
        {mode !== "challenge" && (
          <div className="wizard-steps">
            {steps.map((label, index) => (
              <div
                key={label}
                className={index === step ? "current" : index < step ? "complete" : ""}
              >
                <span>{index < step ? <Check size={12} /> : index + 1}</span>
                <small>{label}</small>
              </div>
            ))}
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${mode}-${step}`}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.15 }}
            className="wizard-body"
          >
            {mode === "challenge" ? (
              <div className="challenge-panel">
                <div className="weekly-challenge-card">
                  <div className="weekly-challenge-head">
                    <span className="eyebrow">
                      DESAFIO DA SEMANA · {weekly.weekLabel.toUpperCase()}
                    </span>
                    <code>{weekly.code}</code>
                  </div>
                  <h4>{weekly.title}</h4>
                  <p>{weekly.pitch}</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      start(weekly.company, weekly.seed);
                      onStart();
                      onClose();
                    }}
                  >
                    Iniciar Desafio da Semana
                    <ArrowRight size={16} />
                  </button>
                </div>
                <div className="challenge-code-entry">
                  <label htmlFor="challenge-code-input">
                    Ou cole um código de desafio recebido
                    <Input
                      id="challenge-code-input"
                      maxLength={32}
                      value={codeInput}
                      onChange={(event) => setCodeInput(event.target.value)}
                      placeholder="Ex.: FUND-AMBEV-HC-7429 ou FUND-TECH-CA-4821"
                    />
                  </label>
                  {decoded && decoded.ok && (
                    <div className="challenge-decoded ok">
                      <strong>{decoded.title}</strong>
                      <span>{decoded.subtitle}</span>
                    </div>
                  )}
                  {decoded && !decoded.ok && (
                    <p className="challenge-decoded error">{decoded.error}</p>
                  )}
                  <p className="fineprint">
                    Códigos de desafio travam a semente aleatória para que amigos enfrentem a mesma
                    economia, eventos e rivais.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <h3>
                  <Icon size={20} />
                  {steps[step]}
                </h3>
                {mode === "real" && step === 0 && (
                  <>
                    <p className="wizard-section-copy">
                      De bancos a indústria, escolha o tamanho do desafio que você quer administrar.
                    </p>
                    <div className="real-company-grid">
                      {realCompanies.map((scenario) => (
                        <button
                          key={scenario.id}
                          className={`real-company-card ${company.realCompanyId === scenario.id ? "selected" : ""}`}
                          aria-pressed={company.realCompanyId === scenario.id}
                          onClick={() => selectReal(scenario)}
                        >
                          <span className="real-company-symbol" style={{ color: scenario.color }}>
                            {scenario.symbol}
                          </span>
                          <strong>{scenario.name}</strong>
                          <small>{scenario.niche}</small>
                          <span>
                            {compactMoney(scenario.annualRevenue)}/ano
                            {scenario.revenueEstimated ? " · aprox." : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="fineprint">
                      Nomes e dados pertencem às respectivas companhias. Este é um cenário de
                      simulação, sem vínculo ou reprodução oficial da gestão.
                    </p>
                  </>
                )}
                {mode === "real" && step === 1 && (
                  <div className="real-scenario">
                    <div className="real-scenario-hero">
                      <span className="real-company-symbol" style={{ color: selectedReal.color }}>
                        {selectedReal.symbol}
                      </span>
                      <div>
                        <strong>{selectedReal.legalName}</strong>
                        <small>
                          {selectedReal.niche} · {selectedReal.city}
                        </small>
                      </div>
                      <span className="real-scale-badge">{selectedReal.scaleLabel}</span>
                    </div>
                    <p className="real-description">{selectedReal.description}</p>
                    <div className="real-metrics">
                      <div>
                        <small>RECEITA-BASE</small>
                        <strong>{selectedReal.revenueLabel}</strong>
                      </div>
                      <div>
                        <small>DIMENSÃO DA EQUIPE</small>
                        <strong>{selectedReal.employees.toLocaleString("pt-BR")}</strong>
                        <span>{selectedReal.employeeScope}</span>
                      </div>
                      <div>
                        <small>CAIXA INICIAL SIMULADO</small>
                        <strong>{compactMoney(selectedReal.startingCash)}</strong>
                        <span>Dívida inicial: {compactMoney(selectedReal.startingDebt)}</span>
                      </div>
                    </div>
                    <div className="real-public-metric">
                      <BarChart3 size={18} />
                      <span>{selectedReal.publicMetric}</span>
                    </div>
                    <div className="real-sources">
                      <small>FONTES PÚBLICAS E REFERÊNCIAS</small>
                      {selectedReal.sources.map((source) => (
                        <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                          {source.label}
                          <ArrowUpRight size={13} />
                        </a>
                      ))}
                    </div>
                    <p className="fineprint">
                      {selectedReal.revenueEstimated
                        ? "Valores marcados como aproximados usam conversão de moeda ou parâmetros estimados para o jogo. "
                        : ""}
                      O caixa, a dívida, os custos e a demanda diária são parâmetros de simulação,
                      não uma cópia contábil da empresa.
                    </p>
                  </div>
                )}
                {mode === "real" && step === 2 && difficultyBody}
                {mode === "real" && step === 3 && goalBody}
                {mode === "custom" && step === 0 && (
                  <div className="identity-fields">
                    <label>
                      Nome da empresa
                      <Input
                        maxLength={28}
                        autoFocus
                        value={company.name}
                        onChange={(event) => update({ name: event.target.value })}
                        placeholder="Como sua empresa vai se chamar?"
                      />
                    </label>
                    <label>
                      Slogan <small>opcional</small>
                      <Input
                        maxLength={70}
                        value={company.slogan}
                        onChange={(event) => update({ slogan: event.target.value })}
                        placeholder="Uma ideia que merece existir."
                      />
                    </label>
                    <div className="identity-bottom">
                      <div>
                        <label>Cor da marca</label>
                        <div className="swatches">
                          {["#c9a45c", "#6ea88b", "#6d99bc", "#9c86c4", "#c97864"].map((color) => (
                            <button
                              key={color}
                              aria-label={`Cor ${color}`}
                              aria-pressed={company.color === color}
                              style={{ background: color }}
                              onClick={() => update({ color })}
                            >
                              {company.color === color && <Check size={17} />}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label>Símbolo</label>
                        <div className="symbols">
                          {["◈", "✳", "↗", "▥"].map((symbol) => (
                            <button
                              key={symbol}
                              aria-label={`Símbolo ${symbol}`}
                              aria-pressed={company.symbol === symbol}
                              onClick={() => update({ symbol })}
                            >
                              {symbol}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {mode === "custom" && step === 1 && (
                  <div className="choice-grid">
                    {sectors.map((sector) => (
                      <button
                        key={sector.id}
                        className={`choice-card ${company.sector === sector.id ? "selected" : ""}`}
                        onClick={() => update({ sector: sector.id })}
                        aria-pressed={company.sector === sector.id}
                      >
                        <span className="sector-icon">{sector.icon}</span>
                        <strong>{sector.name}</strong>
                        <span>{sector.detail}</span>
                        <small>Dificuldade {sector.difficulty.toLowerCase()}</small>
                      </button>
                    ))}
                  </div>
                )}
                {mode === "custom" && step === 2 && (
                  <>
                    <svg
                      className="brazil-map"
                      viewBox="0 0 340 320"
                      role="img"
                      aria-label="Mapa do Brasil com as cidades disponíveis"
                    >
                      <path
                        d="M135 14 57 43 30 113 65 140 131 176 154 203 177 254 186 317 196 306 225 270 225 256 242 242 275 234 288 213 303 156 311 144 323 137 328 117 328 95 312 93 303 83 281 77 257 74 225 56 213 43 199 21 177 37 157 40 136 29Z"
                        fill="var(--secondary)"
                        stroke="var(--border)"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      {cities.map((city) => {
                        const pos = cityPositions[city.name] ?? fallbackPin;
                        const selected = company.city === city.name;
                        return (
                          <g
                            key={city.name}
                            className={`city-pin ${selected ? "selected" : ""}`}
                            transform={`translate(${pos.x} ${pos.y})`}
                            role="button"
                            tabIndex={0}
                            aria-label={`Selecionar ${city.name}`}
                            onClick={() => update({ city: city.name })}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                update({ city: city.name });
                              }
                            }}
                          >
                            <circle r={selected ? 9 : 6} />
                            <text x={pos.label.dx} y={pos.label.dy} textAnchor={pos.label.anchor}>
                              {city.name}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <div className="choice-grid">
                      {cities.map((city) => (
                        <button
                          key={city.name}
                          className={`choice-card ${company.city === city.name ? "selected" : ""}`}
                          onClick={() => update({ city: city.name })}
                          aria-pressed={company.city === city.name}
                        >
                          <MapPin size={23} />
                          <strong>{city.name}</strong>
                          <span>{city.detail}</span>
                          <small>Aluguel de referência: {money(city.rent)}/mês</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {mode === "custom" && step === 3 && (
                  <div className="choice-list">
                    {funding.map((source, index) => (
                      <button
                        key={source.name}
                        className={`choice-card ${company.funding === index ? "selected" : ""}`}
                        onClick={() => update({ funding: index })}
                        aria-pressed={company.funding === index}
                      >
                        <div>
                          <strong>{source.name}</strong>
                          <span>{source.detail}</span>
                        </div>
                        <b>{money(source.amount)}</b>
                      </button>
                    ))}
                    <p className="fineprint">
                      O empréstimo tem juros e parcelas mensais. O investidor-anjo recebe 20% de
                      participação.
                    </p>
                  </div>
                )}
                {mode === "custom" && step === 4 && difficultyBody}
                {mode === "custom" && step === 5 && goalBody}
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {mode === "challenge" ? (
          <div className="wizard-footer">
            <button className="quiet-button" onClick={onClose}>
              <ArrowLeft size={16} />
              Cancelar
            </button>
            <span>DESAFIO POR SEED</span>
            <button
              className="primary-button"
              disabled={!decoded || !decoded.ok}
              onClick={() => {
                if (decoded && decoded.ok) {
                  start(decoded.company, decoded.seed);
                  onStart();
                  onClose();
                }
              }}
            >
              Jogar este código
              <ArrowRight size={17} />
            </button>
          </div>
        ) : (
          <div className="wizard-footer">
            <button
              className="quiet-button"
              onClick={() => (step === 0 ? onClose() : setStep(step - 1))}
            >
              <ArrowLeft size={16} />
              {step === 0 ? "Cancelar" : "Voltar"}
            </button>
            <span>
              ETAPA {step + 1} DE {steps.length}
            </span>
            <button
              className="primary-button"
              disabled={mode === "custom" && step === 0 && !company.name.trim()}
              onClick={() => {
                if (step < steps.length - 1) setStep(step + 1);
                else {
                  start({ ...company, name: company.name.trim() });
                  onStart();
                  onClose();
                }
              }}
            >
              {step === steps.length - 1
                ? mode === "real"
                  ? "Assumir esta empresa"
                  : "Abrir minha empresa"
                : "Continuar"}
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
