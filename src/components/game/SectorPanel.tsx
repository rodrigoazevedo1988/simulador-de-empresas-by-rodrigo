import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  OctagonAlert,
  TrendingDown,
  User,
  Users,
} from "lucide-react";
import { money } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { areaById, roleLabels, type AreaId } from "@/config/team";
import { vacationDaysLeft, type Person, type SectorMetrics } from "@/engine/people";

type Props = {
  area: AreaId;
  day?: number;
  metrics: SectorMetrics;
  people: Person[];
  isRealCompany: boolean;
  isTower: boolean;
  onSelectPerson: (personId: number) => void;
  onOpenTeam: () => void;
  onBack: () => void;
};

export function SectorPanel({
  area,
  day = 1,
  metrics,
  people,
  isRealCompany,
  isTower,
  onSelectPerson,
  onOpenTeam,
  onBack,
}: Props) {
  const info = areaById(area);
  const sorted = [...people].sort((a, b) => {
    if (a.role === "lider" && b.role !== "lider") return -1;
    if (b.role === "lider" && a.role !== "lider") return 1;
    return a.morale - b.morale || a.id - b.id;
  });

  const statusLabel =
    metrics.status === "crise"
      ? "Em crise"
      : metrics.status === "sobrecarregado"
        ? "Sobrecarregado"
        : "Normal";

  return (
    <aside
      className="sector-panel"
      aria-label={`Painel do setor ${info.name}`}
      data-testid="sector-panel"
    >
      <div className="sector-panel-head">
        <div>
          <span className="eyebrow">
            {isTower ? `${info.floor}º ANDAR · SETOR` : "SETOR DA OPERAÇÃO"}
          </span>
          <h3>{info.name}</h3>
          <p>{info.subtitle}</p>
        </div>
        <button
          type="button"
          className="quiet-button sector-back-btn"
          onClick={onBack}
          aria-label="Voltar para visão geral"
        >
          <ArrowLeft size={14} />
          Voltar
        </button>
      </div>

      <div className={`sector-status-banner sector-status-${metrics.status}`}>
        {metrics.status === "crise" ? (
          <OctagonAlert size={16} />
        ) : metrics.status === "sobrecarregado" ? (
          <AlertTriangle size={16} />
        ) : (
          <CheckCircle2 size={16} />
        )}
        <div>
          <strong>Estado: {statusLabel}</strong>
          <span>{metrics.statusReason}</span>
        </div>
      </div>

      <div className="sector-metrics-grid">
        <div>
          <small>PESSOAS</small>
          <strong>{metrics.headcount.toLocaleString("pt-BR")}</strong>
          <span>
            {isRealCompany
              ? `1 gestor + ${Math.max(0, metrics.headcount - 1).toLocaleString("pt-BR")} na área`
              : metrics.aggregatedCount > 0
                ? `${metrics.individualCount} fichas · +${metrics.aggregatedCount} agreg.`
                : `${metrics.individualCount} ${metrics.individualCount === 1 ? "ficha ativa" : "fichas ativas"}`}
          </span>
        </div>
        <div>
          <small>MORAL MÉDIA</small>
          <strong
            className={
              metrics.avgMorale < 40 ? "negative" : metrics.avgMorale >= 70 ? "positive" : ""
            }
          >
            {metrics.avgMorale}/100
          </strong>
          <span>{metrics.avgMorale < 40 ? "Risco de saída" : "Estável"}</span>
        </div>
        <div>
          <small>PRODUTIVIDADE</small>
          <strong>{metrics.productivity}%</strong>
          <span>{metrics.hasLeaderBonus ? "Líder +5% no efeito" : "Sem líder promovido"}</span>
        </div>
        <div>
          <small>FOLHA MENSAL</small>
          <strong>
            {isRealCompany ? compactMoney(metrics.monthlyPayroll) : money(metrics.monthlyPayroll)}
          </strong>
          <span>{info.shortName}</span>
        </div>
      </div>

      <div className="sector-effect-row">
        <span>{metrics.effectLabel}</span>
        <strong className={metrics.status !== "normal" ? "negative" : "positive"}>
          {metrics.effectValue}
        </strong>
      </div>

      <div className="sector-people-section">
        <div className="sector-section-head">
          <span>{isRealCompany ? "GESTÃO DO ANDAR" : "PESSOAS NO SETOR"}</span>
          <small>{sorted.length} clicáveis</small>
        </div>
        {sorted.length === 0 ? (
          <p className="sector-empty">Nenhuma pessoa alocada neste setor.</p>
        ) : (
          <div className="sector-people-list">
            {sorted.slice(0, 10).map((person) => {
              const vacDays = vacationDaysLeft(person, day);
              return (
                <button
                  key={person.id}
                  type="button"
                  className="sector-person-row"
                  onClick={() => onSelectPerson(person.id)}
                >
                  <span className="sector-person-icon">
                    {person.role === "lider" ? <Crown size={13} /> : <User size={13} />}
                  </span>
                  <div className="sector-person-meta">
                    <strong>{person.name}</strong>
                    <small>
                      {person.isManager ? "Gestor do setor" : roleLabels[person.role]}
                      {vacDays > 0 ? ` · Em férias (${vacDays}d)` : ""}
                    </small>
                  </div>
                  <span
                    className={`sector-person-morale ${
                      person.morale < 40 ? "negative" : person.morale >= 70 ? "positive" : ""
                    }`}
                  >
                    {Math.round(person.morale)}
                  </span>
                </button>
              );
            })}
            {sorted.length > 10 && (
              <small className="sector-more-note">
                +{sorted.length - 10} pessoas na janela Equipe
              </small>
            )}
          </div>
        )}
      </div>

      <div className="sector-departures">
        <div className="sector-section-head">
          <span>SAÍDAS RECENTES</span>
          <TrendingDown size={13} />
        </div>
        {metrics.recentDepartures.length === 0 ? (
          <p className="sector-empty">Nenhuma saída registrada neste setor.</p>
        ) : (
          <ul>
            {metrics.recentDepartures.map((dep) => (
              <li key={dep.id}>
                <span>{dep.name}</span>
                <small>
                  Dia {dep.day} · {dep.kind === "pedido" ? "Pedido de demissão" : "Demissão"}
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="sector-panel-actions">
        <button type="button" className="secondary-button full-button" onClick={onOpenTeam}>
          <Users size={14} />
          Abrir janela Equipe
        </button>
      </div>
    </aside>
  );
}
