import { useState } from "react";
import { Award, Check, CircleAlert, Copy, Download, Sparkles, X } from "lucide-react";
import { motion } from "framer-motion";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { compactMoney } from "@/config/realCompanies";
import { councilAcidQuote, encodeChallengeCode } from "@/engine/challenges";
import type { BoardVerdict, WeekReport, YearReview } from "@/engine/cycles";
import { companyValuation, debtFor } from "@/engine/finance";
import { phaseInfo, phases, type PhaseId } from "@/engine/phases";
import { downloadShareCardPng } from "@/lib/share-card";
import { useGame } from "@/store/game";
import { cash, percent } from "./format";

export function WeekReportDialog({ report }: { report: WeekReport | null }) {
  const close = useGame((state) => state.closeDialog);
  return (
    <Dialog
      open={report !== null}
      onOpenChange={(open) => {
        if (!open) close("week");
      }}
    >
      <DialogContent className="cycle-dialog">
        <span className="eyebrow">RELATÓRIO SEMANAL</span>
        <DialogTitle>Semana {report?.week}</DialogTitle>
        <DialogDescription>O que a empresa produziu nos últimos sete dias.</DialogDescription>
        {report && (
          <>
            <div className="summary-stats">
              <div>
                <small>RECEITA</small>
                <strong className="positive">{cash(report.revenue, compactMoney)}</strong>
              </div>
              <div>
                <small>RESULTADO</small>
                <strong className={report.result < 0 ? "negative" : "positive"}>
                  {cash(report.result, compactMoney)}
                </strong>
              </div>
            </div>
            <div className="cycle-highlights">
              {report.highlights.map((highlight) => (
                <span key={highlight}>{highlight}</span>
              ))}
            </div>
            <p className="fineprint">
              Participação na região-sede: {percent(report.share)} (
              {report.shareDelta >= 0 ? "+" : "−"}
              {Math.abs(Math.round(report.shareDelta * 100))} pontos na semana). Caixa:{" "}
              {cash(report.cash, compactMoney)}.
            </p>
          </>
        )}
        <button className="primary-button" onClick={() => close("week")}>
          Fechar relatório
        </button>
      </DialogContent>
    </Dialog>
  );
}

