// Códigos compartilháveis de desafio (seed + cenário + dificuldade), Desafio da Semana
// e frases ácidas do conselho para o card editorial de resultado.

import { defaultCompany, sectors, type Company } from "@/config/game";
import { companyFromReal, realCompanyById, realCompanies } from "@/config/realCompanies";

const DIFFICULTY_TO_CODE: Record<string, string> = {
  Sandbox: "SB",
  Carreira: "CA",
  Hardcore: "HC",
};

const CODE_TO_DIFFICULTY: Record<string, string> = {
  SB: "Sandbox",
  CA: "Carreira",
  HC: "Hardcore",
};

const SECTOR_CODES = new Set<string>(sectors.map((sector) => sector.id.toUpperCase()));

/** Normaliza qualquer semente interna do PRNG para um código curto entre 1000 e 99999. */
export function normalizeChallengeSeed(seed: number): number {
  const positive = Math.abs(Math.trunc(seed)) >>> 0;
  return 1000 + (positive % 99000);
}

export function encodeChallengeCode(input: {
  company: Pick<Company, "sector" | "difficulty" | "realCompanyId">;
  seed: number;
}): string {
  const scenario = (input.company.realCompanyId ?? input.company.sector).toUpperCase();
  const dif = DIFFICULTY_TO_CODE[input.company.difficulty] ?? "CA";
  const num = normalizeChallengeSeed(input.seed);
  return `FUND-${scenario}-${dif}-${num}`;
}

export type DecodedChallenge =
  | {
      ok: true;
      code: string;
      company: Company;
      seed: number;
      title: string;
      subtitle: string;
    }
  | { ok: false; error: string };

export function decodeChallengeCode(raw: string): DecodedChallenge {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  const parts = cleaned.split("-");
  if (parts.length !== 4 || parts[0] !== "FUND") {
    return {
      ok: false,
      error: "Formato inválido. Use algo como FUND-AMBEV-HC-7429 ou FUND-TECH-CA-4821.",
    };
  }
  const [, scenarioRaw, difRaw, seedRaw] = parts;
  if (!scenarioRaw || !difRaw || !seedRaw) {
    return { ok: false, error: "Código incompleto." };
  }
  const difficulty = CODE_TO_DIFFICULTY[difRaw];
  if (!difficulty) {
    return { ok: false, error: "Dificuldade desconhecida. Use SB, CA ou HC." };
  }
  if (!/^\d{4,5}$/.test(seedRaw)) {
    return { ok: false, error: "A semente numérica deve ter 4 ou 5 dígitos." };
  }
  const seed = Number(seedRaw);
  const real = realCompanyById(scenarioRaw.toLowerCase());
  if (real) {
    const company: Company = {
      ...companyFromReal(real),
      difficulty,
      permanentFailure: difficulty === "Hardcore",
    };
    return {
      ok: true,
      code: `FUND-${scenarioRaw}-${difRaw}-${seed}`,
      company,
      seed,
      title: `${real.name} · ${difficulty}`,
      subtitle: `${real.niche} · semente #${seed}`,
    };
  }
  if (SECTOR_CODES.has(scenarioRaw)) {
    const sector = sectors.find((item) => item.id.toUpperCase() === scenarioRaw)!;
    const company: Company = {
      ...defaultCompany,
      name: `Desafio ${sector.name}`,
      slogan: `Semente #${seed} · ${difficulty}`,
      sector: sector.id,
      city: "São Paulo",
      funding: difficulty === "Hardcore" ? 0 : 1,
      difficulty,
      permanentFailure: difficulty === "Hardcore",
    };
    return {
      ok: true,
      code: `FUND-${scenarioRaw}-${difRaw}-${seed}`,
      company,
      seed,
      title: `Fundar em ${sector.name} · ${difficulty}`,
      subtitle: `São Paulo · semente #${seed}`,
    };
  }
  return {
    ok: false,
    error: `Cenário "${scenarioRaw}" não encontrado. Use um setor (TECH, RETAIL, FOOD, INDUSTRY) ou empresa real.`,
  };
}

export type WeeklyChallenge = {
  weekLabel: string;
  code: string;
  title: string;
  pitch: string;
  company: Company;
  seed: number;
};

