import { memo } from "react";
import {
  areaById,
  MAX_FIGURES_PER_SECTOR,
  roleLabels,
  traitDetails,
  type AreaId,
} from "@/config/team";
import {
  personMoodCue,
  vacationDaysLeft,
  type Person,
  type SectorMetrics,
  type SectorStatus,
} from "@/engine/people";
import type { WindowLighting } from "./lighting";

export const AREA_SHIRT_TONE: Record<AreaId, string> = {
  dev: "#6b8fb3",
  comercial: "#c9a45c",
  operacoes: "#b8845a",
  atendimento: "#6fa388",
};

export const STATUS_COLORS: Record<SectorStatus, { stroke: string; fill: string; label: string }> =
  {
    normal: { stroke: "#73a58c", fill: "rgba(115, 165, 140, 0.16)", label: "Normal" },
    sobrecarregado: {
      stroke: "#d99b52",
      fill: "rgba(217, 155, 82, 0.18)",
      label: "Sobrecarregado",
    },
    crise: { stroke: "#d46a6a", fill: "rgba(212, 106, 106, 0.2)", label: "Em crise" },
  };

export type HoverInfo = {
  name: string;
  role: string;
  area: string;
  morale?: number;
  trait?: string | undefined;
  vacationDays?: number | undefined;
  x: number;
  y: number;
};

type FigureProps = {
  x: number;
  y: number;
  tone: string;
  walk?: boolean;
  delay?: number;
  scale?: number;
  day?: number;
  person?: Person | undefined;
  sampleLabel?: string | undefined;
  selected?: boolean;
  onSelect?: ((personId: number) => void) | undefined;
  onHover?: ((info: HoverInfo | null) => void) | undefined;
};

