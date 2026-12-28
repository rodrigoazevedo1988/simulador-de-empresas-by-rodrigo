import { useMemo, useState } from "react";
import { Check, Flag, Lock } from "lucide-react";
import {
  achievements,
  categoryMeta,
  rarityMeta,
  type AchievementRarity,
} from "@/engine/achievements";
import { achievementContext, goalProgressOf, type GameState } from "@/store/game";
import { AchievementEmblem } from "./AchievementEmblem";
import { WindowFrame } from "./WindowFrame";

type FilterId = "todas" | "desbloqueadas" | "andamento" | AchievementRarity;

const filters: Array<{ id: FilterId; label: string }> = [
  { id: "todas", label: "Todas" },
  { id: "desbloqueadas", label: "Desbloqueadas" },
  { id: "andamento", label: "Em progresso" },
  { id: "comum", label: "Bronze" },
  { id: "rara", label: "Prata" },
  { id: "epica", label: "Ouro" },
  { id: "lendaria", label: "Platina" },
];

export function HistoryWindow({ state }: { state: GameState }) {
  const [filter, setFilter] = useState<FilterId>("todas");
  const timeline = [...state.timeline].reverse();
  const progress = goalProgressOf(state);
  const reached = state.goalState.reached;
  const doneCount = progress
    ? progress.targets.filter((target) => reached.includes(target.id)).length
    : 0;

  const ctx = useMemo(() => achievementContext(state), [state]);
  const unlockedSet = useMemo(() => new Set(state.achievements), [state.achievements]);
  const completionPct = Math.round((state.achievements.length / achievements.length) * 100);

  const raritySummary = useMemo(() => {
    const order: AchievementRarity[] = ["comum", "rara", "epica", "lendaria"];
    return order.map((rarity) => {
      const group = achievements.filter((item) => item.rarity === rarity);
      const count = group.filter((item) => unlockedSet.has(item.id)).length;
      return { rarity, count, total: group.length, meta: rarityMeta[rarity] };
    });
  }, [unlockedSet]);

  const visibleAchievements = useMemo(() => {
    const filtered = achievements.filter((item) => {
      const isUnlocked = unlockedSet.has(item.id);
      if (filter === "desbloqueadas") return isUnlocked;
      if (filter === "andamento") return !isUnlocked;
      if (filter === "comum" || filter === "rara" || filter === "epica" || filter === "lendaria") {
        return item.rarity === filter;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const aUnlocked = unlockedSet.has(a.id) ? 1 : 0;
      const bUnlocked = unlockedSet.has(b.id) ? 1 : 0;
      if (aUnlocked !== bUnlocked) return bUnlocked - aUnlocked;
      const aRatio = a.progress(ctx).ratio;
      const bRatio = b.progress(ctx).ratio;
      if (aUnlocked === 0 && Math.abs(bRatio - aRatio) > 0.01) return bRatio - aRatio;
      return rarityMeta[b.rarity].order - rarityMeta[a.rarity].order;
    });
  }, [filter, unlockedSet, ctx]);

  const totalUnitsFormatted = new Intl.NumberFormat("pt-BR").format(
    Math.floor(state.cumulativeUnits + state.today.sales),
  );

  return (
    <WindowFrame
      eyebrow="HISTÓRIA · GALERIA DE CONQUISTAS"
      title="A trajetória da empresa."
      description="Objetivo, galeria de emblemas por raridade, progresso acumulado e linha do tempo executiva."
    >
      {progress && (
        <section className="window-panel goal-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <Flag size={15} />
                Objetivo: {progress.title}
              </h3>
              <p>{progress.description} O jogo não termina: as metas dão direção.</p>
            </div>
            <span className={progress.reached ? "positive" : ""}>
              {progress.reached ? "CONCLUÍDO" : `${doneCount} DE ${progress.targets.length} METAS`}
            </span>
          </div>
          <div className="goal-targets">
            {progress.targets.map((target) => {
              const done = reached.includes(target.id);
              return (
                <div key={target.id} className={`goal-target ${done ? "done" : ""}`}>
                  <div className="goal-target-head">
                    <span className="goal-check">{done && <Check size={12} />}</span>
                    <strong>{target.label}</strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${done ? 100 : Math.round(target.progress * 100)}%` }} />
                  </div>
                  <small>{target.detail}</small>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="history-layout history-layout-steam">
        <section className="window-panel steam-gallery-panel">
          <div className="panel-heading">
            <div>
              <h3>Galeria de Conquistas</h3>
              <p className="steam-subcopy">
                {totalUnitsFormatted} unidades vendidas acumuladas · Emblemas colecionáveis
              </p>
            </div>
            <span className="steam-completion-counter">
              {state.achievements.length} DE {achievements.length} ({completionPct}%)
            </span>
          </div>

          <div className="steam-summary-bar">
            <div className="progress-track steam-master-progress">
              <span style={{ width: `${completionPct}%` }} />
            </div>
            <div className="steam-rarity-strip">
              {raritySummary.map((entry) => (
                <div key={entry.rarity} className={`steam-rarity-stat rarity-${entry.rarity}`}>
                  <span className="steam-rarity-dot" />
                  <small>{entry.meta.badgeTitle}</small>
                  <strong>
                    {entry.count}/{entry.total}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="steam-filter-row" role="tablist" aria-label="Filtrar conquistas">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                className={`steam-filter-btn ${filter === item.id ? "active" : ""}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="steam-emblem-grid">
            {visibleAchievements.map((achievement) => {
              const unlocked = unlockedSet.has(achievement.id);
              const prog = achievement.progress(ctx);
              const unlockedDay = state.achievementDays[achievement.id];
              const meta = rarityMeta[achievement.rarity];
              return (
                <article
                  key={achievement.id}
                  className={`steam-card rarity-${achievement.rarity} ${unlocked ? "unlocked" : "locked"}`}
                >
                  <div className="steam-card-emblem">
                    <AchievementEmblem
                      emblem={achievement.emblem}
                      rarity={achievement.rarity}
                      unlocked={unlocked}
                      size={52}
                      idPrefix={`gallery-${achievement.id}`}
                    />
                  </div>
                  <div className="steam-card-content">
                    <div className="steam-card-head">
                      <strong>{achievement.name}</strong>
                      <span className={`steam-rarity-tag rarity-${achievement.rarity}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="steam-card-desc">{achievement.description}</p>
                    <div className="steam-card-meta">
                      <span>{categoryMeta[achievement.category]}</span>
                      <span>
                        {unlocked ? (
                          unlockedDay ? (
                            `Desbloqueada · Dia ${unlockedDay}`
                          ) : (
                            "Desbloqueada"
                          )
                        ) : (
                          <>
                            <Lock size={10} /> {prog.label}
                          </>
                        )}
                      </span>
                    </div>
                    <div className="progress-track steam-card-progress">
                      <span
                        style={{ width: `${unlocked ? 100 : Math.round(prog.ratio * 100)}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {visibleAchievements.length === 0 && (
            <p className="empty-copy">Nenhuma conquista encontrada neste filtro ainda.</p>
          )}
        </section>

        <section className="window-panel">
          <div className="panel-heading">
            <h3>Linha do tempo</h3>
            <span>{timeline.length} REGISTROS</span>
          </div>
          <div className="timeline">
            {timeline.map((entry) => (
              <div key={entry.id} className={`timeline-item timeline-${entry.kind}`}>
                <small>Dia {entry.day}</small>
                <strong>{entry.title}</strong>
                <span>{entry.detail}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </WindowFrame>
  );
}
