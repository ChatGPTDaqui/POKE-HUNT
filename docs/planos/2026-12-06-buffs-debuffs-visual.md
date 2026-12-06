# Buffs e debuffs: leitura clara na hunt e nos duelos

Data: 06/12/2026 · Estado: **aprovada em 06/12 (P0 a P3), implementada na branch feat/leitura-de-buffs-debuffs** · Anexos em
`docs/planos/2026-12-06-buffs-debuffs/`

O pedido não é mais efeito. É o jogador olhar a tela e saber, sem abrir nada:
**quem** está afetado, **o quê** mudou, **pra que lado** (bom ou ruim) e **até
quando**.

![Hoje x proposta, sobre o quadro real da Route 46](2026-12-06-buffs-debuffs/mockup-hoje-x-proposta.png)

Protótipo navegável: `npm run dev` e abrir
`/docs/planos/2026-12-06-buffs-debuffs/mockup.html`.

---

## 1. Diagnóstico do que existe hoje

### 1.1 Onde cada coisa aparece

| Estado do motor (`WorldEntity`) | No corpo (canvas) | No HUD | Observação |
|---|---|---|---|
| Condição principal `poke.status` (VEN, QUE, PAR, SON, CON) | tinta no sprite (`drawTintaDeStatus`) + arte de condição sobre o corpo (`TIRA_POR_CONDICAO_NO_CORPO`), "Zzz" no sono | selo na faixa `StatusEffectsBar` + `StatusBadge` (sigla colorida) no trilho | o selo da faixa usa a arte **do tipo do POKE**, não da condição |
| Condição volátil `statusVolatil` (confusão) | símbolo constante ao lado da cabeça | selo na faixa + `StatusBadge` | |
| Estágios de atributo `estagios` (±6) | **só no instante do golpe**: texto `+AtkF` no flanco por 1,1 s | selo de sigla com `+100%`/`−33%` | estágio dura 18 s (6 turnos), o HUD não mostra prazo |
| Golpe de status no momento do uso | coreografia por família (`render/vfx/coreografias`: aumentos, reduções, condições, travas, energias, ligeireza…) | — | aprovado e bonito; é evento, não estado |
| Escudos (`escudos`: Reflect, Light Screen, Safeguard, Mist, Lucky Chant, Wide Guard) | nada persistente | **nada** | |
| Substituto, Semente (Leech Seed), Maldição, Pesadelo, Regeneração (Aqua Ring/Ingrain), Preso (Bind/Wrap), Provocado (Taunt), Desativado (Disable), Encore, Tormento, Atração, Embargo, Endure, Crítico elevado (Focus Energy), Flash Fire | nada persistente | **nada** | ~15 estados vivos sem nenhuma representação depois do golpe |

Busca feita: nenhum desses campos é lido em `src/render` nem em
`src/components` (exceto `escudos`, lido só pela coreografia de Pragas).

### 1.2 Prints do estado atual

Montados com o motor real (`stepWorld` + `Renderer`) via a bancada
`scripts/harness/quadro-da-hunt-com-vfx.html`, porque o jogo no staging exige
login. Pikachu paralisado com `AtkF +2`, `Vel −1` e Reflect; alvo Pidgey
queimado, confuso, `Def −1` e com Semente.

- `atual-campo-status.png`: o quadro em zoom de jogo.
- `atual-campo-selo-transitorio.png`: o mesmo quadro 0,25 s depois de um Howl
  no Pikachu e um Leer no Pidgey.
- `atual-hud-selos.png`: a faixa `StatusEffectsBar` e os `StatusBadge` reais,
  com o mesmo estado.
- `atual-lab-swords-dance.png`: a coreografia de Swords Dance no lab de VFX do
  staging.

### 1.3 Problemas, do mais grave ao menos grave

1. **O único aviso de atributo no campo é desenhado a 20 % de opacidade.**
   `drawSeloDeEstagio` multiplica por `SOLID_OPACITY` (0,2), constante criada
   na PH-560 para que a **arte de ataque** não cubra o corpo. O selo `+AtkF`
   herdou essa opacidade. No print `atual-campo-selo-transitorio.png` o `−Def`
   do Pidgey quase não aparece, e o `+AtkF` do Pikachu não aparece. Na prática,
   **uma mudança de atributo não tem sinal no campo**.
