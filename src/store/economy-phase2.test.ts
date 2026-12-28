import { beforeEach, describe, expect, it } from 'vitest';
import { defaultCompany } from '@/config/game';
import { useGame } from './game';

beforeEach(() => useGame.getState().start({ ...defaultCompany, name: 'Empresa econômica' }));

describe('Economia integrada à campanha', () => {
  it('vende durante o expediente e muda o caixa', () => {
    useGame.getState().finish();
    const state = useGame.getState();
    expect(state.summary).toBe(true);
    expect(state.lastDay?.sales).toBeGreaterThan(0);
    expect(state.lastDay?.revenue).toBeGreaterThan(0);
    expect(state.cash).not.toBe(50000);
  });

  it('consolida vendas quando o relógio atravessa uma hora em passos fracionados', () => {
    useGame.getState().advance(7500);
    expect(useGame.getState().today.sales).toBe(0);
    useGame.getState().advance(7500);
    const state = useGame.getState();
    expect(state.minute).toBe(540);
    expect(state.today.sales).toBeGreaterThan(0);
    expect(state.logs.some((log) => log.kind === 'sale')).toBe(true);
  });

  it('aplica preço e amplia capacidade com custo real', () => {
    const before = useGame.getState();
    const oldCapacity = before.today.capacity;
    before.setPrice(200);
    before.upgradeCapacity();
    const state = useGame.getState();
    expect(state.product.price).toBe(200);
    expect(state.today.capacity).toBeGreaterThan(oldCapacity);
    expect(state.cash).toBe(47200);
  });

  it.each(['tech', 'retail', 'food', 'industry'])('processa 30 dias sem quebrar no setor %s', (sector) => {
    useGame.getState().start({ ...defaultCompany, name: `Empresa ${sector}`, sector });
    for (let day = 1; day <= 30; day += 1) {
      useGame.getState().finish();
      if (day < 30) useGame.getState().next();
    }
    const state = useGame.getState();
    expect(state.history).toHaveLength(30);
    expect(state.lastStatement?.month).toBe(1);
    expect(Number.isFinite(state.cash)).toBe(true);
    expect(state.lastDay?.revenue).toBeGreaterThanOrEqual(0);
  });
});
