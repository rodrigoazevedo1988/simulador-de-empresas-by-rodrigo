<p align="center">
  <img src="./docs/banner.svg" alt="Simulador de Empresas - By Rodrigo: escritório isométrico animado com pessoas trabalhando, monitor de vendas e cartões de caixa e expediente" width="100%">
</p>

# Simulador de Empresas - By Rodrigo

Jogo de gestão corporativa para navegador. Você funda (ou assume) uma empresa e conduz cada dia de dentro do escritório: o relógio corre, as pessoas chegam, as vendas entram em tempo real e cada decisão mexe no caixa, na equipe e no mercado.

- **4 setores** - Tecnologia, Varejo, Alimentação e Indústria
- **4 cidades** - São Paulo, Campinas, Curitiba e Belo Horizonte
- **10 cenários de empresas reais** - SPC Brasil, Serasa, Itaú, Nubank, Mercado Livre, Magalu, Johnson & Johnson, Kenvue, Ambev e WEG, com fontes públicas e estimativas sinalizadas
- **3 dificuldades** - Arcade, Carreira e Hardcore

## Como rodar

Pré-requisitos: Node.js 22 ou superior (testado com v24.22.2) e [bun](https://bun.sh) 1.2 ou superior.

```sh
bun install
bun run dev      # http://localhost:8080
```

| Script | O que faz |
| --- | --- |
| `bun run dev` | Servidor de desenvolvimento |
| `bun run build` | Build de produção (TanStack Start + Nitro) |
| `bun run preview` | Visualiza o build gerado |
| `bun run test` | Testes automatizados (Vitest) |
| `bun run lint` | ESLint com Prettier |

## Como jogar

1. **Novo jogo** - crie a própria empresa em seis etapas (identidade, setor, cidade, capital, dificuldade e objetivo) ou assuma um dos dez cenários reais.
2. **Expediente** - das 08:00 às 18:00. Pause com a barra de espaço, acelere em 1x, 2x ou 3x, pule para o resumo ou encerre o dia.
3. **Mesa** - clique na sua mesa para sentar e abrir o computador da empresa. O tempo fica pausado enquanto você trabalha.
4. **Produto** - ajuste o preço com prévia de elasticidade, invista em qualidade, amplie a capacidade e troque de fornecedor.
5. **Finanças** - acompanhe caixa, receita e custo variável em tempo real, o DRE do fechamento mensal e tome empréstimos a Selic mais spread.
6. **Eventos** - chegam como avisos no escritório e no E-mail, com 2 a 4 escolhas, prévia de impacto e prazo. Crises pausam o relógio. "Pular até o próximo evento" avança os dias até a próxima decisão.
7. **Equipe** - contrate e demita por área, ajuste o nível salarial e acompanhe moral, produtividade e risco de saída.
8. **Marketing** - inicie campanhas pagas (redes, influenciadores, eventos e TV) para puxar reputação e demanda.
9. **Resumo do dia** - vendas, gastos, caixa e fatos marcantes. A partida é salva automaticamente ao fim de cada dia.
10. **Salvar e carregar** - o ícone de pasta abre o autosave, os três slots manuais e a exportação e importação em JSON.

## O que já existe

- **Tela inicial e identidade visual** - tema escuro grafite e laranja, números em fonte monoespaçada, botões Novo jogo, Continuar e Carregar partida.
- **Criação de empresa** - wizard de seis etapas com 4 setores, 4 cidades, 3 origens de capital, 3 dificuldades e 4 objetivos.
- **Cenários reais** - dez empresas públicas com escala própria de receita, equipe, caixa, dívida, capacidade e custos. São parâmetros de simulação, não uma cópia contábil das empresas.
- **Relógio e ciclo diário** - expediente de 08:00 às 18:00 (1x dura cerca de 2,5 minutos), pausa, três velocidades e resumo do dia.
- **Escritório vivo** - cena isométrica em SVG com zoom e pan, pessoas animadas e mesa clicável.
- **Computador da mesa** - sete janelas (E-mail, Finanças, Produto, Equipe, Marketing, Mercado e Mapa) e log ao vivo. E-mail, Finanças, Produto, Equipe e Marketing têm interação; Mercado e Mapa são de leitura.
- **Eventos** - catálogo de 60 eventos (gerais, por setor, macroeconômicos e em cadeia) com gatilho aleatório, sazonal, por condição ou em cadeia; escolhas com prévia de impacto, prazo e consequências atrasadas; notificações flutuantes no escritório.
- **Equipe** - quatro áreas com efeito próprio na operação (desenvolvimento, comercial, operações e atendimento), contratar e demitir, nível salarial, moral com risco de saída e impacto na capacidade e na demanda.
- **Marketing** - campanhas pagas e reputação dinâmica (0 a 100), com reflexo no escritório.
- **Atmosfera reativa** - estados calmo, alerta e crise mudam luzes, borda da tela, ritmo das pessoas e avisos.
- **Produto e operações** - preço, P&D de qualidade, ampliação de capacidade, três fornecedores e alerta de demanda reprimida.
- **Finanças** - caixa em tempo real, projeção do fechamento, histórico de sete dias, DRE mensal, empréstimos e estimativa de valuation.
- **Motor econômico** - demanda B2B e B2C por atratividade (qualidade, reputação e preço), sazonalidade de fim de semana, variação intradiária, gargalo de capacidade e concorrência que cresce com o tempo.
- **Saves** - autosave ao fim do dia e ao sair da página, três slots manuais e exportar/importar JSON.

Ainda sem efeito prático: o objetivo escolhido e o interruptor Falência permanente. Eles entram nas próximas ondas.

## Arquitetura

```
src/
  engine/       simulação pura: tempo, demanda, finanças e PRNG (sem React)
  config/       números e catálogos de balanceamento (setores, cidades, empresas reais)
  store/        store único da sessão (Zustand) e persistência local
  scenes/       escritório isométrico em SVG
  components/   interface do jogo (computador, wizard, diálogos)
  routes/       rotas TanStack Start
```

Stack: React 19, TypeScript, TanStack Start e Router, Zustand, Tailwind CSS 4, Framer Motion, react-zoom-pan-pinch, Radix UI, Lucide, Zod e Vitest.

Princípios:

- A simulação em `src/engine` é pura e determinística. O ruído do dia vem de dia e hora; o que é aleatório usa um PRNG com semente guardada no estado da partida.
- O store é a única fonte da verdade da sessão. O save guarda só os dados, validados por schema e com versão.
- O escritório é a tela principal: os sistemas são abertos de dentro dele, não como painéis soltos.

## Testes

120 testes em 17 arquivos (`bun run test`) cobrem o motor econômico, o calendário, o PRNG, o ciclo diário, os dez cenários reais, a persistência (autosave, slots, migração e importação inválida), o motor de eventos, a equipe, o marketing e a interface do computador e da tela do escritório.

O balanceamento tem testes próprios: um ano inteiro nos quatro setores verifica que, em Carreira, jogar passivamente não multiplica o caixa; em Hardcore, leva à falência; em Arcade, se sustenta; e que conduzir a empresa com cuidado faz o caixa crescer.

## Decisões de design

- **Calendário de 30 dias** - 12 meses de 30 dias, 360 dias por ano. O dia 1 é uma quinta-feira.
- **Saves locais** - tudo fica no `localStorage` do navegador, com versão e validação. Não há nuvem nem conta no MVP.
- **Carregar pausa a partida** - um save aberto no meio do expediente volta pausado, no mesmo minuto.
- **Eventos com prazo** - todo evento expira em até cinco dias, ou no prazo do próprio evento. Ignorar tem consequência.
- **Margem apertada** - a empresa começa com margem baixa e a concorrência cresce com o tempo. Em Carreira, jogar passivamente estagna; em Hardcore, leva à falência; em Arcade, sustenta.
- **Cenários reais calibrados** - as despesas operacionais são dimensionadas para que a margem líquida comece em 15%. São parâmetros de simulação, não uma cópia contábil.

## Roadmap

O plano completo está em [roadmap.md](./roadmap.md).

| Onda | Foco | Situação |
| --- | --- | --- |
| 0 | Fundações: saves, calendário, PRNG e store | Concluída |
| 1 | Fase 3: eventos, equipe, marketing, atmosfera e rebalanceamento | Concluída |
| 2 | Fase 4: concorrência, mapa e progressão | Próxima |
| 3 | Fase 5: falência, vitória e polimento | Planejada |

Fora do MVP: contas e saves na nuvem, multiplayer online, executivos-carta, M&A, bolsa e IPO, bots com IA, novos setores e expansão internacional.

## Lovable

O projeto está conectado ao [Lovable](https://lovable.dev/projects/0b48e25e-a198-483d-b287-4d33450341b4): commits na `main` sincronizam com o editor. O badge "Edit with Lovable" do site publicado é controlado pelo Lovable, em Project settings → Publishing → Hide Lovable badge (planos Pro ou superiores).

## Créditos

Feito por Rodrigo Azevedo. Construído sobre React, TanStack, Zustand, Tailwind CSS, Radix UI, Lucide, Framer Motion, Zod e Vitest.
