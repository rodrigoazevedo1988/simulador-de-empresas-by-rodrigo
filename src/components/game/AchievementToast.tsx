import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { achievementById, rarityMeta } from "@/engine/achievements";
import { useGame } from "@/store/game";
import { AchievementEmblem } from "./AchievementEmblem";

const DISPLAY_MS = 6500;

export function AchievementToast({ onOpenGallery }: { onOpenGallery: () => void }) {
  const queue = useGame((s) => s.achievementQueue);
  const dismiss = useGame((s) => s.dismissAchievementToast);
  const currentId = queue[0] ?? null;
  const current = currentId ? achievementById(currentId) : undefined;

  useEffect(() => {
    if (!currentId) return;
    const timer = window.setTimeout(() => {
      dismiss(currentId);
    }, DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [currentId, dismiss]);

  return (
    <div className="steam-toast-dock" aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.id}
            className={`steam-toast rarity-${current.rarity}`}
            initial={{ opacity: 0, x: 36, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 28, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            role="status"
          >
            <button
              type="button"
              className="steam-toast-body"
              onClick={() => {
                dismiss(current.id);
                onOpenGallery();
              }}
            >
              <div className="steam-toast-emblem">
                <AchievementEmblem
                  emblem={current.emblem}
                  rarity={current.rarity}
                  unlocked
                  size={50}
                  idPrefix={`toast-${current.id}`}
                />
              </div>
              <div className="steam-toast-copy">
                <span className="steam-toast-eyebrow">
                  CONQUISTA DESBLOQUEADA · {rarityMeta[current.rarity].label}
                </span>
                <strong>{current.name}</strong>
                <small>{current.description}</small>
              </div>
            </button>
            <button
              type="button"
              className="steam-toast-close"
              aria-label={`Fechar conquista ${current.name}`}
              onClick={() => dismiss(current.id)}
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
