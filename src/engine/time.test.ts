import { describe, it, expect } from 'vitest';
import { tick, START, END, endDay, clock, dayOfMonth, monthOf, yearOf, monthIndexOf, weekOf, quarterOf, weekdayOf, isWeekend, gameDate } from './time';
describe('Expediente do plano MVP', () => {
  it('dura 2,5 minutos reais em 1x e termina às 18h', () => { expect(tick(START, 150000, 1)).toBe(END); expect(clock(END)).toBe('18:00'); });
  it('pausa sem avançar o relógio', () => { expect(tick(START, 5000, 0)).toBe(START); });
  it.each([1, 2, 3] as const)('respeita a velocidade %ix', (speed) => { expect(tick(START, 1000, speed)).toBe(START + 4 * speed); });
  it('não ultrapassa o fim do expediente', () => { expect(tick(1079, 150000, 3)).toBe(END); });
  it('o próximo dia começa às 08h', () => { expect(endDay(1)).toEqual({ day: 2, minute: 480 }); });
});
describe('Calendário de 30 dias', () => {
  it('mantém meses de 30 dias e anos de 360', () => {
    expect(dayOfMonth(1)).toBe(1);
    expect(dayOfMonth(30)).toBe(30);
    expect(dayOfMonth(31)).toBe(1);
    expect(monthOf(1)).toBe(1);
    expect(monthOf(30)).toBe(1);
    expect(monthOf(31)).toBe(2);
    expect(monthOf(360)).toBe(12);
    expect(monthOf(361)).toBe(1);
    expect(yearOf(1)).toBe(2026);
    expect(yearOf(360)).toBe(2026);
    expect(yearOf(361)).toBe(2027);
    expect(monthIndexOf(1)).toBe(1);
    expect(monthIndexOf(30)).toBe(1);
    expect(monthIndexOf(31)).toBe(2);
    expect(weekOf(1)).toBe(1);
    expect(weekOf(7)).toBe(1);
    expect(weekOf(8)).toBe(2);
    expect(quarterOf(1)).toBe(1);
    expect(quarterOf(90)).toBe(1);
    expect(quarterOf(91)).toBe(2);
  });
  it('formata a data do jogo sem depender do calendário real', () => {
    expect(gameDate(1)).toBe('1 de jan. de 2026');
    expect(gameDate(30)).toBe('30 de jan. de 2026');
    expect(gameDate(31)).toBe('1 de fev. de 2026');
    expect(gameDate(60)).toBe('30 de fev. de 2026');
    expect(gameDate(61)).toBe('1 de mar. de 2026');
    expect(gameDate(361)).toBe('1 de jan. de 2027');
  });
  it('o dia 1 é uma quinta-feira e o fim de semana cai em sábado e domingo', () => {
    expect(weekdayOf(1)).toBe(4);
    expect(isWeekend(1)).toBe(false);
    expect(weekdayOf(3)).toBe(6);
    expect(isWeekend(3)).toBe(true);
    expect(weekdayOf(4)).toBe(0);
    expect(isWeekend(4)).toBe(true);
    expect(isWeekend(5)).toBe(false);
  });
});
