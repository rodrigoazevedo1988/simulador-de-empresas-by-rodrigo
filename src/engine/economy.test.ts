import { describe, expect, it } from 'vitest';
import { defaultCompany } from '@/config/game';
import { companyFromReal, realCompanyById } from '@/config/realCompanies';
import { SELIC } from '@/config/economy';
import { createProduct, projectDay, simulatePeriod } from './economy';
import { closeMonth, initialLoans } from './finance';

const company = { ...defaultCompany, name: 'Empresa teste', sector: 'tech', city: 'Campinas' };

describe('Motor econômico da Fase 2', () => {
  it('aumentar o preço reduz a demanda projetada pela elasticidade', () => {
    const product = createProduct(company.sector);
    const current = projectDay(company, product, 50, 1);
    const expensive = projectDay(company, { ...product, price: product.price * 1.5 }, 50, 1);
    expect(expensive.demand).toBeLessThan(current.demand);
    expect(expensive.revenue).not.toBe(current.revenue);
  });

  it('capacidade zero impede vendas e registra demanda reprimida', () => {
    const product = createProduct(company.sector);
    const result = simulatePeriod({ company, product, reputation: 50, day: 1, fromMinute: 480, toMinute: 540, remainingCapacity: 0 });
    expect(result.sales).toBe(0);
    expect(result.unmet).toBeGreaterThan(0);
  });

  it('não acumula demanda reprimida fracionária quando a capacidade atende a operação', () => {
    const scenario = realCompanyById('serasa');
    expect(scenario).toBeDefined();
    const realCompany = companyFromReal(scenario!);
    const product = createProduct(realCompany.sector, realCompany.realCompanyId);
    expect(projectDay(realCompany, product, scenario!.reputation, 1).unmet).toBe(0);
  });

  it('o empréstimo inicial cobra juros pela Selic e amortiza o principal', () => {
    const loans = initialLoans({ ...company, funding: 1 });
    const closing = closeMonth({ company: { ...company, funding: 1 }, day: 30, cash: 100000, loans, totals: { revenue: 100000, variableCosts: 40000 } });
    expect(closing.statement.interest).toBeCloseTo(50000 * (SELIC + 0.04) / 12, 5);
    expect(closing.statement.principal).toBeCloseTo(50000 / 24, 5);
    expect(closing.loans[0]?.remaining).toBeLessThan(50000);
    expect(closing.statement.cashAfter).toBeLessThan(100000);
  });
});
