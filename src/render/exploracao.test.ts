// O jogador explora a hunt com o treinador; o POKE nao depende disso.
import { beforeEach, describe, expect, it } from 'vitest'
import { Exploracao, PARADO_ATE_VOLTAR, type CenaDaHunt } from './exploracao'
import { DO_CENTRO_AO_CHAO, TreinadorEmCampo } from './treinadorEmCampo'

const DT = 1 / 60
type P = { x: number; y: number }
// Muro vertical em x 400..440 com passagem so embaixo (y > 500).
const bloqueado = (x: number, y: number) => x < 0 || y < 0 || x >= 800 || y >= 600 || (x >= 400 && x < 440 && y < 500)
const cena: CenaDaHunt = { chave: 'sala-1', largura: 800, altura: 600, bloqueado }

let t: TreinadorEmCampo
let ex: Exploracao
let poke: P & { radius: number }

/** Um quadro como o do renderer. Devolve se o jogador conduziu. */
function quadro(c: CenaDaHunt = cena): boolean {
  const conduzido = ex.atualizar(t, poke, c, DT)
  if (!conduzido) t.atualizar(poke, DT, c.bloqueado)
  return conduzido
}
function segundos(s: number): void {
  for (let i = 0; i < Math.round(s / DT); i++) quadro()
}
const centro = (): P => ({ x: t.pe!.x, y: t.pe!.y - DO_CENTRO_AO_CHAO })
const distancia = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)

beforeEach(() => {
  t = new TreinadorEmCampo()
  ex = new Exploracao()
  poke = { x: 200, y: 100, radius: 12 }
  segundos(1)
})

describe('exploração da hunt', () => {
  it('sem comando, o treinador segue o POKE e a câmera fica nele', () => {
    expect(quadro()).toBe(false)
    expect(ex.foco(poke, t)).toEqual(poke)
  })

  it('vai até o toque contornando o muro, com o POKE parado onde estava', () => {
    ex.irPara({ x: 700, y: 100 + DO_CENTRO_AO_CHAO })
    for (let i = 0; i < 1500 && (i === 0 || ex.destino); i++) {
      expect(quadro()).toBe(true)
      expect(bloqueado(centro().x, centro().y)).toBe(false)
    }
    expect(centro()).toEqual({ x: 700, y: 100 })
    expect(poke).toEqual({ x: 200, y: 100, radius: 12 })
    expect(ex.foco(poke, t)).toEqual(centro())
  })

  it('parado por mais de 3 s volta andando, sem atravessar o muro, e retoma o automático', () => {
    ex.irPara({ x: 700, y: 100 + DO_CENTRO_AO_CHAO })
    segundos(12)
    expect(ex.destino).toBeNull()
    // A espera so conta depois de parar: quem conta e o proprio `ex`.
    for (let i = 0; i < 600 && ex.ativa; i++) quadro()
    expect(ex.ativa).toBe(false)
    let anterior = centro()
    let quadros = 0
    while (t.voltando && quadros++ < 3000) {
      // O POKE continua cacando enquanto ele volta.
      poke.x = 200 + 40 * Math.sin(quadros / 50)
      quadro()
      expect(distancia(centro(), anterior)).toBeLessThan(4)
      expect(bloqueado(centro().x, centro().y)).toBe(false)
      anterior = centro()
    }
    expect(t.voltando).toBe(false)
    expect(distancia(centro(), poke)).toBeLessThan(120)
    segundos(1)
    expect(ex.foco(poke, t)).toEqual(poke)
  })

  it('espera os 3 s inteiros, e um comando novo zera a conta', () => {
    ex.dirigir(1, 0)
    segundos(0.5)
    ex.dirigir(0, 0)
    segundos(PARADO_ATE_VOLTAR - 0.2)
    expect(ex.ativa).toBe(true)
    ex.dirigir(0, 1)
    segundos(0.2)
    ex.dirigir(0, 0)
    segundos(PARADO_ATE_VOLTAR - 0.2)
    expect(ex.ativa).toBe(true)
    segundos(0.4)
    expect(ex.ativa).toBe(false)
  })

  it('quadro lento não estica a espera: os 3 s são de relógio', () => {
    ex.dirigir(1, 0)
    quadro()
    ex.dirigir(0, 0)
    for (let i = 0; i < 13; i++) ex.atualizar(t, poke, cena, 0.1, 0.25)
    expect(ex.ativa).toBe(false)
  })

  it('segurar a tecla contra a parede não conta como parado', () => {
    ex.dirigir(0, -1)
    segundos(8)
    expect(ex.ativa).toBe(true)
  })

  it('um comando durante a volta devolve o controle no lugar onde ele está', () => {
    ex.irPara({ x: 380, y: 500 })
    segundos(8)
    for (let i = 0; i < 300 && ex.ativa; i++) quadro()
    expect(t.voltando).toBe(true)
    segundos(0.5)
    const antes = centro()
    ex.dirigir(1, 0)
    expect(quadro()).toBe(true)
    expect(t.voltando).toBe(false)
    expect(distancia(centro(), antes)).toBeLessThan(4)
  })

  it('trocar de sala encerra a exploração e o treinador reaparece junto do POKE', () => {
    ex.irPara({ x: 380, y: 500 })
    segundos(4)
    poke = { x: 600, y: 300, radius: 12 }
    expect(quadro({ ...cena, chave: 'sala-2' })).toBe(false)
    expect(ex.ativa).toBe(false)
    expect(distancia(centro(), poke)).toBeLessThan(120)
  })

  it('preso numa célula de parede, sai dela em vez de travar', () => {
    const c = centro()
    const apertado: CenaDaHunt = { ...cena, bloqueado: (x, y) => bloqueado(x, y) || (Math.abs(x - c.x) < 25 && Math.abs(y - c.y) < 25) }
    ex.dirigir(1, 0)
    for (let i = 0; i < 30; i++) quadro(apertado)
    expect(apertado.bloqueado(centro().x, centro().y)).toBe(false)
  })
})
