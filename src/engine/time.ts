export const START = 480;
export const END = 1080;
export type Speed = 0 | 1 | 2 | 3;
export function tick(minute: number, elapsedMs: number, speed: Speed): number {
  return Math.min(END, Math.max(START, minute + Math.max(0, elapsedMs) * (600 / 150000) * speed));
}
export function endDay(day: number) { return { day: day + 1, minute: START }; }
export function clock(minute: number) { const n = Math.floor(minute); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; }
// Calendário do jogo: 12 meses de 30 dias (360 dias por ano). O dia 1 é uma quinta-feira.
export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
export const FIRST_YEAR = 2026;
const monthNames = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'] as const;
export function dayOfMonth(day: number) { return ((Math.max(1, day) - 1) % DAYS_PER_MONTH) + 1; }
export function monthOf(day: number) { return (Math.floor((Math.max(1, day) - 1) / DAYS_PER_MONTH) % MONTHS_PER_YEAR) + 1; }
export function yearOf(day: number) { return FIRST_YEAR + Math.floor((Math.max(1, day) - 1) / DAYS_PER_YEAR); }
export function monthIndexOf(day: number) { return Math.ceil(Math.max(1, day) / DAYS_PER_MONTH); }
export function weekOf(day: number) { return Math.floor((Math.max(1, day) - 1) / 7) + 1; }
export function quarterOf(day: number) { return Math.floor((Math.max(1, day) - 1) / (DAYS_PER_MONTH * 3)) + 1; }
export function weekdayOf(day: number) { return (Math.max(1, day) + 3) % 7; }
export function isWeekend(day: number) { const weekday = weekdayOf(day); return weekday === 0 || weekday === 6; }
export function gameDate(day: number) { return `${dayOfMonth(day)} de ${monthNames[monthOf(day) - 1] ?? 'jan.'} de ${yearOf(day)}`; }
