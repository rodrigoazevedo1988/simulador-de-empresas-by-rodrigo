import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Bell, ChevronLeft, CircleAlert, CircleHelp, Coffee, FastForward, FolderOpen, Heart, MapPin, Monitor, Pause, Play, SkipForward, Sparkles, Sun, Users, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Office } from '@/scenes/Office';
import { Computer } from '@/components/game/Computer';
import { BoardMeetingDialog, DismissedDialog, PhaseCutsceneDialog, WeekReportDialog, YearReviewDialog } from '@/components/game/CycleDialogs';
import { SaveLoadDialog } from '@/components/game/SaveLoadDialog';
import { alertLevel, useGame } from '@/store/game';
import { clock, gameDate, START, END, type Speed } from '@/engine/time';
import { money, sectors } from '@/config/game';
import { campaignById } from '@/config/marketing';
import { realCompanyById } from '@/config/realCompanies';
import { economyFor } from '@/engine/economy';
import { pendingDecisions } from '@/engine/events';
import { activeCampaigns } from '@/engine/marketing';
import { totalPeople } from '@/engine/people';
import { phaseInfo } from '@/engine/phases';

export function Game({ onHome }: { onHome: () => void }) {
  // Seletores por fatia: só o relógio e a barra de progresso mudam a cada quadro do expediente.
  const company = useGame((s) => s.company);
  const day = useGame((s) => s.day);
  const cash = useGame((s) => s.cash);
  const reputation = useGame((s) => s.reputation);
  const morale = useGame((s) => s.morale);
  const speed = useGame((s) => s.speed);
  const summary = useGame((s) => s.summary);
  const lastDay = useGame((s) => s.lastDay);
  const hour = useGame((s) => Math.floor(s.minute / 60));
  const unmet = useGame((s) => s.today.unmet);
  const latestLog = useGame((s) => s.logs.find((log) => log.day === s.day)?.text ?? '');
  const setSpeed = useGame((s) => s.setSpeed);
  const finish = useGame((s) => s.finish);
  const next = useGame((s) => s.next);
  const skipToEvent = useGame((s) => s.skipToEvent);
  const dismissNotice = useGame((s) => s.dismissNotice);
  const level = useGame((s) => alertLevel(s));
  const notices = useGame((s) => s.notices);
  const people = useGame((s) => totalPeople(s.team));
  const campaign = useGame((s) => activeCampaigns(s.campaigns, s.day)[0]?.id ?? null);
  const pending = useGame((s) => pendingDecisions(s).length);
  const phase = useGame((s) => s.phase);
  const weekReport = useGame((s) => s.weekReport);
  const boardMeeting = useGame((s) => s.boardMeeting);
  const yearReview = useGame((s) => s.yearReview);
  const phaseCutscene = useGame((s) => s.phaseCutscene);
  const pendingMailId = useGame((s) => { const first = pendingDecisions(s)[0]; return first ? (s.emails.find((mail) => mail.eventId === first.id)?.id ?? null) : null; });
  const [desk, setDesk] = useState(false);
  const [focus, setFocus] = useState<{ window: 'mail'; mailId: number | null } | null>(null);
  const [help, setHelp] = useState(false);
  const [saves, setSaves] = useState(false);
  const [resumeSpeed, setResumeSpeed] = useState<Speed>(1);
  useEffect(() => {
    if (notices.length === 0) return;
    const timers = notices.map((notice) => window.setTimeout(() => useGame.getState().dismissNotice(notice.id), 9000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [notices]);
  useEffect(() => {
    let id = 0;
    let last = 0;
    const frame = (now: number) => { if (last) useGame.getState().advance(Math.min(now - last, 250)); last = now; id = requestAnimationFrame(frame); };
    id = requestAnimationFrame(frame);
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !desk && !help && !saves && !useGame.getState().summary && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        const current = useGame.getState();
        current.setSpeed(current.speed === 0 ? 1 : 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', onKey); };
  }, [desk, help, saves]);
  const openDesk = (mailId: number | null = null) => { const current = useGame.getState(); setResumeSpeed(current.speed); current.setSpeed(0); setFocus(mailId !== null ? { window: 'mail', mailId } : null); setDesk(true); };
  const closeDesk = (open: boolean) => { setDesk(open); if (!open) { setFocus(null); const current = useGame.getState(); if (!current.summary) current.setSpeed(resumeSpeed); } };
  const mailIdFor = (eventId: number) => useGame.getState().emails.find((mail) => mail.eventId === eventId)?.id ?? null;
  const openSaves = () => { const current = useGame.getState(); setResumeSpeed(current.speed); current.setSpeed(0); setSaves(true); };
  const closeSaves = (open: boolean) => { setSaves(open); if (!open) { const current = useGame.getState(); if (!current.summary) current.setSpeed(resumeSpeed); } };
  if (!company) return null;
  const sector = sectors.find((item) => item.id === company.sector) ?? sectors[0]!;
  const real = realCompanyById(company.realCompanyId);
  const economy = economyFor(company.sector, company.realCompanyId);
  const result = lastDay;
  const demandAlert = unmet >= 1;
  const operatingResult = result?.operatingResult ?? 0;
  return <div className={`game-screen atmo-${level} ${cash < 0 ? 'cash-alert' : ''}`}>
    <header className="game-header"><button className="icon-button" aria-label="Voltar ao início" onClick={() => { setSpeed(0); onHome(); }}><ChevronLeft size={20}/></button><div className="company-lockup"><span style={{ color: company.color }}>{company.symbol}</span><div><strong>{company.name}</strong><small>{real ? real.scaleLabel : phaseInfo(phase).name.toUpperCase()} · {company.difficulty.toUpperCase()}</small></div></div><div className="hud-metrics"><div title="Caixa disponível. Vendas e custos variáveis entram em tempo real."><small>CAIXA</small><strong className={cash < 0 ? 'negative' : 'positive'}>{money(cash)}</strong></div><div title="Reconhecimento da marca; influencia a atratividade da demanda."><small>REPUTAÇÃO</small><strong>{Math.round(reputation)}<span>/100</span></strong></div><div title="Bem-estar da equipe; influencia produtividade e risco de saída."><small>MORAL</small><strong>{Math.round(morale)}<span>/100</span></strong></div></div>{pending > 0 && <button className="icon-button pending-button" aria-label={`${pending} ${pending === 1 ? 'decisão pendente' : 'decisões pendentes'}`} title={`${pending} ${pending === 1 ? 'decisão pendente' : 'decisões pendentes'}`} onClick={() => openDesk(pendingMailId)}><Bell size={20}/><b>{pending}</b></button>}<button className="icon-button" aria-label="Salvar e carregar partida" title="Salvar e carregar partida" onClick={openSaves}><FolderOpen size={20}/></button><button className="icon-button" aria-label="Como jogar" onClick={() => setHelp(true)}><CircleHelp size={20}/></button></header>
    <main className="game-main"><div className="game-topline"><div><span className="eyebrow">SEU ESCRITÓRIO</span><h1>Grandes ideias começam aqui.</h1><p><MapPin size={13}/>{company.city}, Brasil <span>·</span>{real?.niche ?? sector.name}</p></div><div className={`atmosphere atmo-${level}`}><span className="live-dot"/>{level === 'crise' ? 'Crise' : level === 'alerta' ? 'Atenção' : demandAlert ? 'Capacidade no limite' : 'Tudo tranquilo'}<small>{level === 'crise' ? 'Caixa negativo ou evento crítico: aja agora.' : level === 'alerta' ? 'O caixa projetado ou a moral pedem cuidado.' : demandAlert ? 'Existe demanda esperando atendimento.' : 'Um bom dia para fazer negócios.'}</small></div></div>
      <div className="game-scene"><Office sector={company.sector} name={company.name} color={company.color} paused={speed === 0} interactive phase={phase} onDesk={() => openDesk()} people={real ? 6 : people} morale={morale} atmosphere={level} campaign={campaign ? campaignById(campaign).name : null}/><div className="scene-label"><span className="live-dot"/>ESCRITÓRIO VIVO <span>{real ? `SEDE / ${phaseInfo(phase).name.toUpperCase()}` : phaseInfo(phase).name.toUpperCase()}</span></div><div className={`office-note ${demandAlert ? 'note-warning' : ''}`}>{demandAlert ? <CircleAlert size={17}/> : <Coffee size={17}/>}<div><strong>{demandAlert ? 'Sua operação está no limite.' : hour < 12 ? 'O café está pronto.' : hour < 15 ? 'Ideias em movimento.' : 'Mais um dia de conquistas.'}</strong><span>{demandAlert ? 'Abra o Produto e veja a demanda reprimida.' : hour < 12 ? 'Sua equipe já está por aqui.' : 'Cada grande negócio começa pequeno.'}</span></div></div><div className="office-notices" aria-live="polite">{notices.map((notice) => <div key={notice.id} className={`notice-card notice-${notice.tone}`}><div><strong>{notice.title}</strong><span>{notice.text}</span></div><div className="notice-actions">{notice.eventId !== null && <button className="secondary-button" onClick={() => openDesk(mailIdFor(notice.eventId!))}>Abrir</button>}<button className="icon-button" aria-label={`Dispensar aviso: ${notice.title}`} onClick={() => dismissNotice(notice.id)}><X size={14}/></button></div></div>)}</div></div>
      <div className="time-bar"><div className="day-date"><Sun size={21}/><div><strong>Dia {day} <span>· {gameDate(day)}</span></strong><small>EXPEDIENTE 08:00 — 18:00</small></div></div><Clock/><div className="time-buttons"><button className={speed === 0 ? 'active' : ''} aria-label={speed === 0 ? 'Retomar tempo' : 'Pausar tempo'} title="Barra de espaço" onClick={() => setSpeed(speed === 0 ? 1 : 0)}>{speed === 0 ? <Play size={16}/> : <Pause size={16}/>}</button>{([1, 2, 3] as Speed[]).map((item) => <button key={item} className={speed === item ? 'active' : ''} aria-pressed={speed === item} onClick={() => setSpeed(item)}>{item}x</button>)}</div><button className="quiet-button skip-button" title="Simula o restante do expediente e abre o resumo econômico." onClick={finish}><SkipForward size={16}/>Pular para o resumo</button><button className="quiet-button skip-button" title="Avança os dias até chegar uma decisão ou um alerta." onClick={skipToEvent}><FastForward size={16}/>Pular até o próximo evento</button><button className="primary-button" onClick={finish}>Encerrar dia<ArrowRight size={16}/></button><DayProgress/></div>
      <div className="game-bottom"><div><Monitor size={20}/><strong>Sua mesa, seu centro de decisões.</strong><p>Abra o computador para gerenciar a empresa.</p></div><div><Users size={20}/><strong>{real ? `${real.employees.toLocaleString('pt-BR')} pessoas. Uma operação em escala.` : `${people} ${people === 1 ? 'pessoa' : 'pessoas'}. Uma grande ideia.`}</strong><p>{real ? real.niche : sector.area} em funcionamento.</p></div><div className="phase-note"><Activity size={18}/><span>ECONOMIA ATIVA<small>{latestLog || 'Vendas e custos aparecem aqui em tempo real.'}</small></span></div></div>
    </main>
    <Dialog open={summary} onOpenChange={(value) => { if (!value) next(); }}><DialogContent className="summary-dialog"><div className="summary-icon"><Sun size={30}/></div><span className="eyebrow">EXPEDIENTE ENCERRADO · DIA {day}</span><DialogTitle>Um dia mais perto do seu sonho.</DialogTitle><DialogDescription>O expediente terminou. Veja o que a sua empresa produziu.</DialogDescription><div className="summary-stats"><div><small>RECEITA</small><strong className="positive">{money(result?.revenue ?? 0)}</strong></div><div><small>RESULTADO OPERACIONAL</small><strong className={operatingResult < 0 ? 'negative' : 'positive'}>{money(operatingResult)}</strong></div><div><small>CAIXA FINAL</small><strong className={cash < 0 ? 'negative' : 'positive'}>{money(cash)}</strong></div></div><div className="summary-details"><span>{result?.sales ?? 0} {economy.unit}</span><span>{Math.round(result?.unmet ?? 0)} de demanda reprimida</span><span><Heart size={14}/>{Math.round(morale)}/100 moral</span></div>{result?.monthClose && <div className="month-close-summary"><div><Sparkles size={17}/><strong>Fechamento do mês {result.monthClose.month}</strong></div><span>Resultado líquido <b className={result.monthClose.netResult < 0 ? 'negative' : 'positive'}>{money(result.monthClose.netResult)}</b></span><small>Salários, aluguel, contas, impostos, juros e principal já foram processados.</small></div>}<div className="summary-story"><CheckIcon/><div><strong>{(result?.unmet ?? 0) >= 1 ? 'Há uma oportunidade esperando capacidade.' : day === 1 ? 'As portas da sua empresa estão abertas.' : 'Sua equipe completou mais um expediente.'}</strong><p>{(result?.unmet ?? 0) >= 1 ? 'Abra o Produto no próximo dia para avaliar uma ampliação.' : `Sua empresa registrou ${result?.sales ?? 0} vendas em ${company.city}. O próximo dia começa quando você estiver pronto.`}</p></div></div><p className="fineprint">Vendas, custos e fechamento mensal são simulados nesta sessão. A partida é salva automaticamente ao fim de cada dia.</p><button className="primary-button" onClick={next}>Começar dia {day + 1}<ArrowRight size={17}/></button></DialogContent></Dialog>
    <Computer open={desk} onClose={() => closeDesk(false)} focus={focus}/>
    <SaveLoadDialog open={saves} onOpenChange={closeSaves} mode="game" onLoaded={() => { setDesk(false); setSaves(false); }}/>
    <WeekReportDialog report={weekReport}/>
    <BoardMeetingDialog verdict={boardMeeting}/>
    <YearReviewDialog review={yearReview}/>
    <PhaseCutsceneDialog phase={phaseCutscene}/>
    <DismissedDialog onHome={onHome}/>
    <Dialog open={help} onOpenChange={setHelp}><DialogContent><DialogTitle>Seu primeiro dia como CEO</DialogTitle><DialogDescription>Você está no Simulador de Empresas - By Rodrigo.</DialogDescription><div className="help-lines"><p><b>Espaço</b> Pausa ou retoma o tempo.</p><p><b>1x / 2x / 3x</b> Ajusta a velocidade. Um dia em 1x dura 2,5 minutos.</p><p><b>Minha mesa</b> Abra o computador e pause o escritório.</p><p><b>Produto</b> Teste preço, P&D, capacidade e fornecedores com prévia.</p><p><b>Finanças</b> Acompanhe o caixa, crédito e o DRE no dia 30.</p><p><b>Log ao vivo</b> Vendas e alertas aparecem no computador.</p><p><b>Salvar e carregar</b> O ícone de pasta abre o autosave, os três slots e a exportação em JSON.</p><p><b>Eventos</b> Chegam como avisos no escritório e no E-mail, com escolhas e prévia de impacto. Crises pausam o relógio.</p><p><b>Pular até o próximo evento</b> Avança os dias até chegar uma decisão ou um alerta.</p></div><p className="fineprint">Eventos sem decisão até o prazo expiram com consequências. Sua partida é salva automaticamente ao fim de cada dia.</p></DialogContent></Dialog>
  </div>;
}
function Clock() { const minute = useGame((s) => s.minute); return <time data-testid="game-clock">{clock(minute)}</time>; }
function DayProgress() { const minute = useGame((s) => s.minute); return <div className="day-progress"><span style={{ width: `${(minute - START) / (END - START) * 100}%` }}/></div>; }
function CheckIcon() { return <span className="check-icon">✓</span>; }