const WEEKLY_PRESETS: Array<{
  scenario: string;
  difficulty: "Carreira" | "Hardcore";
  headline: string;
  pitch: string;
}> = [
  {
    scenario: "AMBEV",
    difficulty: "Hardcore",
    headline: "Ambev no Hardcore",
    pitch: "Segure a margem continental entre Selic alta, frete rodoviário e verão disputado.",
  },
  {
    scenario: "MAGALU",
    difficulty: "Hardcore",
    headline: "Magalu no Hardcore",
    pitch:
      "Proteja o varejo físico e digital na Black Friday com juros apertados e rivais agressivos.",
  },
  {
    scenario: "TECH",
    difficulty: "Hardcore",
    headline: "SaaS da garagem no Hardcore",
    pitch: "Comece do zero em São Paulo, vença o tubarão do setor e feche o ano no azul.",
  },
  {
    scenario: "NUBANK",
    difficulty: "Carreira",
    headline: "Nubank · Escala e disciplina",
    pitch: "Cresça sem estourar o custo operacional nem perder a reputação no atendimento.",
  },
  {
    scenario: "WEG",
    difficulty: "Hardcore",
    headline: "WEG · Indústria sob pressão",
    pitch: "Entregue contratos B2B com câmbio volátil e logística brasileira testando o prazo.",
  },
  {
    scenario: "FOOD",
    difficulty: "Carreira",
    headline: "Alimentação · Margem e vigilância",
    pitch: "Construa marca forte sem cair em atalhos de matéria-prima nem perder o ponto.",
  },
];

export function weeklyChallenge(now: Date = new Date()): WeeklyChallenge {
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const daysSinceJan1 = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
  const weekNumber = Math.max(1, Math.floor(daysSinceJan1 / 7) + 1);
  const year = now.getUTCFullYear();
  const preset = WEEKLY_PRESETS[(weekNumber + year) % WEEKLY_PRESETS.length]!;
  const seed = normalizeChallengeSeed(year * 137 + weekNumber * 911 + 421);
  const difCode = DIFFICULTY_TO_CODE[preset.difficulty] ?? "HC";
  const code = `FUND-${preset.scenario}-${difCode}-${seed}`;
  const decoded = decodeChallengeCode(code);
  const fallbackCompany: Company = {
    ...companyFromReal(realCompanies[0]!),
    difficulty: preset.difficulty,
  };
  return {
    weekLabel: `Semana ${weekNumber} · ${year}`,
    code,
    title: preset.headline,
    pitch: preset.pitch,
    company: decoded.ok ? decoded.company : fallbackCompany,
    seed,
  };
}

export type CouncilAcidVerdict = {
  author: string;
  role: string;
  quote: string;
};

export function councilAcidQuote(input: {
  kind: "ano" | "falencia";
  profit: number;
  valuation: number;
  reputation: number;
  debt: number;
  days: number;
  seed: number;
}): CouncilAcidVerdict {
  const { kind, profit, reputation, debt, days, seed } = input;
  if (kind === "falencia") {
    const bankQuotes: CouncilAcidVerdict[] = [
      {
        author: "Afonso Rocha",
        role: "Conselheiro financeiro",
        quote:
          debt > 0
            ? "“O deck era impecável. Pena que o banco preferiu cobrar o principal em vez de aplaudir o storytelling.”"
            : "“Queimamos o caixa com convicção de unicórnio e receita de padaria de esquina.”",
      },
      {
        author: "Helena Prado",
        role: "Conselho de Administração",
        quote:
          days < 90
            ? "“Pelo lado positivo, encerramos o trimestre antes mesmo de imprimir o relatório anual.”"
            : "“Sobrevivemos o suficiente para virar estudo de caso — infelizmente no capítulo de gestão de risco.”",
      },
      {
        author: "Marta Teles",
        role: "Conselheira independente",
        quote:
          reputation < 45
            ? "“Quando a reputação e o caixa descem juntos, nem o café da Faria Lima segura a reunião.”"
            : "“Boa marca, operação corajosa e fluxo de caixa poético demais para a Selic brasileira.”",
      },
    ];
    return bankQuotes[Math.abs(seed + days) % bankQuotes.length]!;
  }

  if (profit > 0 && reputation >= 75) {
    return {
      author: "Helena Prado",
      role: "Conselho de Administração",
      quote:
        "“Lucro real, marca respeitada e zero desculpa no slide de EBITDA. A Faria Lima quase não sabe reagir a isso.”",
    };
  }
  if (profit > 0) {
    return {
      author: "Afonso Rocha",
      role: "Conselheiro financeiro",
      quote:
        "“Fechou o ano no azul. Não vamos estourar champanhe ainda, mas já dá para aprovar o café especial na copa.”",
    };
  }
  return {
    author: "Marta Teles",
    role: "Conselheira independente",
    quote:
      "“Sobreviveu a 360 dias no Brasil — o que já vale meio MBA. Agora falta combinar o discurso com o caixa.”",
  };
}
