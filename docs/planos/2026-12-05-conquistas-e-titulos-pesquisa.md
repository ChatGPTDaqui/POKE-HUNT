# Conquistas e títulos — pesquisa e proposta (05/12/2026)

Aprovada pelo dono em 05/12/2026 ("certo, além de implementar essas mudanças vamos melhorar o visual também").

**O que entrou (PR conquistas e títulos v2):** 5.A inteira, 5.B (raridade, ordenação, quase lá), 34 das 35 novas (a meta saiu com o nome **Lenda Consagrada**, para não confundir com o nível Lenda Viva), selos de categoria (5.D.1) e o redesenho da tela. Guardiões, "Por um Fio" e "Davi e Golias" contam por contadores novos sem tipo (`protetor_total`, `critico_total`, `vantagem_total`): o `*_tipo` soma os dois tipos de um POKE duplo. Por isso essas três começam do zero.

**Ficou de fora:** o Feito "Pioneiro" (falta a data de corte), o título dourado dos selos e a vitrine automática "as 3 mais raras".

## 1. Resumo em 6 linhas

1. O catálogo atual tem 156 conquistas: 24 Bronze, 65 Prata, 50 Ouro, 16 Impossíveis, 1 Platina e 3 secretas. A estrutura já segue o modelo da PlayStation e a autoridade é do servidor. A base é boa.
2. Os dados de produção mostram três problemas: falta escada de entrada, há conquistas mal calibradas e o jogador não vê a raridade de nada.
3. Pela pesquisa, conquista boa **mede** e **ensina**. Grind vazio, sorte pura, ranking competitivo e conquista negativa atrapalham, principalmente quando a platina depende delas.
4. Proposta: corrigir 6 conquistas, criar 35 novas e mostrar a raridade global como na Steam e na PS.
5. Nos títulos, entram **Selos** (categoria completa), no modelo do Destiny, e **Feitos**, que ficam fora dos pontos, no modelo dos Feats of Strength do WoW.
6. A platina continua "Mestre Pokémon". Acima dela entra a meta final **Lenda Viva**, separada e opcional.

---

## 2. O que existe hoje

**Arquivos:**
- `src/data/conquistas.ts` é o catálogo autoral.
- `npm run conquistas:gerar` produz `generated/conquistas.generated.ts` e a migration de `conquista_catalogo`.
- No servidor, `conquista_valor` / `avaliar_conquistas` (migration 20261014130000) avaliam as conquistas no flush da hunt e em `minhas_conquistas`.
- Os contadores ficam em `player_contador`, alimentados por `contadoresDaJanela` (capturas, ouro, tempo, clima, itens, feitos de combate) e por gatilhos (evolução, ginásio).

**Regras do dono, que continuam valendo:**
- A recompensa é só cosmética.
- Toda conquista é permanente.
- Só conta o mérito próprio: POKE comprado, trocado ou anterior a 14/10 não conta.
- Nenhuma conquista cita espécie lendária.
- A platina exige todas as Bronze, Prata e Ouro, secretas incluídas, e não exige nenhuma impossível.

**Títulos (`src/data/titulos.ts`):**
- Conquistas Ouro dão título com gema Safira, Impossíveis dão Rubi e a Platina dá Diamante: 67 títulos.
- Especialidades dão 54 títulos: Aprendiz com Âmbar, Especialista com Jade e Mestre com Safira.
- O título aparece no campo, sobre o treinador, no perfil e no ranking. O servidor confere a posse em `definir_titulo`.

**Skins:** Carvalho, Jessie, Lance e Cynthia saem de conquistas.

### Números reais de produção (05/12, 23 treinadores com conquista)

| O que | Valor |
|---|---|
| Conquistas com 0% de desbloqueio | **96 de 156** |
| Conquista de entrada mais comum depois de "Eu Escolho Você!" | Primeiro Abate, com 43% |
| POKEs com origem `desconhecida` (anteriores a 14/10, não contam) | **771 de 895 (86%)** |
| Contadores de evolução gravados | **0** |
| Impossível desbloqueada por mais gente | **Oculto e Brilhante: 8,7%**, mais comum que 41 das 50 Ouro |

