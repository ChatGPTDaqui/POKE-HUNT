# Segunda leva de golpes magníficos: brainstorm

Pedido do dono (25/12/2026): repetir a estrutura da primeira leva nos golpes fortes que ficaram fora. O dono mandou começar pelos pilotos em 25/12/2026. **Pilotos aprovados no mesmo dia. Os 34 estão desenhados e em `dev`; produção depende do pedido dele.** Arquivos em `src/render/vfx/magnificos/`: pilotos em `rosa`, `mandibula`, `tronco` e `materia`; os 30 em `forca`, `dojo`, `arrancada`, `jardim`, `vitral`, `vento`, `prisma`, `sonho` e `briga`; peças comuns em `pecas`.
Método: [Como fazer um golpe magnífico](../operacao/golpes-magnificos.md).

## Corte proposto: 34 golpes

1. Todo golpe de poder 100 ou mais que algum POKE aprende e não entrou na primeira leva: 26.
2. Um de cada tipo que ficaria sem nenhum: 8. Escolha pelo poder e por quantas espécies aprendem. Terra é a exceção: High Horsepower (95) só existe no Snorlax, então entra Earth Power (90, 16 espécies).

"Bate em" é o instante do dano, em ms, e não muda.

## Lutadores: sete jeitos de bater

Maior risco de repetição da leva, por isso cada um tem um objeto próprio.

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| superpower | 120 | 260 | A gravidade dobra: pedras sobem em volta, a força desce toda num empurrão e a aura de quem usou apaga em cinza | Pedras paradas no ar que caem juntas no impacto |
| close_combat | 120 | 120 | Quem ataca larga o escudo, e a luz dele se quebra; o primeiro soco abre a guarda e um túnel de punhos ecoa atrás | Escudo próprio estilhaçando; dezenas de marcas em leque |
| hammer_arm | 100 | 280 | Um martelo forjado na hora, ainda em brasa, cai e afunda o chão num degrau | Martelo de cabeça quadrada e bigorna de faíscas |
| dynamic_punch | 100 | 200 | Um pavio aceso no punho: o soco é uma bomba | Estouro em estrela e anel de estrelas tontas |
| cross_chop | 100 | 150 | Duas lâminas de ar descem cruzadas como tesoura e deixam o corte aberto no chão | Sulco em X que brilha por dentro |
| jump_kick | 100 | 170 | O chão vira mola: comprime, solta e o chute sai rasante como flecha | Anéis de mola e rastro reto, sem subir |
| mega_kick | 120 | 220 | Uma sola de luz do tamanho do alvo carimba a pancada | Pegada gigante gravada no chão |

## Fogo

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| flare_blitz | 120 | 280 | O corpo veste uma coroa de sol e atropela, deixando uma pista em chamas | Pista de fogo com muros dos dois lados |
| fire_blast | 110 | 620 | Uma semente de fogo voa devagar e abre numa rosa de cinco pétalas de chama | Rosa que carimba a própria forma no chão |
| inferno | 100 | 260 | Um poço se abre e colunas escuras fecham em volta do alvo como jaula | Fogo quase preto por fora e vermelho por dentro |
| sacred_fire | 100 | 240 | Fogo de vitral: chamas em cacos de cor, como luz atravessando uma catedral | Chama facetada em sete cores e rosácea no chão |

## Voador

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| brave_bird | 120 | 230 | Mergulho rente ao chão que rasga o ar em dois | Duas cortinas de vento abertas e penas que caem depois |
| hurricane | 110 | 220 | O olho do furacão para em cima do alvo: calma no centro, parede girando em volta | Funil claro visto de cima, com objetos em órbita |
| aeroblast | 100 | 280 | Um sopro comprimido em espiral fura o ar e só depois vem o estrondo | Broca de vento transparente, com vácuo escuro no meio |

## Planta

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| petal_dance | 120 | 240 | Um salão de pétalas em dança, em três voltas cada vez mais fechadas | Fitas de pétalas em valsa e tapete rosa no chão |
| wood_hammer | 120 | 290 | Um tronco inteiro nasce, tomba sobre o alvo e racha | Árvore que cresce e cai; anéis de madeira no corte |
| power_whip | 120 | 300 | Cipós trançados num chicote que desenha um S e estala | Onda correndo pelo chicote até o estalo |

