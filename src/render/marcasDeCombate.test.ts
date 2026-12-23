// PH-189 — com 4 corpos em cena, o campo nao dizia qual POKE e o meu nem em
// quem eu estou batendo, e o HP no campo era so o comprimento de um traco de
// 32x5px.
//
// `player.targetId` ja existia e ja era publicado por `combatSystem#updateCombat`
// (a `StatusEffectsBar` le). O canvas simplesmente nao desenhava nada com ele.
//
// O que este arquivo tranca:
//   - as duas marcas existem, e sao marcas de FORMA e POSICAO diferentes (anel
//     no chao x colchete em volta do corpo), nao duas cores da mesma coisa;
//   - a porcentagem de HP sai no meu POKE e no alvo, e NAO num mob de passagem
//     — devolver texto pra todo mundo e o excesso que a issue esta tirando;
//   - `Renderer#renderMap` liga as duas coisas a quem de direito.
import { describe, expect, it, vi } from 'vitest'
import * as sprites from './sprites'
import * as fileira from './fileiraDeEfeitos'

import { drawHpBar, drawMarcaDoAlvo, drawMarcaDoJogador } from './sprites'
import { Renderer } from './renderer'
import type { MapDef } from '@/data/maps'
import type { WorldEntity, WorldState } from '@/engine/types'

interface Traco { x: number; y: number }

function ctxEspiao() {
  const escritas: string[] = []
  const elipses: { x: number; y: number; rx: number }[] = []
  const linhas: Traco[] = []
  const alvo = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '', lineCap: '',
    textAlign: '', textBaseline: '', globalAlpha: 1, filter: '',
    dy: 0, pilha: [] as number[],
    save() { this.pilha.push(this.dy) }, restore() { this.dy = this.pilha.pop() ?? 0 },
    translate(_x: number, y: number) { this.dy += y }, scale() {}, clearRect() {}, fillRect() {}, drawImage() {},
    fillText(texto: string) { escritas.push(texto) },
    strokeText() {},
    measureText: (t: string) => ({ width: t.length * 6 }),
    beginPath() {}, closePath() {}, stroke() {}, fill() {}, arc() {}, rect() {}, clip() {},
    moveTo(x: number, y: number) { linhas.push({ x, y }) },
    lineTo(x: number, y: number) { linhas.push({ x, y }) },
    arcTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    ellipse(x: number, y: number, rx: number) { elipses.push({ x, y, rx }) },
    createRadialGradient() { return { addColorStop() {} } as unknown as CanvasGradient },
    createLinearGradient() { return { addColorStop() {} } as unknown as CanvasGradient },
    createPattern() { return null },
    setTransform() {}, resetTransform() {}, getImageData() { return { data: [] } },
  }
  return { ctx: alvo as unknown as CanvasRenderingContext2D, escritas, elipses, linhas }
}

function entidade(id: string, over: Partial<WorldEntity> = {}): WorldEntity {
  return {
    id, x: 100, y: 100, radius: 16, battleAnim: null, facing: { x: 0, y: 1 },
    targetId: null, fainted: false,
    poke: { speciesId: 'rattata', level: 9, hp: 30, stats: { hp: 60 }, isShiny: false, ivs: {} },
    ...over,
  } as unknown as WorldEntity
}