As conquistas de "ter", "conjunto" e "evoluir" estão travadas para os veteranos. A regra de mérito fez o que devia, mas a tela não explica: o jogador tem um Togepi e "Quem Fica com o Togepi?" continua bloqueada, sem nenhum motivo visível.

---

## 3. O que a pesquisa diz

### 3.1 Plataformas

- **Steam**
  - Mostra o percentual global de cada conquista e permite esconder conquistas. A secreta não aparece até ser desbloqueada.
  - Conquistas incrementais têm barra de progresso ligada a uma estatística e desbloqueiam sozinhas.
  - O ícone colorido indica desbloqueada e o cinza, bloqueada.
  - O perfil tem a vitrine "Conquistas mais raras".
- **PlayStation**
  - Bronze, Prata, Ouro e Platina valem mais ou menos 15/30/90/180 pontos. Os nossos 10/25/75/500 têm proporção parecida.
  - Cada jogo tem no máximo uma Platina, e ela desbloqueia sozinha quando todos os outros troféus fecham.
  - A raridade aparece em faixas: Comum (50% ou mais), Incomum (30 a 50%), Rara (15 a 30%), Muito rara (5 a 15%) e Ultra rara (menos de 5%).
- **Xbox**
  - Cada jogo tem 1000 de Gamerscore, divididos em 10 a 100 conquistas, com no máximo 200 por conquista.
  - Regra de certificação: toda conquista tem que ser alcançável e representar engajamento real com o conteúdo.
  - A conquista com menos de 10% de desbloqueio é "rara" e ganha som e animação próprios.
- **RetroAchievements**
  - Marca as conquistas como progressão, condição de vitória ou perdível ("[m]").
  - Desaconselha conquistas que exigem glitch e conquistas de condição única, que disparam na hora errada.
  - O modo hardcore vale o dobro.

### 3.2 Design: o que funciona

- **Medir em vez de só completar** (Lucas Blair, *The Cake Is Not a Lie*):
  - Conquista que dá retorno sobre o desempenho preserva a motivação intrínseca.
  - Conquista de "terminar a fase" o jogador faria de qualquer jeito.
  - A conquista negativa ("perca X vezes") deve ser evitada.
  - Os degraus de uma conquista incremental devem ser espaçados, para o jogador não se sentir controlado.
- **Esperadas e surpresas:** a maioria deve ser visível, para servir de meta. Algumas secretas dão a surpresa. O Google Play recomenda as escondidas pelo "elemento de surpresa".
- **Conquista que ensina:** as primeiras devem apresentar cada sistema do jogo (Xbox, Blair).
- **Meta-conquistas** (WoW) dão pontos e títulos por fechar um grupo de conquistas.
- **Feats of Strength** (WoW) valem zero ponto e ficam fora do resumo. Guardam o que não dá mais para fazer, como evento passado ou primeiro do servidor, e marcam quem estava lá.
- **Seals e Gilding** (Destiny 2):
  - O título vem de um conjunto de conquistas, o selo.
  - "Dourar" o título é uma versão opcional e mais difícil, com outra cor.
  - Título de evento só pode ser ganho durante o evento, mas continua equipável depois.
- **Títulos** (FFXIV): são puramente cosméticos, ficam na plaquinha do nome e valem como símbolo de status quando são raros.

### 3.3 O que dá errado

- **Sorte pura e ranking global:** o troféu "vire o Imperador" do ESO dependia de vencer milhões de jogadores. O do NHL 08 dependia de cair contra um top 50.
- **Servidor morto ou população pequena:** as conquistas online de Dead Rising e Batman: Arkham Origins ficaram impossíveis.
- **Grind vazio:** a Esfera Perfeita do FFX HD. Segundo a comunidade do HyperDot, o jogador aceita desafio extra, desde que não seja obrigado a moer uma parte do jogo de que não gosta.
- **Overjustification** (Deci; Lepper, Greene & Nisbett):
  - Recompensa externa esperada pode diminuir a vontade de fazer o que já era divertido.
  - O efeito é menor quando a recompensa reflete desempenho e é inesperada.
  - Para nós: a recompensa cosmética e a secreta estão certas. Dar bônus de jogo por conquista seria um risco.

