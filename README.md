<p align="center">
  <img src="./docs/banner.svg" alt="Simulador de Empresas - By Rodrigo: escritório isométrico animado com pessoas trabalhando, monitor de vendas e cartões de caixa e expediente" width="100%">
</p>

# FUNDADOR — Simulação Executiva · By Rodrigo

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

1. **Novo jogo** - crie a própria empresa em seis etapas (identidade, setor, cidade no mapa do Brasil, capital, dificuldade e objetivo) ou assuma um dos dez cenários reais.
2. **Expediente** - das 08:00 às 18:00. Pause com a barra de espaço, acelere em 1x, 2x ou 3x, pule para o resumo ou encerre o dia.
3. **Mesa** - clique na sua mesa para sentar e abrir o computador da empresa. O tempo fica pausado enquanto você trabalha.
4. **Produto** - ajuste o preço com prévia de elasticidade, invista em qualidade, amplie a capacidade e troque de fornecedor.
5. **Finanças** - acompanhe caixa, receita e custo variável em tempo real, o DRE do fechamento mensal e tome empréstimos a Selic mais spread.
6. **Eventos** - chegam como avisos no escritório e no E-mail, com 2 a 4 escolhas, prévia de impacto e prazo. Crises pausam o relógio. "Pular até o próximo evento" avança os dias até a próxima decisão.
7. **Equipe** - contrate e demita por área, ajuste o nível salarial e acompanhe moral, produtividade e risco de saída.
8. **Marketing** - inicie campanhas pagas (redes, influenciadores, eventos e TV) para puxar reputação e demanda.
9. **Mercado** - ranking da região-sede com preço, qualidade e reputação de cada empresa, a sua participação e a cotação da empresa ao vivo.
10. **Mapa** - explore as 20 regiões, compare demanda e concorrência e, a partir da fase PME, abra filiais (aluguel ou compra) e amplie as existentes.
11. **História** - acompanhe as metas do objetivo escolhido, as 24 conquistas e a linha do tempo da empresa. O jogo não termina: as metas dão direção.
12. **Fases e ciclos** - cresça da Garagem à Grande Empresa. Toda semana sai um relatório, todo trimestre há uma Reunião do Conselho e, no fim do ano, uma retrospectiva.
13. **Caixa no vermelho** - 30 dias seguidos de caixa negativo abrem a recuperação judicial: 60 dias para voltar ao azul, com renegociação de dívidas, fechamento de filiais e corte de custos. Depois vem a falência, com autópsia. Com falência permanente, a partida termina; sem ela, a empresa é reorganizada e o jogo continua.
14. **Atalhos** - Ctrl+K abre a paleta de comandos, a barra de espaço pausa e o ícone de alto-falante liga os sons.
15. **Resumo do dia** - vendas, gastos, caixa e fatos marcantes. A partida é salva automaticamente ao fim de cada dia.
16. **Salvar e carregar** - o ícone de pasta abre o autosave, os três slots manuais e a exportação e importação em JSON.

## O que já existe

