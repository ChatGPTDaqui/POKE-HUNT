# Farm offline — brainstorm (08/12/2026)

Status: **brainstorm, aguardando decisão do usuário.** Nada implementado.

Regra fixa do dono: **o farm offline credita no máximo 8 horas por ausência.**

## 1. Diagnóstico do que existe

| Peça | Onde | O que faz hoje |
|---|---|---|
| Driver de simulação | `src/engine/systems/offlineSimSystem.ts` | Roda `stepWorld` num laço apertado (passo 0,1 s), com tetos de passos (250k) e de tempo de relógio (2,5 s, com "coarsening" 4×). Compartilhado pelo catch-up de aba oculta e pelo farm offline. |
| Constantes | `src/engine/simulation.ts` | `OFFLINE_FARM_MAX_HOURS = 6`, `OFFLINE_SIM_STEP_SECONDS = 0.1`, `LIMIAR_OFFLINE_SEGUNDOS = 120` (acima disto é "ausência" e liga `world.pessimista`). |
| Autoridade | `authority/src/progresso.ts` (`aplicarFlush`, `segundosACreditar`) | O servidor reconstrói o mundo e simula a janela desde `last_flush_at`. Teto `MAX_SEGUNDOS_POR_FLUSH = 6h`. **`FARM_OFFLINE_PAUSADO = true`** (commit `9cc086ed`): a ausência é aparada em 120 s, ou seja, **hoje o jogador não ganha nada offline**. |
| Piso de 50% | `authority/src/farmOffline.ts` | Completa ouro/XP até 50% da taxa online medida (`perfStats`, amostra mínima de 300 s e 10 abates). Capturas, shiny e drops ficam fora do piso. |
| Boot do cliente | `src/features/game/hooks/useOfflineFarmOnBoot.ts` | Com servidor, só pede o resumo (`assentarUmaVez`) e mostra se houve ≥ 5 min e abates, ou se o POKE caiu. Sem servidor, simula localmente, mas **só em dev**. |
| Relatório | `src/components/modals/OfflineFarmModal.tsx` (`winKey 'offline'`) | Modal "Bem-vindo de volta": duração, ouro (com auto-venda), XP, capturas (até 40), itens usados e dropados. Linhas zeradas ficam ocultas. |
| Textos | #886, #917 | A landing, os Primeiros Passos e o Diário deixaram de prometer progresso com o jogo fechado. |

**Leitura.** O sistema atual é uma "hunt que continua sem você". Ele é fiel, mas tem quatro problemas:
1. **Custo e fragilidade.** Até 216k passos de combate dentro de um request da Edge e muitas regras de borda (pessimista, desmaio, revive, coarsening, piso).
2. **Resultado imprevisível.** O POKE pode cair aos 10 minutos e o jogador volta para um relatório quase vazio. O piso de 50% foi o remendo para isso.
3. **Acoplamento.** A sessão de hunt aberta *é* o farm offline. Pausar um pausa o outro, e qualquer mudança no combate muda a economia offline.
4. **UX passiva.** O crédito já entrou quando o modal aparece. Não há um momento de "coletar".

Num farm "do zero", isto seria substituído: `segundosACreditar` no regime de ausência, `aplicarPiso`, o caminho de simulação longa no boot e o `OfflineFarmModal`. O catch-up de aba oculta (jogo aberto) **continua igual**, porque é outro problema.

## 2. Referências

| Jogo | Limite | Taxa vs. online | Apresentação | Aceleradores |
|---|---|---|---|---|
| AFK Arena | 12 h na base; VIP aumenta | Taxa fixa por estágio de campanha | Baú na tela principal, toque para coletar | "Fast Rewards": 2 h instantâneas, 1 grátis por dia; assinatura dá +10% de ouro |
| AFK Journey | 16 h na base | Taxa por progresso | Baú | — |
| Melvor Idle | 12 h na wiki oficial (página antiga); 18 h em guia de terceiros (não confirmado) | Simulação equivalente ao online | Tela de "Welcome back" com os ganhos por skill | — |
| Legends of Idleon | Sem teto confirmado nas fontes | "AFK gain rate" % por skill, abaixo de 100%, que cresce com talentos e equipamento | Projeção por hora visível na aba AFK Info; coleta ao logar | Talentos, equipamentos e cartas |
| Cookie Clicker | Sem teto prático (anjos estendem a janela) | Começa baixo e chega a 91% com todos os upgrades | Notificação de "enquanto você estava fora" | Upgrades de prestígio (Twin Gates abre o offline) |
| OSRS | Logout após 5 min parado | Sem progresso offline (o AFK é jogo ativo de baixa atenção) | — | — |