### 3.4 Jogos idle e incrementais

- **Cookie Clicker:**
  - Cada conquista normal dá "leite", e o leite multiplica a produção.
  - As 17 **shadow achievements** (as difíceis ou de sorte) não dão leite e não contam para os 100%.
  - É o mesmo princípio da nossa regra de que impossível fica fora da platina.
- **Antimatter Dimensions:** tem secretas de humor que brincam com a interface ("digite 69 num campo"). As secretas não entram no multiplicador.
- **Melvor Idle:** tem um "Completion Log" com o percentual do jogo inteiro e uma capa de 100% que só quem completou pode usar. A conquista "Mastery Master" tem de 2 a 3% na Steam.
- **Pokémon GO:** as medalhas por tipo têm 4 degraus. Para os tipos Normal e Lutador são 10, 50, 200 e 2.500 capturas. É a referência mais próxima do nosso público.
- **Escadas longas:** é comum ver degraus como 1K → 100K → 10M de ouro. Elas funcionam porque o idle mede o tempo em ordens de grandeza.

---

## 4. Diagnóstico do nosso catálogo

| # | Problema | Evidência | Princípio |
|---|---|---|---|
| D1 | A entrada é fraca: só 1 conquista passa de 50% | Primeiro Abate tem 43% e Treinador 10 tem 35% | Conquista que ensina (Xbox, Blair) |
| D2 | A tela não explica por que "Tenha X" não fecha | 86% dos POKEs são `desconhecida` | Retorno claro |
| D3 | A impossível Oculto e Brilhante tem 8,7% | É mais comum que 41 Ouro | Raridade coerente |
| D4 | A platina exige a **divisão Mestre do PvP** | O topo do ranking depende de oponentes e de população | ESO "Imperador", servidor vazio |
| D5 | A platina exige **perder 100 duelos** (Decolando de Novo) | É conquista negativa e dá para entregar ELO a uma conta parceira | Blair; abuso |
| D6 | A divisão é lida só no `pvp_rank` atual | As temporadas (12/2026) zeram a divisão. Quem chegou lá antes da virada pode perder a janela de avaliação | Permanência |
| D7 | O jogador não vê raridade nem o que está perto de fechar | A tela tem só os filtros todas/faltando/desbloqueadas | Steam/PS |
| D8 | Contadores de feitos sem conquista | `supereficaz_tipo`, `critico_tipo`, `vantagem_tipo`, `protetor_tipo`, `estagio_equipe`, `captura_tipo`, `evolucao_total` e `ativo_tipo_seg` já são somados, mas só as Especialidades usam | Medir desempenho |
| D9 | Há poucas secretas (3), e nenhuma é surpresa de humor ligada ao idle | — | Surpresa (Antimatter) |
| D10 | Título só existe por conquista individual | Não há recompensa por fechar uma categoria | Seals / meta-conquistas |

---

## 5. Proposta

### 5.A Mudanças nas conquistas atuais

| Conquista | Hoje | Proposta | Por quê |
|---|---|---|---|
| Oculto e Brilhante | Impossível | **Ouro** (entra na platina; o título passa de Rubi para Safira) | D3: 8,7% não é impossível |
| Mestre do PvP | Ouro | **Impossível** (vai para a Lenda Viva) | D4: a platina não pode depender do topo de um ranking |
| Equipe Rocket Decolando de Novo | Perca 100 duelos | **Perca 10 duelos** (continua secreta) | D5: o humor fica e o incentivo a entregar derrota sai |
| Top 16 / Divisão Ouro / Mestre | Divisão atual | **Maior divisão já alcançada**, entre a atual e o pico de qualquer temporada | D6 |
| Todas as de "Tenha" e "Evolua" | Sem aviso | Linha fixa no topo da categoria: "Só contam POKEs capturados por você desde 14/10/2026. Comprados, trocados e antigos não contam." | D2 |
| Primeiro Abate / Eu Escolho Você! | — | Sem mudança na regra; ganham a companhia da escada de entrada (5.C) | D1 |

