import { useState } from "react";
import { ArrowRight, Check, CircleAlert, Copy, Download, Scale, ShieldAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { compactMoney } from "@/config/realCompanies";
import { councilAcidQuote, encodeChallengeCode } from "@/engine/challenges";
import { companyValuation } from "@/engine/finance";
import { RECOVERY_DAYS, RED_DAYS } from "@/engine/insolvency";
import { downloadShareCardPng } from "@/lib/share-card";
import { autopsyOf, recoveryDays, useGame } from "@/store/game";
import { cash } from "./format";

/** Aviso de entrada em recuperação judicial, com o plano de recuperação. */
export function RecoveryDialog() {
  const open = useGame((state) => state.recoveryDialog);
  const close = useGame((state) => state.closeDialog);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) close("recovery");
      }}
    >
      <DialogContent className="cycle-dialog recovery-dialog">
        <span className="eyebrow">JUSTIÇA · RECUPERAÇÃO JUDICIAL</span>
        <DialogTitle>
          <Scale size={22} />A empresa entrou em recuperação
        </DialogTitle>
        <DialogDescription>
          O caixa ficou negativo por {RED_DAYS} dias seguidos. A empresa tem {RECOVERY_DAYS} dias
          para voltar ao azul.
        </DialogDescription>
        <div className="recovery-plan">
          <strong>Plano de recuperação</strong>
          <ul>
            <li>
              <b>Finanças</b> renegocie as dívidas uma vez: o prazo dobra e a parcela mensal cai.
            </li>
            <li>
              <b>Mapa</b> feche filiais: imóvel próprio é vendido, aluguel tem multa de um mês.
            </li>
            <li>
              <b>Equipe</b> reduza o nível salarial e demita onde sobra gente.
            </li>
            <li>
              <b>Produto</b> ajuste preço e capacidade para melhorar a margem.
            </li>
          </ul>
          <small>
            Durante a recuperação, crédito novo fica bloqueado. Se o caixa continuar negativo no fim
            do prazo, a falência é decretada.
          </small>
        </div>
        <button className="primary-button" onClick={() => close("recovery")}>
          Entendi
          <ArrowRight size={16} />
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** Faixa fixa com os dias restantes da recuperação. */
export function RecoveryBanner() {
  const level = useGame((state) => state.insolvency.level);
  const days = useGame((state) => recoveryDays(state));
  if (level !== "recuperacao") return null;
  return (
    <div className="recovery-banner" role="status">
      <ShieldAlert size={18} />
      <div>
        <strong>Recuperação judicial</strong>
        <span>
          {days <= 0 ? "Último dia para voltar ao azul." : `${days} dias para voltar ao azul.`}
        </span>
      </div>
      <div className="progress-track">
        <span style={{ width: `${Math.min(100, (days / RECOVERY_DAYS) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Tela de falência: autópsia e decisão entre reorganizar a empresa ou encerrar. */
export function AutopsyDialog({ onHome }: { onHome: () => void }) {
  const bankrupt = useGame((state) => state.insolvency.level === "falencia");
  const permanent = useGame((state) => state.company?.permanentFailure ?? false);
  const reorganize = useGame((state) => state.reorganize);
  const [copied, setCopied] = useState(false);
  if (!bankrupt) return null;
  // A partida fica congelada na falência: o estado não muda enquanto esta tela está aberta.
  const state = useGame.getState();
  const company = state.company;
  const report = autopsyOf(state);
  const challengeCode = company
    ? encodeChallengeCode({ company, seed: state.seed })
    : "FUND-TECH-CA-4821";
  const valuation = company
    ? companyValuation({
        company,
        history: state.history,
        today: state.today,
        loans: state.loans,
        reputation: state.reputation,
      })
    : 0;
  const acid = councilAcidQuote({
    kind: "falencia",
    profit: -report.debt,
    valuation,
    reputation: state.reputation,
    debt: report.debt,
    days: report.days,
    seed: state.seed,
  });

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(challengeCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCard = () => {
    if (!company) return;
    downloadShareCardPng({
      kind: "falencia",
      companyName: company.name,
      symbol: company.symbol,
      accentColor: company.color,
      headline: `Falência decretada no dia ${report.days}`,
      subtitle: `${company.city} · ${company.difficulty} · ${report.negativeDays} dias no vermelho`,
      days: report.days,
      valuationLabel: cash(valuation, compactMoney),
      resultLabel: "Dívida final",
      resultValue: cash(report.debt, compactMoney),
      reputation: state.reputation,
      secondaryLabel: "Receita acumulada",
      secondaryValue: cash(report.cumulativeRevenue, compactMoney),
      highlight: `Resistiu ${report.days} dias no mercado brasileiro com ${cash(report.cumulativeRevenue, compactMoney)} faturados.`,
      mistake: report.causes[0]?.title ?? "Caixa negativo prolongado acima do prazo legal.",
      quote: acid.quote,
      quoteAuthor: `${acid.author} · ${acid.role}`,
      challengeCode,
    });
  };

  return (
    <Dialog open>
      <DialogContent
        className="cycle-dialog autopsy-dialog [&>button]:hidden"
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <span className="eyebrow">JUSTIÇA · FALÊNCIA DECRETADA</span>
        <DialogTitle>
          <CircleAlert size={22} />A empresa quebrou
        </DialogTitle>
        <DialogDescription>
          Depois de {report.negativeDays} dias de caixa negativo e {RECOVERY_DAYS} dias de
          recuperação judicial, o prazo terminou. Veja o que aconteceu.
        </DialogDescription>
        <div className="summary-stats">
          <div>
            <small>DIAS DE OPERAÇÃO</small>
            <strong>{report.days}</strong>
          </div>
          <div>
            <small>DÍVIDA</small>
            <strong className="negative">{cash(report.debt, compactMoney)}</strong>
          </div>
          <div>
            <small>RECEITA ACUMULADA</small>
            <strong>{cash(report.cumulativeRevenue, compactMoney)}</strong>
          </div>
        </div>
        <div className="autopsy-block">
          <strong>Causas prováveis</strong>
          {report.causes.map((cause) => (
            <div key={cause.title} className="autopsy-cause">
              <b>{cause.title}</b>
              <span>{cause.detail}</span>
            </div>
          ))}
        </div>
        <div className="autopsy-block">
          <strong>O que faria diferença</strong>
          <ul>
            {report.lessons.map((lesson) => (
              <li key={lesson}>{lesson}</li>
            ))}
          </ul>
        </div>
        <blockquote className="board-quote-item">
          <p>{acid.quote}</p>
          <footer>
            <strong>{acid.author}</strong> · <span>{acid.role}</span>
          </footer>
        </blockquote>
        <div className="share-card-strip">
          <div className="share-seed-meta">
            <small>DESAFIE ALGUÉM NESTA SEED</small>
            <code>{challengeCode}</code>
          </div>
          <div className="share-card-actions">
            <button type="button" className="secondary-button" onClick={handleCopyCode}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copiado" : "Copiar código"}
            </button>
            <button type="button" className="secondary-button" onClick={handleDownloadCard}>
              <Download size={14} />
              Baixar card PNG
            </button>
          </div>
        </div>
        {permanent ? (
          <>
            <p className="fineprint">
              A falência permanente encerra a partida. Você pode começar outra empresa ou carregar
              um save anterior.
            </p>
            <button className="primary-button" onClick={onHome}>
              Voltar ao início
            </button>
          </>
        ) : (
          <>
            <p className="fineprint">
              A falência não é permanente: a empresa pode ser reorganizada. As dívidas são
              perdoadas, as filiais são fechadas, a equipe fica menor e a marca sai abalada. O caixa
              volta a zero.
            </p>
            <div className="autopsy-actions">
              <button className="quiet-button" onClick={onHome}>
                Voltar ao início
              </button>
              <button className="primary-button" onClick={reorganize}>
                Reorganizar a empresa
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