export const PersonFigure = memo(function PersonFigure({
  x,
  y,
  tone,
  walk = false,
  delay = 0,
  scale = 1,
  day = 1,
  person,
  sampleLabel,
  selected = false,
  onSelect,
  onHover,
}: FigureProps) {
  const isLeader = person?.role === "lider";
  const vacDays = person ? vacationDaysLeft(person, day) : 0;
  const onVacation = vacDays > 0;
  const moodCue = person && !onVacation ? personMoodCue(person) : "calmo";
  const clickable = Boolean(person && onSelect);
  const areaName = person ? areaById(person.area).name : "";
  const roleLabel = person ? (person.isManager ? "Gestor do setor" : roleLabels[person.role]) : "";
  const traitLabel = person?.trait ? traitDetails[person.trait].label : undefined;
  const label = person
    ? `${person.name} · ${roleLabel} · ${areaName}${onVacation ? ` · Em férias (${vacDays}d)` : ""}${traitLabel ? ` · ${traitLabel}` : ""}`
    : sampleLabel;

  const handleEnter = () => {
    if (!onHover) return;
    if (person) {
      onHover({
        name: person.name,
        role: roleLabel,
        area: areaName,
        morale: Math.round(person.morale),
        trait: traitLabel,
        vacationDays: onVacation ? vacDays : undefined,
        x,
        y,
      });
    } else if (sampleLabel) {
      onHover({ name: sampleLabel, role: "Equipe do setor", area: "", x, y });
    }
  };

  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      className={clickable ? "desk-target person-hit" : undefined}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-label={label}
      onClick={
        clickable
          ? (e) => {
              e.stopPropagation();
              onSelect?.(person!.id);
            }
          : undefined
      }
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onSelect?.(person!.id);
              }
            }
          : undefined
      }
      onMouseEnter={handleEnter}
      onMouseLeave={() => onHover?.(null)}
      onFocus={handleEnter}
      onBlur={() => onHover?.(null)}
    >
      <g
        className={onVacation ? "person-vacation" : walk ? "person-walk" : "person-work"}
        style={{ animationDelay: `${delay}s` }}
      >
        {clickable && <circle cx="0" cy="-22" r="30" fill="transparent" />}
        {(isLeader || selected || onVacation) && (
          <ellipse
            cy="15"
            rx="19"
            ry="9"
            fill={onVacation ? "rgba(99, 197, 218, 0.14)" : "none"}
            stroke={selected ? "#f0d494" : onVacation ? "#63c5da" : "var(--brand-color)"}
            strokeWidth={selected ? 2.6 : 2}
            strokeDasharray={selected ? undefined : onVacation ? "3 3" : "4 3"}
          />
        )}
        <g opacity={onVacation ? 0.46 : 1}>
          <ellipse cy="15" rx="14" ry="7" fill="var(--scene-shadow)" opacity=".5" />
          <path
            d="M-7-6-8 13-2 17 1-5M3-5 6 12 12 15 9-10"
            stroke="var(--scene-trousers)"
            strokeWidth="7"
          />
          <path d="M-12-35Q0-43 13-31L10-7Q-1 2-10-10Z" fill={tone} />
          <path
            d="M-10-31-17-14M11-30 17-17"
            stroke="var(--scene-skin)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <ellipse cx="0" cy="-47" rx="10" ry="12" fill="var(--scene-skin)" />
          <path d="M-10-45Q-14-66 2-61Q15-60 11-47L4-52-8-50Z" fill="var(--scene-hair)" />
          {isLeader && (
            <g transform="translate(0 -66)">
              <path
                d="M-7 4-9-3-3 0 0-6 3 0 9-3 7 4Z"
                fill="#c9a45c"
                stroke="#181715"
                strokeWidth="1"
              />
            </g>
          )}
        </g>
        {onVacation && (
          <g
            className="person-vacation-cue"
            data-testid="person-vacation-badge"
            transform={`translate(0 ${isLeader ? -83 : -73})`}
          >
            <g className="person-vacation-badge-inner">
              <rect
                x="-34"
                y="-11"
                width="68"
                height="20"
                rx="10"
                fill="#112329"
                fillOpacity="0.95"
                stroke="#63c5da"
                strokeWidth="1.3"
              />
              <g className="person-vacation-sun" transform="translate(-22 -1)">
                <circle r="3.6" fill="#f3c669" />
                <path
                  d="M0-6.2v1.6M0 4.6v1.6M-6.2 0h1.6M4.6 0h1.6M-4.3-4.3l1.1 1.1M3.2 3.2l1.1 1.1M4.3-4.3l-1.1 1.1M-3.2 3.2l-1.1 1.1"
                  stroke="#f3c669"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              </g>
              <text
                x="7"
                y="2"
                textAnchor="middle"
                fontSize="7.8"
                fontWeight="700"
                letterSpacing="0.4"
                fill="#dff6fb"
              >
                FÉRIAS · {vacDays}d
              </text>
            </g>
          </g>
        )}
        {moodCue === "nuvem" && (
          <g className="person-cloud-cue" transform={`translate(0 ${isLeader ? -79 : -69})`}>
            <path
              d="M-11 2a6 6 0 0 1 1-11.5 7 7 0 0 1 13-1 5.5 5.5 0 0 1 6 5.5 5 5 0 0 1-5 7Z"
              fill="#6e6b66"
              stroke="#181715"
              strokeWidth="1.2"
            />
            <path
              d="M-5 4l-1.5 4M1 4l-1.5 4M7 4l-1.5 4"
              stroke="#b8b2a6"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>
        )}
        {moodCue === "cafe" && (
          <g className="person-coffee-cue" transform="translate(15 -42)">
            <rect
              x="-4"
              y="-4"
              width="9"
              height="9"
              rx="2"
              fill="#c9a45c"
              stroke="#181715"
              strokeWidth="1"
            />
            <path d="M5-2c3 0 3 5 0 5" fill="none" stroke="#c9a45c" strokeWidth="1.4" />
            <path
              d="M-1-7c-1-2 1-3 0-5M3-7c-1-2 1-3 0-5"
              fill="none"
              stroke="#ece7dc"
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.85"
            />
          </g>
        )}
      </g>
    </g>
  );
});