**Dúvida para o dono (D2):** quer rever a regra dos 771 POKEs `desconhecida`? Uma saída: contar como mérito o POKE antigo da conta que **nunca** comprou nem trocou. A minha recomendação é **manter a regra**, que já foi decidida e é segura, e só explicar na tela.

### 5.B Raridade global na tela (inspirada na Steam e na PS)

- Cada cartão mostra "**12% dos treinadores**" e a faixa da PS, com o rótulo em texto e cor discreta: Comum, Incomum, Rara, Muito rara e Ultra rara.
- **Ordenação** por raridade ou por "mais perto de fechar": o percentual do progresso que o servidor já devolve.
- **Perfil:** a vitrine ganha a opção automática "as 3 mais raras", como na Steam.
- **Celebração:** a conquista com menos de 10% ganha uma animação mais forte, como a "rara" do Xbox. O sistema de celebração já existe.
- **Servidor:** uma RPC `raridade_das_conquistas()` (security definer, só agregados, sem dado de jogador). O denominador são os treinadores ativos nos últimos 30 dias, e o resultado fica em cache por 1 hora. O percentual não aparece enquanto a conquista tiver menos de 10 jogadores na base.

### 5.C Conquistas novas (35)

A coluna "Mede" indica de onde sai o valor:
- **J:** contador ou tabela que já existe. Pode desbloquear retroativamente.
- **N:** precisa de uma métrica SQL pequena e nova.

Raridade esperada nas faixas da PS: C = Comum, I = Incomum, R = Rara, MR = Muito rara, UR = Ultra rara.

#### Escada de entrada: ensina cada sistema (D1)

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Ele Está Evoluindo! | Evolua um POKE | Treinador | Bronze | C | J `evolucao_total` |
| Brilho no Mato | Derrote um POKE shiny | Caçada | Bronze | I | J `abates_shiny` |
| Aula Particular | Ensine uma máquina (TM) | Combate | Bronze | I | J `tms` |
| Primeiro Passo do Tipo | Suba um nível de Especialidade | Combate | Bronze | C | J `especialidade_niveis` |
| Balcão do Mercado | Venda um POKE no Mercado | Treinador | Bronze | I | J `vendas_mercado` |
| Querido Diário | Colete o login do Diário | Treinador | Bronze | C | J `diario_logins` |

#### Combate: usa os feitos que já são contados (D8)

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Super Efetivo! | 1.000 acertos super-efetivos | Combate | Prata | R | J soma de `supereficaz_tipo:*` |
| Por um Fio | 100 abates com o POKE abaixo de 25% de HP | Combate | Prata | R | J `critico_tipo:*` |
| Davi e Golias | 500 abates de quem tinha vantagem de tipo sobre o seu POKE | Combate | Prata | R | J `vantagem_tipo:*` |
| Caçador de Guardiões | Derrote 100 Guardiões ou Lords | Caçada | Prata | I | J `protetor_tipo:*` |
| Terror dos Guardiões | Derrote 2.000 Guardiões ou Lords | Caçada | Ouro | MR | J `protetor_tipo:*` |
| Fiel ao Tipo | Limpe um estágio com a equipe toda de um tipo só | Combate | Prata | R | J `estagio_equipe:*` |
| Monotipo Absoluto | Limpe um estágio com equipe monotipo **em cada um dos 18 tipos** | Combate | Ouro | UR | J `contadores_todos estagio_equipe:T` |
| Versátil | Cace 1 hora com um POKE de cada um dos 18 tipos em campo | Caçada | Ouro | MR | J `ativo_tipo_seg:T` |

