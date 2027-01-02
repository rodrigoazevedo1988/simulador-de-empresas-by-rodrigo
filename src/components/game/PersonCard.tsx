import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Clock,
  Crown,
  DollarSign,
  Heart,
  MessageSquare,
  TrendingUp,
  UserMinus,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { money } from "@/config/game";
import {
  areaById,
  areas,
  INDIVIDUAL_WAGE_STEP,
  LEADER_AREA_BONUS,
  LEADER_SALARY_MULTIPLIER,
  MAX_TALKS_PER_DAY,
  reasonDetails,
  roleLabels,
  SEVERANCE_MONTHS,
  TALK_MORALE_BOOST,
  traitDetails,
  TRANSFER_PENALTY_DAYS,
  WAGE_MAX,
  WAGE_MIN,
  type AreaId,
} from "@/config/team";
import {
  areaLeader,
  canTalkToPerson,
  computePersonProductivity,
  personEffectiveWage,
  personSalary,
  vacationDaysLeft,
} from "@/engine/people";
import { isOver, useGame } from "@/store/game";

type PendingAction =
  | { kind: "talk" }
  | { kind: "salary"; delta: 1 | -1 }
  | { kind: "promote" }
  | { kind: "transfer"; targetArea: AreaId }
  | { kind: "dismiss" }
  | null;

type Props = {
  personId: number | null;
  onClose: () => void;
};

