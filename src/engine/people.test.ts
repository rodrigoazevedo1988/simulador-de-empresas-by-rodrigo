import { describe, expect, it } from "vitest";
import { defaultCompany } from "@/config/game";
import { companyFromReal, realCompanies } from "@/config/realCompanies";
import { MAX_INDIVIDUAL_PEOPLE, MAX_TALKS_PER_DAY } from "@/config/team";
import { cityFor } from "./economy";
import {
  addHeadcount,
  adjustPersonSalary,
  areaSalary,
  computePersonProductivity,
  defaultTeam,
  dismissPerson,
  moraleTarget,
  payrollFor,
  personMoodCue,
  personSalary,
  pickTraitForPerson,
  promotePersonToLeader,
  sectorMetricsFor,
  staffingFor,
  stepPeopleMorale,
  stepTeamDrama,
  stepTurnover,
  syncPeopleWithHeadcount,
  talkToPerson,
  totalPeople,
  transferPerson,
  turnoverChance,
} from "./people";

const product = {
  price: 160,
  quality: 72,
  qualityLevel: 1,
  capacityLevel: 1,
  supplier: "balanced" as const,
};

describe("Equipe", () => {
  it("começa com uma pessoa por área na empresa fundada", () => {
    const team = defaultTeam(defaultCompany);
    expect(team.headcount).toEqual({ dev: 1, comercial: 1, operacoes: 1, atendimento: 1 });
    expect(team.unit).toBe(1);
    expect(totalPeople(team)).toBe(4);
    expect(team.people).toHaveLength(4);
    expect(new Set(team.people.map((p) => p.area)).size).toBe(4);
  });

  it("mantém a folha dos cenários reais dentro de 1% da calibração original e cria 4 gestores", () => {
    for (const scenario of realCompanies) {
      const company = companyFromReal(scenario);
      const team = defaultTeam(company);
      const expected = Math.round(scenario.employees * cityFor(company.city).salary * 0.85);
      expect(Math.abs(payrollFor(company, team) - expected) / expected).toBeLessThan(0.01);
      expect(totalPeople(team)).toBeGreaterThan(0);
      expect(team.people).toHaveLength(4);
      expect(team.people.every((p) => p.isManager && p.role === "lider")).toBe(true);
    }
  });

  it("a folha cresce com contratações, nível salarial e inflação", () => {
    const company = { ...defaultCompany, city: "São Paulo" };
    const team = defaultTeam(company);
    const base = payrollFor(company, team);
    expect(base).toBe(Math.round(4800 * (1.15 + 1 + 0.9 + 0.85)));
    expect(payrollFor(company, addHeadcount(team, "operacoes", 1))).toBe(
      base + Math.round(4800 * 0.9),
    );
    expect(payrollFor(company, { ...team, wageLevel: 1.1 })).toBe(Math.round(base * 1.1));
    expect(payrollFor(company, team, 1.05)).toBe(Math.round(base * 1.05));
    expect(areaSalary(company, team, "dev")).toBe(4800 * 1.15);
  });

  it("sem gente em Operações a capacidade instalada não é entregue", () => {
    const team = defaultTeam(defaultCompany);
    expect(staffingFor(product, team, 80)).toMatchObject({
      delivery: 1,
      reach: 1,
      qualityBonus: 0,
      service: 1,
      productivity: 1,
    });
    const understaffed = staffingFor({ ...product, capacityLevel: 4 }, team, 80);
    expect(understaffed.opsNeeded).toBeCloseTo(2.05, 5);
    expect(understaffed.delivery).toBeLessThan(0.9);
    const staffed = staffingFor(
      { ...product, capacityLevel: 4 },
      addHeadcount(team, "operacoes", 2),
      80,
    );
    expect(staffed.delivery).toBeGreaterThan(1);
    expect(staffed.delivery).toBeLessThanOrEqual(1.15);
    const empty = staffingFor(
      product,
      { ...team, headcount: { ...team.headcount, operacoes: 0 } },
      80,
    );
    expect(empty.delivery).toBeCloseTo(0.55, 5);
  });

  it("comercial amplia o alcance, desenvolvimento sustenta a qualidade e a moral move a produtividade", () => {
    const team = defaultTeam(defaultCompany);
    expect(
      staffingFor(product, { ...team, headcount: { ...team.headcount, comercial: 0 } }, 80).reach,
    ).toBe(0.8);
    expect(staffingFor(product, addHeadcount(team, "comercial", 2), 80).reach).toBe(1.2);
    expect(staffingFor(product, addHeadcount(team, "dev", 1), 80).qualityBonus).toBe(3);
    expect(
      staffingFor(product, { ...team, headcount: { ...team.headcount, dev: 0 } }, 80).qualityBonus,
    ).toBe(-6);
    expect(staffingFor(product, team, 100).productivity).toBeCloseTo(1.07, 5);
    expect(staffingFor(product, team, 20).productivity).toBeCloseTo(0.79, 5);
  });

  it("a moral tende a um alvo que depende de salário, reputação e carga", () => {
    const team = defaultTeam(defaultCompany);
    expect(moraleTarget({ team, reputation: 50, utilization: 1 })).toBe(72);
    expect(
      moraleTarget({ team: { ...team, wageLevel: 1.2 }, reputation: 50, utilization: 1 }),
    ).toBe(80);
    expect(moraleTarget({ team, reputation: 80, utilization: 1 })).toBeCloseTo(75.6, 5);
    expect(moraleTarget({ team, reputation: 50, utilization: 2 })).toBe(60);
  });

  it("só há risco de saída com moral baixa, e a saída nomeada remove a pessoa da área", () => {
    expect(turnoverChance(80)).toBe(0);
    expect(turnoverChance(45)).toBe(0);
    expect(turnoverChance(20)).toBeGreaterThan(0);
    expect(turnoverChance(20, 1.5)).toBeGreaterThan(turnoverChance(20));
    const team = defaultTeam(defaultCompany);
    const safe = stepTurnover({ team, morale: 80, multiplier: 1, rng: 7 });
    expect(safe.left).toBeNull();
    let rng = 1;
    let left = null;
    for (let i = 0; i < 200 && !left; i += 1) {
      const step = stepTurnover({ team, morale: 10, multiplier: 1, rng, day: 12 });
      rng = step.rng;
      left = step.left;
      if (left) {
        expect(step.team.headcount[left]).toBe(team.headcount[left] - 1);
        expect(step.person).not.toBeNull();
        expect(step.team.recentDepartures[0]?.name).toBe(step.person?.name);
      }
    }
    expect(left).not.toBeNull();
  });

  it("respeita o teto de 60 fichas individuais e mantém o excedente agregado por setor", () => {
    const base = defaultTeam(defaultCompany);
    const bigHeadcount = {
      ...base,
      headcount: { dev: 20, comercial: 20, operacoes: 15, atendimento: 15 },
    };
    const synced = syncPeopleWithHeadcount({
      team: bigHeadcount,
      day: 10,
      morale: 75,
      rng: 99,
    });
    expect(totalPeople(synced.team)).toBe(70);
    expect(synced.team.people).toHaveLength(MAX_INDIVIDUAL_PEOPLE);
    const metrics = sectorMetricsFor({
      company: defaultCompany,
      product,
      team: synced.team,
      morale: 75,
      day: 10,
    });
    const totalAggregated =
      metrics.dev.aggregatedCount +
      metrics.comercial.aggregatedCount +
      metrics.operacoes.aggregatedCount +
      metrics.atendimento.aggregatedCount;
    expect(totalAggregated).toBe(10);
  });

  it("executa todas as 5 ações individuais de RH respeitando limites, bônus e custos", () => {
    const company = { ...defaultCompany, city: "São Paulo" };
    let team = defaultTeam(company);
    const ana = team.people[0]!;

    // 1. Conversar: sobe moral, revela motivo, respeita cooldown de 30 dias e limite de 3/dia
    const talked = talkToPerson(team, ana.id, 1, { utilization: 1.3 });
    expect(talked.ok).toBe(true);
    expect(talked.person?.morale).toBeGreaterThan(ana.morale);
    expect(talked.concern).toBe("carga");
    team = talked.team;
    expect(talkToPerson(team, ana.id, 5, { utilization: 1 }).ok).toBe(false);

    // Consome as outras 2 conversas do dia e verifica o teto diário de 3
    team = talkToPerson(team, team.people[1]!.id, 1, { utilization: 1 }).team;
    team = talkToPerson(team, team.people[2]!.id, 1, { utilization: 1 }).team;
    expect(team.talksToday).toBe(MAX_TALKS_PER_DAY);
    expect(talkToPerson(team, team.people[3]!.id, 1, { utilization: 1 }).ok).toBe(false);

    // 2. Ajustar salário individual (80% a 130%)
    const baseSal = personSalary(company, team, team.people[0]!);
    const raised = adjustPersonSalary(team, ana.id, 1, 1);
    expect(raised.ok).toBe(true);
    expect(raised.person?.wageLevel).toBe(1.1);
    expect(personSalary(company, raised.team, raised.person!)).toBeGreaterThan(baseSal);
    team = raised.team;

    // 3. Promover a líder: limite 1 por área, +5% efeito, +30% salário
    const beforeReach = staffingFor(product, team, 75, [], 1).reach;
    const comPerson = team.people.find((p) => p.area === "comercial")!;
    const beforeComSalary = personSalary(company, team, comPerson);
    const promoted = promotePersonToLeader(team, comPerson.id, 1);
    expect(promoted.ok).toBe(true);
    expect(promoted.person?.role).toBe("lider");
    expect(personSalary(company, promoted.team, promoted.person!)).toBeCloseTo(
      beforeComSalary * 1.3,
      -1,
    );
    expect(staffingFor(product, promoted.team, 75, [], 1).reach).toBeCloseTo(beforeReach * 1.05, 4);
    // Segundo líder na mesma área é bloqueado
    const hired = syncPeopleWithHeadcount({
      team: addHeadcount(promoted.team, "comercial", 1),
      day: 2,
      morale: 75,
      rng: 5,
    }).team;
    const otherCom = hired.people.find((p) => p.area === "comercial" && p.id !== comPerson.id)!;
    expect(promotePersonToLeader(hired, otherCom.id, 2).ok).toBe(false);
    team = hired;

    // 4. Transferir de área: atualiza headcount e aplica queda temporária por 10 dias
    const opsPerson = team.people.find((p) => p.area === "operacoes")!;
    const transferred = transferPerson(team, opsPerson.id, "dev", 5);
    expect(transferred.ok).toBe(true);
    expect(transferred.team.headcount.operacoes).toBe(team.headcount.operacoes - 1);
    expect(transferred.team.headcount.dev).toBe(team.headcount.dev + 1);
    expect(transferred.person?.transferredUntilDay).toBe(15);
    expect(transferred.person!.productivity).toBeLessThan(opsPerson.productivity);
    team = transferred.team;

    // 5. Demitir: rescisão de 1 salário mensal, remove ficha e reduz headcount
    const victim = team.people.find((p) => p.area === "atendimento")!;
    const expectedSeverance = personSalary(company, team, victim);
    const dismissed = dismissPerson(team, victim.id, company, 6);
    expect(dismissed.ok).toBe(true);
    expect(dismissed.cost).toBe(expectedSeverance);
    expect(dismissed.team.headcount.atendimento).toBe(team.headcount.atendimento - 1);
    expect(dismissed.team.people.some((p) => p.id === victim.id)).toBe(false);
    expect(dismissed.team.recentDepartures[0]?.kind).toBe("demissao");
  });

  it("evolui moral individual e reflete estado do setor (sobrecarregado e crise)", () => {
    const team = defaultTeam(defaultCompany);
    const stepped = stepPeopleMorale({
      team,
      morale: 70,
      reputation: 50,
      utilization: 1,
      day: 2,
      rng: 42,
    });
    expect(stepped.team.people).toHaveLength(4);
    expect(stepped.morale).toBeGreaterThan(0);

    // Operações sobrecarregada quando capacidade > equipe
    const overloaded = sectorMetricsFor({
      company: defaultCompany,
      product: { ...product, capacityLevel: 4 },
      team: stepped.team,
      morale: 75,
      day: 2,
    });
    expect(overloaded.operacoes.status).toBe("sobrecarregado");

    // Setor em crise quando moral média < 40
    const lowMoraleTeam = {
      ...stepped.team,
      people: stepped.team.people.map((p) => (p.area === "dev" ? { ...p, morale: 30 } : p)),
    };
    const crisis = sectorMetricsFor({
      company: defaultCompany,
      product,
      team: lowMoraleTeam,
      morale: 70,
      day: 2,
    });
    expect(crisis.dev.status).toBe("crise");
  });

  it("aplica traços individuais, sinais visuais de humor e dramas do escritório de forma determinística", () => {
    // Sinais visuais de humor (nuvem < 40, café 40..55, calmo >= 56)
    expect(personMoodCue({ morale: 32 })).toBe("nuvem");
    expect(personMoodCue({ morale: 48 })).toBe("cafe");
    expect(personMoodCue({ morale: 75 })).toBe("calmo");

    // Determinismo de pickTraitForPerson
    const t1 = pickTraitForPerson({ id: 7, role: "junior", area: "dev", seed: 1234 });
    const t2 = pickTraitForPerson({ id: 7, role: "junior", area: "dev", seed: 1234 });
    expect(t1).toBe(t2);

    // Estagiário Proativo custa 50% do salário; Sênior Estrela produz mais
    const company = { ...defaultCompany, city: "São Paulo" };
    const team = defaultTeam(company);
    const basePerson = team.people[0]!;
    const intern = { ...basePerson, trait: "estagiario-proativo" as const };
    const star = { ...basePerson, role: "senior" as const, trait: "senior-estrela" as const };
    const regularSenior = { ...basePerson, role: "senior" as const, trait: null };
    expect(personSalary(company, team, intern)).toBe(
      Math.round(personSalary(company, team, basePerson) * 0.5),
    );
    expect(computePersonProductivity(star, 5)).toBeGreaterThan(
      computePersonProductivity(regularSenior, 5),
    );

    // Sênior Estrela com salário < 110% reduz a moral dos colegas do mesmo setor
    const peerA = { ...basePerson, id: 10, area: "dev" as const, morale: 70, trait: null };
    const teamWithStar = {
      ...team,
      wageLevel: 1.0,
      people: [{ ...star, id: 1, area: "dev" as const, morale: 70, wageLevel: 1.0 }, peerA],
    };
    const teamWithoutStar = {
      ...team,
      wageLevel: 1.0,
      people: [
        { ...regularSenior, id: 1, area: "dev" as const, morale: 70, wageLevel: 1.0 },
        peerA,
      ],
    };
    const mWithStar = stepPeopleMorale({
      team: teamWithStar,
      morale: 70,
      reputation: 50,
      utilization: 1,
      day: 10,
      rng: 42,
    });
    const mWithoutStar = stepPeopleMorale({
      team: teamWithoutStar,
      morale: 70,
      reputation: 50,
      utilization: 1,
      day: 10,
      rng: 42,
    });
    const peerWithStar = mWithStar.team.people.find((p) => p.id === 10)!;
    const peerWithoutStar = mWithoutStar.team.people.find((p) => p.id === 10)!;
    expect(peerWithStar.morale).toBeLessThan(peerWithoutStar.morale);

    // stepTeamDrama é determinístico e eventualmente dispara drama nomeado quando há moral baixa / traço
    const dramaTeam = {
      ...team,
      people: [
        { ...intern, id: 1, morale: 34 },
        { ...star, id: 2, morale: 38, wageLevel: 1.0 },
      ],
    };
    let foundDrama = null;
    for (let day = 12; day <= 90 && !foundDrama; day += 1) {
      foundDrama = stepTeamDrama({
        team: dramaTeam,
        rivalNames: ["Lince Tech"],
        day,
        rng: 777,
      });
    }
    expect(foundDrama).not.toBeNull();
    expect(foundDrama?.subject.length).toBeGreaterThan(5);
  });
});