describe('marca do meu POKE e do alvo (PH-189)', () => {
  it('desenha a sprite a 100% ou 40% e restaura o alfa do contexto', () => {
    vi.stubGlobal('Image', class {
      complete = true
      naturalWidth = 32
      naturalHeight = 32
      src = ''
    })
    const alfas: number[] = []
    const pilha: number[] = []
    const ctx = ctxEspiao().ctx
    ctx.globalAlpha = .3
    ctx.save = () => { pilha.push(ctx.globalAlpha) }
    ctx.restore = () => { ctx.globalAlpha = pilha.pop()! }
    ctx.drawImage = () => { alfas.push(ctx.globalAlpha) }
    const e = entidade('alpha', { animFrame: 0, battleAnim: {
      name: 'Idle', frameWidth: 32, frameHeight: 32, durations: [8], url: '/teste-corpo-opaco.png',
    } })
    try {
      sprites.drawCorpoPorCima(ctx, e, 1)
      sprites.drawCorpoPorCima(ctx, e)
      expect(alfas).toEqual([1, .4])
      expect(ctx.globalAlpha).toBe(.3)
    } finally { vi.unstubAllGlobals() }
  })

  it('a marca do jogador e um anel no CHAO, embaixo do corpo', () => {
    const { ctx, elipses } = ctxEspiao()
    const eu = entidade('player-1')
    drawMarcaDoJogador(ctx, eu)
    expect(elipses.length).toBeGreaterThanOrEqual(2) // dois aneis concentricos
    for (const e of elipses) {
      expect(e.x).toBeCloseTo(eu.x, 5)
      // No chao: na altura dos pes, nunca acima do centro do corpo.
      expect(e.y).toBeGreaterThanOrEqual(eu.y)
    }
    // O anel interno e menor que o externo — e o que faz os dois lerem como
    // marcador sobre grama de alta frequencia, e nao como um traco perdido.
    expect(elipses[1].rx).toBeLessThan(elipses[0].rx)
  })

  // PH-493: o alvo DESCEU PRO CHAO. Era colchete nos quatro cantos do corpo, e
  // o dono do projeto pediu um alvo vermelho embaixo do POKE, "nao muito
  // grande", fazendo par com o anel azul do jogador. Este bloco troca de
  // afirmacao junto — um teste que continuasse exigindo os 12 pontos do
  // colchete seria o teste que codifica o comportamento antigo.
  it('a marca do alvo e um alvo no CHAO, embaixo do corpo', () => {
    const { ctx, elipses, linhas } = ctxEspiao()
    const alvo = entidade('enemy-1')
    drawMarcaDoAlvo(ctx, alvo)
    expect(elipses).toHaveLength(1)
    expect(elipses[0].x).toBeCloseTo(alvo.x, 5)
    // No chao: na altura dos pes, nunca acima do centro do corpo.
    expect(elipses[0].y).toBeGreaterThanOrEqual(alvo.y)
    // Os quatro tracos de mira: 4 x (moveTo + lineTo) = 8 pontos.
    expect(linhas).toHaveLength(8)
  })

  it('o alvo e MENOR que o anel do jogador — as duas marcas dividem o mesmo chao', () => {
    // "Nao muito grande" era o pedido, e o caso extremo e os dois POKE
    // encostados pra lutar: com raios iguais as duas marcas viram um borrao so
    // justamente no instante em que distinguir importa.
    const doJogador = ctxEspiao()
    drawMarcaDoJogador(doJogador.ctx, entidade('player-1'))
    const doAlvo = ctxEspiao()
    drawMarcaDoAlvo(doAlvo.ctx, entidade('enemy-1'))
    expect(doAlvo.elipses[0].rx).toBeLessThan(doJogador.elipses[0].rx)
  })

  it('as duas marcas continuam de FORMA diferente, e nao so de cor', () => {
    // Distinguir so por vermelho/azul falha pra quem nao separa as duas cores,
    // e elas aparecem juntas em toda luta. O jogador sao dois aneis
    // concentricos; o alvo e um anel so, com tracos de mira.
    const doJogador = ctxEspiao()
    drawMarcaDoJogador(doJogador.ctx, entidade('player-1'))
    const doAlvo = ctxEspiao()
    drawMarcaDoAlvo(doAlvo.ctx, entidade('enemy-1'))
    expect(doJogador.elipses.length).toBeGreaterThanOrEqual(2)
    expect(doAlvo.elipses).toHaveLength(1)
    expect(doJogador.linhas).toHaveLength(0)
    expect(doAlvo.linhas.length).toBeGreaterThan(0)
  })
})

describe('porcentagem de HP no campo (PH-189)', () => {
  it('sai quando pedida, e nao sai quando nao', () => {
    const com = ctxEspiao()
    drawHpBar(com.ctx, entidade('e1'), true)
    expect(com.escritas).toContain('50%')

    const sem = ctxEspiao()
    drawHpBar(sem.ctx, entidade('e1'))
    expect(sem.escritas.some((t) => t.includes('%'))).toBe(false)
  })

  it('POKE com 1 de HP mostra 1%, e nao 0% — "0%" le como morto', () => {
    const { ctx, escritas } = ctxEspiao()
    drawHpBar(ctx, entidade('e1', {
      poke: { speciesId: 'rattata', level: 9, hp: 1, stats: { hp: 300 }, isShiny: false, ivs: {} },
    } as unknown as Partial<WorldEntity>), true)
    expect(escritas).toContain('1%')
  })
})

