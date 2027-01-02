import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { ArrowLeft, Building2, Minus, Plus, RotateCcw, Sparkles } from "lucide-react";
import { areaById, areaIds, areas, MAX_FIGURES_PER_SECTOR, type AreaId } from "@/config/team";
import {
  isPersonOnVacation,
  type Person,
  type SectorMetrics,
  type TeamState,
} from "@/engine/people";
import type { OfficeMoment } from "@/store/game";
import { windowLightingFor, type WindowLighting } from "./lighting";
import {
  AREA_SHIRT_TONE,
  BottleneckClutter,
  DedicatedSectorFloor,
  IsoDesk,
  PersonFigure,
  SectorStatusBadge,
  STATUS_COLORS,
  type HoverInfo,
} from "./SectorFloor";

type Props = {
  sector?: string;
  name?: string;
  color?: string;
  paused?: boolean;
  interactive?: boolean;
  phase?: "garagem" | "startup" | "pme" | "grande";
  onDesk?: (() => void) | undefined;
  people?: number;
  morale?: number;
  atmosphere?: "calmo" | "alerta" | "crise";
  campaign?: string | null;
  day?: number;
  minute?: number;
  team?: TeamState | undefined;
  sectorMetrics?: Record<AreaId, SectorMetrics> | undefined;
  isRealCompany?: boolean;
  selectedArea?: AreaId | null;
  selectedPersonId?: number | null;
  achievementsCount?: number;
  hasBottleneck?: boolean;
  moments?: OfficeMoment[];
  onSelectArea?: ((area: AreaId | null) => void) | undefined;
  onSelectPerson?: ((personId: number) => void) | undefined;
  onResolveMoment?: ((momentId: number) => void) | undefined;
};

/** Estante de troféus e placas de conquistas na parede do escritório. */
const TrophyShelf = memo(function TrophyShelf({ count }: { count: number }) {
  if (count <= 0) return null;
  const visible = Math.min(6, Math.max(1, Math.ceil(count / 3)));
  return (
    <g transform="matrix(1 .5 0 1 516 122)" pointerEvents="none">
      <rect
        x="0"
        y="28"
        width="102"
        height="6"
        rx="1.5"
        fill="var(--scene-wood-side)"
        stroke="var(--scene-edge)"
      />
      {Array.from({ length: visible }).map((_, i) => (
        <g key={i} transform={`translate(${12 + i * 16} 26)`}>
          {i % 2 === 0 ? (
            <>
              <path d="M-4 0h8l-1-3h-6Z" fill="#7a6235" />
              <path d="M-5-13h10l-2 9h-6Z" fill="#c9a45c" stroke="#181715" strokeWidth="0.7" />
              <circle cx="0" cy="-9" r="1.4" fill="#f5e2b5" />
            </>
          ) : (
            <rect
              x="-5"
              y="-14"
              width="10"
              height="13"
              rx="1.2"
              fill="#26231e"
              stroke="#c9a45c"
              strokeWidth="1.2"
            />
          )}
        </g>
      ))}
    </g>
  );
});