#### Medalhas de tipo: inspiradas no Pokémon GO, sem virar 54 conquistas

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Medalhista | Capture 10 POKEs de cada um dos 18 tipos | Coleção | Prata | R | J `captura_tipo:T` |
| Medalhista de Ouro | Capture 200 de cada um dos 18 tipos | Coleção | Ouro | UR | J `captura_tipo:T` |
| Evolução em Cadeia | Evolua 50 POKEs | Coleção | Prata | R | J `evolucao_total` |
| Teoria da Evolução | Evolua 500 POKEs | Coleção | Ouro | MR | J `evolucao_total` |
| Galeria Brilhante | Tenha 10 espécies diferentes shiny | Raridade e genética | Prata | MR | J `colecao possuidas shiny` |
| Olho Treinado | Derrote 1.000 POKEs shiny | Caçada | Ouro | MR | J `abates_shiny` |

#### Itens e tempo

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Enfermeira Joy | Use 200 itens de status (Antidote, Awakening, Burn/Ice/Paralyze Heal, Full Heal) | Combate | Prata | R | J `item:*` |
| Confiança Ultra | Use 1.000 Ultra Balls | Caçada | Prata | R | J `item:ultra_ball` |
| Caçador de Tempestades | Cace 5 horas em cada um dos 6 climas | Caçada | Ouro | MR | J `clima_seg:*` |
| Expediente Eterno | Cace por 1.000 horas | Treinador | **Impossível** | UR | J `hunt_seg` |

#### Hoenn e Johto: completa o Universo Pokémon

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Dupla Elétrica | Tenha Plusle e Minun na equipe ao mesmo tempo | Universo | Bronze | I | J `conjunto time` |
| Rivais Eternos | Tenha Zangoose e Seviper ao mesmo tempo | Universo | Prata | R | J `conjunto` |
| Sol e Lua | Tenha Lunatone e Solrock ao mesmo tempo | Universo | Prata | R | J `conjunto` |
| Gigante dos Mares | Tenha um Wailord nível 100 | Universo | Ouro | MR | J `posse` |
| Vinte e Cinco Vitórias | Vença 25 duelos PvP (preenche o buraco entre 1 e 100) | Social | Prata | R | J `pvp_vitorias` |

#### Secretas de humor: a surpresa do idle (D9)

| Nome | Condição (escondida) | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| Endurecer! Endurecer! | Cace 1 hora com um Metapod em campo | Jornada de Kanto (EP003) | Bronze, secreta | R | J `ativo_seg:metapod` |
| Splash Não Fez Nada | Cace 1 hora com um Magikarp em campo | Jornada de Kanto | Bronze, secreta | R | J `ativo_seg:magikarp` |
| Preguiça Profissional | Cace 24 horas com um Slakoth em campo; o idle rindo de si mesmo | Universo | Prata, secreta | MR | J `ativo_seg:slakoth` |
| Wobbuffet! | Tenha um Wobbuffet na equipe | Social (Equipe Rocket) | Bronze, secreta | I | J `conjunto time` |

#### Meta e Feitos

| Nome | Condição | Categoria | Nível | Rar. | Mede |
|---|---|---|---|---|---|
| **Lenda Viva** | Desbloqueie 5 conquistas Impossíveis | Treinador | Impossível (meta final, 5.E) | UR | N `conquistas_do_nivel` |
| **Pioneiro** | Conta criada antes do lançamento público (data definida pelo dono) | Feitos | **Feito**: 0 ponto, fora da platina | — | N `players.created_at` |

As novas somam **+35** conquistas: 10 Bronze, 14 Prata, 8 Ouro, 2 Impossíveis e 1 Feito. Daria para cortar a lista em metade sem perder a ideia. Em ordem de valor, o essencial é: escada de entrada, combate, Medalhista, raridade e selos.

### 5.D Sistema de títulos

O que fica:
- As gemas e o visual.
- Ouro dá Safira, Impossível dá Rubi e a Platina dá Diamante.
- Os 54 títulos de Especialidade.
- Bronze e Prata **continuam sem título**: título bom é escasso (FFXIV, WoW).

