import { Trophy } from "lucide-react";
import { achievements } from "@/engine/achievements";
import type { GameState } from "@/store/game";
import { WindowFrame } from "./WindowFrame";

export function HistoryWindow({ state }: { state: GameState }) {
  const timeline = [...state.timeline].reverse();
  return (
    <WindowFrame
      eyebrow="HISTÓRIA · LINHA DO TEMPO"
      title="A trajetória da empresa."
      description="Marcos, crises, fases, filiais e conquistas ficam registrados aqui."
    >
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
