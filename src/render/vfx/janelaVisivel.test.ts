import { describe, expect, it } from 'vitest'
import { recortarNaJanela } from './janelaVisivel'

describe('recorte do golpe na janela', () => {
  const ret = { x: -200, y: -150, w: 400, h: 300 }
  it('sem janela nao recorta', () => expect(recortarNaJanela(ret, null)).toEqual({ ret, corte: '' }))
  it('nunca corta o que aparece e sobra menos de um degrau por lado', () => {
    for (let dx = -260; dx <= 260; dx += 7) {
      const j = { x: dx, y: dx / 3, w: 156, h: 248 }, r = recortarNaJanela(ret, j)
      const x0 = Math.max(ret.x, j.x), x1 = Math.min(ret.x + ret.w, j.x + j.w)
      if (x1 <= x0) continue
      expect(r!.ret.x).toBeLessThanOrEqual(x0); expect(r!.ret.x + r!.ret.w).toBeGreaterThanOrEqual(x1)
      expect(r!.ret.w).toBeLessThan(x1 - x0 + 32)
    }
  })
  it('fora da tela nao desenha', () => expect(recortarNaJanela(ret, { x: 900, y: 0, w: 156, h: 248 })).toBeNull())
})