O que entra:

1. **Selos de categoria (Destiny Seals):** fechar **todas** as Bronze, Prata e Ouro de uma categoria, secretas incluídas, dá o título do selo com gema **Rubi**. São 9 títulos:

   | Categoria | Título do selo |
   |---|---|
   | Jornada de Kanto | Veterano de Kanto |
   | Ilhas Laranja | Campeão do Arquipélago |
   | Coleção | Curador |
   | Caçada | Rastreador |
   | Raridade e genética | Geneticista |
   | Combate | Estrategista |
   | Treinador | Incansável |
   | Social e PvP | Lenda da Liga |
   | Universo Pokémon | Historiador |

   - **Dourado (Gilded), opcional:** com o selo e também todas as **Impossíveis** da categoria, o título ganha a moldura do Diamante (ex.: "Geneticista ✧"). Pode ficar para uma segunda entrega.
   - **Servidor:** `definir_titulo` passa a aceitar `selo:<categoria>` e confere no SQL (todas as B/P/O da categoria em `player_conquistas`). A verificação é a mesma das Especialidades e não confia no cliente.
2. **Título de Feito:** "Pioneiro", com gema Jade e ornamento próprio. Não entra em pontos.
3. **Raridade do título no seletor:** "Geneticista: 2% dos treinadores", com o mesmo dado de 5.B.
4. **Fica para depois:** títulos de temporada do PvP ("Ouro da Temporada 3"). Hoje as temporadas já dão molduras. Misturar os dois agora duplicaria a recompensa.

Com isso, os títulos passam de 121 para **141**: +8 Ouro novas (Safira), +2 Impossíveis novas (Rubi), +9 selos e +1 feito. Oculto e Brilhante e Mestre do PvP continuam com título, só muda a gema.

### 5.E Platina e meta final

- **Platina "Mestre Pokémon"** (Diamante, skin Cynthia):
  - A regra continua: todas as B/P/O, secretas incluídas.
  - Com as mudanças, sai o topo do PvP e sai a conquista negativa de 100 derrotas.
  - A platina fica exigente, mas **toda alcançável sem depender de outros jogadores no topo do ranking**, como manda o Xbox: toda conquista tem que ser alcançável.
- **Regra de permanência:** quem já platinou continua platinado quando entram conquistas novas. Na tela aparece "Platina conquistada em DD/MM" e o progresso das novas fica à parte. O servidor já não remove conquista. Falta só a tela.
- **Lenda Viva** (meta final, acima da platina):
  - Exige 5 Impossíveis quaisquer.
  - É o "shadow achievement" do Cookie Clicker: prestígio puro, fora da platina.
  - Na tela, a vitrine das Impossíveis passa a se chamar Lenda Viva e mostra "x/5".
- **Feitos:** é uma aba separada, com 0 ponto, fora da platina e da Lenda Viva. Guarda o que não volta: Pioneiro e, no futuro, os eventos de lendários.

---

## 6. Ordem de entrega sugerida

1. **Entrega 1 (esta PR):**
   - mudanças de 5.A;
   - escada de entrada, combate, medalhas, itens e tempo, Hoenn/Johto e secretas, todas com métrica J, sem SQL novo de regra;
   - raridade global na tela (5.B);
   - aviso de mérito.
2. **Entrega 2:**
   - selos e títulos de selo (5.D.1);
   - Lenda Viva e Feitos (5.E), que precisam das métricas N e da RPC de título.

## 7. Decisões para o dono

1. Aprova as 6 mudanças de 5.A? A mais sensível é Mestre do PvP sair da platina.
2. Aprova a lista de novas inteira ou quer cortar?
3. Selos com gema Rubi e "dourado" depois: ok?
4. Pioneiro: qual data de corte (lançamento público)?
5. Mantém a regra dos POKEs antigos (`desconhecida`) só com o aviso na tela, como eu recomendo?

---

## Fontes

