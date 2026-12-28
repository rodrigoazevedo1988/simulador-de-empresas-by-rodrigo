import { Radio, Terminal } from 'lucide-react';
import { useGame } from '@/store/game';
import { clock } from '@/engine/time';

export function LiveLog({ limit = 8, compact = false }: { limit?: number; compact?: boolean }) {
  const day = useGame((state) => state.day);
  const logs = useGame((state) => state.logs);
  const visible = logs.filter((log) => log.day === day).slice(0, limit);
  return <section className={`live-log ${compact ? 'live-log-compact' : ''}`} aria-label="Log do dia em tempo real">
    <div className="live-log-heading"><span><Radio size={13}/> LOG AO VIVO</span><span className="live-log-status"><i/>TEMPO REAL</span></div>
    <div className="live-log-lines">
      {visible.length === 0 ? <p className="log-empty"><Terminal size={15}/>Aguardando a primeira movimentação.</p> : visible.map((log) => <div className={`log-line log-${log.kind}`} key={log.id}><time>{clock(log.minute)}</time><span>{log.text}</span></div>)}
    </div>
  </section>;
}
