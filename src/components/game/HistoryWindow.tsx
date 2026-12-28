import { Check, Flag, Trophy } from "lucide-react";
import { achievements } from "@/engine/achievements";
import { goalProgressOf, type GameState } from "@/store/game";
import { WindowFrame } from "./WindowFrame";

export function HistoryWindow({ state }: { state: GameState }) {
  const timeline = [...state.timeline].reverse();
  const progress = goalProgressOf(state);
  const reached = state.goalState.reached;
  const doneCount = progress
    ? progress.targets.filter((target) => reached.includes(target.id)).length
    : 0;
  return (
    <WindowFrame
      eyebrow="HISTÓRIA · LINHA DO TEMPO"
      title="A trajetória da empresa."
      description="Objetivo, marcos, crises, fases, filiais e conquistas ficam registrados aqui."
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
      <div className="history-layout">
        <section className="window-panel">
          <div className="panel-heading">
            <h3>Conquistas</h3>
            <span>
              {state.achievements.length} DE {achievements.length}
            </span>
          </div>
          <div className="achievement-grid">
            {achievements.map((achievement) => {
              const unlocked = state.achievements.includes(achievement.id);
              return (
                <div key={achievement.id} className={`achievement ${unlocked ? "unlocked" : ""}`}>
                  <Trophy size={15} />
                  <div>
                    <strong>{achievement.name}</strong>
                    <span>{achievement.description}</span>
                  </div>
                </div>
              );
            })}
          </div>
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
