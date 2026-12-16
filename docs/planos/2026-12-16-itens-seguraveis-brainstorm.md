# Itens seguráveis: brainstorm (16/12/2026)

> **Implementado:** 61 itens. Grip Claw, Binding Band e Lucky Punch saíram. O catálogo vale em `src/data/itensSeguraveis.ts`.

Estado: proposta, nada implementado. Código conferido em `origin/dev` (27b904cf, PR #1416).
Catálogo conferido na PokeAPI, usando só itens com texto de Ultra Sun/Ultra Moon.

## 1. O que entra

Ultra Sun tem cerca de 200 itens seguráveis, fora Mega Stones, Z-Crystals e Memories. Muitos
dependem de sistemas que o jogo não tem (EV, amizade, criação, fuga, troca no meio da luta).

### Onda 1: 61 itens de efeito permanente

| Grupo | Itens | Efeito de Ultra Sun |
|---|---|---|
| Tipo (18) | Silk Scarf, Charcoal, Mystic Water, Magnet, Miracle Seed, Never-Melt Ice, Black Belt, Poison Barb, Soft Sand, Sharp Beak, Twisted Spoon, Silver Powder, Hard Stone, Spell Tag, Dragon Fang, Black Glasses, Metal Coat, Pixie Plate | +20% no poder dos golpes do tipo. Fada só tem a Pixie Plate em USUM |
| Dano (8) | Muscle Band, Wise Glasses | +10% físico / especial |
| | Expert Belt | +20% no superefetivo |
| | Life Orb | +30% de dano, perde 1/10 do HP por golpe |
| | Choice Band, Choice Specs | +50% de Ataque / Ataque Especial, só golpes físicos / especiais |
| | Choice Scarf | +50% de Velocidade, sem golpes de status |
| | Metronome | +20% a cada vez que o golpe se repete contra o mesmo alvo, até +100% |
| Crítico e precisão (7) | Scope Lens, Razor Claw | +1 estágio de crítico |
| | Wide Lens, Zoom Lens | +10% de precisão; +20% se agir depois do alvo |
| | Quick Claw | 20% de chance de agir primeiro |
| | King's Rock, Razor Fang | 10% de flinch |
| Defesa e cura (11) | Leftovers | cura 1/16 do HP por turno |
| | Black Sludge | igual, só para Veneno; fere os outros em 1/8 |
| | Shell Bell | cura 1/8 do dano causado |
| | Big Root | +30% nos golpes de dreno |
| | Eviolite | +50% nas duas defesas de quem ainda evolui |
| | Assault Vest | +50% de Defesa Especial, sem golpes de status |
| | Rocky Helmet | atacante de contato perde 1/6 do HP |
| | Focus Band | 10% de chance de sobreviver com 1 HP |
| | Bright Powder | -10% de precisão do inimigo |
| | Safety Goggles | imune a dano de clima e a golpes de pó |
| | Protective Pads | ignora efeitos de contato |
| Duração (7) | Heat, Damp, Smooth e Icy Rock | clima dura 8 turnos em vez de 5 |
| | Light Clay | Reflect e Light Screen duram 8 em vez de 5 |
| Estratégia (2) | Toxic Orb, Flame Orb | envenena / queima o portador (combina com Guts, Poison Heal) |
| Espécie (9) | Light Ball | Pikachu: dobra os dois Ataques |
| | Thick Club | Cubone e Marowak: dobra o Ataque |
| | Stick | Farfetch'd: +2 estágios de crítico |
| | Metal Powder, Quick Powder | Ditto não transformado: dobra Defesa / Velocidade |
| | Deep Sea Tooth, Deep Sea Scale | Clamperl: dobra Ataque Esp. / Defesa Esp. |
| | Soul Dew | Latios e Latias: +20% em Dragão e Psíquico |
| Farm (2) | Amulet Coin, Lucky Egg | dobra o ouro / +50% de EXP (ver decisão 2) |

As espécies dos nove itens de espécie existem no catálogo do jogo.

### Onda 2: itens que se gastam

Focus Sash, Weakness Policy, Air Balloon, as 18 Gems, White/Mental/Power Herb, berries de cura,
de resistência e de aperto, Absorb Bulb, Cell Battery, Snowball, Luminous Moss.

Com centenas de abates por hora, um item de uso único some em segundos. Sugestão: o item não é
destruído, ele **descarrega e recarrega** depois de um tempo. Fica para depois porque precisa
guardar a carga na sessão. Entram juntos os golpes e habilidades que mexem em item: Thief, Covet,
Knock Off, Fling, Embargo, Frisk, Pickup, Sticky Hold e Unburden, hoje sem efeito de item.

### Fora

- Mega Stones e Z-Crystals: são sistemas próprios, merecem projeto separado.
- Memories, Drives, Adamant/Lustrous/Griseous Orb: espécies que o jogo não tem.
- Macho Brace e os seis Power: não há EV.
- Soothe Bell, Destiny Knot, Everstone, Smoke Ball, Cleanse Tag, Shed Shell, Eject Button, Red Card: sem função aqui.
- Incensos e demais Plates: repetem efeito da lista acima.

## 2. Como o efeito encaixa no combate

O motor já tem um lugar para cada tipo de efeito, porque as habilidades (Trait) usam o mesmo
caminho: `src/data/traitEffects.ts` e `computeDamage`. Os itens ganham um `heldItemEffects.ts`
irmão, consultado nos mesmos pontos.

Adaptações necessárias, porque aqui não há turno global:

| Item | Adaptação |
|---|---|
| Leftovers, Black Sludge, Orbs | usam o relógio de turno do POKE (`TURNO_SEGUNDOS` = 3 s) |
| Choice | só deixa usar golpes da categoria do item. Preso a um golpe só, a recarga deixaria o POKE parado |
| Choice Scarf | Velocidade já encurta a recarga, então o ganho aparece sozinho |
| Contato | o motor trata golpe físico como contato; o item segue a mesma regra |
| Quick Claw | fura a espera de `esperaOMaisRapido` |

Dois itens preocupam no balanceamento:

- **Leftovers**: 1/16 a cada 3 s recupera o HP inteiro em 48 s. Pode aposentar as poções.
- **Life Orb**: perde 10% por golpe. Sem cura automática, o POKE desmaia em cerca de 10 golpes.

Os dois entram com o valor oficial e só mudam se a medição de abates por hora e gasto de poção mandar.

## 3. Drop

Sorteio próprio por abate, com RNG separado, como já é feito com TM. Assim captura, shiny e combate
não mudam. Primeiro sai o degrau, depois o item dentro da lista daquela sala.

| Degrau | Chance por abate | Tempo a 600 abates/h | Itens |
|---|---|---|---|
| Comum | 1 em 3.000 | 5 h | Itens de tipo |
| Incomum | 1 em 8.000 | 13 h | Muscle Band, Wise Glasses, Wide/Zoom Lens, Quick Claw, pedras de clima, Light Clay, Big Root, Bright Powder, Goggles, Pads |
| Raro | 1 em 25.000 | 42 h | Scope Lens, Razor Claw, King's Rock, Razor Fang, Expert Belt, Shell Bell, Rocky Helmet, Focus Band, Metronome, Black Sludge, Orbs, itens de espécie |
| Épico | 1 em 80.000 | 133 h | Life Orb, trio Choice, Leftovers, Eviolite, Assault Vest, Amulet Coin, Lucky Egg |

- Somando os degraus, sai algum segurável a cada ~2.000 abates (pouco mais de 3 h). TM hoje é 1 em 1.000.
- 600 abates/h é a referência que o projeto já usa; medições antigas vão de 550 a 1.800.
- Guardian e Lord: chance multiplicada por 5.
- Baú offline: não entrega seguráveis. Só caem jogando.
- Não são vendidos na Loja. Podem ser negociados entre jogadores.

### De onde cai

Itens de tipo caem no bioma do tipo. Os melhores têm sub-bioma próprio:

| Sub-bioma | Exclusivo | Ligação |
|---|---|---|
| Colônia de Pikachu | Light Ball | Pikachu |
| Torre Pokémon | Thick Club | a Marowak da torre |
| Zona Safári | Lucky Egg | Chansey |
| Bosque de Ilex | Stick | o Farfetch'd do bosque |
| Mansão Pokémon | Metal Powder, Quick Powder | Ditto |
| Navio Abandonado | Deep Sea Tooth, Deep Sea Scale | Clamperl |
| Ilha Miragem | Soul Dew | Latios e Latias |
| Gruta da Maré | Shell Bell | é feita lá em Hoenn |
| Cachoeira de Tohjo | King's Rock | Slowpoke |
| Pântano | Black Sludge | lodo |
| Torre Queimada | Flame Orb | fogo |
| Clareira dos Cogumelos | Toxic Orb | veneno |
| Cânion da Rota 45 | Rocky Helmet | pedra |
| Monte Lua | Eviolite | evolução |
| Dojo | Choice Band, Expert Belt | luta |
| Laboratório | Choice Specs | ciência |
| Estrada de Ciclismo | Choice Scarf | velocidade |
| Mansão Celadon | Leftovers, Amulet Coin | cidade rica |
| Esconderijo Rocket | Assault Vest | equipamento |
| Estrada da Vitória e Monte Prata | Life Orb | fim de jogo |

Salas especiais aparecem pouco (peso 1). A chance dentro delas precisa subir para o tempo total
continuar o da tabela. Um teste garante que todo item cai em algum lugar alcançável.

## 4. Telas

- Nova gaveta **Seguráveis** na Mochila, com filtro também na venda, no Mercado e na troca.
- Ficha do POKE: um espaço de item, com botões de segurar, trocar e tirar.
- Ícone pequeno do item no retrato do POKE e na equipe.
- Ficha do item: efeito em números, quem aproveita e onde cai.
- Drop raro e épico com brilho no chão (`raridadeDoDrop.ts` já tem os degraus).
- Wiki, novidades e textos traduzidos.

**Ícones:** 55 dos 61 já estão no pacote local de Scarlet/Violet (64×64). Faltam 6, todos com
sprite menor na PokeAPI: Deep Sea Tooth, Deep Sea Scale, Metal Powder, Thick Club,
Stick e Quick Powder.

## 5. Riscos que o desenho precisa fechar

1. **Duplicação.** Segurar tira 1 da Mochila e grava no POKE na mesma transação, via RPC. O flush da
   caçada regrava a quantidade de itens, então a sessão aberta precisa saber da mudança.
2. **POKE que sai da conta.** Vender, anunciar ou pôr na troca devolve o item à Mochila antes.
   Afeta `vender_poke(s)`, `anunciar_poke`, `por_poke_na_mesa` e similares.
3. **Vender tudo.** `vender_todos_itens` e a venda automática precisam ignorar seguráveis.
4. **Cliente e servidor iguais.** Os dois calculam a luta; o item tem que ir no snapshot da sessão.
5. **PvP e ginásio.** Usam um retrato próprio do POKE (`pvpRowToPoke`), que hoje nem leva a habilidade.

## 6. Testes

- Um teste por item comparando a mesma luta com e sem ele, conferindo o número exato.
- Um teste que falha se algum item do catálogo não tiver efeito e teste próprios.
- Combinações: Choice com recarga, Life Orb com Magic Guard, Orbs com Guts, Eviolite ao evoluir.
- Drop: milhões de abates simulados por sala, conferindo chance e exclusividade.
- Duplicação: segurar, tirar, vender, trocar e anunciar durante uma caçada aberta.
- Cliente contra servidor com a mesma semente.
- Abates por hora e gasto de poção, antes e depois, em três fases de níveis diferentes.
- No navegador, em dev: achar, segurar, lutar, tirar.

## 7. Decisões do dono

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | Escopo | Onda 1 com 61 itens; os que se gastam depois |
| 2 | Amulet Coin dobra o ouro? | Não: +25%. Com o dobro, vira obrigatório e inflaciona o mercado. Lucky Egg segue com +50% |
| 3 | Vale em PvP e ginásio? | Não na Onda 1; liga depois de medir |
| 4 | POKE vendido ou trocado leva o item? | Não, volta para a Mochila |
| 5 | Inimigos seguram itens? | Não na Onda 1; depois, só Guardian e Lord |
| 6 | Nome da aba | Seguráveis |

## 8. Ordem de entrega

1. Catálogo, ícones, efeitos no motor e testes (nada visível ao jogador).
2. Banco: coluna no POKE, RPCs de segurar e tirar, proteção nas vendas e trocas.
3. Telas e traduções.
4. Drop ligado em dev, com medição de balanceamento.
5. Promoção para produção só com pedido explícito.