export function BoardMeetingDialog({ verdict }: { verdict: BoardVerdict | null }) {
  const close = useGame((state) => state.closeDialog);
  const warnings = useGame((state) => state.board.warnings);
  const difficulty = useGame((state) => state.company?.difficulty);
  return (
    <Dialog
      open={verdict !== null}
      onOpenChange={(open) => {
        if (!open) close("board");
      }}
    >
      <DialogContent className="cycle-dialog">
        <span className="eyebrow">REUNIÃO DO CONSELHO · TRIMESTRE</span>
        <DialogTitle>
          {verdict?.outcome === "aprovado"
            ? "Gestão aprovada"
            : verdict?.outcome === "cobranca"
              ? "Cobrança de resultados"
              : "Advertência formal"}
        </DialogTitle>
        <DialogDescription>{verdict?.message}</DialogDescription>
        {verdict && (
          <>
            <div className="board-members">
              {["Helena Prado", "Afonso Rocha", "Marta Teles"].map((name) => (
                <span key={name}>
                  <i>{name.slice(0, 2).toUpperCase()}</i>
                  {name}
                </span>
              ))}
            </div>
            {verdict.quotes && verdict.quotes.length > 0 && (
              <div className="board-quotes">
                {verdict.quotes.map((item) => (
                  <blockquote key={item.member} className="board-quote-item">
                    <p>{item.text}</p>
                    <footer>
                      <strong>{item.member}</strong> · <span>{item.role}</span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
            <div className="board-goals">
              {verdict.goals.map((goal) => (
                <div key={goal.id} className={goal.met ? "met" : "missed"}>
                  {goal.met ? <Check size={15} /> : <X size={15} />}
                  <span>{goal.label}</span>
                  <b>{goal.detail}</b>
                </div>
              ))}
            </div>
            {(verdict.bonus > 0 || verdict.penalty > 0) && (
              <div className="board-dialog-settlement">
                {verdict.bonus > 0 && (
                  <p className="cycle-bonus">
                    <Award size={16} />
                    Bônus automático: +{cash(verdict.bonus, compactMoney)}
                  </p>
                )}
                {verdict.penalty > 0 && (
                  <p className="cycle-penalty">
                    <CircleAlert size={16} />
                    Penalidade automática: −{cash(verdict.penalty, compactMoney)}
                  </p>
                )}
                <p className="fineprint">
                  Ajuste líquido no caixa:{" "}
                  <strong>
                    {verdict.netCashAdjustment >= 0 ? "+" : "−"}
                    {cash(Math.abs(verdict.netCashAdjustment), compactMoney)}
                  </strong>{" "}
                  · Reputação: {verdict.reputationDelta >= 0 ? "+" : "−"}
                  {Math.abs(verdict.reputationDelta)} · Moral:{" "}
                  {verdict.moraleDelta >= 0 ? "+" : "−"}
                  {Math.abs(verdict.moraleDelta)}
                </p>
              </div>
            )}
            {difficulty === "Hardcore" && (
              <p className="fineprint">
                No Hardcore, duas advertências seguidas demitem o CEO. Advertências: {warnings} de
                2.
              </p>
            )}
          </>
        )}
        <button className="primary-button" onClick={() => close("board")}>
          Encerrar reunião
        </button>
      </DialogContent>
    </Dialog>
  );
}

export function YearReviewDialog({ review }: { review: YearReview | null }) {
  const close = useGame((state) => state.closeDialog);
  const [copied, setCopied] = useState(false);
  const state = useGame.getState();
  const company = state.company;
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
  const acid = review
    ? councilAcidQuote({
        kind: "ano",
        profit: review.profit,
        valuation,
        reputation: state.reputation,
        debt: debtFor(state.loans),
        days: state.day,
        seed: state.seed,
      })
    : null;

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(challengeCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCard = () => {
    if (!review || !company || !acid) return;
    downloadShareCardPng({
      kind: "ano",
      companyName: company.name,
      symbol: company.symbol,
      accentColor: company.color,
      headline: `Ano ${review.year} encerrado · ${review.position}º no mercado`,
      subtitle: `${company.city} · ${company.difficulty} · ${review.awards[0] ?? "Operação em curso"}`,
      days: state.day,
      valuationLabel: cash(valuation, compactMoney),
      resultLabel: "Resultado anual",
      resultValue: cash(review.profit, compactMoney),
      reputation: state.reputation,
      secondaryLabel: "Receita anual",
      secondaryValue: cash(review.revenue, compactMoney),
      highlight: review.bestMonth
        ? `Melhor mês: mês ${review.bestMonth.month} (${cash(review.bestMonth.result, compactMoney)})`
        : `${review.position}º lugar na região-sede`,
      mistake: review.worstMonth
        ? `Ponto de atenção: mês ${review.worstMonth.month} (${cash(review.worstMonth.result, compactMoney)})`
        : "Manter disciplina de margem sob a Selic brasileira.",
      quote: acid.quote,
      quoteAuthor: `${acid.author} · ${acid.role}`,
      challengeCode,
    });
  };

  return (
    <Dialog
      open={review !== null}
      onOpenChange={(open) => {
        if (!open) close("year");
      }}
    >
      <DialogContent className="cycle-dialog">
        <span className="eyebrow">RETROSPECTIVA ANUAL</span>
        <DialogTitle>Ano {review?.year}</DialogTitle>
        <DialogDescription>Um ano de decisões, riscos e resultados.</DialogDescription>
        {review && (
          <>
            <div className="summary-stats">
              <div>
                <small>RECEITA</small>
                <strong className="positive">{cash(review.revenue, compactMoney)}</strong>
              </div>
              <div>
                <small>RESULTADO</small>
                <strong className={review.profit < 0 ? "negative" : "positive"}>
                  {cash(review.profit, compactMoney)}
                </strong>
              </div>
            </div>
            <div className="cycle-highlights">
              <span>
                {review.position}º no ranking da região-sede ({review.companies} empresas)
              </span>
              {review.bestMonth && (
                <span>
                  Melhor mês: {review.bestMonth.month} (
                  {cash(review.bestMonth.result, compactMoney)})
                </span>
              )}
              {review.worstMonth && review.worstMonth.month !== review.bestMonth?.month && (
                <span>
                  Pior mês: {review.worstMonth.month} (
                  {cash(review.worstMonth.result, compactMoney)})
                </span>
              )}
            </div>
            {review.awards.length > 0 && (
              <div className="year-awards">
                {review.awards.map((award) => (
                  <span key={award}>
                    <Award size={14} />
                    {award}
                  </span>
                ))}
              </div>
            )}
            {acid && (
              <blockquote className="board-quote-item">
                <p>{acid.quote}</p>
                <footer>
                  <strong>{acid.author}</strong> · <span>{acid.role}</span>
                </footer>
              </blockquote>
            )}
            <div className="share-card-strip">
              <div className="share-seed-meta">
                <small>CÓDIGO DO DESAFIO</small>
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
          </>
        )}
        <button className="primary-button" onClick={() => close("year")}>
          Começar o próximo ano
        </button>
      </DialogContent>
    </Dialog>
  );
}

export function PhaseCutsceneDialog({ phase }: { phase: PhaseId | null }) {
  const close = useGame((state) => state.closeDialog);
  const company = useGame((state) => state.company);
  const info = phase ? phaseInfo(phase) : null;
  return (
    <Dialog
      open={phase !== null}
      onOpenChange={(open) => {
        if (!open) close("phase");
      }}
    >
      <DialogContent className="cycle-dialog phase-cutscene">
        {info && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <span className="eyebrow">NOVA FASE DA EMPRESA</span>
            <DialogTitle>
              <Sparkles size={22} />A {company?.name} agora é {info.name}
            </DialogTitle>
            <DialogDescription>{info.unlocks}.</DialogDescription>
            <div className="phase-ladder">
              {phases.map((item) => (
                <span key={item.id} className={item.id === phase ? "current" : ""}>
                  {item.name}
                </span>
              ))}
            </div>
            <p className="fineprint">O escritório muda junto com a empresa.</p>
          </motion.div>
        )}
        <button className="primary-button" onClick={() => close("phase")}>
          Continuar
        </button>
      </DialogContent>
    </Dialog>
  );
}

export function DismissedDialog({ onHome }: { onHome: () => void }) {
  const dismissed = useGame((state) => state.board.dismissed);
  return (
    <Dialog open={dismissed}>
      <DialogContent className="cycle-dialog">
        <span className="eyebrow">FIM DE GESTÃO</span>
        <DialogTitle>
          <CircleAlert size={22} />O conselho demitiu você
        </DialogTitle>
        <DialogDescription>
          Duas advertências seguidas no Hardcore encerram o mandato do CEO. A empresa continua, mas
          sem você.
        </DialogDescription>
        <button className="primary-button" onClick={onHome}>
          Voltar ao início
        </button>
      </DialogContent>
    </Dialog>
  );
}
