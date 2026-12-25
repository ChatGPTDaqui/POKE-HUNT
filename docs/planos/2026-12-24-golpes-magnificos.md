# Golpes magníficos: os 35 mais poderosos refeitos do zero

Pedido do dono (24/12/2026): refazer design e animação dos golpes mais poderosos, com muito efeito especial, partindo da ideia de cada golpe. Fica em `dev` até ele assistir e aprovar.

## Corte

1. Todo golpe com poder fixo de 130 ou mais que algum POKE do jogo aprende.
2. O mais forte de cada tipo que ficaria sem nenhum (Inseto, Sombrio, Dragão, Elétrico, Fada, Fantasma, Terra, Gelo, Veneno).
3. Golpes de poder 100 ou mais aprendidos por muitas espécies (12 ou mais): são os que mais aparecem na tela.

Ficaram para uma segunda onda: superpower, close_combat, focus_blast, flare_blitz, fire_blast, brave_bird, hurricane, petal_dance, wood_hammer, power_whip, mega_kick, belch (empatado com gunk_shot em Veneno), synchronoise, origin_pulse, inferno. Golpes de poder variável ficaram fora porque não há número para comparar.

## Fontes

A ideia de cada golpe foi lida em `pokemondb.net/move/<golpe>`. A Bulbapédia, pedida pelo dono, recusou leitura automática (HTTP 403) e isso não foi contornado. Só a **ideia** foi usada, em palavras próprias. Toda a arte é desenhada em código neste repositório: nenhum quadro, sprite ou coreografia oficial, nenhuma arte externa.

## Linguagem comum

| Momento | O que acontece | Onde |
|---|---|---|
| Antecipação | O campo escurece, a energia do golpe aparece no usuário | `palco.antecipa`, `cena` |
| Disparo | Um gesto só, legível em 100 ms | `desenhar` |
| Impacto | Clarão curto, onda, agulhas, tremor; é o instante do dano | `luz`, `cena` |
| Rastro no chão | A marca que diz o tamanho da força, embaixo dos corpos | `palco.chao` |
| Dissipação | Até 2,6 s, sempre abrindo a visão do alvo | `cauda` |

Regras: o instante de cada impacto é igual ao de antes (o motor lê essa tabela); corpo em cor chapada com contorno, luz aditiva por cima; no máximo ~250 ms de branco sobre o alvo; nada opaco parado sobre os POKEs depois de ~900 ms do último impacto; com movimento reduzido somem tremor, clarão e antecipação.

## Fichas