Padrões que aparecem:
- **Teto de horas é universal** nos gachas (12–16 h). Ele força o retorno 1 a 2 vezes por dia, que é o objetivo de retenção. Com **8 h** o jogo pede "volte de manhã e à noite".
- **A taxa offline é menor que a online**, ou cresce como progressão (Idleon, Cookie Clicker). Isso preserva o valor de jogar ativo.
- **Taxa calculada em vez de simulação**: AFK Arena e Idleon usam número por hora, não combate. É barato e previsível, e o jogador consegue planejar.
- **Coleta explícita (baú)** gera um momento de recompensa e um gancho de monetização (aceleradores). Num relatório passivo esse momento passa despercebido.
- **Anti-abuso**: o relógio é sempre do servidor, a taxa vem do progresso já validado e o tempo além do teto é descartado, sem acumular.

Fontes:
- [AppGamer — AFK Rewards (AFK Arena)](https://www.appgamer.com/afk-arena/strategy-guide/afk-rewards)
- [Ludo.guide — AFK rewards progression](https://www.ludo.guide/guide/afk-arena/core-game-mechanics-afk-rewards-progression)
- [AppMedia — AFKアリーナ オートバトル報酬](https://appmedia.jp/?p=5047363)
- [Gameleap — AFK Journey AFK rewards](https://gameleap.com/articles/afk-journey-best-afk-rewards-tips-for-fast-progression)
- [Melvor Wiki — Beginners Guide](https://wiki.melvoridle.com/w/Beginners_Guide)
- [Melvor Wiki — V0.16.2](https://wiki.melvoridle.com/w/V0.16.2)
- [itemlevel.net — Melvor offline](https://itemlevel.net/is-melvor-idle-online-only/)
- [DigitalTQ — Idleon beginner guide](https://www.digitaltq.com/wiki/idleon/beginner-guide)
- [Early Guides — Legends of Idleon](https://earlyguides.com/legends-of-idleon-idle-mmo)
- [Cookie Clicker Wiki — Prestige](https://cookieclicker.wiki.gg/wiki/Prestige)
- [OSRS Wiki — AFKing](https://oldschool.runescape.wiki/w/AFKing)

## 3. Direções

### A — Religar a simulação, com teto de 8 h
Trocar `FARM_OFFLINE_PAUSADO` para `false`, levar `OFFLINE_FARM_MAX_HOURS` e `MAX_SEGUNDOS_POR_FLUSH` para 8 h e ajustar `DEFAULT_MAX_STEPS` (8 h a 0,1 s = 288k passos).
- **Prós:** quase nenhum código e reaproveita tudo. Capturas, shiny e drops "de verdade".
- **Contras:** traz de volta os motivos da pausa (custo na Edge, relatórios vazios, acoplamento com o combate). Não é "do zero".

### B — Baú por taxa (estilo AFK Arena)
Ao fechar a sessão, o servidor grava a **taxa de referência** da hunt (ouro/h, XP/h e chance de captura por espécie, derivadas da `perfStats` validada ou de uma tabela por mapa/nível). O baú enche linearmente até 12 h. Na volta, o jogador **abre o baú**; o servidor calcula `min(ausência, 8 h) × taxa × fator offline`, sorteia capturas e drops com RNG do servidor e credita.
- **Prós:** O(1) no servidor, previsível, fácil de auditar e de balancear. Dá um momento de coleta. Não depende de o POKE sobreviver.
- **Contras:** perde a "história" do combate. Precisa de uma tabela de taxa por mapa para quem não tem amostra. Capturas por sorteio têm de respeitar o dex e a auto-venda.

### C — Híbrido: baú por taxa + expedição curta simulada
É o B, e além disso os primeiros ~10 min de ausência são simulados como hoje (com eventos reais, morte etc.). O resto vem da taxa.
- **Prós:** relatório com "o que aconteceu" e custo limitado.
- **Contras:** dois caminhos para manter, e as divergências entre eles viram bug. Complexidade parecida com a de hoje.

## 4. Recomendação: **B**

- **Teto:** 8 h por ausência. O tempo além disso é **descartado** (mesma regra do teto atual). O contador começa no último flush válido (`last_flush_at`); o relógio do cliente não conta.
- **Taxa:** **50% da taxa online** de ouro e XP como base, o mesmo valor do piso que o usuário já aprovou, para não desvalorizar o jogo ativo. A referência é `perfStats` (amostra mínima de 300 s e 10 abates, como hoje). Sem amostra, vale a tabela por mapa no percentil baixo. Teto de taxa = taxa esperada do mapa, para fechar o truque de fazer uma amostra curta com sorte.
- **O que rende:** ouro, XP do POKE ativo (respeitando o nível de treinador) e **capturas** por sorteio da tabela do mapa com taxa ×0,5. Shiny com chance normal por captura sorteada, porque é evento e o usuário já tratou shiny como coisa rara à parte. Drops de itens comuns sem itens raros/lendários. **Sem** consumo de poção e **sem** morte: offline não pune.
- **Mínimo:** ausência < 5 min não enche o baú (evita o "+10 de ouro" que confundia na FTUE).
- **UX de retorno:**
  - No HUD, um ícone de baú com uma barra de preenchimento (0–8 h) e um texto "cheio" quando atinge o teto.
  - Na volta com o baú relevante, um painel com a duração, a barra e o botão "Coletar".
  - Depois da coleta, o resumo enxuto: ouro, XP, capturas com sprite e shiny destacado.
  - Visual nos componentes existentes (`Painel`, `GameButton`), sem emoji, sem grade de cartões iguais e sem degradê.
  - O baú não precisa ser coletado na hora: continua enchendo até 12 h enquanto o jogador está fora. Jogar não esvazia o baú, só para de enchê-lo.
- **Servidor/anti-trapaça:**
  - Nova ação `coletar_farm_offline` na Edge `jogo`, idempotente via CAS em `farm_offline_coletado_ate`.
  - O RNG é do servidor, com seed por usuário e janela.
  - A taxa é congelada no momento em que a sessão fecha (mudar de equipe depois não muda o baú).
  - Valores aplicados em `public` só depois de validar em `dev`.
- **Economia:**
  - 8 h × 50% ≈ 4 h de jogo ativo por ciclo, ou seja, até cerca de 8 h equivalentes por dia para quem volta 2 vezes.
  - Antes de abrir para todos, medir no harness (`scripts/harness`) o impacto no ouro diário médio e no Mercado.
  - Capturas offline entram na auto-venda, se estiver ligada, para não lotar o PC.
- **Aceleradores (futuro, fora do MVP):** "coleta rápida" de 1–2 h por dia ganha em missão ou conquista, nunca comprada com dinheiro real sem decisão do dono.
- **Remoção:**
  - `FARM_OFFLINE_PAUSADO` e o regime de ausência de `segundosACreditar` (a ausência passa a ser aparada sempre).
  - `aplicarPiso`.
  - A simulação local de boot.
  - `OfflineFarmModal`, que vira o painel do baú.
  - O catch-up de aba oculta continua.
- **Textos:** pt/en/es em `src/features/traducao/dicionarios`. Depois disso, landing e Primeiros Passos voltam a mencionar o farm offline.

## 4b. Anti-exploit: "fechar o jogo em fase difícil" (revisão de 08/12)

**O furo apontado pelo usuário.** O jogador entra numa hunt que ele não aguenta por muito tempo, farma alguns minutos com poções, fecha o jogo e recebe 8 h na taxa alta sem o risco de desmaiar. A amostra mínima atual (300 s e 10 abates em `perfStats`) não impede isso, porque 5 minutos com poção são fáceis de sustentar. Hoje a `perfStats` mede só ganho (ouro, XP, abates, shiny) e não mede custo nem risco.

**Princípio:** o offline só paga o que o jogador **provou que se sustenta sozinho**. A taxa é a da hunt, mas o tempo creditado e a elegibilidade dependem dessa prova.

Mecanismos, do mais forte ao complementar:

1. **Autonomia (o teto real do baú).** Durante a amostra online, o servidor mede o **custo por hora**: HP perdido líquido, poções e revives gastos, desmaios. Ao fechar, ele calcula quanto tempo o estoque atual aguentaria nesse ritmo:
   - `autonomia = estoque de cura ÷ consumo por hora`.
   - O baú enche até `min(8 h, autonomia)` e **consome** as poções correspondentes na coleta.
   - Na fase difícil, que gasta poção rápido, a autonomia dá minutos, não horas. Na fase confortável, sem gasto, chega às 8 h.
   - É a mesma lógica do "morreu aos 10 min", só que calculada e sem simulação.
2. **Amostra sem desmaio.** A taxa só vale se a amostra tiver **≥ 15 min contínuos na mesma hunt e sem desmaio**. Qualquer desmaio zera a amostra.
   - Hunt sem amostra válida → o baú usa a **última hunt "segura"** (ver 3) ou não enche.
   - Fecha o truque de "uma tentativa sortuda de 5 min".
3. **Hunt segura registrada.** O servidor guarda, por jogador, a melhor hunt em que ele completou uma amostra válida de pelo menos 15 min, sem desmaio e com consumo ≤ X (por exemplo, nenhuma poção ou só regen).
   - O farm offline roda **nessa hunt** se a atual não estiver qualificada.
   - Dá ao jogador um alvo claro ("domine a fase para farmá-la offline") e vira progressão, em vez de punição invisível.
4. **Teto de taxa por mapa.** A taxa medida nunca passa da taxa esperada do mapa para o nível do POKE ativo, medida pelo harness no percentil mediano. Isso corta sorte e picos de amostra curta.
5. **Congelamento.** A taxa, a equipe e a hunt são fixadas no último flush válido, pelo relógio do servidor. Trocar de POKE, de equipamento ou de hunt depois disso não altera o baú já em andamento.

**Proposta:** usar 1 + 2 + 4 no MVP e 3 como extensão ("Fase dominada"). Com isso, fechar o jogo numa fase difícil rende, no máximo, o que as poções que o jogador tem pagariam, na taxa limitada pelo mapa, e só se ele aguentou 15 min sem cair. Na prática, é igual ou pior do que ficar jogando lá.

**UX.**
- O painel do baú mostra a autonomia antes de fechar o jogo: "Autonomia offline nesta fase: 1 h 20 min (limitada por poções)", ou "8 h".
- Se a hunt não está qualificada, o painel diz que o farm vai usar a última fase dominada e qual é ela.
- Assim o jogador entende a regra e não a sente como roubo.

**Custo de implementação.**
- A `perfStats` ganha campos de custo: HP perdido, poções, revives, desmaios e `semDesmaioDesde`.
- O servidor já vê esses eventos no flush (`KillResult.playerFainted`, `itemsConsumed`).
- Uma coluna nova por jogador para a "hunt segura".

## 5. Decisões pedidas ao usuário
0. Anti-exploit: autonomia + amostra de 15 min sem desmaio + teto por mapa (recomendado)? Incluir a "fase dominada" já no MVP?
1. Direção: **B** (recomendada), A ou C?
2. Taxa offline: 50% da online, ou outro valor?
3. Capturas offline: sim (com sorteio), ou só ouro e XP?
4. Coleta: botão "Coletar" no baú, ou crédito automático com relatório, como hoje?

## 6. Decisão e MVP implementado (08/12/2026)

Aprovado pelo usuário: direção B com as travas da seção 4b. O que entrou no MVP:

- **Bau por taxa** em `authority/src/bauOffline.ts`. Ele paga a sessão fechada por **abandono**, isto é, 30 min sem flush, pela varredura ou pelo cron. Sair da hunt pelo botão não conta como ausência.
- **Claim atômico** pela coluna `game_sessions.farm_offline_em`. Se a gravação falhar, o claim é desfeito.
- **Coleta** acontece em `/sessao/fechar`, que o boot já chama. O relatório "Bem-vindo de volta" ganha a origem do ganho ("metade do ritmo… até 8h") e o motivo da parada (autonomia ou teto).
- **Travas aplicadas:**
  1. Autonomia, com débito dos itens.
  2. 15 min de amostra e 15 min sem desmaio.
  3. 50% da taxa.
- **A amostra é escrita só pelo servidor** em `perf_stats`, nos campos `sessaoId`, `semDesmaioDesde` e `consumidos`, alimentados nos flushes ao vivo.

Fora do MVP, como próximos passos:
- **Teto de taxa por mapa** (trava 4): depende de uma tabela de taxa esperada medida no harness. Hoje a taxa vem de pelo menos 15 min de simulação do próprio servidor, o que já dilui a sorte.
- **Capturas offline por sorteio.**
- **"Fase dominada".**
- **Botão "Coletar" com barra no HUD.**
- **Ausências entre 2 e 30 min** continuam no regime antigo: 120 s simulados, sem bau.

**Atualização 08/12/2026:** o dono trocou o teto para **12 horas** (substitui as 8 h acima).

## 7. Extras implementados (08/12/2026)

- **Baú pendente + botão Coletar.** No boot, a ausência vira `perf_stats.bauPendente` e o HUD mostra o chip "Coletar farm offline", com uma barra até 12h. A coleta é feita em `/farm-offline/coletar`.
- **Teto do mapa e capturas.** Na coleta, o servidor roda uma simulação de referência na mesma hunt e com o mesmo POKE:
  - Dura no máximo metade do tempo creditado, com teto de 1h no total.
  - As capturas, os drops e os itens que ela gera são reais.
  - A taxa paga é a menor entre 50% da taxa ao vivo e a taxa dessa simulação.
  - Se o POKE cai na simulação, o baú para ali.
- **Fase dominada.** É a melhor hunt sustentada (amostra limpa), guardada em `perf_stats.faseDominada`. Ela paga quando a última hunt não tem amostra válida.
- **Ausências entre 2 e 30 min.** O que passa do limiar de 120 s simulados entra no baú pendente, pelas mesmas regras.
