import { useEffect, useState } from 'react';
import { Activity, ArrowRight, CircleAlert, CircleHelp, Coffee, Heart, MapPin, Monitor, Pause, Play, SkipForward, Sparkles, Sun, Users, ChevronLeft } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Office } from '@/scenes/Office';
import { Computer } from '@/components/game/Computer';
import { useGame } from '@/store/game';
import { clock, gameDate, START, END, type Speed } from '@/engine/time';
import { money, sectors } from '@/config/game';
import { realCompanyById } from '@/config/realCompanies';
import { economyFor } from '@/engine/economy';

export function Game({ onHome }: { onHome: () => void }) {
  const state = useGame();
  const [desk, setDesk] = useState(false);
  const [help, setHelp] = useState(false);
  const [resumeSpeed, setResumeSpeed] = useState<Speed>(1);
  useEffect(() => {
    let id = 0;
    let last = 0;
    const frame = (now: number) => { if (last) useGame.getState().advance(Math.min(now - last, 250)); last = now; id = requestAnimationFrame(frame); };
    id = requestAnimationFrame(frame);
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !desk && !help && !useGame.getState().summary && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        const current = useGame.getState();
        current.setSpeed(current.speed === 0 ? 1 : 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', onKey); };
  }, [desk, help]);
  const openDesk = () => { const current = useGame.getState(); setResumeSpeed(current.speed); current.setSpeed(0); setDesk(true); };
  const closeDesk = (open: boolean) => { setDesk(open); if (!open) { const current = useGame.getState(); if (!current.summary) current.setSpeed(resumeSpeed); } };
  const company = state.company;
  if (!company) return null;
  const sector = sectors.find((item) => item.id === company.sector) ?? sectors[0]!;
  const real = realCompanyById(company.realCompanyId);
  const economy = economyFor(company.sector, company.realCompanyId);
  const result = state.lastDay;
  const latestLog = state.logs.find((log) => log.day === state.day);
  const demandAlert = state.today.unmet >= 1;
  const operatingResult = result?.operatingResult ?? 0;
  return <div className={`game-screen ${state.cash < 0 ? 'cash-alert' : ''}`}>
    <header className="game-header"><button className="icon-button" aria-label="Voltar ao início" onClick={() => { state.setSpeed(0); onHome(); }}><ChevronLeft size={20}/></button><div className="company-lockup"><span style={{ color: company.color }}>{company.symbol}</span><div><strong>{company.name}</strong><small>{real ? real.scaleLabel : 'GARAGEM'} · {company.difficulty.toUpperCase()}</small></div></div><div className="hud-metrics"><div title="Caixa disponível. Vendas e custos variáveis entram em tempo real."><small>CAIXA</small><strong className={state.cash < 0 ? 'negative' : 'positive'}>{money(state.cash)}</strong></div><div title="Reconhecimento da marca; influencia a atratividade da demanda."><small>REPUTAÇÃO</small><strong>{state.reputation}<span>/100</span></strong></div><div title="Bem-estar da equipe; eventos de RH chegam na Fase 3."><small>MORAL</small><strong>{state.morale}<span>/100</span></strong></div></div><button className="icon-button" aria-label="Como jogar" onClick={() => setHelp(true)}><CircleHelp size={20}/></button></header>
    <main className="game-main"><div className="game-topline"><div><span className="eyebrow">SEU ESCRITÓRIO</span><h1>Grandes ideias começam aqui.</h1><p><MapPin size={13}/>{company.city}, Brasil <span>·</span>{real?.niche ?? sector.name}</p></div><div className="atmosphere"><span className="live-dot"/>{state.cash < 0 ? 'Caixa em alerta' : demandAlert ? 'Capacidade no limite' : 'Tudo tranquilo'}<small>{state.cash < 0 ? 'Abra o Finanças e revise a operação.' : demandAlert ? 'Existe demanda esperando atendimento.' : 'Um bom dia para fazer negócios.'}</small></div></div>
      <div className="game-scene"><Office sector={company.sector} name={company.name} color={company.color} paused={state.speed === 0} interactive scale={real ? 'enterprise' : 'startup'} onDesk={openDesk}/><div className="scene-label"><span className="live-dot"/>ESCRITÓRIO VIVO <span>{real ? 'SEDE / GRANDE EMPRESA' : '01 / GARAGEM'}</span></div><div className={`office-note ${demandAlert ? 'note-warning' : ''}`}>{demandAlert ? <CircleAlert size={17}/> : <Coffee size={17}/>}<div><strong>{demandAlert ? 'Sua operação está no limite.' : state.minute < 720 ? 'O café está pronto.' : state.minute < 900 ? 'Ideias em movimento.' : 'Mais um dia de conquistas.'}</strong><span>{demandAlert ? 'Abra o Produto e veja a demanda reprimida.' : state.minute < 720 ? 'Sua equipe já está por aqui.' : 'Cada grande negócio começa pequeno.'}</span></div></div></div>
      <div className="time-bar"><div className="day-date"><Sun size={21}/><div><strong>Dia {state.day} <span>· {gameDate(state.day)}</span></strong><small>EXPEDIENTE 08:00 — 18:00</small></div></div><time data-testid="game-clock">{clock(state.minute)}</time><div className="time-buttons"><button className={state.speed === 0 ? 'active' : ''} aria-label={state.speed === 0 ? 'Retomar tempo' : 'Pausar tempo'} title="Barra de espaço" onClick={() => state.setSpeed(state.speed === 0 ? 1 : 0)}>{state.speed === 0 ? <Play size={16}/> : <Pause size={16}/>}</button>{([1, 2, 3] as Speed[]).map((speed) => <button key={speed} className={state.speed === speed ? 'active' : ''} aria-pressed={state.speed === speed} onClick={() => state.setSpeed(speed)}>{speed}x</button>)}</div><button className="quiet-button skip-button" title="Simula o restante do expediente e abre o resumo econômico." onClick={state.finish}><SkipForward size={16}/>Pular para o resumo</button><button className="primary-button" onClick={state.finish}>Encerrar dia<ArrowRight size={16}/></button><div className="day-progress"><span style={{ width: `${(state.minute - START) / (END - START) * 100}%` }}/></div></div>
      <div className="game-bottom"><div><Monitor size={20}/><strong>Sua mesa, seu centro de decisões.</strong><p>Abra o computador para gerenciar a empresa.</p></div><div><Users size={20}/><strong>{real ? `${real.employees.toLocaleString('pt-BR')} pessoas. Uma operação em escala.` : '4 pessoas. Uma grande ideia.'}</strong><p>{real ? real.niche : sector.area} em funcionamento.</p></div><div className="phase-note"><Activity size={18}/><span>FASE 2 · ECONOMIA ATIVA<small>{latestLog ? latestLog.text : 'Vendas e custos aparecem aqui em tempo real.'}</small></span></div></div>
    </main>
    <Dialog open={state.summary} onOpenChange={(value) => { if (!value) state.next(); }}><DialogContent className="summary-dialog"><div className="summary-icon"><Sun size={30}/></div><span className="eyebrow">EXPEDIENTE ENCERRADO · DIA {state.day}</span><DialogTitle>Um dia mais perto do seu sonho.</DialogTitle><DialogDescription>O expediente terminou. Veja o que a sua empresa produziu.</DialogDescription><div className="summary-stats"><div><small>RECEITA</small><strong className="positive">{money(result?.revenue ?? 0)}</strong></div><div><small>RESULTADO OPERACIONAL</small><strong className={operatingResult < 0 ? 'negative' : 'positive'}>{money(operatingResult)}</strong></div><div><small>CAIXA FINAL</small><strong className={state.cash < 0 ? 'negative' : 'positive'}>{money(state.cash)}</strong></div></div><div className="summary-details"><span>{result?.sales ?? 0} {economy.unit}</span><span>{Math.round(result?.unmet ?? 0)} de demanda reprimida</span><span><Heart size={14}/>{state.morale}/100 moral</span></div>{result?.monthClose && <div className="month-close-summary"><div><Sparkles size={17}/><strong>Fechamento do mês {result.monthClose.month}</strong></div><span>Resultado líquido <b className={result.monthClose.netResult < 0 ? 'negative' : 'positive'}>{money(result.monthClose.netResult)}</b></span><small>Salários, aluguel, contas, impostos, juros e principal já foram processados.</small></div>}<div className="summary-story"><CheckIcon/><div><strong>{(result?.unmet ?? 0) >= 1 ? 'Há uma oportunidade esperando capacidade.' : state.day === 1 ? 'As portas da sua empresa estão abertas.' : 'Sua equipe completou mais um expediente.'}</strong><p>{(result?.unmet ?? 0) >= 1 ? 'Abra o Produto no próximo dia para avaliar uma ampliação.' : `Sua empresa registrou ${result?.sales ?? 0} vendas em ${company.city}. O próximo dia começa quando você estiver pronto.`}</p></div></div><p className="fineprint">Fase 2: vendas, custos e fechamento mensal são simulados nesta sessão. A partida ainda não é salva ao fechar a página.</p><button className="primary-button" onClick={state.next}>Começar dia {state.day + 1}<ArrowRight size={17}/></button></DialogContent></Dialog>
    <Computer open={desk} onClose={() => closeDesk(false)}/>
    <Dialog open={help} onOpenChange={setHelp}><DialogContent><DialogTitle>Seu primeiro dia como CEO</DialogTitle><DialogDescription>Você está na Fase 2 do Simulador de Empresas - By Rodrigo.</DialogDescription><div className="help-lines"><p><b>Espaço</b> Pausa ou retoma o tempo.</p><p><b>1x / 2x / 3x</b> Ajusta a velocidade. Um dia em 1x dura 2,5 minutos.</p><p><b>Minha mesa</b> Abra o computador e pause o escritório.</p><p><b>Produto</b> Teste preço, P&D, capacidade e fornecedores com prévia.</p><p><b>Finanças</b> Acompanhe o caixa, crédito e o DRE no dia 30.</p><p><b>Log ao vivo</b> Vendas e alertas aparecem no computador.</p></div><p className="fineprint">Não há eventos de decisão nesta fase; pular avança ao resumo do dia. Sua partida dura apenas nesta sessão.</p></DialogContent></Dialog>
  </div>;
}
function CheckIcon() { return <span className="check-icon">✓</span>; }
