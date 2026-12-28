import type { AchievementEmblemKind, AchievementRarity } from "@/engine/achievements";

type Palette = {
  rimStart: string;
  rimEnd: string;
  faceStart: string;
  faceEnd: string;
  glyph: string;
  glow: string;
};

const unlockedPalettes: Record<AchievementRarity, Palette> = {
  comum: {
    rimStart: "#d69f73",
    rimEnd: "#7d4f32",
    faceStart: "#2f221b",
    faceEnd: "#19120e",
    glyph: "#ecc29c",
    glow: "rgba(214, 159, 115, 0.25)",
  },
  rara: {
    rimStart: "#d9e3ef",
    rimEnd: "#6f839c",
    faceStart: "#1f2631",
    faceEnd: "#12161d",
    glyph: "#eef4fb",
    glow: "rgba(182, 204, 232, 0.28)",
  },
  epica: {
    rimStart: "#f0d28b",
    rimEnd: "#9b722c",
    faceStart: "#2c2416",
    faceEnd: "#16120b",
    glyph: "#f8df9d",
    glow: "rgba(201, 164, 92, 0.34)",
  },
  lendaria: {
    rimStart: "#e4f2ff",
    rimEnd: "#7aa7d9",
    faceStart: "#1d2738",
    faceEnd: "#0d121c",
    glyph: "#ffffff",
    glow: "rgba(147, 197, 253, 0.42)",
  },
};

const lockedPalette: Palette = {
  rimStart: "#494d57",
  rimEnd: "#2a2d34",
  faceStart: "#1a1c21",
  faceEnd: "#111216",
  glyph: "#626775",
  glow: "transparent",
};

function EmblemGlyph({ kind, color }: { kind: AchievementEmblemKind; color: string }) {
  switch (kind) {
    case "spark":
      return (
        <path d="M24 11l2.8 7.5L34 21.5l-7.2 3L24 32l-2.8-7.5-7.2-3 7.2-3L24 11z" fill={color} />
      );
    case "coin":
      return (
        <g stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="24" r="9.5" />
          <path d="M24 17.5v13M27 20.5c0-1.4-1.3-2.2-3-2.2s-3 .8-3 2.2 1.2 2 3 2.5 3 1.1 3 2.5-1.3 2.2-3 2.2-3-.8-3-2.2" />
        </g>
      );
    case "million":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 29l4.5-10 5.5 6.5 5.5-6.5L34 29" />
          <path d="M13 33h22" />
          <circle cx="24" cy="14" r="2" fill={color} stroke="none" />
        </g>
      );
    case "billion":
      return (
        <g
          fill="none"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="24,11 35,20 24,36 13,20" />
          <path d="M13 20h22M19 15l5 21 5-21" />
        </g>
      );
    case "units":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 13l9 4.8v10.4L24 33l-9-4.8V17.8L24 13z" />
          <path d="M15 17.8L24 22.5l9-4.7M24 22.5V33" />
        </g>
      );
    case "unitsElite":
      return (
        <g
          fill="none"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M24 11l10 5.5v11L24 33l-10-5.5v-11L24 11z" />
          <path d="M14 16.5L24 22l10-5.5M24 22v11" />
          <path d="M19 13.7l10 5.5" />
        </g>
      );
    case "crown":
      return (
        <path
          d="M13 30l2.2-12 5.4 5.2L24 15l3.4 8.2 5.4-5.2L35 30H13zm0 3h22"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "shield":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 12l9 3.5v7.8c0 5.6-3.7 9.7-9 11.7-5.3-2-9-6.1-9-11.7v-7.8L24 12z" />
          <path d="M20 23.5l2.7 2.8L28.5 20" />
        </g>
      );
    case "phoenix":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 33V16" />
          <path d="M24 21c-3-4.5-7.5-6-10.5-5.5 1 4.5 3.6 7.5 10.5 9.5" />
          <path d="M24 21c3-4.5 7.5-6 10.5-5.5-1 4.5-3.6 7.5-10.5 9.5" />
          <path d="M20.5 14.5L24 11l3.5 3.5" />
        </g>
      );
    case "rocket":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 12c4.5 2.6 6.5 7.2 6 13.5l-6 4-6-4c-.5-6.3 1.5-10.9 6-13.5z" />
          <circle cx="24" cy="20.5" r="2" fill={color} stroke="none" />
          <path d="M18 25l-3.5 3.5M30 25l3.5 3.5M22 31.5l2 3.5 2-3.5" />
        </g>
      );
    case "users":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="18.5" r="3.4" />
          <path d="M17.5 31c.6-3.6 3.1-5.8 6.5-5.8s5.9 2.2 6.5 5.8" />
          <circle cx="15.5" cy="20.5" r="2.2" />
          <circle cx="32.5" cy="20.5" r="2.2" />
        </g>
      );
    case "building":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="16" y="13" width="16" height="20" rx="1.5" />
          <path d="M13 33h22M20 18h2M26 18h2M20 23h2M26 23h2M22.5 33v-4.5h3V33" />
        </g>
      );
    case "map":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 17l7-2.8 8 2.8 7-2.8v16.8l-7 2.8-8-2.8-7 2.8V17z" />
          <path d="M20 14.2V31M28 17v16.8" />
        </g>
      );
    case "flame":
      return (
        <path
          d="M24.6 12c1.2 4.3-2.4 6.5-2.4 9.5 0 1.4 1 2.4 2.2 2.4 1.8 0 3.2-1.8 3.2-4.2 2.9 2.1 4.4 5 4.4 8 0 4.3-3.5 7.3-8 7.3s-8-3-8-7.4c0-4.6 3.5-8.9 8.6-15.6z"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "megaphone":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 22v5h3.5l9.5 4.5v-14L18.5 22H15z" />
          <path d="M18 27l1.5 5.5M31 21c1.8 1.5 1.8 5.5 0 7" />
        </g>
      );
    case "handshake":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 23l5-5h4l4 3.5 5-3.5 4 5-6 6.5-5-1.5-5 1.5L13 23z" />
          <path d="M20 26l4 2.5L28 26" />
        </g>
      );
    case "eye":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.5 24c2.8-5 6.8-7.5 11.5-7.5S32.7 19 35.5 24c-2.8 5-6.8 7.5-11.5 7.5S15.3 29 12.5 24z" />
          <circle cx="24" cy="24" r="3.2" fill={color} stroke="none" />
        </g>
      );
    case "scale":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 13v19M18 32h12M14 18h20" />
          <path d="M14 18l-2.5 6.5h5L14 18zM34 18l-2.5 6.5h5L34 18z" />
        </g>
      );
    case "calendar":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="14" y="15.5" width="20" height="17" rx="2" />
          <path d="M19 12.5v5M29 12.5v5M14 21h20M20.5 26.5l2.5 2.5 5-5" />
        </g>
      );
    case "medal":
      return (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="21" r="6.5" />
          <path d="M20 26.5L18.5 35l5.5-2.8 5.5 2.8-1.5-8.5" />
          <circle cx="24" cy="21" r="2" fill={color} stroke="none" />
        </g>
      );
    case "globe":
      return (
        <g
          fill="none"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="24" cy="24" r="9.5" />
          <ellipse cx="24" cy="24" rx="4.5" ry="9.5" />
          <path d="M14.8 24h18.4M16.5 19h15M16.5 29h15" />
        </g>
      );
    case "compass":
      return (
        <g
          fill="none"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="24" cy="24" r="9.5" />
          <polygon points="28.5,19.5 25.5,25.5 19.5,28.5 22.5,22.5" fill={color} stroke="none" />
        </g>
      );
  }
}

