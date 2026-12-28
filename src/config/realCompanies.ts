import type { Company } from './game';

export type PublicSource = { label: string; url: string };

export type RealCompany = {
  id: string;
  name: string;
  legalName: string;
  symbol: string;
  color: string;
  sector: string;
  niche: string;
  city: string;
  slogan: string;
  description: string;
  annualRevenue: number;
  revenueLabel: string;
  revenueEstimated: boolean;
  employees: number;
  employeeScope: string;
  publicMetric: string;
  scaleLabel: string;
  referencePrice: number;
  unit: string;
  productName: string;
  variableCostRatio: number;
  quality: number;
  reputation: number;
  b2bShare: number;
  startingCash: number;
  startingDebt: number;
  sources: PublicSource[];
};

const usdToBrl = 5.4;

export const realCompanies: RealCompany[] = [
  {
    id: 'spc', name: 'SPC Brasil', legalName: 'SPC Brasil S.A.', symbol: 'SPC', color: '#4f8fc9', sector: 'tech', niche: 'Dados & crédito', city: 'São Paulo',
    slogan: 'Inteligência para decidir com confiança.',
    description: 'Uma datatech brasileira com atuação nacional em análise de crédito, cadastro e recuperação. O desafio é escalar consultas sem perder confiabilidade.',
    annualRevenue: 850_000_000, revenueLabel: '≈ R$ 850 mi/ano · estimativa de simulação', revenueEstimated: true,
    employees: 763, employeeScope: 'colaboradores · referência pública de 2025',
    publicMetric: 'Mais de 600 milhões de consultas por ano e 100 mil empresas atendidas.',
    scaleLabel: 'OPERAÇÃO NACIONAL', referencePrice: 2, unit: 'consultas', productName: 'Consultas e inteligência de crédito', variableCostRatio: 0.32,
    quality: 78, reputation: 76, b2bShare: 0.88, startingCash: 65_000_000, startingDebt: 40_000_000,
    sources: [
      { label: 'SPC Brasil · institucional', url: 'https://www.spcbrasil.com.br/institucional' },
      { label: 'SPC Brasil · capital humano', url: 'https://craft.co/spc-brasil/human-capital' },
    ],
  },
  {
    id: 'serasa', name: 'Serasa Experian', legalName: 'Serasa S.A.', symbol: 'SE', color: '#c65778', sector: 'tech', niche: 'Dados & crédito', city: 'São Paulo',
    slogan: 'Dados que transformam decisões.',
    description: 'A maior datatech do país, com produtos para empresas e consumidores. Escala, recorrência e confiança sustentam a operação.',
    annualRevenue: 5_263_000_000, revenueLabel: 'R$ 5,26 bi/ano · exercício 2025', revenueEstimated: false,
    employees: 7_600, employeeScope: 'colaboradores no Brasil · fonte institucional',
    publicMetric: 'Mais de 7,7 milhões de consultas diárias e 500 mil empresas clientes.',
    scaleLabel: 'OPERAÇÃO NACIONAL', referencePrice: 2, unit: 'consultas', productName: 'Soluções de dados e crédito', variableCostRatio: 0.23,
    quality: 84, reputation: 84, b2bShare: 0.74, startingCash: 620_000_000, startingDebt: 900_000_000,
    sources: [
      { label: 'Serasa · quem somos', url: 'https://www.serasaexperian.com.br/quem-somos/' },
      { label: 'Serasa · demonstrações 2025', url: 'https://balancos.ai/documentos/4bdf2403-ece0-4f0a-a237-db8a2287d80a' },
    ],
  },
  {
    id: 'itau', name: 'Itaú Unibanco', legalName: 'Itaú Unibanco Holding S.A.', symbol: 'itaú', color: '#ec7000', sector: 'tech', niche: 'Banco & serviços financeiros', city: 'São Paulo',
    slogan: 'Feito para você. Feito para o futuro.',
    description: 'Um banco de escala continental. Crédito, serviços, seguros e eficiência operacional disputam a atenção do CEO a cada ciclo.',
    annualRevenue: 184_393_000_000, revenueLabel: 'R$ 184,4 bi/ano · receitas operacionais 2025', revenueEstimated: false,
    employees: 92_470, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: 'Carteira de crédito de R$ 1,5 trilhão e mais de 92 mil colaboradores.',
    scaleLabel: 'GRANDE EMPRESA · S.A.', referencePrice: 1800, unit: 'operações', productName: 'Crédito, serviços e seguros', variableCostRatio: 0.42,
    quality: 82, reputation: 88, b2bShare: 0.42, startingCash: 14_000_000_000, startingDebt: 22_000_000_000,
    sources: [
      { label: 'Itaú · Form 20-F 2025', url: 'https://www.sec.gov/Archives/edgar/data/1132597/000113259726000132/itub-20251231.htm' },
      { label: 'Itaú · relatório 2025', url: 'https://filemanager-cdn.mziq.com/published/42787847-4cf6-4461-94a5-40ed237dca33/d3cd6f8c-6768-405c-bb08-84ab3ffcebb1_itau_unibanco_holding_s.a..pdf' },
    ],
  },
  {
    id: 'nubank', name: 'Nubank', legalName: 'Nu Holdings Ltd.', symbol: 'nu', color: '#8a57d2', sector: 'tech', niche: 'Banco digital', city: 'São Paulo',
    slogan: 'Simplicidade para uma nova relação com o dinheiro.',
    description: 'Uma plataforma financeira digital com crescimento acelerado. A escala vem da base de clientes, da tecnologia e da disciplina de risco.',
    annualRevenue: 15_774_741_000 * usdToBrl, revenueLabel: 'US$ 15,77 bi/ano · ≈ R$ 85,2 bi · 2025', revenueEstimated: true,
    employees: 10_027, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: '131 milhões de clientes e mais de 10 mil colaboradores.',
    scaleLabel: 'PLATAFORMA GLOBAL', referencePrice: 950, unit: 'operações', productName: 'Conta, cartão e crédito digital', variableCostRatio: 0.58,
    quality: 86, reputation: 85, b2bShare: 0.12, startingCash: 6_500_000_000, startingDebt: 8_000_000_000,
    sources: [
      { label: 'Nu Holdings · Form 20-F 2025', url: 'https://www.sec.gov/Archives/edgar/data/1691493/000129281426002166/nuform20f_2025.htm' },
      { label: 'Nu Holdings · resultados 2025', url: 'https://www.sec.gov/Archives/edgar/data/1691493/000129281426000501/nu20260225_6k.htm' },
    ],
  },
  {
    id: 'mercadolivre', name: 'Mercado Livre', legalName: 'MercadoLibre, Inc.', symbol: 'MELI', color: '#e7b83e', sector: 'retail', niche: 'Marketplace & fintech', city: 'São Paulo',
    slogan: 'O comércio e as finanças da América Latina.',
    description: 'Marketplace, logística, publicidade e Mercado Pago em uma mesma operação. Cada pedido depende de uma rede regional complexa.',
    annualRevenue: 28_893_000_000 * usdToBrl, revenueLabel: 'US$ 28,89 bi/ano · ≈ R$ 156,0 bi · 2025', revenueEstimated: true,
    employees: 123_670, employeeScope: 'colaboradores na América Latina · 2025',
    publicMetric: 'Mais de 123 mil colaboradores e operação de comércio e fintech em toda a América Latina.',
    scaleLabel: 'PLATAFORMA CONTINENTAL', referencePrice: 220, unit: 'pedidos', productName: 'Marketplace, logística e serviços financeiros', variableCostRatio: 0.55,
    quality: 83, reputation: 87, b2bShare: 0.18, startingCash: 12_000_000_000, startingDebt: 18_000_000_000,
    sources: [
      { label: 'MercadoLibre · Form 10-K 2025', url: 'https://www.sec.gov/Archives/edgar/data/1099590/000109959026000006/meli-20251231.htm' },
      { label: 'Mercado Libre · resultados 2025', url: 'https://news.mercadolibre.com/en/financial-results-fourth-quarter-2025' },
    ],
  },
  {
    id: 'magalu', name: 'Magalu', legalName: 'Magazine Luiza S.A.', symbol: 'M', color: '#3d87d8', sector: 'retail', niche: 'Varejo físico & digital', city: 'São Paulo',
    slogan: 'Gente que gosta de gente.',
    description: 'Uma rede nacional de lojas, e-commerce e marketplace. O jogo começa com capilaridade, estoque e uma operação que precisa proteger margem.',
    annualRevenue: 39_400_000_000, revenueLabel: '≈ R$ 39,4 bi/ano · receita-base de simulação', revenueEstimated: true,
    employees: 41_441, employeeScope: 'colaboradores · fonte institucional 2025',
    publicMetric: 'R$ 64,7 bilhões em vendas totais e 1.246 lojas físicas em 2025.',
    scaleLabel: 'REDE NACIONAL', referencePrice: 180, unit: 'vendas', productName: 'Varejo físico, digital e marketplace', variableCostRatio: 0.694,
    quality: 76, reputation: 82, b2bShare: 0.08, startingCash: 8_000_000_000, startingDebt: 7_000_000_000,
    sources: [
      { label: 'Magalu · relatório da administração 2025', url: 'https://ri.magazineluiza.com.br/Show/Download.aspx?Arquivo=VAi3DJQ90Rkp5wXtcpl6IA%3D%3D' },
      { label: 'Magalu · cultura e valores', url: 'https://ri.magazineluiza.com.br/ShowCanal/Cultura-e-Valores?=pTwUM2ztuB%2FVMoynqHP+6Q%3D%3D&linguagem=pt' },
    ],
  },
  {
    id: 'johnson', name: 'Johnson & Johnson', legalName: 'Johnson & Johnson', symbol: 'J&J', color: '#d94c55', sector: 'industry', niche: 'Saúde & tecnologia médica', city: 'São Paulo',
    slogan: 'Ciência a serviço da saúde.',
    description: 'Uma companhia global de medicamentos e tecnologia médica. Pesquisa, qualidade e distribuição sustentam uma operação de altíssima complexidade.',
    annualRevenue: 94_193_000_000 * usdToBrl, revenueLabel: 'US$ 94,19 bi/ano · ≈ R$ 508,6 bi · 2025', revenueEstimated: true,
    employees: 138_200, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: 'Mais de 138 mil colaboradores e vendas globais de US$ 94,2 bilhões.',
    scaleLabel: 'CORPORAÇÃO GLOBAL', referencePrice: 4200, unit: 'lotes', productName: 'Medicamentos e tecnologia médica', variableCostRatio: 0.321,
    quality: 92, reputation: 90, b2bShare: 0.78, startingCash: 38_000_000_000, startingDebt: 55_000_000_000,
    sources: [
      { label: 'Johnson & Johnson · relatório anual 2025', url: 'https://www.jnj.com/download/johnson-johnson-2025-annual-report' },
      { label: 'Johnson & Johnson · Form 10-K 2025', url: 'https://www.sec.gov/Archives/edgar/data/200406/000020040626000016/jnj-20251228.htm' },
    ],
  },
  {
    id: 'kenvue', name: 'Kenvue', legalName: 'Kenvue Inc.', symbol: 'K', color: '#5b9c85', sector: 'industry', niche: 'Saúde & consumo', city: 'São Paulo',
    slogan: 'Cuidado todos os dias.',
    description: 'A companhia por trás de Johnson’s, Neutrogena, Listerine e Aveeno. Marcas fortes e distribuição global definem o ritmo da operação.',
    annualRevenue: 15_124_000_000 * usdToBrl, revenueLabel: 'US$ 15,12 bi/ano · ≈ R$ 81,7 bi · 2025', revenueEstimated: true,
    employees: 22_000, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: 'Marcas como Johnson’s, Neutrogena e Listerine, com 22 mil colaboradores.',
    scaleLabel: 'CORPORAÇÃO GLOBAL', referencePrice: 95, unit: 'unidades', productName: 'Saúde e cuidados pessoais', variableCostRatio: 0.419,
    quality: 88, reputation: 86, b2bShare: 0.36, startingCash: 5_500_000_000, startingDebt: 7_500_000_000,
    sources: [
      { label: 'Kenvue · relatório anual 2025', url: 'https://s202.q4cdn.com/991673667/files/doc_financials/2025/ar/Annual-Report-KVUE_AR_2025_WO20_WR.pdf' },
      { label: 'Kenvue · vendas por região 2025', url: 'https://www.sec.gov/Archives/edgar/data/1944048/000194404826000030/R121.htm' },
    ],
  },
  {
    id: 'ambev', name: 'Ambev', legalName: 'Ambev S.A.', symbol: 'AB', color: '#d8a52f', sector: 'food', niche: 'Bebidas & distribuição', city: 'São Paulo',
    slogan: 'Marcas que fazem parte da vida.',
    description: 'Produção e distribuição de bebidas em escala continental. Volume, custo logístico e sazonalidade tornam cada decisão operacional relevante.',
    annualRevenue: 88_242_500_000, revenueLabel: 'R$ 88,24 bi/ano · vendas líquidas 2025', revenueEstimated: false,
    employees: 39_606, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: 'R$ 88,2 bilhões de vendas líquidas e quase 40 mil colaboradores.',
    scaleLabel: 'INDÚSTRIA CONTINENTAL', referencePrice: 28, unit: 'unidades', productName: 'Bebidas e distribuição', variableCostRatio: 0.486,
    quality: 84, reputation: 88, b2bShare: 0.58, startingCash: 8_500_000_000, startingDebt: 10_000_000_000,
    sources: [
      { label: 'Ambev · Form 20-F 2025', url: 'https://www.sec.gov/Archives/edgar/data/1565025/000129281426000640/abevform20f_2025.htm' },
      { label: 'Ambev · demonstrações 2025', url: 'https://www.sec.gov/Archives/edgar/data/1565025/000129281426000640/R2.htm' },
    ],
  },
  {
    id: 'weg', name: 'WEG', legalName: 'WEG S.A.', symbol: 'WEG', color: '#4384b8', sector: 'industry', niche: 'Eletroeletrônicos & automação', city: 'São Paulo',
    slogan: 'Tecnologia para um mundo mais eficiente.',
    description: 'Motores, automação e soluções para energia. Uma indústria global com forte investimento em P&D e presença comercial em mais de 135 países.',
    annualRevenue: 40_800_000_000, revenueLabel: 'R$ 40,8 bi/ano · receita líquida 2025', revenueEstimated: false,
    employees: 49_000, employeeScope: 'colaboradores no mundo · 2025',
    publicMetric: 'Operações industriais em 18 países e presença comercial em mais de 135.',
    scaleLabel: 'INDÚSTRIA GLOBAL', referencePrice: 6800, unit: 'equipamentos', productName: 'Motores, automação e energia', variableCostRatio: 0.6,
    quality: 91, reputation: 88, b2bShare: 0.9, startingCash: 4_500_000_000, startingDebt: 5_500_000_000,
    sources: [
      { label: 'WEG · relatório anual integrado 2025', url: 'https://api.mziq.com/mzfilemanager/v2/d/50c1bd3e-8ac6-42d9-884f-b9d69f690602/9f3d5eb3-6642-3023-2b15-a97f91879b09?origin=2' },
      { label: 'WEG · perfil corporativo', url: 'https://ri.weg.net/a-weg/perfil-corporativo/' },
    ],
  },
];

export function realCompanyById(id?: string) {
  return realCompanies.find((company) => company.id === id);
}

export function companyFromReal(scenario: RealCompany): Company {
  return {
    name: scenario.name,
    slogan: scenario.slogan,
    color: scenario.color,
    symbol: scenario.symbol,
    sector: scenario.sector,
    city: scenario.city,
    funding: 0,
    difficulty: 'Carreira',
    goal: 'Crescimento de escala',
    autoPause: true,
    macro: true,
    permanentFailure: false,
    realCompanyId: scenario.id,
  };
}

export function compactMoney(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000_000) return `R$ ${(value / 1_000_000_000).toFixed(1).replace('.', ',')} bi`;
  if (absolute >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  return `R$ ${Math.round(value / 1000)} mil`;
}