2. **No campo, o efeito não persiste.** Mesmo que estivesse visível, o selo
   vive 1,1 s. O buff dura 18 s. Quem olha a tela 2 s depois não sabe que o
   Pikachu está com Ataque dobrado.
3. **O HUD desenha a mesma coisa para condições diferentes.** O selo de
   condição usa `statusVfxUrl(species.type)`, a arte do **tipo do próprio
   POKE**. Queimadura e confusão no Pidgey saem com o mesmo risco branco; no
   Pikachu, paralisia sai com a arte elétrica. O próprio `statusVfx.ts` registra
   isso como dívida.
4. **Condição e queda de atributo têm a mesma moldura.** As duas ganham borda
   vermelha. Paralisia (perde turnos, mais lento) e `−Vel` (um terço mais
   lento) parecem do mesmo peso.
5. **Golpes com mais de um atributo mostram só o primeiro.** O efeito leva
   `estagioDoGolpe(ability.statChanges)` = `statChanges[0]`. Dragon Dance
   anuncia `+AtkF` e cala `+Vel`; Shell Smash anuncia uma de cinco mudanças. E
   `+1` e `+2` saem iguais.
6. **~15 estados sem representação nenhuma** (tabela 1.1). Semente, Preso e
   Provocado mudam muito o combate, e o jogador só vê o golpe no instante do uso.
7. **O símbolo de confusão cobre a barra de HP** de POKE pequeno (redemoinho
   rosa sobre a barra e o `55%` do Pidgey no print). Ele nasce em
   `topo − 26 × 0,4`, encostado na placa.
8. **Atributo sem prazo no HUD.** Condição mostra `9s` ou `∞`; estágio mostra
   só `+100%`. O jogador não sabe se o buff está acabando.
9. **Paralisia em POKE amarelo some.** Tinta amarela sobre Pikachu e faísca
   amarela: baixo contraste (menor; aparece em poucos POKEs).

O que **funciona** e deve ficar: a tinta de condição no corpo, o "Zzz", as
coreografias por família no momento do golpe, a separação "seu POKE × alvo" no
HUD com rosto e nome, a lista escrita no toque (celular) com origem e
explicação, e a decisão da PH-493 de **dizer o atributo por sigla** em vez de
ícone a decorar.

---

## 2. Referências: o que funciona em outros jogos

| Padrão | Onde aparece | O que tirar dele |
|---|---|---|
| **Importância decide o destaque.** O que muda a decisão do jogador (controle, efeito duradouro) é o que mais chama atenção; o resto fica quieto. Efeitos mapeados numa escala de importância. | Riot, *Clarity in League* e o guia de VFX de LoL | hierarquia fixa: impede de agir > dano por turno > atributos > proteções > resto |
| **Ícones de estado junto da barra de vida** para ler em luta cheia. | LoL (ícones de CC na barra), God of War Ragnarök (marca sobre a barra), Pokémon UNITE (símbolo acima do POKE, setas verde/vermelha) | o lugar natural é colado na barra de HP, não no rodapé |
| **Status principal como etiqueta curta e colorida; voláteis não ganham ícone.** | série principal Pokémon (PAR/BRN na caixa de HP; mensagens "subiu muito!" para estágio) | manter as siglas VEN/QUE/PAR; o estágio é anunciado com intensidade |
| **Prazo como contorno/barra que esvazia, número só no fim.** Cor do contador muda perto de acabar; brilho nos últimos segundos. | addons de placa de WoW (Plater, DotPlates, SleekPlates), proposta de Last Epoch | prazo visual contínuo; texto em segundos só nos 2 últimos turnos |
| **Forma separa bom de ruim, não só cor.** Círculo × hexágono; borda verde × vermelha. | ESO (borda verde em buff), Last Epoch | cápsula = bom, canto reto = ruim |
| **Pilhas como número no canto do ícone**; ordem por importância. | Slay the Spire, SleekPlates | intensidade do atributo como setas (até 3) |
| **Nunca informação essencial só pela cor**; teste em escala de cinza. | Game Accessibility Guidelines, Xbox Accessibility Guidelines 103, WCAG 1.4.1 | sinal (+/−), seta (▲/▼) e forma carregam a direção; cor reforça |
| **Indicador pode cobrir número de dano**: risco real. | relato de jogador no fórum oficial de UNITE | a fileira fica fora da coluna de números (abaixo da barra) |
| **Ícones pequenos precisam ser simples; ícone ambíguo engana** (ícone de "dano" que na verdade atordoa). | estudo de UI de TFT, fórum de Last Epoch | no campo, texto curto, que já se provou aqui (PH-493), em vez de ícone novo |

