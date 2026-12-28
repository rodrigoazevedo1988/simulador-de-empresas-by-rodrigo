import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowRight, Play, FolderOpen, ChevronRight, Volume2, VolumeX, ArrowUpRight, Monitor, Users, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { Office } from '@/scenes/Office';
import { NewGame } from '@/components/game/NewGame';
import { Game } from '@/components/game/Game';
import { useGame } from '@/store/game';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Simulador de Empresas - By Rodrigo' }, { name: 'description', content: 'Sua empresa. Suas decisões. Sua história. Crie um negócio e viva cada dia de dentro do seu escritório.' }, { property: 'og:title', content: 'Simulador de Empresas - By Rodrigo' }, { property: 'og:description', content: 'Da primeira ideia à próxima grande empresa. Um simulador de gestão com um escritório vivo.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Index,
});
function Index() {
  const [ready, setReady] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [info, setInfo] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const company = useGame((s) => s.company);
  useEffect(() => { setReady(true); setMotionPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  if (playing && company) return <Game onHome={() => setPlaying(false)}/>;
  return <div className="home-screen">
    <header className="site-header"><div className="brand"><span className="brand-mark">▥</span><span>SIMULADOR<span className="brand-thin"> DE EMPRESAS</span></span></div><div className="header-right"><span className="version-pill"><span className="live-dot"/>PRÉVIA DO MVP</span><button className="icon-button" aria-label={motionPaused ? 'Ativar animações' : 'Pausar animações'} title="Animações do escritório" onClick={() => setMotionPaused(!motionPaused)}>{motionPaused ? <VolumeX size={17}/> : <Volume2 size={17}/>}</button></div></header>
    <main className="home-main"><motion.section className="home-intro" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}>
      <div className="eyebrow intro-eyebrow"><span/>UMA IDEIA. INFINITAS POSSIBILIDADES.</div>
      <h1>Sua empresa.<br/>Suas decisões.<br/><em>Sua história.</em></h1>
      <p className="intro-copy">Comece pequeno. Pense grande.<br/>Construa seu negócio, cuide da sua equipe e viva cada dia de dentro do seu escritório.</p>
      <div className="home-actions"><button className="primary-button start-button" disabled={!ready} onClick={() => setWizard(true)}><span className="button-symbol">+</span><span>Novo jogo<small>Sua jornada começa aqui</small></span><ArrowRight size={20}/></button><button className="menu-button" disabled={!company} onClick={() => { setPlaying(true); useGame.getState().setSpeed(1); }}><Play size={17}/><span>Continuar<small>{company ? company.name : 'Nenhuma partida nesta sessão'}</small></span><ChevronRight size={16}/></button><button className="menu-button" onClick={() => setInfo(true)}><FolderOpen size={18}/><span>Carregar partida<small>Seus próximos capítulos</small></span><ChevronRight size={16}/></button></div>
      <div className="creator"><span className="creator-line"/>BY RODRIGO<span>FEITO PARA QUEM SONHA GRANDE.</span></div>
    </motion.section>
    <section className="home-office"><div className="office-heading"><span className="eyebrow">TODA GRANDE EMPRESA JÁ FOI PEQUENA.</span><span className="scene-number">01 — O COMEÇO</span></div><Office paused={motionPaused}/><div className="floating-scene-card"><span className="live-dot"/><div><strong>Seu primeiro escritório</strong><span>Poucas mesas. Muito potencial.</span></div><ArrowUpRight size={18}/></div><div className="office-caption"><span className="caption-line"/><span>NÃO É SÓ GERENCIAR NÚMEROS.<br/><b>É dar vida a uma empresa.</b></span></div></section>
    </main>
    <section className="home-features"><div><Monitor size={20}/><span><strong>O escritório é seu mundo.</strong><small>Um espaço vivo. Não apenas gráficos.</small></span></div><div><Users size={20}/><span><strong>Pessoas fazem a diferença.</strong><small>Uma equipe. Ambições compartilhadas.</small></span></div><div><TrendingUp size={20}/><span><strong>Cada escolha, um novo caminho.</strong><small>Da garagem ao que você imaginar.</small></span></div></section>
    <footer className="site-footer"><span>SIMULADOR DE EMPRESAS <span className="footer-divider">/</span> BY RODRIGO</span><span>UM JOGADOR <span>·</span> BRASIL <span>·</span> FASE 2 — ECONOMIA</span></footer>
    <NewGame open={wizard} onClose={() => setWizard(false)} onStart={() => setPlaying(true)}/>
    <Dialog open={info} onOpenChange={setInfo}><DialogContent><DialogTitle>Os próximos capítulos estão chegando.</DialogTitle><DialogDescription>Carregar partidas, salvamento automático e três slots manuais fazem parte da Fase 5 do MVP.</DialogDescription><p className="fineprint">Nesta primeira fase, você pode criar uma empresa e passar dias. “Continuar” retoma a partida enquanto esta página estiver aberta; atualizar ou fechar encerra a sessão.</p><button className="primary-button" onClick={() => setInfo(false)}>Entendi<ArrowRight size={16}/></button></DialogContent></Dialog>
  </div>;
}