- Steamworks: [Achievements](https://partner.steamgames.com/doc/features/achievements), [guia de conquistas](https://partner.steamgames.com/doc/features/achievements/ach_guide); [conquistas raras brilham na biblioteca (PC Gamer)](https://pcgamer.com/rare-achievements-glow-in-the-new-steam-library); [vida de caçador de conquistas (PC Gamer)](https://pcgamer.com/steam-achievement-hunters)
- PlayStation: [Earn trophies (Sony)](https://www.playstation.com/en-au/support/games/how-to-earn-trophies-on-playstation--consoles/), [mudança de níveis de troféu (PS Blog)](https://blog.playstation.com/2020/10/07/upcoming-trophy-levelling-changes-detailed/), [raridade dos troféus (PlatPrices)](https://platprices.com/blog/42-trophy-rarity-explained), [Viewing trophies (Sony)](https://rd.playstation.com/document/ps4/game/trophy.html)
- Xbox: [XR-055 certificação de conquistas](https://devdocs.xbox.com/publishing/certification/xr/xr-055), [dicas do ID@Xbox](https://gamedeveloper.com/design/id-xbox-chief-shares-tips-on-what-makes-a-good-achievement), [HyperDot e a comunidade](https://news.xbox.com/en-us/?p=131615)
- RetroAchievements: [progressão e condição de vitória](https://docs.retroachievements.org/guidelines/content/progression-and-win-condition-guidelines.html), [requisitos de set](https://docs.retroachievements.org/Achievement-Set-Requirements), [dicas](https://docs.retroachievements.org/Tips-and-Tricks)
- Design: [Blair, The Cake Is Not a Lie (1](https://www.gamedeveloper.com/design/the-cake-is-not-a-lie-how-to-design-effective-achievements), [2](https://gamedeveloper.com/design/the-cake-is-not-a-lie-how-to-design-effective-achievements-part-2), [3)](https://www.gamedeveloper.com/design/the-cake-is-not-a-lie-how-to-design-effective-achievements-part-3); [Hamari & Eranti, framework (DiGRA 2011)](https://dl.digra.org/index.php/dl/article/view/545); [Achievement Design 101](https://gamedeveloper.com/design/achievement-design-101); [Google Play Games: conquistas](https://developer.android.com/games/pgs/achievements)
- Maus exemplos: [TV Tropes: That One Achievement](https://www.tvtropes.org/pmwiki/pmwiki.php/Main/ThatOneAchievement), [conquistas multiplayer terríveis](https://www.themarysue.com/heinous-multiplayer-achievement-video-games/), [7 tipos que são ruins](https://outof.games/news/8571-7-types-of-video-game-achievementstrophies-that-absolutely-suck/)
- Psicologia: [Overjustification e conquistas (Psychology of Games)](https://www.psychologyofgames.com/2016/10/the-overjustification-effect-and-game-achievements/), [custos ocultos de recompensa extrínseca](https://gamedeveloper.com/design/hidden-costs-of-extrinsic-rewards)
- Idle: [Cookie Clicker: Achievement (wiki)](https://cookieclicker.wiki.gg/wiki/Achievement), [Antimatter Dimensions: secretas](https://antimatterdimensions-online.pages.dev/secret-achievements), [Melvor: Completion Log](https://testwiki.melvoridle.com/w/100%25), [Melvor na Steam](https://steamcommunity.com/stats/1267910/achievements), [matemática dos idle (Game Developer)](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Títulos e metas: [WoW Achievements](https://warcraft.wiki.gg/wiki/Achievements), [WoW Titles](https://warcraft.wiki.gg/wiki/Titles), [Meta-achievement](https://warcraft.wiki.gg/wiki/Meta-achievement); [Destiny Triumphs/Seals](https://www.destinypedia.com/Triumph), [gilding (Game Rant)](https://gamerant.com/destiny-2-season-13-title-gilding/); [FFXIV Titles](https://ffxiv.consolegameswiki.com/wiki/Titles); [Pokémon GO Medals (Bulbapedia)](https://bulbapedia.bulbagarden.net/wiki/Medal_(GO))
