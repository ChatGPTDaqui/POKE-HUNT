# Recompensas diárias e mensais (01/12/2026)

Pedido do dono: melhorar por completo as recompensas de login (diárias e mensais), tanto os prêmios quanto o visual.

## Pesquisa (resumo)

- **Calendário × sequência:** calendário mensal com o mês inteiro à vista gera antecipação; sequência estimula hábito. Muitos jogos usam os dois juntos. Punir dia perdido é escolha de design; aqui o dono já decidiu **não zerar** (o prêmio é por dia coletado).
- **Progressão:** prêmio que cresce ao longo do mês e marcos fortes (fim de semana/mês) separam os jogos com melhor retenção.
- **Variedade:** dias idênticos cansam; misturar prêmios previsíveis com dias de destaque.
- **Momento da coleta:** a coleta é o produto. Juice curto (pulso no botão pronto, carimbo no dia coletado, revelação rápida), separado da lógica que credita, e que não canse no dia 30.

Fontes: [Game Developer — the science & craft of daily rewards](https://www.gamedeveloper.com/business/the-science-craft-of-designing-daily-rewards-and-why-ftp-games-need-them) · [ironSource — estratégias de daily login](https://medium.com/ironsource-levelup/keeping-players-engaged-common-strategies-for-daily-login-by-top-studios-b20d9b595035) · [GameRefinery — progressão em daily rewards](https://www.gamerefinery.com/feature-spotlight-progression-daily-rewards/) · [Unity — Daily Rewards](https://docs.unity.com/en-us/services/solutions/daily-rewards) · [DEV — the reward moment is the product](https://dev.to/patilrb/the-reward-moment-is-the-product-43h6) · [Beamable — exemplos de login rewards](https://beamable.com/blog/inspiring-examples-of-daily-login-rewards-for-your-mobile-game)

## Prêmios (fonte única: `src/data/premiosDoDiario.json`)

Ouro = `max(piso, (100×Lv + 5×Lv²) / divisor)`, como antes. Itens da semana 1 (as semanas 2–4 multiplicam itens e piso por 1,5 / 2 / 2,5):

| Dia | Prêmio |
|---|---|
| 1 | ouro ÷12 + 15 Great Ball |
| 2 | ouro ÷16 + 8 Super Potion + 10 Great Ball |
| 3 | ouro ÷16 + 10 Ultra Ball |
| 4 | ouro ÷8 + 2 Revive |
| 5 | ouro ÷16 + 12 Ultra Ball + 4 Hyper Potion |
| 6 | ouro ÷12 + 2 diamantes |
| 7 | ouro ÷4 + 30 Ultra Ball + 3 Revive + 10 diamantes |
| 14 | ouro ÷3 + 10 Premier Ball + 5 Revive + 15 diamantes |
| 21 | ouro ÷2 + 50 Ultra Ball + 3 Max Revive + 20 diamantes |
| 28 | ouro ÷1 + 30 Premier Ball + 5 Max Revive + 40 diamantes |
| 29+ | ouro ÷10 + 10 Ultra Ball (bônus) |

Metas do dia: iguais às de antes, e a de 1000 abates paga 1 diamante.

**Diamantes:** até aqui só circulavam pelo Mercado (conta nova começa com 5; trocar contratos custa 10, dobrando no dia). O Diário passa a ser a fonte: até 99 por mês no login + até 31 nas metas. O teste limita o total para não inflar o Mercado.

## Visual

Aba Diário da janela Missões: cabeçalho com o mês, prêmios coletados, trilha por semana com presentes, sequência de dias seguidos (🔥) e tempo até o próximo prêmio. Calendário 7×4 com o prêmio de cada dia, hoje pulsando, carimbo nos coletados e dias da semana com moldura dourada. Tocar num dia mostra o detalhe. A coleta abre uma revelação curta (em portal, fixa na tela) com os prêmios entrando um a um. Tudo sem animação com `prefers-reduced-motion`.

## Servidor

Migration `20261201120000_diario_premios_v2_*` (gerada por `scripts/gerar-migration-do-diario.mjs`): tabela de prêmios como `jsonb` constante (cópia do JSON, conferida por `diario.test.ts`), diamantes creditados em `players`, `abrir_dia()` devolve `sequencia`, `coletar_diario()` devolve o prêmio pago.