/**
 * Mapa minimo pra `renderMap` rodar. `bg.image` vazio faz o desenho de fundo e a
 * camada de ambiente virarem no-op — o que este teste julga e quem recebe marca
 * e quem recebe porcentagem, nao o cenario.
 */
function mapaFake(): MapDef {
  return {
    id: 'teste', bounds: { width: 800, height: 600 },
    bg: { image: '', tint: '#000000' }, collisionGrid: null,
  } as unknown as MapDef
}

/** `entidade` devolve o minimo comum; o campo `player` do mundo e tipado como
 * `PlayerEntity`, que exige mais. O elenco fica aqui, num lugar so. */
function comoJogador(e: WorldEntity): WorldState['player'] {
  return e as unknown as WorldState['player']
}

function mundo(over: Partial<WorldState> = {}): WorldState {
  const alvo = entidade('enemy-1', { x: 140 })
  const passante = entidade('enemy-2', { x: 220 })
  return {
    mapDef: mapaFake(),
    player: comoJogador(entidade('player-1', { targetId: 'enemy-1' })),
    enemies: [alvo, passante],
    effects: [],
    pendingHits: [],
    pendingWishes: [],
    sala: null,
    clima: null,
    ...over,
  } as unknown as WorldState
}

function renderizar(world: WorldState) {
  const espiao = ctxEspiao()
  const canvas = {
    width: 390, height: 844,
    getContext: () => espiao.ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
  } as unknown as HTMLCanvasElement
  const renderer = new Renderer(canvas)
  renderer.renderMap(world.mapDef!, world)
  // A sombra do TREINADOR (08/10) e elipse no chao tambem, mas nao e marca de
  // combate: ele fica em campo mesmo com o POKE derrubado. Sai da contagem.
  const pe = renderer.treinador.pe
  if (pe) {
    const semSombra = espiao.elipses.filter((e) => !(e.x === pe.x && e.y === pe.y))
    espiao.elipses.length = 0
    espiao.elipses.push(...semSombra)
  }
  return espiao
}

