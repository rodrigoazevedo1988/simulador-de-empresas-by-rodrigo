# MVP — Simulador de Empresas - By Rodrigo

## Fase 1 — concluída
- [x] Tema, tela inicial e escritório vivo em SVG.
- [x] Criação da empresa em seis etapas.
- [x] Relógio, velocidades, pausa e ciclo diário com resumo.
- [x] Testes do motor e verificação no navegador.

## Fase 2 — concluída
- [x] Motor de demanda B2B/B2C, capacidade e vendas em tempo real.
- [x] Computador da mesa com Finanças, Produto, E-mail e log ao vivo.
- [x] Preço, qualidade, fornecedores, empréstimos e DRE mensal.
- [x] Resumo diário econômico, testes e verificação no navegador.

## Cenários reais — concluído
- [x] Dez empresas reais de diferentes nichos no Novo jogo.
- [x] Dados públicos, fontes e estimativas identificadas.
- [x] Escala de receita, equipe, caixa, dívida, capacidade e custos integrada à simulação.
- [x] Testes dos dez cenários e verificação no navegador.

## Onda 0 — Fundações — concluída
- [x] PRNG com semente no estado: eventos aleatórios reproduzíveis ao salvar e carregar.
- [x] Calendário do jogo com meses de 30 dias (12 × 30 = 360), sem alterar a economia.
- [x] Autosave ao fim de cada dia e ao sair da página, três slots manuais e exportar/importar JSON.
- [x] "Carregar partida" funcional no menu inicial e dentro do jogo.
- [x] Seletores por fatia no store: só o relógio e a barra de progresso mudam a cada quadro.
- [x] Textos sem menção a fases e ícone de animações corrigido.

## Onda 1 — Fase 3: eventos, equipe e marketing — concluída
- [x] Sistema de eventos (aleatório, sazonal, condição e cadeia) com 2–4 escolhas, prévia de impacto, prazos e consequências atrasadas.
- [x] Catálogo de 60 eventos (gerais, por setor, macroeconômicos e em cadeia).
- [x] "Pular até o próximo evento", pausa automática em crises e notificações flutuantes no escritório.
- [x] RH completo: contratar/demitir por área, nível salarial, moral, produtividade, risco de saída e reação no escritório.
- [x] Marketing completo: campanhas pagas, reputação dinâmica e reflexo visual.
- [x] Atmosfera reativa do escritório (calmo, alerta, crise).
- [x] Rebalanceamento do loop central: em Carreira o jogo passivo estagna, em Hardcore leva à falência e em Arcade se sustenta (testes de um ano nos quatro setores).
- [x] Macroeconomia dinâmica (Selic, inflação e câmbio) e concorrência crescente no lugar do índice fixo.

## Onda 2 — Fase 4: concorrência, mapa e progressão — concluída
- [x] 3–5 bots com personalidade, notícias, e-mails e ranking.
- [x] Mapa interativo com heatmap de demanda, pins e filiais (aluguel ou compra).
- [x] Progressão de fases (Garagem → Startup → PME → Grande Empresa) com mudança visual.
- [x] Ciclos maiores: relatório semanal, Reunião do Conselho trimestral e retrospectiva anual.
- [x] Conquistas, linha do tempo e valuation ao vivo.
- [x] Cidade escolhida no mapa e visual distinto entre Varejo e Indústria.

## Onda 3 — Fase 5: falência, metas de longo prazo e polimento — concluída
- [x] Alerta amarelo → alerta vermelho → recuperação judicial → falência → autópsia.
- [x] Metas de longo prazo ligadas ao objetivo escolhido, sem fim de jogo (sandbox).
- [x] Paleta de comandos (Ctrl+K), tooltips ricos e som opcional.
- [x] Balanceamento de um ano validado por teste (4 setores × 3 dificuldades + 10 cenários).

## Onda 4A, 4B e 4C — Pós-MVP: maquetes por setores e pessoas interativas — concluída
- [x] Maquetes por porte em SVG isométrico: Garagem, Startup (copa + mesa de reunião), PME (4 salas por setor + recepção + reunião) e Grande Empresa / Cenários Reais (sede de 4 andares navegáveis por clique e teclado 1–4, setas e Esc).
- [x] Identidade visual por setor (Desenvolvimento, Comercial, Operações com empilhadeira animada e Atendimento), iluminação natural por horário e painel do setor com estado (normal, sobrecarregado, em crise).
- [x] Fichas individuais determinísticas (até 60 em empresas fundadas + excedente agregado; 4 gestores nomeados em cenários reais) com moral individual, turnover nominal e eventos referenciando pessoas reais.
- [x] Cartão da pessoa com todas as 5 ações de RH (conversar, salário individual, promover a líder +5%/+30%, transferir com adaptação de 10 dias e demitir) com prévia de custo e efeito.
- [x] Diretório pesquisável e filtrável na janela Equipe, novas conquistas e save versão 5 com migração automática da versão 4.

## Fora do MVP
- Contas, saves na nuvem e multiplayer online (v2/v3).
- Executivos-carta, M&A, bolsa e IPO (v2).
- Bots e consultor com IA, DLC Vida do CEO, novos setores e expansão internacional (v3).
