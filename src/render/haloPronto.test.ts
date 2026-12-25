import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { carimbarHalo, estatisticasDoHalo } from './haloPronto'

interface Falso { width: number; height: number; desenhos: number; getContext: () => unknown }
const criados: Falso[] = []
function canvasFalso(): Falso {
  const c: Falso = { width: 0, height: 0, desenhos: 0, getContext: () => ({ drawImage: () => { c.desenhos++ } }) }
  criados.push(c)
  return c
}
function destino(t = { a: 2.5, b: 0, c: 0, d: 2.5 }) {
  const drawImage = vi.fn()
  return { ctx: { getTransform: () => t, save() {}, restore() {}, drawImage } as unknown as CanvasRenderingContext2D, drawImage }
}
const r = { sx: 0, sy: 0, sw: 40, sh: 48 }
const base = { w: 40, h: 48 }
const caixa = { x: 100, y: 50, ...base }
const camadas = [{ cor: '#f00', blur: 9 }, { cor: '#0f0', blur: 14 }]
const folha = () => ({}) as HTMLImageElement

describe('halo pronto', () => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: canvasFalso }) })
  afterAll(() => { vi.unstubAllGlobals() })
  beforeEach(() => { criados.length = 0 })

  it('desfoca uma vez por quadro da folha e depois so carimba, mesmo com o corpo andando e se esticando', () => {
    const img = folha(), { ctx, drawImage } = destino()
    for (let i = 0; i < 60; i++) expect(carimbarHalo(ctx, img, r, { x: i, y: 0, w: 40 + (i % 3), h: 48 - (i % 3) }, base, camadas)).toBe(true)
    expect(criados).toHaveLength(1)
    expect(criados[0].desenhos).toBe(camadas.length)
    expect(drawImage).toHaveBeenCalledTimes(60)
  })

  it('quadro, zoom ou camadas diferentes nao reaproveitam o brilho errado', () => {
    const img = folha()
    carimbarHalo(destino().ctx, img, r, caixa, base, camadas)
    carimbarHalo(destino().ctx, img, { ...r, sx: 40 }, caixa, base, camadas)
    carimbarHalo(destino({ a: 2, b: 0, c: 0, d: 2 }).ctx, img, r, caixa, base, camadas)
    carimbarHalo(destino().ctx, img, r, caixa, base, camadas.slice(1))
    carimbarHalo(destino().ctx, folha(), r, caixa, base, camadas)
    expect(criados).toHaveLength(5)
  })

  it('o carimbo fica centrado no corpo, com a folga do desfoque dos dois lados', () => {
    const { ctx, drawImage } = destino()
    carimbarHalo(ctx, folha(), r, caixa, base, camadas)
    const [, x, y, w, h] = drawImage.mock.calls[0] as number[]
    expect(Math.abs(x + w / 2 - (caixa.x + caixa.w / 2))).toBeLessThan(0.5)
    expect(Math.abs(y + h / 2 - (caixa.y + caixa.h / 2))).toBeLessThan(0.5)
    expect(caixa.x - x).toBeGreaterThanOrEqual((14 * 1.5) / 2.5)
  })

  it('a memoria tem teto', () => {
    const img = folha(), { ctx } = destino()
    for (let i = 0; i < 1500; i++) carimbarHalo(ctx, img, { ...r, sx: i }, caixa, base, camadas)
    expect(estatisticasDoHalo.bytes()).toBeLessThanOrEqual(16 * 1024 * 1024)
    expect(criados[0].width).toBe(0)
    expect(criados.at(-1)!.width).toBeGreaterThan(0)
  })

  it('contexto girado devolve false: quem chama desenha do jeito direto', () => {
    expect(carimbarHalo(destino({ a: 1, b: 1, c: -1, d: 1 }).ctx, folha(), r, caixa, base, camadas)).toBe(false)
  })
})