| Golpe | Conceito | Paleta | O que só ele tem |
|---|---|---|---|
| explosion | O corpo vira luz, a luz vira bola de fogo e a bola vira torre de fumaça | marfim, laranja, fuligem | Bola de fogo em couve-flor e cratera |
| self_destruct | Implosão: tudo é sugado para um ponto preto, um silêncio, e um domo sólido de força estoura | vermelho-alarme, branco, carvão | Primeiro puxa, depois empurra; domo com casca que quebra em placas |
| boomburst | O som fica visível: paredes de ar grossas que saem em pulsos e fazem o chão vibrar | violeta-azulado, creme | Cascas concêntricas onduladas, chão em anéis de areia vibrando |
| hyper_beam | Energia espremida num ponto e solta num feixe que atravessa o alvo | âmbar, magenta | Feixe grosso com sulco |
| giga_impact | Um meteoro com corpo dentro: cone de ar em chamas violeta e parede de choque | violeta, rosa, ouro | Cone de compressão na frente; o chão é empurrado para trás do alvo |
| last_resort | A última carta: estrelas guardadas uma a uma em órbita se fundem num só golpe | ouro, branco, azul-noite | Constelação que se fecha numa estrela gigante |
| skull_bash | Aríete: cabeça blindada, trilho reto e uma batida de sino de aço | aço, azul-frio, faísca laranja | Escudo em cunha e onda de metal |
| double_edge | Dois gumes: um corte de luz vai no alvo e o mesmo corte volta em quem bateu | ouro branco e vermelho | X espelhado, um lado de cada POKE |
| thrash | Fúria sem mira: pancadas para todo lado, marcas na tela do chão | vermelho-terra, creme | Rajada caótica de golpes e poeira de briga |
| focus_punch | Silêncio total, um ponto de luz no punho, e um soco que atravessa | âmbar-claro, carmim | Mundo quase parado; o impacto sai por TRÁS do alvo em leque |
| high_jump_kick | Salto que some no alto e joelho que desce como cometa em diagonal | laranja-vivo, azul-céu | Arco de lua crescente vertical |
| megahorn | Um chifre colossal de energia que perfura e levanta | verde-jade, lima, âmbar | Chifre facetado gigante e perfuração em espiral |
| outrage | Três garras-chama de dragão, cada uma maior | anil, turquesa, rubi | Fogo de dragão em espiral crescente, um rugido por golpe |
| foul_play | A sombra do alvo se solta do chão e bate nele | preto-violeta, magenta | O golpe nasce da sombra do próprio alvo |
| overheat | Um núcleo branco que derrete o ar; quem dispara fica fumegando | branco, amarelo, vermelho-brasa | Esfera solar com ondas de calor; chão vira vidro derretido |
| burn_up | O fogo inteiro do corpo sai de uma vez, vai do vermelho ao azul e apaga em cinza | vermelho, azul, cinza | Chama que muda de cor e morre em brasa e cinza |
| eruption | O chão abre num vulcão e chovem bombas de lava, uma por impacto | lava, basalto | Cone de pedra que cresce, fonte de lava, bombas que caem |
| sky_attack | Mergulho de uma ave de luz do alto do campo | ouro-rosado, branco, azul-céu | Asas de luz abertas, penas, coluna diagonal |
| doom_desire | O céu abre um selo de aço e uma agulha de luz cai | prata, branco, ouro-frio | Selo geométrico no alto e lança vertical fina |
| moonblast | A lua cheia sobe atrás de quem usa e é lançada | rosa-pérola, lavanda | Lua com crateras, poeira prateada e pétalas de luz |
| leaf_storm | Um tornado de folhas-lâmina fecha no alvo, quatro cortes | verdes, lima | Funil de folhas com profundidade |
| solar_beam | Um pequeno sol se abre como flor e solta luz do dia | verde-lima, ouro-claro, branco | Flor de luz na boca, feixe em camadas verdes, brotos no sulco |
| gunk_shot | Uma bola de lixo e lodo do tamanho do alvo estoura e escorre | roxo, verde-lodo | Pelota com sucata, respingos grossos, poça borbulhando |
| head_smash | Bater com uma montanha: a pedra racha dos dois lados | rocha, ocre, branco | Carapaça de pedra que estilhaça; recuo em pedregulho |
| stone_edge | Lâminas de pedra sobem em fila até cravar o alvo | ardósia, azul-gelo no fio | Fila de cristais que nasce do chão e corre |
| precipice_blades | O chão da área inteira vira uma coroa de lâminas vermelhas de magma | terracota, magma | Coroa em anéis de lâminas gigantes com brasa na base |
| hydro_pump | Canhão de rio: jato grosso com parede de espuma | azul-profundo, ciano, branco | Jato torcido com anéis de pressão, cascata e poça |
| water_spout | O mar sobe numa coluna e desaba em ondas | azul-marinho, turquesa | Tromba-d'água central e chuva pesada, anel de onda |
| blizzard | Nevasca que varre de lado e congela tudo em duas rajadas | branco, azul-gelo, anil | Vento horizontal em fitas, cristais que crescem no chão |
| zap_cannon | Um canhão magnético carrega uma esfera de plasma lenta e pesada | amarelo-verde, ciano | Aros de bobina em volta do cano, gaiola elétrica no alvo |
| thunder | O céu escurece e um tronco de raio cai com três réplicas | amarelo, branco, azul-tempestade | Raio vertical grosso com galhos e nuvem no alto |
| earthquake | O chão quebra em placas que sobem e descem em três ondas | terra, ocre | Placas do piso erguidas, fendas |
| psycho_boost | A mente dobra o espaço: lentes concêntricas comprimem e estouram | magenta, ciano, branco | Anéis de lente com cor separada (vermelho/azul) |
| future_sight | Um olho-relógio marca o alvo e o futuro cai nele em fatias | índigo, dourado | Mostrador com ponteiros e cópias defasadas |
| phantom_force | Um rasgo na realidade se abre atrás do alvo e a sombra sai por ele | verde-espectral, violeta-noite | Fenda vertical com bordas vivas |

## Vitrine

`vitrine-golpes.html` (só em `dev`): escolher o golpe, repetir, câmera lenta, quadro a quadro, duelo ou caçada, movimento reduzido. Captura local: `node scripts/harness/capturar-golpe.mjs <golpe>`.

## Se o dono não gostar de um

As animações antigas continuam no código até a aprovação: tirar o golpe da lista da família em `src/render/vfx/magnificos/` devolve a antiga. Depois de aprovado, as versões antigas podem ser apagadas das famílias.

## Custo medido (24/12/2026)

Navegador sem janela e sem GPU, quadro inteiro (simulação + desenho), antes → depois, média em ms.
Serve para comparar, não para prever um celular real.

| Golpe | Caçada 390 px | Duelo 390 px | Duelo 900 px |
|---|---|---|---|
| Precipice Blades | 15,9 → 18,6 | 20,8 → 24,0 | 56,4 → 60,4 |
| Blizzard | 14,9 → 16,2 | 19,5 → 21,4 | 53,8 → 56,4 |
| Thunder | 11,6 → 12,7 | 17,5 → 18,8 | 50,2 → 52,4 |
| Hydro Pump | 10,9 → 11,8 | 17,3 → 18,7 | 50,1 → 51,1 |
| Zap Cannon | 10,4 → 11,9 | 16,5 → 18,0 | 49,4 → 51,5 |

O que já alivia: recorte na janela (`janelaVisivel.ts`), carimbo só da caixa pintada (`pixelizador.ts`),
e no celular corpo e luz em quadros alternados, sem brasa do chão. Testado e descartado: 20 passos por
segundo no celular (ganho de 1 a 2%, movimento pior). Falta medir num celular de verdade.
