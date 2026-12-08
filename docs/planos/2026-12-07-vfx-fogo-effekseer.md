# VFX de fogo em área no modelo do Effekseer

07/12/2026. Pedido do dono: refazer do zero os golpes de fogo em área usando o
[Effekseer](https://github.com/effekseer/Effekseer/) como referência.

## Decisões do dono

- **Integração:** o Effekseer entra como **modelo**. O runtime web (EffekseerForWebGL)
  ficou de fora porque exige um canvas WebGL separado e WASM, desenha fora da ordem
  dos corpos e é um risco no mobile. O editor também não serve de pipeline: ele só
  exporta sprite sheet pelo Recorder da interface gráfica, sem linha de comando.
- **Estilo:** "o que o Effekseer faz melhor", ou seja, luz empilhada em blend aditivo.
- **Lote 1:** Incinerate (T1), Heat Wave (T2), Eruption (T3) e Lava Plume com efeito
  próprio, saindo da família Explosão.

## Golpes afetados

| Golpe | Antes | Depois |
|---|---|---|
| Incinerate | coreografia de área T1 | `FOGO_AREA[1]` refeito |
| Heat Wave | coreografia de área T2 | `FOGO_AREA[2]` refeito |
| Eruption | coreografia de área T3 | `FOGO_AREA[3]` refeito |
| Lava Plume | família Explosão (`explosoes.ts`) | efeito próprio em `fogoEmArea.ts` |
| Fogo em área nível 50 (`aoe50_fire`) | família Explosão | sem mudança (fica para outro lote) |

## O que se traz do Effekseer

No Effekseer, cada efeito é uma árvore de nós. Cada nó é um emissor com vida
própria, curva de escala, cor ao longo da vida e modo de blend. Aqui cada golpe
vira uma lista de nós com janela de tempo própria, organizados em duas camadas:

- **Corpo** (`desenhar`, blend normal, pixelizado): línguas de fogo com contorno
  escuro (`campoDeFogo`), gotas de lava, fumaça e brasas. O contorno fica porque
  fogo sem ele some em cima da grama (teste de 28/09).
- **Luz** (`luz`, blend aditivo, sem pixelizar): clarão no chão, onda de choque
  (tutorial 06 do Effekseer: anel que abre com easing e afina), pilar de luz,
  rastro de cometa, fagulhas esticadas (renderer Track), tremor de calor e chão em
  brasa que esfria. A luz é desenhada num buffer de 1 px por unidade de mundo,
  na mesma grade do jogo, e somada na cena com `lighter`.

A distorção de calor de verdade ficou de fora: exige ler a tela, o que é caro no
Canvas 2D. No lugar dela entram traços de tremor de calor que sobem.

## Coreografias

- **Incinerate:** faísca no pé de quem usa, depois uma onda de choque rasteira
  levando uma frente de chamas até a borda. A borda acende e sobem fagulhas.
- **Heat Wave:** uma faixa larga de calor varre a área. As línguas deitam para
  fora sobre ela, o tremor de calor sobe, a borda acende, e o chão fica em brasa
  até esfriar e soltar fumaça.
- **Eruption:** o chão acende e pulsa debaixo de quem usa. Sobem a coluna de fogo
  e o pilar de luz, com uma onda de choque. Dez cometas caem pela área inteira,
  cada um com rastro, e no pouso aparecem clarão, mini-onda e fagulhas. A borda
  acende e sobe fumaça.
- **Lava Plume:** 11 respiros se abrem do centro para a borda. Cada um acende
  vermelho, cospe um gêiser de gotas de lava que sobem e caem e solta uma chama
  escarlate. O chão fica em brasa.

Os instantes de impacto ficam iguais aos de antes, então a tabela gerada do motor
(`impactosDosGolpes`) e o servidor não mudam. Um teste trava isso.

## Antes e depois (lab, zoom do jogo, 200 / 440 / 700 / 1000 / 1300 ms)

Antes:

![antes](2026-12-07-vfx-fogo-effekseer/antes.jpg)

Depois (protótipo funcionando no lab do worktree):

![depois](2026-12-07-vfx-fogo-effekseer/depois.jpg)

## Custo

Medido no lab, em ms por quadro da coreografia: média animada, zoom do jogo,
versão antiga no checkout local e versão nova no staging.

| Golpe | Antes | Depois |
|---|---|---|
| Incinerate | ~3,5 | ~1,4 |
| Heat Wave | ~1,4 | ~1,7 |
| Eruption | ~2,0 | ~1,8 |
| Lava Plume | (família Explosão) | ~1,3 |

O custo ficou na mesma ordem de antes, não foi um ganho grande. Uma versão anterior
deste plano dizia "6 para 1,8 ms" no Eruption, mas comparava um quadro congelado
com a média animada. A camada de luz não usa `getImageData` e guarda o quadro por
efeito, como faz o pixelizador.

## Arquivos

- `src/render/vfx/luz.ts`: camada aditiva (buffer, cache por versão, carimbo `lighter`).
- `src/render/vfx/tipos.ts`: `EntradaDeCoreografia.luz` opcional.
- `src/render/vfx/desenharVfx.ts`: desenha a luz depois do corpo pixelizado.
- `src/render/vfx/coreografias/fogoEmArea.ts`: as quatro coreografias e os nós de luz.
- `src/render/vfx/coreografias/fogo.ts`: perde a parte de área e exporta as peças do v2.
- `src/render/vfx/coreografias/explosoes.ts`, `registro.ts`, `src/dev/labVfx.ts`:
  Lava Plume sai da família Explosão e entra no registro, e o lab desenha a luz.
- Testes em `fogoEmArea.test.ts`: as duas camadas são determinísticas, não geram
  NaN, ficam dentro do retângulo e mantêm os impactos da tabela.
- Patch notes em `src/data/patchNotes.ts`.

## Verificação

1. `npm test` e `tsc` no worktree.
2. Lab no staging (`dev.poke-hunt-euj.pages.dev/lab-vfx.html`) com os quatro golpes.
3. Hunt real no Brave com a conta de teste: Sagrado no Modo Pesadelo, onde o Entei
   usa Lava Plume e Eruption.

## Riscos

- A luz aditiva clareia sobre fundos claros (areia, neve). A intensidade tem teto
  (`INTENSIDADE`). Falta conferir em sub-biomas claros.
- A luz é desenhada sobre os corpos dentro da área. Ela soma, não cobre, então
  não esconde as pernas como a marca no chão escondia.
