import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type { CSSProperties } from 'react';

type Props = { sector?: string; name?: string; color?: string; paused?: boolean; interactive?: boolean; scale?: 'startup' | 'enterprise'; onDesk?: () => void };
function Desk({ x, y, ceo = false }: { x: number; y: number; ceo?: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <ellipse cx="10" cy="55" rx="71" ry="25" fill="var(--scene-shadow)" opacity=".35" />
    <path d="M-46 10v39l7 4V14M53 13v38l7-4V9" stroke="var(--scene-metal)" strokeWidth="5" />
    <path d="M-62 0 0-32 70 3 8 36Z" fill="var(--scene-wood)" /><path d="M-62 0v9L8 45V36ZM8 36v9L70 12V3Z" fill="var(--scene-wood-side)" />
    <path d="M-14-37 24-18v28L-14-9Z" fill="var(--scene-metal)" stroke="var(--scene-edge)" strokeWidth="2" />
    <path d="M-10-31 20-16V3L-10-12Z" fill="var(--scene-screen)" />
    <path d="M-5-23 13-14M-5-17 8-10" stroke="var(--scene-screen-line)" strokeWidth="2" />
    <path d="M6 6v8l-10 5 20 9 9-5-13-7V8" fill="var(--scene-metal)" />
    <path d="M-23 3 2 15-9 21-34 8Z" fill="var(--scene-keyboard)" />
    <path d="M37 10v-10l7-3 7 4v10l-7 4Z" fill={ceo ? 'var(--brand-color)' : 'var(--scene-mug)'} />
    <path d="M-41 42-17 30 8 43v20l-23 12-27-14Z" fill="var(--scene-chair)" stroke="var(--scene-edge)" strokeWidth="2" />
    <path d="M-41 42v-26l24-12 25 14v25l-23 13Z" fill="var(--scene-chair-top)" />
    <path d="M-15 70v17m-13 0 13-6 15 7m-15-7 1 13" stroke="var(--scene-metal)" strokeWidth="4" />
  </g>;
}
function Plant({ x, y, small = false }: { x: number; y: number; small?: boolean }) {
  return <g transform={`translate(${x} ${y}) scale(${small ? .7 : 1})`}><ellipse cy="8" rx="19" ry="9" fill="var(--scene-shadow)" opacity=".3"/><path d="M-14-12-10 10Q0 20 10 10L14-12Z" fill="var(--scene-pot)"/><ellipse cy="-12" rx="14" ry="7" fill="var(--scene-pot-top)"/><path d="M0-12v-46" stroke="var(--scene-leaf-dark)" strokeWidth="3"/><path d="M0-32Q-35-56-23-68Q4-65 0-32M0-23Q30-59 27-66Q3-64 0-23M0-37Q-10-84 4-85Q17-64 0-37M0-16Q-34-30-32-46Q-9-44 0-16M0-22Q36-29 34-43Q11-45 0-22" fill="var(--scene-leaf)"/></g>;
}
function Person({ x, y, tone, walk, delay = 0 }: { x: number; y: number; tone: string; walk?: boolean; delay?: number }) {
  return <g transform={`translate(${x} ${y})`}><g className={walk ? 'person-walk' : 'person-work'} style={{ animationDelay: `${delay}s` }}>
    <ellipse cy="15" rx="14" ry="7" fill="var(--scene-shadow)" opacity=".5"/>
    <path d="M-7-6-8 13-2 17 1-5M3-5 6 12 12 15 9-10" stroke="var(--scene-trousers)" strokeWidth="7"/>
    <path d="M-12-35Q0-43 13-31L10-7Q-1 2-10-10Z" fill={tone}/>
    <path d="M-10-31-17-14M11-30 17-17" stroke="var(--scene-skin)" strokeWidth="6" strokeLinecap="round"/>
    <ellipse cx="0" cy="-47" rx="10" ry="12" fill="var(--scene-skin)"/><path d="M-10-45Q-14-66 2-61Q15-60 11-47L4-52-8-50Z" fill="var(--scene-hair)"/>
  </g></g>;
}
export function Office({ sector = 'tech', name = 'Sua próxima grande ideia', color = '#ea8955', paused = false, interactive = false, scale = 'startup', onDesk }: Props) {
  return <div className={`office-viewport ${paused ? 'office-paused' : ''}`} style={{ '--brand-color': color } as CSSProperties}>
    <TransformWrapper initialScale={1} minScale={.75} maxScale={1.8} centerOnInit wheel={{ step: .06 }} pinch={{ step: 5 }} doubleClick={{ disabled: true }} panning={{ excluded: ['desk-target'] }}>
      {({ zoomIn, zoomOut, resetTransform }) => <>
        <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }} contentStyle={{ width: '100%', height: '100%' }}>
          <svg viewBox="0 0 1000 730" className="office-svg" role="img" aria-label={`Escritório isométrico de ${name}`}>
            <defs>
              <pattern id="floor" width="100" height="100" patternUnits="userSpaceOnUse" patternTransform="matrix(1 .5 -1 .5 500 230)"><rect width="100" height="100" fill="var(--scene-floor)"/><path d="M100 0H0V100" fill="none" stroke="var(--scene-floor-line)" strokeWidth="1"/></pattern>
              <radialGradient id="roomGlow"><stop stopColor="var(--brand-color)" stopOpacity=".14"/><stop offset="1" stopColor="var(--brand-color)" stopOpacity="0"/></radialGradient>
              <filter id="roomShadow"><feGaussianBlur stdDeviation="19"/></filter>
            </defs>
            <ellipse cx="520" cy="578" rx="350" ry="95" fill="var(--scene-shadow)" opacity=".6" filter="url(#roomShadow)"/>
            <path d="M118 371 501 180 889 374 508 567Z" fill="var(--scene-base)" transform="translate(0 48)"/>
            <path d="M118 371v39l390 195v-38ZM508 567v38l381-192v-39Z" fill="var(--scene-base)" stroke="var(--scene-edge)"/>
            <path d="M118 371 501 180 889 374 508 567Z" fill="url(#floor)" stroke="var(--scene-floor-line)" strokeWidth="2"/>
            <path d="M118 371V170L501-22V180Z" fill="var(--scene-wall-left)" transform="translate(0 80)"/>
            <path d="M501 58 889 253V454L501 260Z" fill="var(--scene-wall-right)"/>
            <path d="M118 451 501 260 889 454" fill="none" stroke="var(--scene-trim)" strokeWidth="6"/>
            <path d="M118 250 501 58 889 253" fill="none" stroke="var(--scene-edge)" strokeWidth="5"/>
            <path d="M147 258 276 194v113l-129 65Z" fill="var(--scene-window-frame)" stroke="var(--scene-edge)" strokeWidth="5"/>
            <path d="M154 260 269 203v98l-115 58Z" fill="var(--scene-window)"/>
            <path d="M160 343v-37l17-9v36m8-4v-62l21-10v62m10-5v-40l14-7v39m10-5v-64l20-10v63" fill="var(--scene-skyline)"/>
            <path d="M212 230v99M151 307l121-60" stroke="var(--scene-window-frame)" strokeWidth="5"/>
            <path d="M315 178 427 122v102l-112 56Z" fill="var(--scene-board)" stroke="var(--scene-edge)" strokeWidth="5"/>
            <path d="M334 203 350 188 365 197 391 166 411 158" stroke="var(--brand-color)" strokeWidth="3" fill="none"/><path d="M332 233 411 193M334 242 385 216" stroke="var(--scene-board-line)" strokeWidth="3"/>
            <g transform="matrix(1 .5 0 1 635 177)"><rect width="126" height="56" rx="4" fill="var(--scene-sign)" stroke="var(--scene-edge)"/><text x="63" y="26" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--brand-color)">{name.slice(0, 17)}</text><text x="63" y="43" textAnchor="middle" fontSize="6" letterSpacing="3" fill="var(--scene-text)">GRANDES IDEIAS. PRIMEIRO DIA.</text></g>
            <path d="M806 294 852 317v117l-46-23Z" fill="var(--scene-door)" stroke="var(--scene-edge)" strokeWidth="4"/><path d="M815 307 842 321v40l-27-13Z" fill="var(--scene-window)"/><path d="M840 382v7" stroke="var(--brand-color)" strokeWidth="4"/>
            <Plant x={474} y={289}/><Plant x={151} y={434}/><Plant x={852} y={456}/>
            <path d="M593 359 713 299 818 352 698 412Z" fill="var(--scene-rug)" stroke="var(--scene-rug-edge)"/>
            <g transform="translate(697 334)"><path d="M-53-16 0-42 58-13v34L5 48-53 18Z" fill="var(--scene-sofa)"/><path d="M-53-16v-24L0-67 58-39v26L5 14Z" fill="var(--scene-sofa-back)"/><path d="M-53-16 5 14 58-13M5 14v34" stroke="var(--scene-sofa-line)" strokeWidth="2"/></g>
            <g transform="translate(651 401)"><path d="M-25-5 4-20 39-3 9 13Z" fill="var(--scene-wood)"/><path d="M-25-5v22M39-3v22M9 13v20" stroke="var(--scene-metal)" strokeWidth="4"/><path d="M-2-12 16-3 5 3-12-5Z" fill="var(--scene-paper)"/></g>
            {scale === 'enterprise' && <><Desk x={493} y={271}/><Person x={479} y={311} tone="var(--scene-shirt-sage)" delay={-2}/><Desk x={688} y={285}/><Person x={674} y={325} tone="var(--scene-shirt-purple)" delay={-4}/></>}
            <Desk x={340} y={338}/><Person x={326} y={378} tone="var(--scene-shirt-blue)" delay={1}/>
            <Desk x={458} y={397}/><Person x={443} y={440} tone="var(--scene-shirt-sage)" delay={2}/>
            <g transform="translate(287 445)"><path d="M-48-30 2-55 62-25v66L12 67-48 36Z" fill="var(--scene-shelf)"/><path d="M-48-8 12 22 62-3M-48 15 12 45 62 20M12-1v68" stroke="var(--scene-edge)" strokeWidth="4"/>
              {sector === 'tech' ? <><path d="M-36-24-7-10v23l-29-14ZM18 3 50-13V9L18 25Z" fill="var(--scene-metal)"/><path d="M-31-17-14-9M-31-10-14-2M25 7l18-9" stroke="var(--scene-screen-line)" strokeWidth="2" className="server-light"/></> : sector === 'food' ? <><ellipse cx="-18" cy="-9" rx="17" ry="8" fill="var(--scene-pot-top)"/><path d="M-35-9v12q17 19 34 0V-9" fill="var(--scene-metal)"/><path d="M29 11q-13-14 0-22" fill="none" stroke="var(--scene-text)" className="server-light"/></> : <><path d="M-35-25-8-11v25L-35 0Z" fill="var(--scene-box)"/><path d="M19 3 46-10v23L19 27Z" fill="var(--scene-box)"/><path d="M-31 18-6 31v17l-25-13Z" fill="var(--scene-box)"/></>}
            </g>
            <Person x={547} y={355} tone="var(--brand-color)" walk/><Person x={734} y={443} tone="var(--scene-shirt-purple)" walk delay={-7}/>
            <ellipse cx="542" cy="493" rx="117" ry="53" fill="url(#roomGlow)"/>
            <Desk x={573} y={488} ceo/>
            {interactive && <g role="button" tabIndex={0} aria-label="Minha mesa" className="desk-target" onClick={onDesk} onKeyDown={(e) => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDesk?.(); } }}>
              <path d="M492 475 567 435 650 477 575 519Z" fill="transparent" stroke="var(--brand-color)" strokeWidth="2" strokeDasharray="5 5"/>
              <g transform="translate(569 572)"><rect x="-68" y="-18" width="136" height="32" rx="16" fill="var(--scene-label)" stroke="var(--brand-color)" strokeOpacity=".6"/><circle cx="-48" cy="-2" r="3" fill="var(--brand-color)"/><text x="7" y="3" textAnchor="middle" fontSize="12" fill="var(--scene-text)">Minha mesa ↗</text></g>
            </g>}
          </svg>
        </TransformComponent>
        {interactive && <div className="zoom-controls"><button aria-label="Diminuir zoom" onClick={() => zoomOut()}><Minus size={15}/></button><button aria-label="Restaurar visão" onClick={() => resetTransform()}><RotateCcw size={14}/></button><button aria-label="Aumentar zoom" onClick={() => zoomIn()}><Plus size={15}/></button></div>}
      </>}
    </TransformWrapper>
  </div>;
}
