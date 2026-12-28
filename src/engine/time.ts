export const START = 480;
export const END = 1080;
export type Speed = 0 | 1 | 2 | 3;
export function tick(minute: number, elapsedMs: number, speed: Speed): number {
  return Math.min(END, Math.max(START, minute + Math.max(0, elapsedMs) * (600 / 150000) * speed));
}
export function endDay(day: number) { return { day: day + 1, minute: START }; }
export function clock(minute: number) { const n = Math.floor(minute); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; }
export function gameDate(day: number) { return new Date(Date.UTC(2026, 0, day)).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