/** Caixas empilhadas e papéis acumulados indicando gargalo operacional / demanda reprimida. */
export const BottleneckClutter = memo(function BottleneckClutter({
  x,
  y,
  scale = 1,
}: {
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} pointerEvents="none">
      <ellipse cx="4" cy="18" rx="34" ry="12" fill="var(--scene-shadow)" opacity="0.38" />
      {/* Caixa base */}
      <path d="M-24 2 0-10 24 2 0 14Z" fill="#b8845a" stroke="#181715" strokeWidth="1" />
      <path d="M-24 2v14L0 28V14Z" fill="#8f6342" />
      <path d="M0 14v14L24 16V2Z" fill="#704c31" />
      {/* Caixa empilhada torta */}
      <path d="M-14-12 6-22 24-13 4-3Z" fill="#c9a45c" stroke="#181715" strokeWidth="1" />
      <path d="M-14-12v13L4 10V-3Z" fill="#9c7a3e" />
      <path d="M4-3v13L24 0v-13Z" fill="#7c5f2f" />
      {/* Pilha de papéis ao lado */}
      <g transform="translate(30 8)">
        <path d="M-10 0 2-6 12-1 0 5Z" fill="#ece7dc" />
        <path d="M-9-4 3-10 13-5 1 1Z" fill="#ded8cc" />
        <path d="M-11-8 1-14 11-9-1-3Z" fill="#f2ede4" />
      </g>
    </g>
  );
});

export const IsoDesk = memo(function IsoDesk({
  x,
  y,
  ceo = false,
  dualMonitor = false,
  headset = false,
  phone = false,
  scale = 1,
}: {
  x: number;
  y: number;
  ceo?: boolean;
  dualMonitor?: boolean;
  headset?: boolean;
  phone?: boolean;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="10" cy="55" rx="68" ry="23" fill="var(--scene-shadow)" opacity=".34" />
      <path d="M-46 10v39l7 4V14M53 13v38l7-4V9" stroke="var(--scene-metal)" strokeWidth="5" />
      <path d="M-62 0 0-32 70 3 8 36Z" fill="var(--scene-wood)" />
      <path d="M-62 0v9L8 45V36ZM8 36v9L70 12V3Z" fill="var(--scene-wood-side)" />
      <path
        d="M-14-37 24-18v28L-14-9Z"
        fill="var(--scene-metal)"
        stroke="var(--scene-edge)"
        strokeWidth="2"
      />
      <path d="M-10-31 20-16V3L-10-12Z" fill="var(--scene-screen)" />
      <path d="M-5-23 13-14M-5-17 8-10" stroke="var(--scene-screen-line)" strokeWidth="2" />
      {dualMonitor && (
        <g transform="translate(-32 -14)">
          <path
            d="M-8-26 20-12v22L-8-4Z"
            fill="var(--scene-metal)"
            stroke="var(--scene-edge)"
            strokeWidth="2"
          />
          <path d="M-5-21 17-10V5L-5-6Z" fill="var(--scene-screen)" />
          <path d="M-1-14 12-8M-1-9 8-4" stroke="#7d99b8" strokeWidth="1.8" />
        </g>
      )}
      <path d="M6 6v8l-10 5 20 9 9-5-13-7V8" fill="var(--scene-metal)" />
      <path d="M-23 3 2 15-9 21-34 8Z" fill="var(--scene-keyboard)" />
      {phone && (
        <g transform="translate(36 2)">
          <path d="M-8 0 4-6 14-1 2 5Z" fill="#2b2926" stroke="#c9a45c" strokeWidth="1.2" />
          <circle cx="3" cy="-1" r="2" fill="#c9a45c" className="server-light" />
        </g>
      )}
      {headset && (
        <g transform="translate(38 4)">
          <path d="M-6 4a8 8 0 0 1 16 0" fill="none" stroke="#73a58c" strokeWidth="2.5" />
          <circle cx="-6" cy="5" r="2.6" fill="#73a58c" />
          <circle cx="10" cy="5" r="2.6" fill="#73a58c" />
        </g>
      )}
      {!phone && !headset && (
        <path
          d="M37 10v-10l7-3 7 4v10l-7 4Z"
          fill={ceo ? "var(--brand-color)" : "var(--scene-mug)"}
        />
      )}
      <path
        d="M-41 42-17 30 8 43v20l-23 12-27-14Z"
        fill="var(--scene-chair)"
        stroke="var(--scene-edge)"
        strokeWidth="2"
      />
      <path d="M-41 42v-26l24-12 25 14v25l-23 13Z" fill="var(--scene-chair-top)" />
      <path d="M-15 70v17m-13 0 13-6 15 7m-15-7 1 13" stroke="var(--scene-metal)" strokeWidth="4" />
    </g>
  );
});