const Plant = memo(function Plant({
  x,
  y,
  small = false,
}: {
  x: number;
  y: number;
  small?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${small ? 0.7 : 1})`}>
      <ellipse cy="8" rx="19" ry="9" fill="var(--scene-shadow)" opacity=".3" />
      <path d="M-14-12-10 10Q0 20 10 10L14-12Z" fill="var(--scene-pot)" />
      <ellipse cy="-12" rx="14" ry="7" fill="var(--scene-pot-top)" />
      <path d="M0-12v-46" stroke="var(--scene-leaf-dark)" strokeWidth="3" />
      <path
        d="M0-32Q-35-56-23-68Q4-65 0-32M0-23Q30-59 27-66Q3-64 0-23M0-37Q-10-84 4-85Q17-64 0-37M0-16Q-34-30-32-46Q-9-44 0-16M0-22Q36-29 34-43Q11-45 0-22"
        fill="var(--scene-leaf)"
      />
    </g>
  );
});

const ShelfArt = memo(function ShelfArt({ sector }: { sector: string }) {
  if (sector === "tech")
    return (
      <>
        <path d="M-36-24-7-10v23l-29-14ZM18 3 50-13V9L18 25Z" fill="var(--scene-metal)" />
        <path
          d="M-31-17-14-9M-31-10-14-2M25 7l18-9"
          stroke="var(--scene-screen-line)"
          strokeWidth="2"
          className="server-light"
        />
      </>
    );
  if (sector === "food")
    return (
      <>
        <ellipse cx="-18" cy="-9" rx="17" ry="8" fill="var(--scene-pot-top)" />
        <path d="M-35-9v12q17 19 34 0V-9" fill="var(--scene-metal)" />
        <path
          d="M29 11q-13-14 0-22"
          fill="none"
          stroke="var(--scene-text)"
          className="server-light"
        />
      </>
    );
  if (sector === "retail")
    return (
      <>
        <path d="M-36-25-8-11v25L-35 0Z" fill="var(--scene-metal)" />
        <path d="M19 3 46-10v23L19 27Z" fill="var(--scene-metal)" />
        <path d="M-32-20-23-15v9l-9-5ZM-20-14-11-9v9l-9-5Z" fill="var(--brand-color)" />
        <path d="M23 6l9-4v9l-9 4ZM34 1l9-4v9l-9 4Z" fill="var(--scene-box)" />
        <path d="M-31 18-6 31v17l-25-13Z" fill="var(--scene-box)" />
      </>
    );
  return (
    <>
      <path d="M-36-24-8-10v26l-28-14Z" fill="var(--scene-metal)" />
      <path d="M18 2 48-13v24L18 26Z" fill="var(--scene-chair)" />
      <circle cx="-21" cy="4" r="7" fill="var(--brand-color)" className="server-light" />
      <path d="M26 6l16-8M26 13l16-8" stroke="var(--scene-edge)" strokeWidth="3" />
      <path d="M-30 20-6 32v15l-24-12Z" fill="var(--scene-metal)" />
    </>
  );
});

const SectorProp = memo(function SectorProp({ sector }: { sector: string }) {
  if (sector === "retail")
    return (
      <g transform="translate(368 472)">
        <ellipse cy="2" rx="36" ry="14" fill="var(--scene-shadow)" opacity=".35" />
        <path d="M-24-68 0-56V0L-24-12Z" fill="var(--scene-shelf)" />
        <path d="M0-56 20-66V-10L0 0Z" fill="var(--scene-wood-side)" />
        <path d="M-24-68 0-56 20-66-4-78Z" fill="var(--scene-wood)" />
        <path d="M-24-46 0-34M-24-25 0-13" stroke="var(--scene-edge)" strokeWidth="2" />
        <path d="M-21-44.5-13-40.5v-11l-8-4Z" fill="var(--brand-color)" />
        <path d="M-10-39-3-35.5v-11l-7-3.5Z" fill="var(--scene-box)" />
        <path d="M-21-23.5-12-19v-10l-9-4.5Z" fill="var(--scene-paper)" />
        <path d="M-9-17.5-3-14.5v-10l-6-3Z" fill="var(--brand-color)" />
      </g>
    );
  if (sector === "industry")
    return (
      <g transform="translate(368 472)">
        <ellipse cy="2" rx="40" ry="14" fill="var(--scene-shadow)" opacity=".35" />
        <path d="M-22-44 0-33V0L-22-11Z" fill="var(--scene-metal)" />
        <path d="M0-33 24-45V-12L0 0Z" fill="var(--scene-chair)" />
        <path d="M-22-44 0-33 24-45 2-56Z" fill="var(--scene-chair-top)" />
        <path d="M-18-32-5-25.5v-8l-13-6.5Z" fill="var(--scene-screen)" />
        <path
          d="M-15-34.5-8-31"
          stroke="var(--scene-screen-line)"
          strokeWidth="2"
          className="server-light"
        />
        <circle cx="12" cy="-27" r="4" fill="var(--brand-color)" className="server-light" />
        <path d="M26-12 34-8V6L26 2Z" fill="var(--scene-box)" />
      </g>
    );
  return null;
});

// Assentos para Garagem e Startup (até 12 figuras clicáveis)
const SINGLE_ROOM_DESKS = [
  { desk: [340, 338] as [number, number], person: [326, 378] as [number, number], delay: 1 },
  { desk: [458, 397] as [number, number], person: [443, 440] as [number, number], delay: 2 },
  { desk: [493, 271] as [number, number], person: [479, 311] as [number, number], delay: -2 },
  { desk: [688, 285] as [number, number], person: [674, 325] as [number, number], delay: -4 },
];

const SINGLE_ROOM_WALK = [
  { x: 547, y: 355, delay: 0 },
  { x: 734, y: 443, delay: -7 },
  { x: 600, y: 300, delay: -3 },
  { x: 224, y: 410, delay: -11 },
  { x: 392, y: 492, delay: -5 },
  { x: 642, y: 448, delay: -9 },
  { x: 478, y: 498, delay: -1 },
  { x: 294, y: 382, delay: -6 },
];

/** Maquete Garagem (sala única) e Startup (sala ampliada com copa e mesa de reunião). */
const SingleRoomScene = memo(function SingleRoomScene({
  phase,
  sector,
  name,
  campaign,
  lighting,
  day,
  peopleList,
  fallbackCount,
  lowMorale,
  achievementsCount,
  hasBottleneck,
  interactive,
  selectedPersonId,
  onDesk,
  onSelectPerson,
  onHover,
}: {
  phase: "garagem" | "startup";
  sector: string;
  name: string;
  campaign: string | null;
  lighting: WindowLighting;
  day: number;
  peopleList: Person[];
  fallbackCount: number;
  lowMorale: boolean;
  achievementsCount: number;
  hasBottleneck: boolean;
  interactive: boolean;
  selectedPersonId?: number | null | undefined;
  onDesk?: (() => void) | undefined;
  onSelectPerson?: ((personId: number) => void) | undefined;
  onHover?: ((info: HoverInfo | null) => void) | undefined;
}) {
  const count =
    peopleList.length > 0
      ? Math.min(12, peopleList.length)
      : Math.max(0, Math.min(8, Math.round(fallbackCount)) - 1);
  const maxDesks = phase === "garagem" ? 3 : 4;
  const deskCount = Math.min(count, maxDesks);
  const walkCount = Math.max(0, Math.min(count - deskCount, SINGLE_ROOM_WALK.length));

  return (
    <g>
      <ellipse
        cx="520"
        cy="578"
        rx="350"
        ry="95"
        fill="var(--scene-shadow)"
        opacity=".6"
        filter="url(#roomShadow)"
      />
      <path
        d="M118 371 501 180 889 374 508 567Z"
        fill="var(--scene-base)"
        transform="translate(0 48)"
      />
      <path
        d="M118 371v39l390 195v-38ZM508 567v38l381-192v-39Z"
        fill="var(--scene-base)"
        stroke="var(--scene-edge)"
      />
      <path
        d="M118 371 501 180 889 374 508 567Z"
        fill="url(#floor)"
        stroke="var(--scene-floor-line)"
        strokeWidth="2"
      />
      <path
        d="M118 371V170L501-22V180Z"
        fill="var(--scene-wall-left)"
        transform="translate(0 80)"
      />
      <path d="M501 58 889 253V454L501 260Z" fill="var(--scene-wall-right)" />
      <path d="M118 451 501 260 889 454" fill="none" stroke="var(--scene-trim)" strokeWidth="6" />
      <path d="M118 250 501 58 889 253" fill="none" stroke="var(--scene-edge)" strokeWidth="5" />

      {/* Janela com luz do horário */}
      <path
        d="M147 258 276 194v113l-129 65Z"
        fill="var(--scene-window-frame)"
        stroke="var(--scene-edge)"
        strokeWidth="5"
      />
      <path d="M154 260 269 203v98l-115 58Z" fill="url(#windowSky)" />
      <path
        d="M160 343v-37l17-9v36m8-4v-62l21-10v62m10-5v-40l14-7v39m10-5v-64l20-10v63"
        fill="var(--scene-skyline)"
      />
      <path d="M212 230v99M151 307l121-60" stroke="var(--scene-window-frame)" strokeWidth="5" />
      <path
        d="M154 358 269 301 364 348 249 406Z"
        fill={lighting.beamColor}
        opacity={lighting.beamOpacity}
        pointerEvents="none"
      />

      {/* Quadro de metas */}
      <path
        d="M315 178 427 122v102l-112 56Z"
        fill="var(--scene-board)"
        stroke="var(--scene-edge)"
        strokeWidth="5"
      />
      <path
        d="M334 203 350 188 365 197 391 166 411 158"
        stroke="var(--brand-color)"
        strokeWidth="3"
        fill="none"
      />
      <path d="M332 233 411 193M334 242 385 216" stroke="var(--scene-board-line)" strokeWidth="3" />

      {/* Placa da marca */}
      <g transform="matrix(1 .5 0 1 635 177)">
        <rect width="126" height="56" rx="4" fill="var(--scene-sign)" stroke="var(--scene-edge)" />
        <text
          x="63"
          y="26"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="var(--brand-color)"
        >
          {name.slice(0, 17)}
        </text>
        <text
          x="63"
          y="43"
          textAnchor="middle"
          fontSize="6"
          letterSpacing="2.4"
          fill="var(--scene-text)"
        >
          {phase === "startup" ? "STARTUP EM EXPANSÃO" : "PRIMEIROS PASSOS"}
        </text>
      </g>
      <TrophyShelf count={achievementsCount} />

      {campaign && (
        <g className="office-campaign" transform="matrix(1 .5 0 1 635 242)">
          <rect width="126" height="26" rx="3" fill="var(--brand-color)" />
          <text
            x="63"
            y="17"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            letterSpacing="1"
            fill="var(--scene-label)"
          >
            CAMPANHA · {campaign.toUpperCase()}
          </text>
        </g>
      )}

      {/* Porta */}
      <path
        d="M806 294 852 317v117l-46-23Z"
        fill="var(--scene-door)"
        stroke="var(--scene-edge)"
        strokeWidth="4"
      />
      <path d="M815 307 842 321v40l-27-13Z" fill="url(#windowSky)" />
      <path d="M840 382v7" stroke="var(--brand-color)" strokeWidth="4" />

      <Plant x={474} y={289} />
      <Plant x={151} y={434} />
      <Plant x={852} y={456} />

      {/* Startup: Copa e Mesa de Reunião */}
      {phase === "startup" && (
        <g>
          {/* Copa / café junto à parede direita */}
          <g transform="translate(556 232)">
            <path
              d="M-26 0 16-21 56-1 14 20Z"
              fill="var(--scene-wood)"
              stroke="var(--scene-edge)"
            />
            <path d="M-26 0v28L14 48V20Z" fill="var(--scene-shelf)" />
            <path d="M14 20v28L56 27V-1Z" fill="var(--scene-wood-side)" />
            {/* Cafeteira */}
            <path d="M0-14 14-21 24-16 10-9Z" fill="var(--scene-metal)" />
            <path d="M0-14v14l10 5V-9Z" fill="#23211e" />
            <circle cx="16" cy="-7" r="2.2" fill="var(--brand-color)" className="server-light" />
          </g>
          {/* Tapete e Mesa de Reunião */}
          <path
            d="M593 359 713 299 818 352 698 412Z"
            fill="var(--scene-rug)"
            stroke="var(--scene-rug-edge)"
          />
          <g transform="translate(706 356)">
            <ellipse cx="0" cy="24" rx="56" ry="22" fill="var(--scene-shadow)" opacity="0.34" />
            <path d="M-50 0 2-26 54 0 2 26Z" fill="var(--scene-wood)" stroke="var(--scene-edge)" />
            <path d="M-50 0v8L2 34v-8ZM2 26v8L54 8V0Z" fill="var(--scene-wood-side)" />
            <path d="M-12-4 6-13 20-6 2 3Z" fill="var(--scene-paper)" />
            <circle cx="-18" cy="4" r="3" fill="var(--brand-color)" />
          </g>
        </g>
      )}

      {/* Mesas e pessoas sentadas */}
      {SINGLE_ROOM_DESKS.slice(0, deskCount).map((seat, idx) => {
        const person = peopleList[idx];
        const tone = person ? AREA_SHIRT_TONE[person.area] : "var(--scene-shirt-blue)";
        return (
          <g key={`desk-${person ? person.id : idx}`}>
            <IsoDesk x={seat.desk[0]} y={seat.desk[1]} dualMonitor={person?.area === "dev"} />
            <PersonFigure
              x={seat.person[0]}
              y={seat.person[1]}
              day={day}
              tone={person?.role === "lider" ? "#c9a45c" : tone}
              delay={seat.delay}
              person={person}
              selected={person ? person.id === selectedPersonId : false}
              onSelect={interactive ? onSelectPerson : undefined}
              onHover={onHover}
            />
          </g>
        );
      })}

      {/* Estante central e prop do setor da empresa */}
      <g transform="translate(287 445)">
        <path d="M-48-30 2-55 62-25v66L12 67-48 36Z" fill="var(--scene-shelf)" />
        <path
          d="M-48-8 12 22 62-3M-48 15 12 45 62 20M12-1v68"
          stroke="var(--scene-edge)"
          strokeWidth="4"
        />
        <ShelfArt sector={sector} />
      </g>
      <SectorProp sector={sector} />
      {hasBottleneck && <BottleneckClutter x={208} y={468} scale={0.92} />}

      {/* Pessoas circulando */}
      {SINGLE_ROOM_WALK.slice(0, walkCount).map((seat, idx) => {
        const person = peopleList[deskCount + idx];
        const tone = person ? AREA_SHIRT_TONE[person.area] : "var(--scene-shirt-sage)";
        return (
          <PersonFigure
            key={`walk-${person ? person.id : idx}`}
            x={seat.x}
            y={seat.y}
            day={day}
            tone={person?.role === "lider" ? "#c9a45c" : tone}
            walk
            delay={seat.delay}
            person={person}
            selected={person ? person.id === selectedPersonId : false}
            onSelect={interactive ? onSelectPerson : undefined}
            onHover={onHover}
          />
        );
      })}

      {lowMorale && (
        <g className="office-complaint" transform="translate(566 286)">
          <rect x="-15" y="-11" width="30" height="16" rx="8" fill="var(--scene-label)" />
          <path d="M-6 5-9 12 1 5Z" fill="var(--scene-label)" />
          <circle cx="-6" cy="-3" r="1.7" fill="var(--scene-text)" />
          <circle cx="0" cy="-3" r="1.7" fill="var(--scene-text)" />
          <circle cx="6" cy="-3" r="1.7" fill="var(--scene-text)" />
        </g>
      )}

      <ellipse cx="542" cy="493" rx="117" ry="53" fill="url(#roomGlow)" />
      <IsoDesk x={573} y={488} ceo />
      {interactive && (
        <g
          role="button"
          tabIndex={0}
          aria-label="Minha mesa"
          className="desk-target"
          onClick={onDesk}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onDesk?.();
            }
          }}
        >
          <path
            d="M492 475 567 435 650 477 575 519Z"
            fill="transparent"
            stroke="var(--brand-color)"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
          <g transform="translate(569 572)">
            <rect
              x="-68"
              y="-18"
              width="136"
              height="32"
              rx="4"
              fill="var(--scene-label)"
              stroke="var(--brand-color)"
              strokeOpacity=".6"
            />
            <circle cx="-48" cy="-2" r="3" fill="var(--brand-color)" />
            <text x="7" y="3" textAnchor="middle" fontSize="12" fill="var(--scene-text)">
              Minha mesa ↗
            </text>
          </g>
        </g>
      )}
    </g>
  );
});

// Coordenadas das 4 salas no andar PME (quadrantes isométricos dentro do piso principal)
const PME_QUADRANTS: Record<
  AreaId,
  {
    poly: string;
    labelPos: [number, number];
    badgePos: [number, number];
    focus: { x: number; y: number; scale: number };
    seats: Array<[number, number]>;
  }
> = {
  dev: {
    poly: "M310 276 501 180 692 276 501 371Z",
    labelPos: [501, 218],
    badgePos: [501, 240],
    focus: { x: -160, y: 60, scale: 1.48 },
    seats: [
      [444, 276],
      [502, 296],
      [556, 278],
      [476, 326],
      [528, 326],
      [414, 296],
      [584, 298],
      [452, 252],
      [548, 252],
      [502, 344],
      [482, 268],
      [524, 268],
    ],
  },
  comercial: {
    poly: "M501 371 692 276 884 372 693 468Z",
    labelPos: [704, 326],
    badgePos: [704, 348],
    focus: { x: -380, y: -60, scale: 1.48 },
    seats: [
      [646, 378],
      [702, 398],
      [754, 378],
      [676, 424],
      [728, 424],
      [616, 396],
      [784, 396],
      [656, 356],
      [748, 356],
      [702, 442],
      [682, 372],
      [724, 372],
    ],
  },
  operacoes: {
    poly: "M122 371 310 276 501 371 312 467Z",
    labelPos: [306, 326],
    badgePos: [306, 348],
    focus: { x: 110, y: -60, scale: 1.48 },
    seats: [
      [258, 382],
      [314, 404],
      [368, 382],
      [286, 426],
      [340, 426],
      [228, 396],
      [394, 396],
      [268, 360],
      [356, 360],
      [314, 444],
      [294, 374],
      [334, 374],
    ],
  },
  atendimento: {
    poly: "M312 467 501 371 693 468 504 564Z",
    labelPos: [504, 424],
    badgePos: [504, 446],
    focus: { x: -160, y: -200, scale: 1.48 },
    seats: [
      [448, 476],
      [504, 496],
      [558, 476],
      [476, 520],
      [530, 520],
      [418, 494],
      [588, 494],
      [458, 456],
      [548, 456],
      [504, 538],
      [484, 470],
      [526, 470],
    ],
  },
};

/** Maquete PME: andar com 4 salas distintas por setor, recepção e sala de reunião. */
const PmeFloorScene = memo(function PmeFloorScene({
  name,
  lighting,
  day,
  team,
  sectorMetrics,
  selectedArea,
  selectedPersonId,
  achievementsCount,
  hasBottleneck,
  interactive,
  onDesk,
  onSelectArea,
  onSelectPerson,
  onHover,
}: {
  name: string;
  lighting: WindowLighting;
  day: number;
  team?: TeamState | undefined;
  sectorMetrics?: Record<AreaId, SectorMetrics> | undefined;
  selectedArea: AreaId | null;
  selectedPersonId?: number | null | undefined;
  achievementsCount: number;
  hasBottleneck: boolean;
  interactive: boolean;
  onDesk?: (() => void) | undefined;
  onSelectArea?: ((area: AreaId | null) => void) | undefined;
  onSelectPerson?: ((personId: number) => void) | undefined;
  onHover?: ((info: HoverInfo | null) => void) | undefined;
}) {
  return (
    <g>
      <ellipse
        cx="515"
        cy="586"
        rx="370"
        ry="100"
        fill="var(--scene-shadow)"
        opacity=".6"
        filter="url(#roomShadow)"
      />
      <path
        d="M118 371 501 180 889 374 508 567Z"
        fill="var(--scene-base)"
        transform="translate(0 46)"
      />
      <path
        d="M118 371v39l390 195v-38ZM508 567v38l381-192v-39Z"
        fill="var(--scene-base)"
        stroke="var(--scene-edge)"
      />
      <path
        d="M118 371 501 180 889 374 508 567Z"
        fill="url(#floor)"
        stroke="var(--scene-floor-line)"
        strokeWidth="2"
      />

      {/* Paredes traseiras */}
      <path
        d="M118 371V170L501-22V180Z"
        fill="var(--scene-wall-left)"
        transform="translate(0 80)"
      />
      <path d="M501 58 889 253V454L501 260Z" fill="var(--scene-wall-right)" />
      <path d="M118 451 501 260 889 454" fill="none" stroke="var(--scene-trim)" strokeWidth="5" />
      <path d="M118 250 501 58 889 253" fill="none" stroke="var(--scene-edge)" strokeWidth="5" />

      {/* Janela e luz natural */}
      <path
        d="M148 258 272 196v108l-124 62Z"
        fill="var(--scene-window-frame)"
        stroke="var(--scene-edge)"
        strokeWidth="4"
      />
      <path d="M154 260 266 204v94l-112 56Z" fill="url(#windowSky)" />
      <path d="M210 232v94M152 304l116-58" stroke="var(--scene-window-frame)" strokeWidth="4" />
      <path
        d="M154 354 266 298 346 338 234 394Z"
        fill={lighting.beamColor}
        opacity={lighting.beamOpacity}
        pointerEvents="none"
      />

      {/* Placa PME */}
      <g transform="matrix(1 .5 0 1 642 174)">
        <rect width="140" height="54" rx="4" fill="var(--scene-sign)" stroke="var(--scene-edge)" />
        <text
          x="70"
          y="25"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="var(--brand-color)"
        >
          {name.slice(0, 16)}
        </text>
        <text
          x="70"
          y="41"
          textAnchor="middle"
          fontSize="6.5"
          letterSpacing="2"
          fill="var(--scene-text)"
        >
          ANDAR OPERACIONAL · 4 SETORES
        </text>
      </g>
      <TrophyShelf count={achievementsCount} />
      {hasBottleneck && <BottleneckClutter x={176} y={406} scale={0.78} />}

      {/* Divisórias de vidro separando os 4 setores */}
      <path
        d="M310 276 693 468"
        stroke="rgba(236, 231, 220, 0.24)"
        strokeWidth="3"
        strokeDasharray="8 4"
      />
      <path
        d="M692 276 312 467"
        stroke="rgba(236, 231, 220, 0.24)"
        strokeWidth="3"
        strokeDasharray="8 4"
      />

      {/* Os 4 quadrantes clicáveis dos setores */}
      {areaIds.map((areaId) => {
        const quad = PME_QUADRANTS[areaId];
        const info = areaById(areaId);
        const metric = sectorMetrics?.[areaId];
        const isSelected = selectedArea === areaId;
        const statusColor = metric ? STATUS_COLORS[metric.status].stroke : info.accent;
        const areaPeople = (team?.people ?? []).filter((p) => p.area === areaId);
        const count = metric?.headcount ?? areaPeople.length;
        const visibleCount = Math.min(MAX_FIGURES_PER_SECTOR, Math.max(areaPeople.length, count));

        return (
          <g key={areaId}>
            <path
              d={quad.poly}
              fill={isSelected ? info.accent : statusColor}
              fillOpacity={
                isSelected
                  ? 0.17
                  : metric?.status === "crise"
                    ? 0.14
                    : metric?.status === "sobrecarregado"
                      ? 0.11
                      : 0.04
              }
              stroke={isSelected ? info.accent : statusColor}
              strokeOpacity={isSelected ? 0.9 : 0.42}
              strokeWidth={isSelected ? 2.5 : 1.4}
              className={interactive ? "desk-target sector-zone" : undefined}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={`Setor ${info.name}: ${count} ${count === 1 ? "pessoa" : "pessoas"}, estado ${metric ? STATUS_COLORS[metric.status].label : "Normal"}`}
              onClick={() => interactive && onSelectArea?.(areaId)}
              onKeyDown={(e) => {
                if (interactive && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectArea?.(areaId);
                }
              }}
            />

            {/* Mini-mobília característica do setor */}
            {areaId === "dev" && (
              <g transform="translate(501 268)" pointerEvents="none">
                <path
                  d="M-24-4 0-16 24-4 0 8Z"
                  fill="var(--scene-metal)"
                  stroke="#7d99b8"
                  strokeOpacity="0.6"
                />
                <path d="M-12-16 12-4v12l-24-12Z" fill="var(--scene-screen)" />
              </g>
            )}
            {areaId === "comercial" && (
              <g transform="translate(702 368)" pointerEvents="none">
                <path
                  d="M-22 0 0-11 22 0 0 11Z"
                  fill="var(--scene-wood)"
                  stroke="#c9a45c"
                  strokeOpacity="0.6"
                />
                <circle cx="0" cy="-2" r="3" fill="#c9a45c" className="server-light" />
              </g>
            )}
            {areaId === "operacoes" && (
              <g transform="translate(306 376)" pointerEvents="none">
                <path d="M-18-8 0-17 18-8 0 1Z" fill="#b8845a" />
                <path d="M-18-8v12L0 13V1Z" fill="#8f6342" />
                <path d="M0 1v12L18 4V-8Z" fill="#6f4d33" />
                {/* Mini empilhadeira animada */}
                <g
                  transform="translate(26 8) scale(0.45)"
                  className={
                    metric?.status === "sobrecarregado" ? "forklift-paused" : "forklift-move"
                  }
                >
                  <path d="M-18-10 4-22 22-12 0 0Z" fill="#d99b52" />
                  <path d="M-18-10v14L0 14V0Z" fill="#b57a37" />
                </g>
              </g>
            )}
            {areaId === "atendimento" && (
              <g transform="translate(504 468)" pointerEvents="none">
                <path
                  d="M-22-4 0-15 22-4 0 7Z"
                  fill="#23302b"
                  stroke="#73a58c"
                  strokeOpacity="0.65"
                />
                <path d="M-8-6a8 8 0 0 1 16 0" fill="none" stroke="#73a58c" strokeWidth="2" />
              </g>
            )}

            {/* Etiqueta do setor + contagem */}
            <g
              transform={`translate(${quad.labelPos[0]} ${quad.labelPos[1]})`}
              pointerEvents="none"
            >
              <rect
                x="-56"
                y="-11"
                width="112"
                height="20"
                rx="3"
                fill="#141311"
                fillOpacity="0.88"
                stroke={info.accent}
                strokeOpacity="0.5"
              />
              <text
                x="0"
                y="2.5"
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="#ece7dc"
              >
                {info.shortName} · {count}
              </text>
            </g>

            {/* Estado do setor (sempre cor + ícone + texto) */}
            {metric && (
              <SectorStatusBadge
                x={quad.badgePos[0]}
                y={quad.badgePos[1]}
                status={metric.status}
                compact
              />
            )}

            {/* Pessoas do setor (clicáveis) */}
            {quad.seats.slice(0, visibleCount).map(([px, py], idx) => {
              const person = areaPeople[idx];
              return (
                <PersonFigure
                  key={`${areaId}-${person ? person.id : `s-${idx}`}`}
                  x={px}
                  y={py}
                  scale={0.62}
                  day={day}
                  tone={person?.role === "lider" ? "#c9a45c" : AREA_SHIRT_TONE[areaId]}
                  delay={idx * -1.1}
                  person={person}
                  selected={person ? person.id === selectedPersonId : false}
                  onSelect={interactive ? onSelectPerson : undefined}
                  onHover={onHover}
                />
              );
            })}
          </g>
        );
      })}

      {/* Recepção na entrada (canto direito) e Sala de Reunião (canto esquerdo) */}
      <g transform="translate(804 446)" pointerEvents="none">
        <path
          d="M-26 0 2-14 28-1 0 13Z"
          fill="var(--scene-wood)"
          stroke="var(--brand-color)"
          strokeOpacity="0.5"
        />
        <path d="M-26 0v14L0 27V13Z" fill="var(--scene-wood-side)" />
        <text
          x="2"
          y="34"
          textAnchor="middle"
          fontSize="7.5"
          letterSpacing="1.2"
          fill="var(--scene-text)"
        >
          RECEPÇÃO
        </text>
      </g>
      <g transform="translate(184 448)" pointerEvents="none">
        <path d="M-24 0 4-14 30-1 2 13Z" fill="var(--scene-rug)" stroke="var(--scene-edge)" />
        <text
          x="4"
          y="26"
          textAnchor="middle"
          fontSize="7.5"
          letterSpacing="1.2"
          fill="var(--scene-text)"
        >
          REUNIÃO
        </text>
      </g>

      {/* Atalho Minha Mesa */}
      {interactive && onDesk && (
        <g
          role="button"
          tabIndex={0}
          aria-label="Minha mesa"
          className="desk-target"
          transform="translate(504 600)"
          onClick={onDesk}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onDesk();
            }
          }}
        >
          <rect
            x="-68"
            y="-16"
            width="136"
            height="30"
            rx="4"
            fill="var(--scene-label)"
            stroke="var(--brand-color)"
            strokeOpacity=".65"
          />
          <circle cx="-48" cy="-1" r="3" fill="var(--brand-color)" />
          <text x="7" y="3" textAnchor="middle" fontSize="11.5" fill="var(--scene-text)">
            Minha mesa ↗
          </text>
        </g>
      )}
    </g>
  );
});

/** Visão geral da Sede (Grande Empresa e Cenários Reais): torre de 4 andares clicáveis. */
const HeadquartersOverviewScene = memo(function HeadquartersOverviewScene({
  name,
  isRealCompany,
  day,
  team,
  sectorMetrics,
  interactive,
  onDesk,
  onSelectArea,
}: {
  name: string;
  isRealCompany: boolean;
  day: number;
  team?: TeamState | undefined;
  sectorMetrics?: Record<AreaId, SectorMetrics> | undefined;
  interactive: boolean;
  onDesk?: (() => void) | undefined;
  onSelectArea?: ((area: AreaId | null) => void) | undefined;
}) {
  // Andares empilhados do 1º (embaixo) ao 4º (em cima)
  const stacked: Array<{ area: AreaId; y: number }> = [
    { area: "dev", y: 456 },
    { area: "comercial", y: 356 },
    { area: "operacoes", y: 256 },
    { area: "atendimento", y: 156 },
  ];

  return (
    <g>
      <ellipse
        cx="500"
        cy="574"
        rx="310"
        ry="70"
        fill="var(--scene-shadow)"
        opacity=".65"
        filter="url(#roomShadow)"
      />

      {/* Placa no topo da torre */}
      <g transform="translate(500 44)">
        <rect
          x="-152"
          y="-26"
          width="304"
          height="46"
          rx="4"
          fill="#141311"
          stroke="var(--brand-color)"
          strokeOpacity="0.6"
        />
        <text
          x="0"
          y="-6"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="var(--brand-color)"
        >
          {name.slice(0, 24)}
        </text>
        <text
          x="0"
          y="10"
          textAnchor="middle"
          fontSize="8"
          letterSpacing="2"
          fill="var(--scene-text)"
        >
          {isRealCompany
            ? "SEDE CORPORATIVA EM ESCALA · 4 ANDARES"
            : "SEDE GRANDE EMPRESA · 4 ANDARES"}
        </text>
      </g>

      {stacked.map(({ area, y }) => {
        const info = areaById(area);
        const metric = sectorMetrics?.[area];
        const count =
          metric?.headcount ?? (team ? Math.round(team.headcount[area] * team.unit) : 0);
        const vacationCount = (team?.people ?? []).filter(
          (person) => person.area === area && isPersonOnVacation(person, day),
        ).length;
        const leaderName = metric?.leader?.name;
        const statusColor = metric ? STATUS_COLORS[metric.status].stroke : info.accent;

        return (
          <g
            key={area}
            transform={`translate(500 ${y})`}
            className={interactive ? "desk-target hq-floor-slab" : undefined}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={`${info.floor}º andar · ${info.name} · ${count.toLocaleString("pt-BR")} pessoas`}
            onClick={() => interactive && onSelectArea?.(area)}
            onKeyDown={(e) => {
              if (interactive && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onSelectArea?.(area);
              }
            }}
          >
            {/* Laje isométrica do andar */}
            <path
              d="M-240 0 0-82 240 0 0 82Z"
              fill="#1c1b19"
              stroke={statusColor}
              strokeWidth="2"
            />
            <path d="M-240 0v22L0 104V82Z" fill="#141311" stroke="var(--scene-edge)" />
            <path d="M0 82v22L240 22V0Z" fill="#201e1b" stroke="var(--scene-edge)" />
            {/* Fachada de vidro iluminada */}
            <path
              d="M-220-8-14-78v-28l-206 70Z"
              fill={info.accent}
              fillOpacity="0.1"
              stroke={info.accent}
              strokeOpacity="0.32"
            />
            <path
              d="M14-78 220-8v-28L14-106Z"
              fill={info.accent}
              fillOpacity="0.14"
              stroke={info.accent}
              strokeOpacity="0.32"
            />

            {/* Silhuetas resumidas de pessoas no andar */}
            {Array.from({
              length: Math.min(6, Math.max(1, Math.ceil(count / (isRealCompany ? 50 : 2)))),
            }).map((_, i) => (
              <g key={i} transform={`translate(${-88 + i * 34} ${i % 2 === 0 ? -8 : 8})`}>
                <circle cx="0" cy="-14" r="4" fill="var(--scene-skin)" />
                <path
                  d="M-5-8h10l-1 13h-8Z"
                  fill={i === 0 && leaderName ? "#c9a45c" : AREA_SHIRT_TONE[area]}
                />
              </g>
            ))}

            {/* Cartão informativo à esquerda do andar */}
            <g transform="translate(-342 -16)">
              <rect
                x="-92"
                y="-22"
                width="184"
                height="50"
                rx="4"
                fill="#151412"
                stroke={statusColor}
                strokeOpacity="0.7"
              />
              <text
                x="-80"
                y="-6"
                fontSize="8.5"
                fontWeight="700"
                letterSpacing="1.4"
                fill={info.accent}
              >
                {info.floor}º ANDAR · TECLA {info.floor}
              </text>
              <text x="-80" y="9" fontSize="12" fontWeight="700" fill="#ece7dc">
                {info.name}
              </text>
              <text x="-80" y="22" fontSize="9" fill="#a8a092">
                {count.toLocaleString("pt-BR")} {count === 1 ? "pessoa" : "pessoas"}
                {leaderName ? ` · ${isRealCompany ? "Gestor" : "Líder"}: ${leaderName}` : ""}
              </text>
            </g>

            {/* Badge de estado à direita */}
            {metric && <SectorStatusBadge x={312} y={0} status={metric.status} />}
            {vacationCount > 0 && (
              <g
                className="person-vacation-cue"
                data-testid="floor-vacation-badge"
                transform="translate(312 24)"
              >
                <g className="person-vacation-badge-inner">
                  <rect
                    x="-46"
                    y="-9"
                    width="92"
                    height="18"
                    rx="9"
                    fill="#112329"
                    fillOpacity="0.94"
                    stroke="#63c5da"
                    strokeWidth="1.2"
                  />
                  <circle cx="-34" cy="0" r="3" fill="#f3c669" className="person-vacation-sun" />
                  <text
                    x="5"
                    y="3"
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fill="#dff6fb"
                  >
                    {vacationCount} EM FÉRIAS
                  </text>
                </g>
              </g>
            )}
          </g>
        );
      })}

      {/* Atalho Minha Mesa */}
      {interactive && onDesk && (
        <g
          role="button"
          tabIndex={0}
          aria-label="Minha mesa"
          className="desk-target"
          transform="translate(500 598)"
          onClick={onDesk}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onDesk();
            }
          }}
        >
          <rect
            x="-72"
            y="-16"
            width="144"
            height="32"
            rx="4"
            fill="var(--scene-label)"
            stroke="var(--brand-color)"
            strokeOpacity=".65"
          />
          <circle cx="-52" cy="0" r="3" fill="var(--brand-color)" />
          <text x="6" y="4" textAnchor="middle" fontSize="12" fill="var(--scene-text)">
            Minha mesa ↗
          </text>
        </g>
      )}
    </g>
  );
});

export function Office({
  sector = "tech",
  name = "Sua próxima empresa",
  color = "#c9a45c",
  paused = false,
  interactive = false,
  phase = "garagem",
  onDesk,
  people = 5,
  morale = 80,
  atmosphere = "calmo",
  campaign = null,
  day = 1,
  minute = 540,
  team,
  sectorMetrics,
  isRealCompany = false,
  selectedArea = null,
  selectedPersonId = null,
  achievementsCount = 0,
  hasBottleneck = false,
  moments = [],
  onSelectArea,
  onSelectPerson,
  onResolveMoment,
}: Props) {
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const [hovered, setHovered] = useState<HoverInfo | null>(null);

  const lightingBucket = Math.floor(Math.max(480, Math.min(1080, minute)) / 30);
  const lighting = useMemo(() => windowLightingFor(lightingBucket * 30), [lightingBucket]);
  const lowMorale = morale < 40;
  const isTower = phase === "grande" || isRealCompany;
  const isPme = phase === "pme" && !isRealCompany;

  const handleSelectArea = useCallback(
    (area: AreaId | null) => {
      onSelectArea?.(area);
      if (isPme && transformRef.current) {
        if (area) {
          const { x, y, scale } = PME_QUADRANTS[area].focus;
          transformRef.current.setTransform(x, y, scale, 320);
        } else {
          transformRef.current.resetTransform(320);
        }
      } else if (isTower && transformRef.current) {
        transformRef.current.resetTransform(240);
      }
    },
    [isPme, isTower, onSelectArea],
  );

  const selectedAreaPeople = useMemo(
    () => (selectedArea && team ? team.people.filter((p) => p.area === selectedArea) : []),
    [selectedArea, team],
  );

  const ariaSceneLabel = isTower
    ? selectedArea
      ? `Andar ${areaById(selectedArea).floor} (${areaById(selectedArea).name}) da sede de ${name}`
      : `Sede corporativa de ${name} com 4 andares`
    : isPme
      ? `Andar PME de ${name} dividido em 4 setores`
      : `Escritório isométrico de ${name}`;

  return (
    <div
      className={`office-viewport ${paused ? "office-paused" : ""} ${lowMorale ? "office-morale-low" : ""} office-atmo-${atmosphere}`}
      style={{ "--brand-color": color } as CSSProperties}
    >
      <TransformWrapper
        ref={transformRef}
        initialScale={1}
        minScale={0.75}
        maxScale={1.9}
        centerOnInit
        wheel={{ step: 0.06 }}
        pinch={{ step: 5 }}
        doubleClick={{ disabled: true }}
        panning={{ excluded: ["desk-target", "person-hit", "sector-zone", "hq-floor-slab"] }}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <TransformComponent
              wrapperStyle={{ width: "100%", height: "100%" }}
              contentStyle={{ width: "100%", height: "100%" }}
            >
              <svg
                viewBox="0 0 1000 730"
                className="office-svg"
                role="img"
                aria-label={ariaSceneLabel}
              >
                <defs>
                  <pattern
                    id="floor"
                    width="100"
                    height="100"
                    patternUnits="userSpaceOnUse"
                    patternTransform="matrix(1 .5 -1 .5 500 230)"
                  >
                    <rect width="100" height="100" fill="var(--scene-floor)" />
                    <path
                      d="M100 0H0V100"
                      fill="none"
                      stroke="var(--scene-floor-line)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <linearGradient id="windowSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={lighting.skyTop} />
                    <stop offset="100%" stopColor={lighting.skyBottom} />
                  </linearGradient>
                  <radialGradient id="roomGlow">
                    <stop stopColor="var(--brand-color)" stopOpacity=".14" />
                    <stop offset="1" stopColor="var(--brand-color)" stopOpacity="0" />
                  </radialGradient>
                  <filter id="roomShadow">
                    <feGaussianBlur stdDeviation="19" />
                  </filter>
                </defs>

                {atmosphere !== "calmo" && (
                  <ellipse
                    className="office-alert-glow"
                    cx="508"
                    cy="380"
                    rx="410"
                    ry="220"
                    fill={atmosphere === "crise" ? "var(--destructive)" : "var(--primary)"}
                    opacity={atmosphere === "crise" ? 0.14 : 0.09}
                  />
                )}

                {isTower ? (
                  selectedArea ? (
                    <DedicatedSectorFloor
                      area={selectedArea}
                      companyName={name}
                      lighting={lighting}
                      day={day}
                      people={selectedAreaPeople}
                      totalInSector={
                        sectorMetrics?.[selectedArea]?.headcount ??
                        (team ? Math.round(team.headcount[selectedArea] * team.unit) : 0)
                      }
                      metrics={sectorMetrics?.[selectedArea]}
                      isRealCompany={isRealCompany}
                      interactive={interactive}
                      selectedPersonId={selectedPersonId}
                      onDesk={onDesk}
                      onSelectPerson={onSelectPerson}
                      onHover={setHovered}
                    />
                  ) : (
                    <HeadquartersOverviewScene
                      name={name}
                      isRealCompany={isRealCompany}
                      day={day}
                      team={team}
                      sectorMetrics={sectorMetrics}
                      interactive={interactive}
                      onDesk={onDesk}
                      onSelectArea={handleSelectArea}
                    />
                  )
                ) : isPme ? (
                  <PmeFloorScene
                    name={name}
                    lighting={lighting}
                    day={day}
                    team={team}
                    sectorMetrics={sectorMetrics}
                    selectedArea={selectedArea}
                    selectedPersonId={selectedPersonId}
                    achievementsCount={achievementsCount}
                    hasBottleneck={hasBottleneck}
                    interactive={interactive}
                    onDesk={onDesk}
                    onSelectArea={handleSelectArea}
                    onSelectPerson={onSelectPerson}
                    onHover={setHovered}
                  />
                ) : (
                  <SingleRoomScene
                    phase={phase === "startup" ? "startup" : "garagem"}
                    sector={sector}
                    name={name}
                    campaign={campaign}
                    lighting={lighting}
                    day={day}
                    peopleList={team?.people ?? []}
                    fallbackCount={people}
                    lowMorale={lowMorale}
                    achievementsCount={achievementsCount}
                    hasBottleneck={hasBottleneck}
                    interactive={interactive}
                    selectedPersonId={selectedPersonId}
                    onDesk={onDesk}
                    onSelectPerson={onSelectPerson}
                    onHover={setHovered}
                  />
                )}
              </svg>
            </TransformComponent>

            {/* Momentos clicáveis ao vivo durante o expediente (sem pausar o relógio) */}
            {interactive && moments.length > 0 && onResolveMoment && (
              <div className="office-moments" aria-label="Oportunidades ao vivo no escritório">
                {moments.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="office-moment-card"
                    onClick={() => onResolveMoment(item.id)}
                  >
                    <Sparkles size={15} className="office-moment-icon" />
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </div>
                    <span className="office-moment-reward">{item.rewardHint}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Tooltip flutuante ao passar mouse ou focar uma pessoa */}
            {hovered && interactive && (
              <div className="office-person-tooltip" role="status" aria-live="polite">
                <strong>{hovered.name}</strong>
                <span>
                  {hovered.role}
                  {hovered.area ? ` · ${hovered.area}` : ""}
                  {typeof hovered.vacationDays === "number" && hovered.vacationDays > 0
                    ? ` · Em férias (${hovered.vacationDays}d)`
                    : ""}
                  {hovered.trait ? ` · ${hovered.trait}` : ""}
                  {typeof hovered.morale === "number" ? ` · Moral ${hovered.morale}` : ""}
                </span>
              </div>
            )}

            {/* Barra de navegação de andares (Grande Empresa / Cenários Reais) ou Voltar (PME focado) */}
            {interactive && isTower && (
              <div className="hq-floor-bar" role="navigation" aria-label="Andares da sede">
                <button
                  type="button"
                  className={!selectedArea ? "active" : undefined}
                  onClick={() => handleSelectArea(null)}
                >
                  <Building2 size={14} />
                  <span>Sede</span>
                </button>
                {areas.map((area) => {
                  const metric = sectorMetrics?.[area.id];
                  const active = selectedArea === area.id;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      className={`${active ? "active" : ""} ${metric ? `floor-status-${metric.status}` : ""}`}
                      onClick={() => handleSelectArea(area.id)}
                      aria-label={`${area.floor}º andar · ${area.name}`}
                    >
                      <kbd>{area.floor}</kbd>
                      <span>{area.shortName}</span>
                      {metric && <small>{metric.headcount.toLocaleString("pt-BR")}</small>}
                    </button>
                  );
                })}
              </div>
            )}

            {interactive && isPme && selectedArea && (
              <div className="hq-floor-bar">
                <button type="button" className="active" onClick={() => handleSelectArea(null)}>
                  <ArrowLeft size={14} />
                  <span>Voltar à visão geral</span>
                </button>
                {areas.map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    className={selectedArea === area.id ? "active" : undefined}
                    onClick={() => handleSelectArea(area.id)}
                  >
                    <kbd>{area.floor}</kbd>
                    <span>{area.shortName}</span>
                  </button>
                ))}
              </div>
            )}

            {interactive && (
              <div className="zoom-controls">
                <button aria-label="Diminuir zoom" onClick={() => zoomOut()}>
                  <Minus size={15} />
                </button>
                <button aria-label="Restaurar visão" onClick={() => resetTransform()}>
                  <RotateCcw size={14} />
                </button>
                <button aria-label="Aumentar zoom" onClick={() => zoomIn()}>
                  <Plus size={15} />
                </button>
              </div>
            )}
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
