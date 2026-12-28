import { describe, it, expect } from 'vitest';
import { tick, START, END, endDay, clock } from './time';
describe('Expediente do plano MVP', () => {
  it('dura 2,5 minutos reais em 1x e termina às 18h', () => { expect(tick(START, 150000, 1)).toBe(END); expect(clock(END)).toBe('18:00'); });
  it('pausa sem avançar o relógio', () => { expect(tick(START, 5000, 0)).toBe(START); });
  it.each([1, 2, 3] as const)('respeita a velocidade %ix', (speed) => { expect(tick(START, 1000, speed)).toBe(START + 4 * speed); });
  it('não ultrapassa o fim do expediente', () => { expect(tick(1079, 150000, 3)).toBe(END); });
  it('o próximo dia começa às 08h', () => { expect(endDay(1)).toEqual({ day: 2, minute: 480 }); });
});