describe('quem recebe marca e porcentagem, no quadro de verdade (PH-189)', () => {
  it.each([false, true])('corpo opaco cobre informações; só golpes recebem 40%% (golpe: %s)', temGolpe => {
    const ordem: string[] = []
    const corpo = vi.spyOn(sprites, 'drawCorpoPorCima').mockImplementation((_ctx, e, alpha = sprites.ALFA_DO_CORPO_POR_CIMA) => {
      ordem.push(`corpo:${e.id}:${alpha}`)
    })
    const efeito = vi.spyOn(sprites, 'drawEffect').mockImplementation((_ctx, e) => { ordem.push(e.type) })
    const cura = vi.spyOn(sprites, 'drawCuraDaEntidade').mockImplementation((_ctx, e) => { ordem.push(`cura:${e.id}`) })
    try {
      const effects = [
        { type: 'damageNumber', id: 'dano', age: .1, delay: 0, duration: 1, x: 100, y: 100, value: 1 },
        ...(temGolpe ? [{ type: 'abilityEffect', id: 'golpe' }] : []),
      ] as WorldState['effects']
      const w = mundo({ effects })
      w.enemies.push(entidade('nascendo', { nascendo: true }) as WorldState['enemies'][number])
      renderizar(w)
      expect(ordem[0]).toBe('damageNumber')
      expect(ordem.slice(1, 4)).toEqual(['corpo:enemy-1:1', 'corpo:enemy-2:1', 'corpo:player-1:1'])
      expect(ordem.slice(4)).toEqual([
        ...(temGolpe ? ['abilityEffect', 'corpo:enemy-1:0.4', 'corpo:enemy-2:0.4', 'corpo:player-1:0.4'] : []),
        'cura:enemy-1', 'cura:enemy-2', 'cura:player-1',
      ])
    } finally {
      corpo.mockRestore()
      efeito.mockRestore()
      cura.mockRestore()
    }
  })

  it('comemorando o chefe, todas as passadas do meu corpo pulam juntas', () => {
    // Sem isto a passada opaca redesenhava o POKE parado no chao: dois na tela.
    const alturas: number[] = []
    const anota = (ctx: CanvasRenderingContext2D, e: WorldEntity) => {
      if (e.id === 'player-1') alturas.push((ctx as unknown as { dy: number }).dy)
    }
    const relogio = vi.spyOn(performance, 'now').mockReturnValue(200)
    const inteiro = vi.spyOn(sprites, 'drawEntity').mockImplementation(anota)
    const corpo = vi.spyOn(sprites, 'drawCorpoPorCima').mockImplementation(anota)
    try {
      const effects = [{ type: 'abilityEffect', id: 'golpe' }] as WorldState['effects']
      const efeito = vi.spyOn(sprites, 'drawEffect').mockImplementation(() => {})
      renderizar(mundo({ effects, sala: {} as WorldState['sala'], protetorResolvido: true } as Partial<WorldState>))
      efeito.mockRestore()
      expect(alturas).toHaveLength(3)
      expect(new Set(alturas).size).toBe(1)
    } finally {
      relogio.mockRestore()
      inteiro.mockRestore()
      corpo.mockRestore()
    }
  })

  it('a fileira de efeitos fica por cima dos corpos — do alvo e do meu POKE', () => {
    // O alvo costuma estar colado no meu POKE: se a fileira dele vier antes da
    // passada opaca do corpo, o sprite do meu POKE apaga o buff do inimigo
    // (visto no staging em 06/12/2026, AtkE do Drowzee escondido).
    const ordem: string[] = []
    const corpo = vi.spyOn(sprites, 'drawCorpoPorCima').mockImplementation((_ctx, e, alpha = sprites.ALFA_DO_CORPO_POR_CIMA) => {
      ordem.push(`corpo:${e.id}:${alpha}`)
    })
    const fila = vi.spyOn(fileira, 'drawFileiraDeEfeitos').mockImplementation((_ctx, e) => {
      ordem.push(`fileira:${e.id}`)
      return []
    })
    try {
      renderizar(mundo())
      const ultimoCorpoOpaco = ordem.lastIndexOf('corpo:player-1:1')
      expect(ordem.filter((o) => o.startsWith('fileira:'))).toEqual(['fileira:enemy-1', 'fileira:player-1'])
      expect(ordem.indexOf('fileira:enemy-1')).toBeGreaterThan(ultimoCorpoOpaco)
    } finally {
      corpo.mockRestore()
      fila.mockRestore()
    }
  })

  it('SO o alvo recebe porcentagem — nem o meu POKE, nem o mob de passagem', () => {
    // PH-281: o numero do MEU POKE saiu do campo, a pedido do usuario. Ele ja
    // esta no cabecalho, com rotulo `HP` e largura reservada (PH-157/PH-193), e
    // no campo disputava a placa com o nome do golpe (PH-275).
    //
    // A do ALVO fica, e a diferenca importa: o HP do inimigo nao aparece em
    // lugar nenhum da HUD. Tirar as duas juntas apagaria um dado que so existe
    // ali (PH-193).
    const { escritas } = renderizar(mundo())
    expect(escritas.filter((t) => t.endsWith('%'))).toHaveLength(1)
  })

  it('sem alvo, nenhuma porcentagem no campo', () => {
    const w = mundo()
    const { escritas } = renderizar(mundo({ player: comoJogador(entidade('player-1', { targetId: null })), enemies: w.enemies }))
    expect(escritas.filter((t) => t.endsWith('%'))).toHaveLength(0)
  })

  it('com o meu POKE derrubado nao sobra marca nenhuma na tela', () => {
    // Uma mira sobrando em cima de um mob sem POKE meu em campo leria como
    // ordem — "ataque este" — quando nao ha nada pra atacar com.
    const w = mundo()
    const { escritas, elipses } = renderizar(mundo({
      player: comoJogador(entidade('player-1', { targetId: 'enemy-1', fainted: true })),
      enemies: w.enemies,
    }))
    expect(escritas.filter((t) => t.endsWith('%'))).toHaveLength(0)
    expect(elipses.filter((e) => e.x === 100)).toHaveLength(0)
  })
})