export const SectorStatusBadge = memo(function SectorStatusBadge({
  x,
  y,
  status,
  compact = false,
}: {
  x: number;
  y: number;
  status: SectorStatus;
  compact?: boolean;
}) {
  const style = STATUS_COLORS[status];
  const width = compact ? 92 : 118;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={-width / 2}
        y="-11"
        width={width}
        height="22"
        rx="4"
        fill="#161513"
        fillOpacity="0.92"
        stroke={style.stroke}
        strokeWidth="1.2"
      />
      {status === "normal" && (
        <path
          d={`M${-width / 2 + 10} 0 l3 3 6-6`}
          fill="none"
          stroke={style.stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {status === "sobrecarregado" && (
        <path
          d={`M${-width / 2 + 14} -5 l5 10 h-10 Z`}
          fill="none"
          stroke={style.stroke}
          strokeWidth="1.6"
        />
      )}
      {status === "crise" && (
        <g transform={`translate(${-width / 2 + 14} 0)`}>
          <circle r="5" fill="none" stroke={style.stroke} strokeWidth="1.6" />
          <path d="M0-2.5v3M0 2.5v.5" stroke={style.stroke} strokeWidth="1.6" />
        </g>
      )}
      <text
        x="8"
        y="3.5"
        textAnchor="middle"
        fontSize={compact ? "8.5" : "9.5"}
        fontWeight="600"
        fill="#ece7dc"
      >
        {style.label}
      </text>
    </g>
  );
});

/** Mobília própria de cada setor no andar dedicado (Grande Empresa / Cenários Reais). */
const SectorArchitecturalProps = memo(function SectorArchitecturalProps({
  area,
  opsOverloaded,
}: {
  area: AreaId;
  opsOverloaded: boolean;
}) {
  if (area === "dev") {
    return (
      <g>
        {/* Quadro de tarefas Kanban na parede esquerda */}
        <path
          d="M312 176 440 112v106l-128 64Z"
          fill="var(--scene-board)"
          stroke="var(--scene-edge)"
          strokeWidth="4"
        />
        <path d="M354 155v102M396 134v102" stroke="var(--scene-board-line)" strokeWidth="2" />
        <path d="M322 186 346 174v14l-24 12Z" fill="#7d99b8" />
        <path d="M322 206 346 194v12l-24 12Z" fill="#c9a45c" />
        <path d="M362 168 388 155v14l-26 13Z" fill="#73a58c" />
        <path d="M404 146 430 133v14l-26 13Z" fill="#7d99b8" />
        {/* Rack de servidores na parede direita */}
        <g transform="translate(532 204)">
          <path d="M0 0 34 17v66L0 66Z" fill="var(--scene-metal)" stroke="var(--scene-edge)" />
          <path d="M34 17 54 7v66L34 83Z" fill="var(--scene-chair)" />
          <path d="M0 0 20-10 54 7 34 17Z" fill="var(--scene-chair-top)" />
          <path
            d="M7 16 27 26M7 28 27 38M7 40 27 50M7 52 27 62"
            stroke="#7d99b8"
            strokeWidth="2.4"
            className="server-light"
          />
          <circle cx="10" cy="11" r="2.2" fill="#73a58c" className="server-light" />
        </g>
        <g transform="translate(592 234)">
          <path d="M0 0 34 17v66L0 66Z" fill="var(--scene-metal)" stroke="var(--scene-edge)" />
          <path d="M34 17 54 7v66L34 83Z" fill="var(--scene-chair)" />
          <path d="M0 0 20-10 54 7 34 17Z" fill="var(--scene-chair-top)" />
          <path
            d="M7 16 27 26M7 28 27 38M7 40 27 50"
            stroke="#c9a45c"
            strokeWidth="2.4"
            className="server-light"
          />
        </g>
      </g>
    );
  }

  if (area === "comercial") {
    return (
      <g>
        {/* Painel de metas na parede esquerda */}
        <path
          d="M308 178 446 109v106l-138 69Z"
          fill="var(--scene-board)"
          stroke="#c9a45c"
          strokeOpacity="0.6"
          strokeWidth="4"
        />
        <path
          d="M326 232 356 205 382 212 414 166 434 148"
          stroke="#c9a45c"
          strokeWidth="3.5"
          fill="none"
        />
        <circle cx="434" cy="148" r="4" fill="#f0d494" className="server-light" />
        <path d="M326 248 424 199" stroke="var(--scene-board-line)" strokeWidth="2.5" />
        {/* Mesa de negociação / fechamento */}
        <g transform="translate(712 346)">
          <ellipse cx="0" cy="24" rx="58" ry="24" fill="var(--scene-shadow)" opacity="0.32" />
          <path d="M-54 0 4-28 58 0 0 28Z" fill="var(--scene-wood)" stroke="var(--scene-edge)" />
          <path d="M-54 0v8L0 36v-8ZM0 28v8L58 8V0Z" fill="var(--scene-wood-side)" />
          <path d="M-6-10 8-17 18-12 4-5Z" fill="#c9a45c" />
        </g>
      </g>
    );
  }

  if (area === "operacoes") {
    return (
      <g>
        {/* Estantes de estoque industriais */}
        {[
          [270, 326],
          [342, 290],
          [414, 254],
        ].map(([rx, ry], idx) => (
          <g key={idx} transform={`translate(${rx} ${ry})`}>
            <path d="M-26-48 0-35V12L-26-1Z" fill="var(--scene-shelf)" stroke="var(--scene-edge)" />
            <path d="M0-35 28-49V-2L0 12Z" fill="var(--scene-metal)" stroke="var(--scene-edge)" />
            <path
              d="M-26-26 0-13 28-27M-26-6 0 7 28-7"
              stroke="var(--scene-edge)"
              strokeWidth="2"
            />
            {/* Caixas */}
            <path d="M-18-36-6-30v12l-12-6Z" fill="#b8845a" />
            <path d="M6-32 20-39v12L6-20Z" fill="#c9a45c" />
            <path d="M-18-16-4-9v11l-14-7Z" fill="var(--scene-box)" />
          </g>
        ))}
        {/* Pallet de despacho */}
        <g transform="translate(692 382)">
          <path d="M-38 0 0-19 42 2 4 21Z" fill="var(--scene-wood-side)" />
          <path d="M-24-22 0-34 24-22 0-10Z" fill="#c9a45c" />
          <path d="M-24-22v18L0 8v-18Z" fill="#b8845a" />
          <path d="M0-10v18L24-4v-18Z" fill="#8f6342" />
        </g>
        {/* Empilhadeira isométrica animada (para quando entrega < 100%) */}
        <g transform="translate(534 398)">
          <g className={opsOverloaded ? "forklift-paused" : "forklift-move"}>
            <ellipse cx="4" cy="18" rx="34" ry="13" fill="var(--scene-shadow)" opacity="0.4" />
            {/* Garfo */}
            <path d="M26 2 52 15M18 8 44 21" stroke="var(--scene-metal)" strokeWidth="4" />
            {/* Mastro */}
            <path d="M20-40v48M27-36v48" stroke="#2d2b28" strokeWidth="3.5" />
            {/* Corpo */}
            <path d="M-24-12 4-26 26-15-2-1Z" fill="#d99b52" />
            <path d="M-24-12v18L-2 17V-1Z" fill="#b57a37" />
            <path d="M-2-1v18L26 3v-18Z" fill="#8f5f28" />
            {/* Cabine */}
            <path d="M-16-14v-20L4-44 20-36v18" fill="none" stroke="#24221f" strokeWidth="3" />
            {/* Caixa transportada */}
            <path d="M30-8 46-16 58-10 42-2Z" fill="var(--scene-box)" />
            <path d="M30-8v14l12 6V-2Z" fill="#a8865c" />
            {/* Rodas */}
            <circle cx="-12" cy="14" r="6" fill="#181715" stroke="#524d46" strokeWidth="2" />
            <circle cx="14" cy="10" r="5" fill="#181715" stroke="#524d46" strokeWidth="2" />
          </g>
        </g>
      </g>
    );
  }

  // Atendimento: painel de chamados e divisórias acústicas
  return (
    <g>
      {/* Painel luminoso de chamados na parede */}
      <path
        d="M304 176 442 107v104l-138 69Z"
        fill="#161a19"
        stroke="#73a58c"
        strokeOpacity="0.65"
        strokeWidth="4"
      />
      <g transform="matrix(1 -.5 0 1 322 182)">
        <text x="0" y="0" fontSize="9" fontWeight="700" letterSpacing="2" fill="#73a58c">
          CHAMADOS ATIVOS
        </text>
        <rect x="0" y="10" width="96" height="8" rx="2" fill="#23302b" />
        <rect x="0" y="10" width="68" height="8" rx="2" fill="#73a58c" className="server-light" />
        <rect x="0" y="25" width="96" height="8" rx="2" fill="#23302b" />
        <rect x="0" y="25" width="44" height="8" rx="2" fill="#c9a45c" />
        <rect x="0" y="40" width="96" height="8" rx="2" fill="#23302b" />
        <rect x="0" y="40" width="82" height="8" rx="2" fill="#73a58c" />
      </g>
      {/* Divisórias acústicas das baias */}
      <path d="M405 352 465 322v26l-60 30Z" fill="#2a3430" stroke="#73a58c" strokeOpacity="0.4" />
      <path d="M524 294 584 264v26l-60 30Z" fill="#2a3430" stroke="#73a58c" strokeOpacity="0.4" />
    </g>
  );
});

/** Posições de até 12 figuras em um andar dedicado de setor. */
const FLOOR_SEATS: Array<{ desk?: [number, number]; person: [number, number]; walk?: boolean }> = [
  { desk: [332, 344], person: [318, 384] },
  { desk: [446, 288], person: [432, 328] },
  { desk: [560, 232], person: [546, 272] },
  { desk: [452, 404], person: [438, 444] },
  { desk: [566, 348], person: [552, 388] },
  { desk: [680, 292], person: [666, 332] },
  { desk: [340, 466], person: [326, 506] },
  { desk: [676, 412], person: [662, 452] },
  { person: [250, 420], walk: true },
  { person: [518, 462], walk: true },
  { person: [604, 496], walk: true },
  { person: [754, 412], walk: true },
];

type DedicatedFloorProps = {
  area: AreaId;
  companyName: string;
  lighting: WindowLighting;
  day?: number;
  people: Person[];
  totalInSector: number;
  metrics?: SectorMetrics | undefined;
  isRealCompany: boolean;
  interactive: boolean;
  selectedPersonId?: number | null | undefined;
  onDesk?: (() => void) | undefined;
  onSelectPerson?: ((personId: number) => void) | undefined;
  onHover?: ((info: HoverInfo | null) => void) | undefined;
};

export const DedicatedSectorFloor = memo(function DedicatedSectorFloor({
  area,
  companyName,
  lighting,
  day = 1,
  people,
  totalInSector,
  metrics,
  isRealCompany,
  interactive,
  selectedPersonId,
  onDesk,
  onSelectPerson,
  onHover,
}: DedicatedFloorProps) {
  const info = areaById(area);
  const tone = AREA_SHIRT_TONE[area];
  const opsOverloaded = area === "operacoes" && metrics?.status === "sobrecarregado";

  // Ordena líder/gestor primeiro para ficar na posição de destaque.
  const ordered = [...people].sort((a, b) => {
    if (a.role === "lider" && b.role !== "lider") return -1;
    if (b.role === "lider" && a.role !== "lider") return 1;
    return a.id - b.id;
  });

  const maxVisible = Math.min(MAX_FIGURES_PER_SECTOR, Math.max(ordered.length, totalInSector));
  const figureCount = isRealCompany
    ? Math.min(
        MAX_FIGURES_PER_SECTOR,
        Math.max(ordered.length, Math.min(12, Math.ceil(totalInSector / 25) + 3)),
      )
    : Math.min(MAX_FIGURES_PER_SECTOR, totalInSector);
  const deskSlots = area === "operacoes" ? 5 : 8;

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
      {/* Faixa de acento do setor no piso */}
      <path
        d="M128 371 501 185 879 374 508 561Z"
        fill="none"
        stroke={info.accent}
        strokeOpacity="0.35"
        strokeWidth="3"
      />

      {/* Paredes */}
      <path
        d="M118 371V170L501-22V180Z"
        fill="var(--scene-wall-left)"
        transform="translate(0 80)"
      />
      <path d="M501 58 889 253V454L501 260Z" fill="var(--scene-wall-right)" />
      <path d="M118 451 501 260 889 454" fill="none" stroke="var(--scene-trim)" strokeWidth="6" />
      <path d="M118 250 501 58 889 253" fill="none" stroke="var(--scene-edge)" strokeWidth="5" />

      {/* Janela com iluminação do horário */}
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
      {/* Feixe de luz natural no piso */}
      <path
        d="M154 358 269 301 384 360 269 418Z"
        fill={lighting.beamColor}
        opacity={lighting.beamOpacity}
        pointerEvents="none"
      />

      {/* Placa do andar na parede direita */}
      <g transform="matrix(1 .5 0 1 638 174)">
        <rect
          width="154"
          height="62"
          rx="4"
          fill="var(--scene-sign)"
          stroke={info.accent}
          strokeOpacity="0.6"
        />
        <text x="77" y="21" textAnchor="middle" fontSize="8" letterSpacing="2" fill={info.accent}>
          {info.floor}º ANDAR · {companyName.slice(0, 12).toUpperCase()}
        </text>
        <text x="77" y="40" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ece7dc">
          {info.name}
        </text>
        <text x="77" y="54" textAnchor="middle" fontSize="8" fill="var(--scene-text)">
          {totalInSector.toLocaleString("pt-BR")} {totalInSector === 1 ? "pessoa" : "pessoas"}
        </text>
      </g>

      {/* Mobília específica do setor */}
      <SectorArchitecturalProps area={area} opsOverloaded={opsOverloaded} />
      {(metrics?.status === "sobrecarregado" || metrics?.status === "crise") && (
        <BottleneckClutter x={228} y={472} scale={0.95} />
      )}

      {/* Mesas e figuras (até 12 por setor) */}
      {FLOOR_SEATS.slice(0, Math.min(maxVisible, figureCount)).map((slot, index) => {
        const realPerson = ordered[index];
        const showDesk = slot.desk && index < deskSlots;
        return (
          <g key={`${area}-${realPerson ? realPerson.id : `sample-${index}`}`}>
            {showDesk && (
              <IsoDesk
                x={slot.desk![0]}
                y={slot.desk![1]}
                scale={0.86}
                dualMonitor={area === "dev"}
                phone={area === "comercial"}
                headset={area === "atendimento"}
              />
            )}
            <PersonFigure
              x={slot.person[0]}
              y={slot.person[1]}
              scale={0.9}
              day={day}
              tone={realPerson?.role === "lider" ? "#c9a45c" : tone}
              walk={Boolean(slot.walk)}
              delay={index * -1.4}
              person={realPerson}
              sampleLabel={
                !realPerson
                  ? `Amostra · ${info.name} (${totalInSector.toLocaleString("pt-BR")} no total)`
                  : undefined
              }
              selected={realPerson ? realPerson.id === selectedPersonId : false}
              onSelect={interactive ? onSelectPerson : undefined}
              onHover={onHover}
            />
          </g>
        );
      })}

      {/* Mesa executiva de acesso ao Computador */}
      {interactive && onDesk && (
        <g
          role="button"
          tabIndex={0}
          aria-label="Minha mesa"
          className="desk-target"
          onClick={onDesk}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onDesk();
            }
          }}
        >
          <IsoDesk x={568} y={504} ceo scale={0.78} />
          <g transform="translate(568 576)">
            <rect
              x="-66"
              y="-16"
              width="132"
              height="30"
              rx="4"
              fill="var(--scene-label)"
              stroke="var(--brand-color)"
              strokeOpacity=".6"
            />
            <circle cx="-46" cy="-1" r="3" fill="var(--brand-color)" />
            <text x="7" y="3" textAnchor="middle" fontSize="11" fill="var(--scene-text)">
              Minha mesa ↗
            </text>
          </g>
        </g>
      )}

      {/* Indicador de estado do setor */}
      {metrics && <SectorStatusBadge x={754} y={518} status={metrics.status} />}
    </g>
  );
});