export function AchievementEmblem({
  emblem,
  rarity,
  unlocked,
  size = 48,
  idPrefix,
}: {
  emblem: AchievementEmblemKind;
  rarity: AchievementRarity;
  unlocked: boolean;
  size?: number;
  idPrefix: string;
}) {
  const palette = unlocked ? unlockedPalettes[rarity] : lockedPalette;
  const rimId = `emblem-rim-${idPrefix}`;
  const faceId = `emblem-face-${idPrefix}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`achievement-emblem-svg rarity-${rarity} ${unlocked ? "is-unlocked" : "is-locked"}`}
      style={unlocked ? { filter: `drop-shadow(0 3px 10px ${palette.glow})` } : undefined}
    >
      <defs>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.rimStart} />
          <stop offset="100%" stopColor={palette.rimEnd} />
        </linearGradient>
        <linearGradient id={faceId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.faceStart} />
          <stop offset="100%" stopColor={palette.faceEnd} />
        </linearGradient>
      </defs>

      {rarity === "lendaria" ? (
        <>
          <polygon
            points="24,2.5 41.5,11 45,27 34,43 14,43 3,27 6.5,11"
            fill={`url(#${faceId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="2.4"
          />
          <polygon
            points="24,6 38.5,13 41.2,26 32,39.5 16,39.5 6.8,26 9.5,13"
            fill="none"
            stroke={palette.rimStart}
            strokeOpacity={unlocked ? 0.35 : 0.16}
            strokeWidth="1"
          />
        </>
      ) : rarity === "epica" ? (
        <>
          <polygon
            points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
            fill={`url(#${faceId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="2.4"
          />
          <polygon
            points="24,6.8 38.5,15.2 38.5,32.8 24,41.2 9.5,32.8 9.5,15.2"
            fill="none"
            stroke={palette.rimStart}
            strokeOpacity={unlocked ? 0.32 : 0.14}
            strokeWidth="1"
          />
        </>
      ) : rarity === "rara" ? (
        <>
          <path
            d="M24 3.5L40.5 10v13.8c0 10.2-6.8 17.5-16.5 21.2C14.3 41.3 7.5 34 7.5 23.8V10L24 3.5z"
            fill={`url(#${faceId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="2.3"
          />
          <path
            d="M24 7.2L37 12.3v11.3c0 8.2-5.4 14.2-13 17.3-7.6-3.1-13-9.1-13-17.3V12.3L24 7.2z"
            fill="none"
            stroke={palette.rimStart}
            strokeOpacity={unlocked ? 0.28 : 0.14}
            strokeWidth="1"
          />
        </>
      ) : (
        <>
          <circle
            cx="24"
            cy="24"
            r="20"
            fill={`url(#${faceId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="2.2"
          />
          <circle
            cx="24"
            cy="24"
            r="16.5"
            fill="none"
            stroke={palette.rimStart}
            strokeOpacity={unlocked ? 0.26 : 0.12}
            strokeWidth="1"
          />
        </>
      )}

      <EmblemGlyph kind={emblem} color={palette.glyph} />
    </svg>
  );
}
