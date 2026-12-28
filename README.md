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
6. **Resumo do dia** - vendas, gastos, caixa e fatos marcantes. A partida é salva automaticamente ao fim de cada dia.
7. **Salvar e carregar** - o ícone de pasta abre o autosave, os três slots manuais e a exportação e importação em JSON.

## O que já existe

- **Tela inicial e identidade visual** - tema escuro grafite e laranja, números em fonte monoespaçada, botões Novo jogo, Continuar e Carregar partida.
- **Criação de empresa** - wizard de seis etapas com 4 setores, 4 cidades, 3 origens de capital, 3 dificuldades e 4 objetivos.
- **Cenários reais** - dez empresas públicas com escala própria de receita, equipe, caixa, dívida, capacidade e custos. São parâmetros de simulação, não uma cópia contábil das empresas.
- **Relógio e ciclo diário** - expediente de 08:00 às 18:00 (1x dura cerca de 2,5 minutos), pausa, três velocidades e resumo do dia.
- **Escritório vivo** - cena isométrica em SVG com zoom e pan, pessoas animadas e mesa clicável.
- **Computador da mesa** - sete janelas (E-mail, Finanças, Produto, Equipe, Marketing, Mercado e Mapa) e log ao vivo. E-mail, Finanças e Produto têm interação; as demais são de leitura.
- **Produto e operações** - preço, P&D de qualidade, ampliação de capacidade, três fornecedores e alerta de demanda reprimida.
- **Finanças** - caixa em tempo real, histórico de sete dias, DRE mensal, empréstimos e estimativa de valuation.
- **Motor econômico** - demanda B2B e B2C por atratividade (qualidade, reputação e preço), sazonalidade de fim de semana, variação intradiária e gargalo de capacidade.
- **Saves** - autosave ao fim do dia e ao sair da página, três slots manuais e exportar/importar JSON.

Ainda sem efeito prático: os interruptores Pausa automática em crises e Falência permanente, o objetivo escolhido e a macroeconomia dinâmica. Eles entram nas próximas ondas.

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

66 testes em 11 arquivos (`bun run test`) cobrem o motor econômico, o calendário, o PRNG, o ciclo diário, os dez cenários reais, a persistência (autosave, slots e importação inválida) e a interface do diálogo de salvar/carregar e da tela do escritório.

## Decisões de design

- **Calendário de 30 dias** - 12 meses de 30 dias, 360 dias por ano. O dia 1 é uma quinta-feira.
- **Saves locais** - tudo fica no `localStorage` do navegador, com versão e validação. Não há nuvem nem conta no MVP.
- **Carregar pausa a partida** - um save aberto no meio do expediente volta pausado, no mesmo minuto.

## Roadmap

O plano completo está em [roadmap.md](./roadmap.md).

| Onda | Foco | Situação |
| --- | --- | --- |
| 0 | Fundações: saves, calendário, PRNG e store | Concluída |
| 1 | Fase 3: eventos, equipe, marketing, atmosfera e rebalanceamento | Próxima |
| 2 | Fase 4: concorrência, mapa e progressão | Planejada |
| 3 | Fase 5: falência, vitória e polimento | Planejada |

Fora do MVP: contas e saves na nuvem, multiplayer online, executivos-carta, M&A, bolsa e IPO, bots com IA, novos setores e expansão internacional.

## Lovable

O projeto está conectado ao [Lovable](https://lovable.dev/projects/0b48e25e-a198-483d-b287-4d33450341b4): commits na `main` sincronizam com o editor. O badge "Edit with Lovable" do site publicado é controlado pelo Lovable, em Project settings → Publishing → Hide Lovable badge (planos Pro ou superiores).

## Créditos

Feito por Rodrigo Azevedo. Construído sobre React, TanStack, Zustand, Tailwind CSS, Radix UI, Lucide, Framer Motion, Zod e Vitest.