- **Tela inicial e identidade visual** - estética editorial escura executiva (grafite profundo, ouro fosco e tipografia serifada Fraunces + Manrope + IBM Plex Mono), números tabulares, botões Novo jogo, Continuar e Carregar partida.
- **Criação de empresa** - wizard de seis etapas com 4 setores, 4 cidades (escolhidas no mapa do Brasil), 3 origens de capital, 3 dificuldades e 4 objetivos.
- **Cenários reais** - dez empresas públicas com escala própria de receita, equipe, caixa, dívida, capacidade e custos, exibidas na sede de 4 andares com 1 gestor nomeado por setor. São parâmetros de simulação, não uma cópia contábil das empresas.
- **Relógio e ciclo diário** - expediente de 08:00 às 18:00 (1x dura cerca de 2,5 minutos), pausa, três velocidades, iluminação natural por horário nas janelas e resumo do dia.
- **Escritório vivo por porte e setores** - maquete isométrica em SVG que escala com a fase: Garagem (sala única), Startup (sala ampliada com copa e mesa de reunião), PME (andar com 4 salas distintas por setor, recepção e sala de reunião) e Grande Empresa / Cenários Reais (sede com 4 andares navegáveis por clique e teclado 1–4, setas e Esc). Cada setor tem mobília própria, indicador de estado (normal, sobrecarregado ou em crise) e painel dedicado.
- **Pessoas interativas** - fichas individuais determinísticas até 60 pessoas (com excedente agregado por setor) clicáveis na maquete e na janela Equipe, com cartão individual e 5 ações de RH (conversar com diagnóstico, ajustar salário individual, promover a líder de setor com +5% no efeito da área, transferir de área com adaptação de 10 dias e demitir) com prévia de custo e efeito antes de confirmar.
- **Computador da mesa** - oito janelas (E-mail, Finanças, Produto, Equipe com diretório pesquisável, Marketing, Mercado, Mapa e História), área de trabalho e log ao vivo.
- **Eventos** - catálogo de 60 eventos (gerais, por setor, macroeconômicos e em cadeia) com gatilho aleatório, sazonal, por condição ou em cadeia; escolhas com prévia de impacto, prazo e consequências atrasadas; eventos de equipe e pedidos de demissão citam pessoas reais da empresa.
- **Equipe** - quatro áreas com efeito próprio na operação (desenvolvimento, comercial, operações e atendimento), contratar e demitir, nível salarial global e individual, liderança por setor, moral individual alimentando a moral do setor e da empresa e risco de saída nominal.
- **Marketing** - campanhas pagas e reputação dinâmica (0 a 100), com reflexo no escritório.
- **Atmosfera reativa** - estados calmo, alerta e crise mudam luzes, borda da tela, ritmo das pessoas, empilhadeira em Operações e avisos.
- **Concorrência** - de 3 a 5 empresas rivais por partida, com personalidade (Tubarão, Tradicional, Startup Hype, Premium e Oportunista), entrada e saída do mercado, notícias por e-mail e ranking por região.
- **Regiões e filiais** - 20 regiões (5 por cidade) com demanda, concorrência e presença dos rivais; filiais alugadas ou compradas, ampliáveis, liberadas na fase PME.
- **Progressão** - quatro fases (Garagem, Startup, PME e Grande Empresa) com metas, cutscene, mudança automática da maquete, capacidade e limite de crédito por fase.
- **Ciclos** - relatório semanal, Reunião do Conselho trimestral (no Hardcore, duas advertências seguidas demitem o CEO) e retrospectiva anual.
- **Insolvência** - alerta amarelo, alerta vermelho, recuperação judicial (prazo de 60 dias, renegociação de dívidas, fechamento de filiais e crédito novo bloqueado), falência com autópsia e reorganização quando a falência não é permanente.
- **Conquistas e história** - 27 conquistas (incluindo escuta ativa e formação de liderança), linha do tempo dos fatos marcantes e metas de longo prazo por objetivo, na janela História.
- **Produto e operações** - preço, P&D de qualidade, ampliação de capacidade, três fornecedores e alerta de demanda reprimida.
- **Finanças** - caixa em tempo real, projeção do fechamento, histórico de sete dias, DRE mensal e empréstimos. A cotação da empresa (valuation) fica na janela Mercado, com histórico de 30 dias.
- **Motor econômico** - demanda B2B e B2C por atratividade (qualidade, reputação e preço), sazonalidade de fim de semana, variação intradiária, gargalo de capacidade e participação disputada com os rivais em cada região.
- **Polimento** - paleta de comandos (Ctrl+K), tooltips ricos nos indicadores e no mapa, suporte a `prefers-reduced-motion` e som opcional sintetizado com Web Audio.
- **Saves** - autosave ao fim do dia e ao sair da página, três slots manuais, exportar/importar JSON e migração automática das versões anteriores (save na versão 5, migrando automaticamente da v4).

O jogo não tem fim: os objetivos viram metas de longo prazo e, sem falência permanente, a empresa continua depois de uma falência.

## Arquitetura

```
src/
  engine/       simulação pura: tempo, demanda, finanças e PRNG (sem React)
  config/       números e catálogos de balanceamento (setores, cidades, empresas reais)
  store/        store único da sessão (Zustand) e persistência local
  scenes/       escritório isométrico em SVG
  components/   interface do jogo (computador, wizard, diálogos)
  audio/        sons sintetizados com Web Audio
  routes/       rotas TanStack Start
```

Stack: React 19, TypeScript, TanStack Start e Router, Zustand, Tailwind CSS 4, Framer Motion, react-zoom-pan-pinch, Radix UI, Lucide, Zod e Vitest.

Princípios:

