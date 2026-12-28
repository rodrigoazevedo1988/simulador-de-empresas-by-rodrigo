# Fase 5 — falência, metas de longo prazo e polimento

Desenho aprovado em 28/12/2026. Decisões do usuário:

- **Falência**: escalada com prazo e reorganização. Com "Falência permanente" ligado, a partida termina; desligado, a empresa é reorganizada e o jogo continua.
- **Vitória**: não existe fim de jogo. Os objetivos viram metas de longo prazo na janela História.
- **Polimento**: paleta de comandos (Ctrl+K), tooltips ricos e som opcional sintetizado.
- **Processo**: implementação direta, com commit e push na `main`, como nas ondas anteriores.

## 1. Insolvência

Motor puro em `src/engine/insolvency.ts`.

Níveis: `estavel` → `amarelo` → `vermelho` → `recuperacao` → `falencia`.

| Nível                | Condição                                       | Efeito                                                         |
| -------------------- | ---------------------------------------------- | -------------------------------------------------------------- |
| Amarelo              | Projeção do mês fecha negativa, caixa positivo | Aviso do CFO (já existe)                                       |
| Vermelho             | Caixa negativo                                 | Contagem de dias; e-mail do CFO (já existe)                    |
| Recuperação judicial | 30 dias seguidos com caixa negativo            | Prazo de 60 dias; novo crédito bloqueado; plano de recuperação |
| Falência             | Prazo encerrado com caixa ainda negativo       | Autópsia; fim de jogo ou reorganização                         |

Regras:

- A contagem do vermelho zera quando o caixa volta a ficar positivo.
- A recuperação termina quando o caixa fecha positivo em qualquer dia do prazo.
- Durante a recuperação, o jogador pode renegociar as dívidas uma vez (prazo dobrado, +2 p.p. de juros) e fechar filiais (aluguel: multa de um mês; imóvel próprio: venda por metade do valor de compra). Demissões, nível salarial, preço e campanhas continuam disponíveis.
- A falência bloqueia todas as ações até a decisão do jogador.

Reorganização (quando "Falência permanente" está desligado):

- Dívidas perdoadas e caixa zerado.
- Filiais fechadas.
- Equipe reduzida à metade por área, com piso de uma pessoa por área.
- Reputação −30 (mínimo 10) e moral −15 (mínimo 25).
- Fase recalculada sem receita anual e sem meses lucrativos; capacidade limitada ao teto da nova fase.

Autópsia: relatório com tempo de operação, caixa, dívida, receita acumulada, meses no vermelho, causas prováveis (custos fixos acima do lucro bruto, dívida, marca fraca, moral baixa, filiais) e lições.

## 2. Metas de longo prazo

Motor puro em `src/engine/goals.ts`; definições em `src/config/goals.ts`.

- O jogo não termina. Cada objetivo tem duas metas, com progresso e marcação de "alcançada".
- Ao alcançar uma meta: registro na linha do tempo e aviso. Quando todas as metas do objetivo são alcançadas, a linha do tempo registra "Objetivo concluído".
- Contadores mensais: meses seguidos como líder com participação na meta, meses seguidos com margem na meta, meses seguidos com receita na meta. Dias sem falência é contador diário, zerado na falência.

| Objetivo                | Metas                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| Crescimento de escala   | Chegar a Grande Empresa; sustentar receita anual de R$ 20 milhões por 3 meses |
| Sobrevivência           | Três anos de operação sem falir                                               |
| Domínio de mercado      | Liderar a região-sede; manter 40% ou mais de participação por 3 meses         |
| Otimização e eficiência | Margem líquida de 20% ou mais por 6 meses; receita anual de R$ 2 milhões      |

Nos cenários reais, as metas de receita são relativas à escala inicial (50% e 20% acima da receita anual inicial). Os números absolutos são calibrados com a sonda de um ano.

## 3. Polimento

- **Paleta de comandos**: `Ctrl+K` abre uma lista filtrável (cmdk) com abrir janelas, pausar, velocidades, encerrar dia, pular para o resumo, pular até o próximo evento, salvar e carregar, ajuda e som.
- **Tooltips ricos**: componente próprio sobre o tooltip do Radix, aplicado aos indicadores do cabeçalho, aos controles do tempo e aos pins do mapa.
- **Som opcional**: módulo `src/audio/sound.ts` com Web Audio, sem arquivos de áudio. Sons de venda, e-mail, alerta, fim do dia, conquista e clique. Preferência no `localStorage`, desligada por padrão, com interruptor no cabeçalho.
- **Pendências da Onda 2**: etapa Cidade do Novo jogo com rodapé fixo e mapa mais compacto; janela Mercado em tela estreita com mais espaço para os nomes.

## 4. Estado e save

- `GameData` ganha `insolvency` (nível, contadores, prazo, renegociação) e `goalState` (contadores, metas alcançadas, escala inicial). `CompanyStats` ganha `bankruptcies`.
- Save na versão 4, com migração automática das versões 1, 2 e 3.
- Campos transitórios: `recoveryDialog` (aviso de entrada em recuperação).
- Fim de jogo: `board.dismissed` (demissão no Hardcore) ou `insolvency.level === "falencia"`.

## 5. Interface

- `InsolvencyDialogs.tsx`: aviso de recuperação judicial, faixa com dias restantes, tela de autópsia.
- `HistoryWindow.tsx`: painel de metas do objetivo.
- `Computer.tsx` e `MapWindow.tsx`: renegociar dívidas e fechar filial.
- `CommandPalette.tsx`, `RichTooltip.tsx`, `src/audio/sound.ts`.
- `Game.tsx`: liga os diálogos, a faixa, a paleta, os tooltips e o som.

## 6. Balanceamento e validação

- Testes de um ano em `balance.test.ts`: 4 setores × 3 dificuldades (passivo e ativo) e os 10 cenários reais, com a nova escalada.
- Testes de unidade de insolvência e metas; testes de integração no store (`phase5.test.ts`).
- Verificação final: `tsc`, testes, build, ESLint dos arquivos novos e conferência visual em Chrome headless.
