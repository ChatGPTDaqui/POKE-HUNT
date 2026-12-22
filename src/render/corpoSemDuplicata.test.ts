// A aura de IV maximo e uma copia da sprite. Com o corpo arremessado pelo golpe, a
// copia ficava no lugar parado e lia como um segundo POKE (relato do dono, 22/12/2026).
import { describe, expect, it, vi } from 'vitest'
import type { WorldEntity } from '@/engine/types'

class ImagemPronta {
  complete = true
  naturalWidth = 400
  naturalHeight = 320
  src = ''
  addEventListener() {}
  removeEventListener() {}
}
vi.stubGlobal('Image', ImagemPronta)

const { definirEncenacao, drawCorpoPorCima, drawEntity } = await import('./sprites')

function caixasDesenhadas(ivs: Record<string, number>): string[] {
  const caixas: string[] = []
  const ctx = new Proxy({}, {
    get: (_alvo, prop) => {
      if (prop === 'drawImage') return (...a: unknown[]) => { caixas.push(a.slice(5).join(',')) }
      return () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  const e = {
    id: 'e1', x: 100, y: 100, radius: 14, facing: 'down', animFrame: 0, flashTimer: 0,
    battleAnim: { name: 'Hurt', url: 'x.png', frameWidth: 40, frameHeight: 40, durations: [4] },
    poke: { speciesId: 'rattata', level: 14, isShiny: false, hp: 0, stats: { hp: 40 }, ivs },
  } as unknown as WorldEntity
  drawEntity(ctx, e)
  drawCorpoPorCima(ctx, e, 1)
  return caixas
}

describe('corpo arremessado', () => {
  it.each([
    ['uma aura', { atkFis: 31 }, 3],
    ['varias auras', { atkFis: 31, hp: 31, speed: 31 }, 5],
  ])('com %s, toda copia da sprite cai na mesma caixa', (_nome, ivs, copias) => {
    definirEncenacao(new Map())
    const parado = caixasDesenhadas(ivs)
    definirEncenacao(new Map([['e1', { dx: 14, dy: -3, salto: 5, sx: 1.1, sy: 0.9, quadro: null, brilho: null }]]))
    const arremessado = caixasDesenhadas(ivs)
    definirEncenacao(new Map())
    expect(arremessado).toHaveLength(copias)
    expect(new Set(arremessado).size).toBe(1)
    expect(arremessado[0]).not.toBe(parado[0])
  })
})