- A simulação em `src/engine` é pura e determinística. O ruído do dia vem de dia e hora; o que é aleatório usa um PRNG com semente guardada no estado da partida.
- O store é a única fonte da verdade da sessão. O save guarda só os dados, validados por schema e com versão.
- O escritório é a tela principal: os sistemas são abertos de dentro dele, não como painéis soltos.

## Testes

203 testes em 23 arquivos (`bun run test`) cobrem o motor econômico, o calendário, o PRNG, o ciclo diário, os dez cenários reais, a persistência (autosave, slots, migração e importação inválida), o motor de eventos, a equipe, o marketing, os rivais, as filiais, as fases, os ciclos, a insolvência, as metas de longo prazo e a interface do computador e da tela do escritório.

O balanceamento tem testes próprios: um ano inteiro nos quatro setores e nos dez cenários reais verifica que, em Carreira, jogar passivamente não multiplica o caixa; em Hardcore, leva à falência; em Arcade, se sustenta; que conduzir a empresa com cuidado faz o caixa crescer sem falir; e que nenhum cenário real quebra jogando com atenção.

## Decisões de design

- **Calendário de 30 dias** - 12 meses de 30 dias, 360 dias por ano. O dia 1 é uma quinta-feira.
- **Saves locais** - tudo fica no `localStorage` do navegador, com versão e validação. Não há nuvem nem conta no MVP.
- **Carregar pausa a partida** - um save aberto no meio do expediente volta pausado, no mesmo minuto.
- **Eventos com prazo** - todo evento expira em até cinco dias, ou no prazo do próprio evento. Ignorar tem consequência.
- **Margem apertada** - a empresa começa com margem baixa e os rivais crescem com o tempo. Em Carreira, jogar passivamente estagna ou quebra; em Hardcore, leva à falência; em Arcade, sustenta.
- **Falência com prazo** - 30 dias de caixa negativo abrem a recuperação judicial; 60 dias depois, a falência. Com falência permanente, a partida termina; sem ela, a empresa é reorganizada (dívidas perdoadas, filiais fechadas, equipe reduzida) e o jogo continua.
- **Sem fim de jogo** - os objetivos viram metas de longo prazo na janela História. Alcançar todas as metas registra a conquista, mas a empresa segue.
- **Metas relativas nos cenários reais** - na empresa fundada, as metas de receita são absolutas (R$ 1 milhão e R$ 5 milhões por ano); nos cenários reais, são 10% e 25% acima da receita anual inicial.
- **Cenários reais calibrados** - as despesas operacionais são dimensionadas para que a margem líquida comece em 12%. São parâmetros de simulação, não uma cópia contábil.
- **Rivais no lugar do índice** - a concorrência deixou de ser um número fixo: cada rival tem estratégia própria de preço, qualidade e marketing, entra e sai do mercado e aparece em notícias.
- **Fases por metas** - Startup pede faturamento acumulado de R$ 100 mil; PME, 15 pessoas e lucro em três meses seguidos; Grande Empresa, R$ 10 milhões de receita anual. Cada fase tem capacidade e limite de crédito próprios.
- **Filiais a partir da fase PME** - a expansão regional vem depois de consolidar a cidade-sede.

## Roadmap

O plano completo está em [roadmap.md](./roadmap.md).

| Onda | Foco | Situação |
| --- | --- | --- |
| 0 | Fundações: saves, calendário, PRNG e store | Concluída |
| 1 | Fase 3: eventos, equipe, marketing, atmosfera e rebalanceamento | Concluída |
| 2 | Fase 4: concorrência, mapa e progressão | Concluída |
| 3 | Fase 5: falência, metas de longo prazo e polimento | Concluída |
| 4A–4C | Pós-MVP: maquetes por porte/setores, pessoas interativas, RH individual e save v5 | Concluída |

O desenho da Fase 5 está em [docs/fase-5-design.md](./docs/fase-5-design.md).

Fora do MVP: contas e saves na nuvem, multiplayer online, executivos-carta, M&A, bolsa e IPO, bots com IA, novos setores e expansão internacional.

## Lovable

O projeto está conectado ao [Lovable](https://lovable.dev/projects/0b48e25e-a198-483d-b287-4d33450341b4): commits na `main` sincronizam com o editor. O badge "Edit with Lovable" do site publicado é controlado pelo Lovable, em Project settings → Publishing → Hide Lovable badge (planos Pro ou superiores).

## Créditos

Feito por Rodrigo Azevedo. Construído sobre React, TanStack, Zustand, Tailwind CSS, Radix UI, Lucide, Framer Motion, Zod e Vitest.