export function PersonCard({ personId, onClose }: Props) {
  const state = useGame();
  const [pending, setPending] = useState<PendingAction>(null);
  const [transferTarget, setTransferTarget] = useState<AreaId>("comercial");

  const person =
    personId !== null ? (state.team.people.find((p) => p.id === personId) ?? null) : null;
  const company = state.company;

  const personArea = person?.area ?? null;

  useEffect(() => {
    setPending(null);
    if (personArea) {
      const other = areas.find((a) => a.id !== personArea)?.id ?? "dev";
      setTransferTarget(other);
    }
  }, [personId, personArea]);

  if (!person || !company) return null;

  const area = areaById(person.area);
  const roleLabel = person.isManager ? "Gestor do setor" : roleLabels[person.role];
  const tenure = Math.max(1, state.day - person.hiredDay + 1);
  const salary = personSalary(company, state.team, person, state.macro.index);
  const wageRatio = personEffectiveWage(state.team, person);
  const wagePct = Math.round(wageRatio * 100);
  const productivity = Math.round(computePersonProductivity(person, state.day) * 100);
  const adaptingDays =
    person.transferredUntilDay !== null && person.transferredUntilDay >= state.day
      ? person.transferredUntilDay - state.day + 1
      : 0;
  const vacDays = vacationDaysLeft(person, state.day);
  const talkStatus = canTalkToPerson(state.team, person, state.day);
  const existingLeader = areaLeader(state.team, person.area);
  const blocked = state.summary || isOver(state);

  const canRaise = wageRatio < WAGE_MAX - 0.001;
  const canLower = wageRatio > WAGE_MIN + 0.001;
  const canPromote = !person.isManager && person.role !== "lider" && !existingLeader;
  const canTransfer =
    !person.isManager && state.team.unit === 1 && state.team.headcount[person.area] >= 1;
  const canDismiss =
    !person.isManager && state.team.unit === 1 && state.team.headcount[person.area] >= 1;

  const salaryPreview = (delta: 1 | -1) => {
    const nextRatio = Math.min(
      WAGE_MAX,
      Math.max(WAGE_MIN, Math.round((wageRatio + delta * INDIVIDUAL_WAGE_STEP) * 10) / 10),
    );
    const nextSalary = personSalary(
      company,
      state.team,
      { ...person, wageLevel: nextRatio },
      state.macro.index,
    );
    return { nextPct: Math.round(nextRatio * 100), nextSalary, diff: nextSalary - salary };
  };

  const promoteSalary = personSalary(
    company,
    state.team,
    { ...person, role: "lider" },
    state.macro.index,
  );
  const severanceCost = Math.round(salary * SEVERANCE_MONTHS);

  const confirmAction = () => {
    if (!pending) return;
    if (pending.kind === "talk") state.talkPerson(person.id);
    if (pending.kind === "salary") state.adjustPersonSalary(person.id, pending.delta);
    if (pending.kind === "promote") state.promoteLeader(person.id);
    if (pending.kind === "transfer") state.transferPerson(person.id, pending.targetArea);
    if (pending.kind === "dismiss") {
      state.dismissPerson(person.id);
      setPending(null);
      onClose();
      return;
    }
    setPending(null);
  };

  return (
    <Dialog
      open={personId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="person-card-dialog" data-testid="person-card">
        <div className="person-card-header">
          <div>
            <span className="eyebrow">
              {area.name.toUpperCase()} · {roleLabel.toUpperCase()}
            </span>
            <DialogTitle className="person-card-name">
              {person.name}
              {person.role === "lider" && <Crown size={17} className="person-crown" />}
            </DialogTitle>
            <DialogDescription>
              Na empresa desde o dia {person.hiredDay} ({tenure} {tenure === 1 ? "dia" : "dias"} de
              casa).
            </DialogDescription>
          </div>
          <span
            className={`person-morale-pill ${
              person.morale < 40 ? "negative" : person.morale >= 70 ? "positive" : ""
            }`}
          >
            <Heart size={13} />
            {Math.round(person.morale)}/100
          </span>
        </div>

        <div className="person-metrics-grid">
          <div>
            <small>PRODUTIVIDADE</small>
            <strong>{productivity}%</strong>
            <span>
              {vacDays > 0
                ? `Em férias (${vacDays}d)`
                : adaptingDays > 0
                  ? `Adaptação (${adaptingDays}d)`
                  : "Ritmo regular"}
            </span>
          </div>
          <div>
            <small>SALÁRIO MENSAL</small>
            <strong>{money(salary)}</strong>
            <span>
              {wagePct}% da referência{person.role === "lider" ? " · +30% liderança" : ""}
            </span>
          </div>
          <div>
            <small>CONVERSAS HOJE</small>
            <strong>
              {talkStatus.talksRemaining}/{MAX_TALKS_PER_DAY}
            </strong>
            <span>
              {talkStatus.cooldownLeft > 0
                ? `Disponível em ${talkStatus.cooldownLeft}d`
                : "Disponível agora"}
            </span>
          </div>
        </div>

        {person.trait && (
          <div className="person-trait-box">
            <span className="eyebrow">TRAÇO INDIVIDUAL</span>
            <strong>{traitDetails[person.trait].label}</strong>
            <p>{traitDetails[person.trait].summary}</p>
            <div className="person-trait-notes">
              <span className="positive">+ {traitDetails[person.trait].upside}</span>
              <span className="negative">− {traitDetails[person.trait].downside}</span>
            </div>
          </div>
        )}

        {vacDays > 0 && (
          <div className="person-concern-box">
            <strong>
              Em férias remuneradas ({vacDays} {vacDays === 1 ? "dia restante" : "dias restantes"})
            </strong>
            <p>
              {person.name} está descansando e não compõe a entrega do setor até o dia{" "}
              {person.vacationUntilDay ?? state.day}. Retorna ao expediente no dia{" "}
              {(person.vacationUntilDay ?? state.day) + 1}.
            </p>
            <small>Recuperação ativa de moral (+1,8 ponto por dia durante o descanso).</small>
          </div>
        )}

        {person.concern && (
          <div className="person-concern-box">
            <strong>Foco identificado na conversa: {reasonDetails[person.concern].label}</strong>
            <p>{reasonDetails[person.concern].summary}</p>
            <small>{reasonDetails[person.concern].tip}</small>
          </div>
        )}

        <div className="person-actions-section">
          <h4>Ações individuais de RH</h4>

          <div className="person-action-grid">
            {/* 1. Conversar */}
            <button
              type="button"
              className="secondary-button person-action-btn"
              disabled={blocked || !talkStatus.ok}
              onClick={() => setPending({ kind: "talk" })}
            >
              <MessageSquare size={15} />
              <div>
                <strong>Conversar</strong>
                <small>
                  {talkStatus.ok
                    ? `+${TALK_MORALE_BOOST} moral · revela preocupação`
                    : talkStatus.reason}
                </small>
              </div>
            </button>

            {/* 2. Ajustar salário */}
            <div className="person-salary-group">
              <button
                type="button"
                className="secondary-button person-action-btn"
                disabled={blocked || !canLower}
                onClick={() => setPending({ kind: "salary", delta: -1 })}
              >
                <DollarSign size={15} />
                <div>
                  <strong>Reduzir salário (−10%)</strong>
                  <small>Piso individual: 80%</small>
                </div>
              </button>
              <button
                type="button"
                className="secondary-button person-action-btn"
                disabled={blocked || !canRaise}
                onClick={() => setPending({ kind: "salary", delta: 1 })}
              >
                <TrendingUp size={15} />
                <div>
                  <strong>Aumentar salário (+10%)</strong>
                  <small>Teto individual: 130%</small>
                </div>
              </button>
            </div>

            {/* 3. Promover a líder */}
            <button
              type="button"
              className="secondary-button person-action-btn"
              disabled={blocked || !canPromote}
              onClick={() => setPending({ kind: "promote" })}
            >
              <Crown size={15} />
              <div>
                <strong>Promover a líder de {area.name}</strong>
                <small>
                  {person.role === "lider"
                    ? "Já ocupa a liderança do setor"
                    : existingLeader
                      ? `${existingLeader.name} já lidera este setor`
                      : `+${Math.round(LEADER_AREA_BONUS * 100)}% no efeito da área · +${Math.round((LEADER_SALARY_MULTIPLIER - 1) * 100)}% salário`}
                </small>
              </div>
            </button>

            {/* 4. Transferir de área */}
            <div className="person-transfer-row">
              <label className="sr-only" htmlFor="transfer-area-select">
                Setor de destino
              </label>
              <select
                id="transfer-area-select"
                className="person-select"
                value={transferTarget}
                disabled={blocked || !canTransfer}
                onChange={(e) => setTransferTarget(e.target.value as AreaId)}
              >
                {areas
                  .filter((a) => a.id !== person.area)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      Transferir para {a.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="secondary-button"
                disabled={blocked || !canTransfer}
                onClick={() => setPending({ kind: "transfer", targetArea: transferTarget })}
              >
                <ArrowLeftRight size={14} />
                Transferir
              </button>
            </div>

            {/* 5. Demitir */}
            <button
              type="button"
              className="secondary-button person-action-btn person-danger-btn"
              disabled={blocked || !canDismiss}
              onClick={() => setPending({ kind: "dismiss" })}
            >
              <UserMinus size={15} />
              <div>
                <strong>Demitir {person.name}</strong>
                <small>
                  {person.isManager
                    ? "Use a redução agregada da área na janela Equipe"
                    : `Rescisão de ${money(severanceCost)} (1 salário mensal)`}
                </small>
              </div>
            </button>
          </div>
        </div>

        {/* Prévia de custo e efeito antes de confirmar */}
        {pending && (
          <div className="person-confirm-box" role="region" aria-label="Prévia da decisão">
            <div className="person-confirm-head">
              <Clock size={14} />
              <strong>Prévia de custo e efeito</strong>
            </div>

            {pending.kind === "talk" && (
              <p>
                Custo: <b>R$ 0</b> · Efeito: moral individual{" "}
                <b className="positive">+{TALK_MORALE_BOOST}</b>, revela a principal preocupação de{" "}
                {person.name} e aplica intervalo de 30 dias para nova conversa.
              </p>
            )}

            {pending.kind === "salary" &&
              (() => {
                const info = salaryPreview(pending.delta);
                return (
                  <p>
                    Novo salário: <b>{money(info.nextSalary)}/mês</b> ({info.nextPct}% da
                    referência,{" "}
                    <b className={info.diff > 0 ? "negative" : "positive"}>
                      {info.diff > 0 ? `+${money(info.diff)}` : `−${money(Math.abs(info.diff))}`}
                      /mês
                    </b>
                    ) · Moral individual:{" "}
                    <b className={pending.delta > 0 ? "positive" : "negative"}>
                      {pending.delta > 0 ? "+4" : "−5"}
                    </b>
                    .
                  </p>
                );
              })()}

            {pending.kind === "promote" && (
              <p>
                {person.name} assume a liderança de <b>{area.name}</b>: efeito do setor{" "}
                <b className="positive">+5%</b>, moral individual <b className="positive">+10</b> e
                salário sobe para <b>{money(promoteSalary)}/mês</b> (
                <b className="negative">+{money(promoteSalary - salary)}/mês</b>).
              </p>
            )}

            {pending.kind === "transfer" && (
              <p>
                Custo imediato: <b>R$ 0</b> · Move 1 posto de <b>{area.name}</b> para{" "}
                <b>{areaById(pending.targetArea).name}</b>. Produtividade cai <b>25%</b> por{" "}
                <b>{TRANSFER_PENALTY_DAYS} dias</b> durante a adaptação (moral −3).
              </p>
            )}

            {pending.kind === "dismiss" && (
              <p>
                Custo imediato de rescisão: <b className="negative">−{money(severanceCost)}</b> ·
                Reduz a folha em <b className="positive">{money(salary)}/mês</b>, remove 1 posto de{" "}
                <b>{area.name}</b> e reduz a moral geral em <b className="negative">−4</b>.
              </p>
            )}

            <div className="person-confirm-actions">
              <button type="button" className="quiet-button" onClick={() => setPending(null)}>
                Cancelar
              </button>
              <button type="button" className="primary-button" onClick={confirmAction}>
                Confirmar decisão
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