## Psíquico

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| synchronoise | 120 | 380, 740 e 1100 | Três batidas de um mesmo pulso: as ondas de todos entram em fase e estouram | Linhas de onda que se alinham a cada batida |
| psystrike | 100 | 840 | O pensamento vira matéria: esferas orbitam, param e cravam ao mesmo tempo | Pausa total antes do impacto; marcas em geometria perfeita |
| dream_eater | 100 | 240 | O sonho sai do alvo como névoa clara e é mordido em pedaços | Lua de sono, carneirinhos de nuvem sem rosto e fio de luz até quem usou |

## Água, Veneno, Dragão, Aço e Normal

| Golpe | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|
| origin_pulse | 110 | 260 | O primeiro mar acorda: veios azuis acendem no chão e disparam pilares de água-luz | Runas onduladas ligando pilares |
| crabhammer | 100 | 220 | Uma pinça de água maciça fecha com o peso da maré | Pinça que fecha e coroa de respingo |
| belch | 120 | 260 | Um arroto de gás tóxico em baforada enorme, nojento e engraçado | Nuvem verde com bolhas que estouram atrasadas |
| dragon_rush | 100 | 310 | Uma ponta de lança feita de escamas de energia atropela tudo | Escamas que se soltam e ficam cravadas no chão |
| iron_tail | 100 | 520 | Uma lâmina de aço em arco pesado, que bate e vibra como diapasão | Arco metálico com reflexo correndo e vibração no fim |
| egg_bomb | 100 | 300 | Um ovo gigante, uma rachadura, um instante de silêncio e bum | Casca em pedaços e gema de fogo |

## Um por tipo que faltava

| Golpe | Tipo | Poder | Bate em | Ideia | Só ele tem |
|---|---|---|---|---|---|
| thunderbolt | Elétrico | 90 | 275 | A corrente viva: um raio horizontal que serpenteia, agarra e não solta | Arco contínuo preso ao alvo, ao contrário do Thunder, que cai do céu |
| ice_beam | Gelo | 90 | 200 | Um feixe fino e o ar congelando atrás dele em leque de cristais | Ponte de gelo que fica no ar e quebra |
| earth_power | Terra | 90 | 340 | O chão incha embaixo do alvo, brilha nas juntas e rompe para cima | Bolha de solo que estufa antes de romper |
| power_gem | Pedra | 80 | 420 | Uma gema bruta é lapidada no ar, faceta por faceta, e refrata a luz no alvo | Raios coloridos saindo das facetas |
| bug_buzz | Inseto | 90 | 240 | Asas de luz vibram até o som virar um enxame de linhas | Desenho de ondas que tremem em favo |
| play_rough | Fada | 90 | 560 | Uma nuvem de briga de desenho animado, com brilho e fitas, bem mais bruta do que parece | Bola de poeira rosa com pancadas aparecendo |
| shadow_ball | Fantasma | 80 | 460 | Uma esfera que engole a luz em volta e solta fiapos | Buraco negro com borda viva; o cenário perde cor perto dela |
| crunch | Sombrio | 80 | 190 | Duas mandíbulas de sombra fecham e o espaço fica mordido | Pedaço do ar faltando, com marca de dentes, que volta devagar |

## Cuidados desta leva

- **Muito vistos:** Crunch (40 espécies) e Earth Power (16) aparecem muito mais que os outros. Precisam ser mais curtos e leves.
- **Impacto muito cedo:** Close Combat, Cross Chop e Jump Kick batem antes de 200 ms. A graça vai para a antecipação e o eco.
- **Fire Blast:** a forma oficial é um ideograma; a rosa evita copiá-la.
- **Parecidos com a primeira leva:** Brave Bird e Sky Attack, Synchronoise e Boomburst, Thunderbolt e Thunder. Comparar lado a lado na folha.
- **Peso no celular:** só dois são de área (Synchronoise e Origin Pulse), o que ajuda. A primeira leva ainda precisa de medição em aparelho real.
- As ideias partiram do conhecimento geral dos golpes. Conferir a descrição de cada um antes de desenhar.

## Ordem sugerida

1. Quatro pilotos, um de cada linguagem nova: Fire Blast, Crunch, Wood Hammer e Psystrike.
2. Os 30 restantes por família, com os pilotos como referência.
3. Folhas, custo, vitrine e aprovação do dono, como na primeira leva.

## Reserva para uma terceira

Assinaturas e golpes de 85 a 95: luster_purge, meteor_mash, heat_wave, sludge_wave, flamethrower, psychic, aqua_tail, hyper_voice, leaf_blade, dragon_pulse, wild_charge, icicle_crash, blaze_kick, sky_uppercut, bounce, fly, high_horsepower.