Fontes:
[Riot – Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) ·
[Guia de VFX de LoL (PDF)](https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf) ·
[Infográfico da barra de vida de LoL](https://comicbook.com/gaming/news/league-of-legends-health-bar-infographic) ·
[Bulbapedia – Stat modifier](https://bulbapedia.bulbagarden.net/wiki/Stat_modifier) ·
[Bulbapedia – Status condition (UNITE)](https://m.bulbapedia.bulbagarden.net/wiki/Status_condition_(UNITE)) ·
[GameWith – UNITE](https://gamewith.net/pokemon-unite/article/show/29993) ·
[Fórum Pokémon – setas verde/vermelha](https://community.pokemon.com/en-us/discussion/2076/red-green-arrows) ·
[Plater (Wowhead)](https://cn.tbc.wowhead.com/guides/plater-nameplates-addon) ·
[DotPlates](https://www.curseforge.com/wow/addons/dotplates) ·
[SleekPlates](https://www.curseforge.com/wow/addons/sleekplates) ·
[ESO – feedback de indicadores](https://forums.elderscrollsonline.com/en/discussion/comment/4053588/) ·
[Last Epoch – acessibilidade de ícones](https://forum.lastepoch.com/t/buff-debuff-icon-accessibility/39149) ·
[TFT – estudo de UI](https://www.behance.net/gallery/133371555/Teamfight-Tactics-UI-Design) ·
[Slay the Spire 2 – intenção](https://sts2.untapped.gg/guides/how-to-read-enemy-intent) ·
[Game Accessibility Guidelines – cor](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/) ·
[Xbox Accessibility Guideline 103](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/103) ·
[God of War Ragnarök – status](https://game8.co/games/God-of-War-Ragnarok/archives/395967).

Lacuna: não achei fonte primária sobre a animação de estágio em Scarlet/Violet
nem sobre o cliente do Showdown; ficaram fora da argumentação.

---

## 3. Proposta

### 3.1 Princípio

**Evento no corpo, estado na placa, detalhe no HUD.**

- **Evento** (o golpe acabou de pegar): as coreografias aprovadas continuam como
  estão, mais um anúncio curto e opaco (3.5).
- **Estado** (o que vale agora): uma fileira de etiquetas logo **abaixo da barra
  de HP**, no vão que já existe até a cabeça. Só no seu POKE e no alvo atual,
  como a porcentagem de HP (PH-189). Mobs de passagem mostram só a condição
  principal, que já tem a tinta no corpo.
- **Detalhe** (de onde veio, quanto falta, o que faz): o HUD, com nome por
  extenso, efeito numa linha e prazo.

### 3.2 Categorias, cor e forma

| Categoria | Exemplos | Forma | Cor | No campo | No HUD |
|---|---|---|---|---|---|
| Condição principal | VEN QUE PAR SON CON | canto reto com faixa lateral | a cor própria da condição (`statusColors.ts`, já usada) | sigla (`PAR`) | sigla + nome + "não passa sozinho"/prazo |
| Atributo para cima | AtkF, AtkE, Def, DefE, Vel, Prec, Evas | cápsula | verde `#4ade80` | `AtkF▲▲` | `AtkF ▲▲ +100%` + barra de prazo |
| Atributo para baixo | idem | canto reto | vermelho `#fb7185` | `Vel▼` | `Vel ▼ −33%` + barra de prazo |
| Controle e dano contínuo (ruim) | Confuso, Preso, Provocado, Desativado, Encore, Tormento, Semente, Maldição, Pesadelo, Atração, Embargo | canto reto | vermelho; confusão mantém o rosa | entra no contador `+N` | nome por extenso + o que faz + prazo |
| Proteção (bom) | Reflexo, Tela de Luz, Salvaguarda, Névoa, Substituto, Regeneração, Resistir, Crítico elevado | cápsula | verde-água `#5eead4` | entra no contador `+N` | nome + efeito + prazo |

Polaridade por **três canais**: forma (cápsula × canto reto), sinal/seta
(▲/▼, `+`/`−`) e cor. Em escala de cinza, os dois primeiros bastam.

**Intensidade do atributo = número de setas**: ▲ (+1), ▲▲ (+2), ▲▲▲ (+3 ou
mais). Mesma escala das mensagens da série ("subiu", "subiu muito", "subiu
drasticamente"). A porcentagem exata fica no HUD.

### 3.3 Ordem e limite no campo

Ordem fixa: condição principal → atributos (pela ordem de `ESTAGIOS_ORDEM`) →
contador. **No máximo quatro etiquetas**; o que sobra vira `+N` com a cor da
polaridade majoritária. Atributo líquido zero não aparece.

Na hunt de campo aberto o caso comum é zero ou uma etiqueta; o limite é para
duelo e chefe.

### 3.4 Prazo

- **HUD:** barra fina na base de cada etiqueta, esvaziando com o prazo real
  (`expiraEm` das fontes de estágio, `turnosRestantes` dos status, os segundos
  de `escudos`). Texto em segundos só nos **dois últimos turnos (6 s)**, quando
  a etiqueta também pisca devagar.
- **Campo:** sem número. A etiqueta pisca nos últimos 2 turnos.
- Sem prazo (`∞`): sem barra; o nome diz "até curar".

### 3.5 Anúncio no momento em que pega

Troca o selo de 20 % por um **texto curto e opaco** que sobe 10 px e some em
0,9 s, na cor da polaridade, no flanco (geometria atual da PH-485):
`Ataque ▲▲`, `Velocidade ▼`, `Paralisado`, `Preso`. Golpe com vários atributos
anuncia todos em linhas empilhadas (Dragon Dance: `Ataque ▲` / `Velocidade ▲`).
Usa a fila de texto de combate existente, para não cair sobre o número de dano.

A etiqueta correspondente na placa dá um **pulso** (escala 1,0 → 1,25 → 1,0)
no mesmo instante. É isso que liga "o golpe aconteceu" a "o estado ficou".

Para isso, `drawSeloDeEstagio` passa a ignorar `SOLID_OPACITY`: ela foi
pensada para arte de ataque, e o selo não é arte de ataque.

### 3.6 O que muda no corpo

- Tinta de condição e arte de condição: ficam.
- "Zzz": fica.
- Símbolo de confusão: sobe para **acima do nome** ou passa a ser só etiqueta.
  Hoje ele cobre a barra.
- Nenhum ícone novo sobre o corpo. Ponto em aberto, para decidir depois:
  semente e preso talvez mereçam marca no corpo, como o "Zzz".

### 3.7 HUD

A `StatusEffectsBar` mantém o desenho (fileiras "seu POKE" e "alvo", toque abre
a lista) e troca o conteúdo da etiqueta:

- condição: sigla + nome por extenso; some a arte de tipo do POKE (problema 3);
- atributo: sigla + setas + porcentagem + barra de prazo;
- voláteis e proteções passam a existir, com o nome por extenso;
- moldura pela polaridade (3.2), não sempre vermelha.

A lista do celular ganha a linha de prazo ("acaba em 7 s") e continua com
"Origem:".

### 3.8 Fonte única

Hoje cada superfície monta a sua lista (`selosDaEntidade` no HUD, o `if` de
`drawVfxSobreCorpo` no canvas). Proposta: um módulo puro
`src/data/efeitosVisiveis.ts` com
`efeitosVisiveis(entidade): EfeitoVisivel[]`. Cada item traz `id`,
`categoria`, `polaridade`, `sigla`, `nome`, `setas`, `prazoRestante`,
`prazoTotal`, `fontes` e `verbete`. Ele já sai ordenado e com o limite do campo.
HUD e canvas consomem a mesma lista; os testes ficam num lugar só.

---

## 4. Plano de implementação

Cada passo vira um PR para `dev`, seguindo `docs/PROCESSO.md`, com patch notes
e conferência no staging.

**P0 – correções de leitura (pequeno, alto ganho)**
1. Anúncio de atributo opaco (problema 1): `drawSeloDeEstagio` sem
   `SOLID_OPACITY`. O teste trava que o selo não usa a opacidade de ataque.
2. Etiqueta de condição no HUD pela condição, não pelo tipo do POKE
   (problema 3): sigla + cor de `statusColors.ts`. `statusVfx.ts` perde o
   último consumidor e sai, junto dos GIFs `diminui/`.
3. Anúncio de golpe com vários atributos e intensidade (problema 5):
   `statusStat` vira lista `{ stat, estagios }[]`.
4. Confusão fora da barra de HP (problema 7).

**P1 – estado no campo e prazo**
5. `efeitosVisiveis.ts` com condição + atributos, mais testes.
6. Fileira de etiquetas abaixo da barra (só seu POKE e alvo), com limite e
   `+N`. Teste de vão contra a barra, a porcentagem e o número de dano, no
   molde de `seloDeEstagioForaDaPlaca.test.ts`.
7. Prazo no HUD (barra + segundos nos 2 últimos turnos + pisca) e pulso no
   momento da aplicação.

**P2 – estados hoje invisíveis**
8. Voláteis e proteções em `efeitosVisiveis.ts` (lista 1.1), com verbete no
   glossário para cada um.
9. HUD e contador `+N` do campo passam a incluí-los.

**P3 – acabamento e acessibilidade**
10. Bancada `scripts/harness/` que compõe o quadro real com N efeitos (como
    este relatório fez) e um teste em escala de cinza.
11. Contraste da paralisia em POKE amarelo (problema 9).
12. Decidir com o dono se semente/preso ganham marca no corpo.

**Fora do escopo:** novas coreografias de golpe; mudar a regra de estágio ou de
status do motor; promover `dev → main`.

---

## 5. Decisões pedidas ao dono

1. Aprova o princípio "evento no corpo, estado na placa, detalhe no HUD"?
2. A fileira abaixo da barra aparece **só no seu POKE e no alvo**, ou em todo
   POKE com efeito?
3. Setas para intensidade (`AtkF▲▲`) no lugar de `+AtkF`, mantendo as siglas
   da PH-493?
4. Começar pelo P0 sozinho (um PR curto) e ver no staging antes do P1?

---

## 6. Como ficou (implementação de 06/12)

Aprovado pelo dono, com as decisões da seção 5: fileira só no seu POKE e no
alvo, setas no lugar do sinal, P0 a P3 numa entrega.

- Lista única: `src/data/efeitosVisiveis.ts`, com testes. O HUD
  (`StatusEffectsBar`) e a fileira do campo (`src/render/fileiraDeEfeitos.ts`)
  leem dela.
- Campo: a fileira entra logo abaixo da barra de HP
  (`baseDaBarraDeHp` em `sprites.ts`). Ela pulsa quando uma etiqueta aparece
  ou muda e pisca nos dois últimos turnos.
- Anúncio do instante: o selo do flanco ficou opaco e escreve uma linha por
  atributo (`AtkF▲`, `Vel▲▲`). O efeito passou a levar `statusMudancas`. O
  texto que sobe dos pés ganhou as mesmas setas: `Atk Fís ▲▲ +100%`.
- Siglas no campo e no anúncio (`AtkF▲▲`) em vez do nome por extenso do
  protótipo: é o mesmo vocabulário da etiqueta, e o nome por extenso continua
  no HUD e no texto dos pés.
- O símbolo de sono/confusão desceu para o flanco direito da cabeça. A arte
  de condição sobre o corpo ganhou sombra dura de 1 px, o que resolve a
  paralisia sobre POKE amarelo.
- `data/statusVfx.ts` e os 16 GIFs `assets/move-vfx/status/diminui` saíram:
  o último consumidor era o selo de condição do HUD.
- Bancada: `scripts/harness/efeitos-no-campo.html`, com cenários e escala de
  cinza. Os prints `depois-*.png|jpg` foram tirados dela.

![Depois, no campo](2026-12-06-buffs-debuffs/depois-campo.jpg)
![Depois, em escala de cinza](2026-12-06-buffs-debuffs/depois-campo-cinza.png)
![Depois, HUD](2026-12-06-buffs-debuffs/depois-hud.png)
