import { beforeEach, describe, expect, it } from 'vitest';
import { defaultCompany } from '@/config/game';
import { useGame } from './game';
beforeEach(() => useGame.getState().start({ ...defaultCompany, name: 'Empresa teste' }));
describe('Campanha da Fase 1', () => {
  it('abre o primeiro expediente às 08h', () => { const s = useGame.getState(); expect(s.day).toBe(1); expect(s.minute).toBe(480); expect(s.speed).toBe(1); });
  it('encerra automaticamente às 18h e pausa para o resumo', () => { useGame.getState().advance(150000); const s = useGame.getState(); expect(s.minute).toBe(1080); expect(s.summary).toBe(true); expect(s.speed).toBe(0); });
  it('não avança durante o resumo mesmo após selecionar velocidade', () => { useGame.getState().finish(); useGame.getState().setSpeed(3); useGame.getState().advance(1000); expect(useGame.getState().speed).toBe(0); expect(useGame.getState().minute).toBe(1080); });
  it('abre o próximo expediente preservando a empresa', () => { useGame.getState().finish(); useGame.getState().next(); const s = useGame.getState(); expect(s.day).toBe(2); expect(s.minute).toBe(480); expect(s.summary).toBe(false); expect(s.company?.name).toBe('Empresa teste'); });
});
