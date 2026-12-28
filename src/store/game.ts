import { create } from 'zustand';
import { type Company, funding } from '@/config/game';
import { START, END, tick, endDay, type Speed } from '@/engine/time';
type State = { company: Company | null; day: number; minute: number; speed: Speed; cash: number; summary: boolean; start: (c: Company) => void; advance: (ms: number) => void; setSpeed: (s: Speed) => void; finish: () => void; next: () => void };
export const useGame = create<State>((set) => ({
  company: null, day: 1, minute: START, speed: 0, cash: 50000, summary: false,
  start: (company) => set({ company, day: 1, minute: START, speed: 1, cash: (funding[company.funding] ?? funding[0])?.amount ?? 50000, summary: false }),
  advance: (ms) => set((s) => { if (!s.company || s.summary || s.speed === 0) return s; const minute = tick(s.minute, ms, s.speed); return { minute, ...(minute >= END ? { summary: true, speed: 0 as const } : {}) }; }),
  setSpeed: (speed) => set((s) => s.summary ? s : { speed }),
  finish: () => set({ minute: END, speed: 0, summary: true }),
  next: () => set((s) => ({ ...endDay(s.day), summary: false, speed: 1 })),
}));
