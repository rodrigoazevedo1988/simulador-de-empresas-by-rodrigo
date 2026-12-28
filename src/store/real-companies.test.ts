import { describe, expect, it } from 'vitest';
import { companyFromReal, realCompanies } from '@/config/realCompanies';
import { debtLimitFor, payrollFor } from '@/engine/finance';
import { useGame } from './game';

describe('Cenários de empresas reais', () => {
  it.each(realCompanies)('abre e simula o primeiro dia de $name', (scenario) => {
    const company = companyFromReal(scenario);
    useGame.getState().start(company);
    const started = useGame.getState();
    expect(started.company?.realCompanyId).toBe(scenario.id);
    expect(started.cash).toBe(scenario.startingCash);
    expect(started.reputation).toBe(scenario.reputation);
    expect(started.today.capacity).toBeGreaterThan(0);
    expect(payrollFor(company)).toBeGreaterThan(0);
    expect(debtLimitFor(company)).toBeGreaterThan(scenario.startingDebt);
    expect(scenario.sources.length).toBeGreaterThan(0);

    useGame.getState().finish();
    const finished = useGame.getState();
    expect(finished.summary).toBe(true);
    expect(finished.lastDay?.sales).toBeGreaterThan(0);
    expect(finished.lastDay?.revenue).toBeGreaterThan(0);
    expect(Number.isFinite(finished.cash)).toBe(true);
  });
});
