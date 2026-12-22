// Fogo em area no modelo do Effekseer (07/12/2026): corpo pixelizado + luz
// aditiva. Contrato das duas camadas: deterministicas, sem NaN, dentro do
// retangulo que o efeito ocupa, e os instantes de impacto do motor intactos.
import { describe, expect, it } from 'vitest'
import { IMPACTOS_DOS_GOLPES } from '@/data/generated/impactosDosGolpes.generated'
import { rngSemeado } from '../aleatorio'
import { retanguloDoEfeito } from '../desenharVfx'
import { PELES } from '../paletas'
import { resolverVfx } from '../resolverVfx'
import type { Coreografia, EntradaDeCoreografia, Tier } from '../tipos'
import { FOGO_AREA, FOGO_EM_AREA_POR_GOLPE } from './fogoEmArea'

const RAIO = 175

/** Roda uma camada num contexto falso; devolve o log de chamadas e os pontos desenhados. */
function rodar(camada: Coreografia, e: EntradaDeCoreografia, tier: Tier, ms: number) {
  let m = [1, 0, 0, 1, 0, 0]
  const pilha: number[][] = [], pontos: number[][] = [], log: string[] = []
  const ponto = (x: number, y: number) => pontos.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]])
  const mult = (n: number[]) => {
    const [a, b, c, d, x, y] = m
    m = [a * n[0] + c * n[1], b * n[0] + d * n[1], a * n[2] + c * n[3], b * n[2] + d * n[3], a * n[4] + c * n[5] + x, b * n[4] + d * n[5] + y]
  }
  const gradiente = { addColorStop: (_o: number, cor: string) => { log.push(`stop:${cor}`) } }
  const metodos: Record<string, (...a: number[]) => unknown> = {
    save: () => { pilha.push([...m]) }, restore: () => { m = pilha.pop()! },
    translate: (x, y) => mult([1, 0, 0, 1, x, y]), scale: (x, y) => mult([x, 0, 0, y, 0, 0]),
    moveTo: ponto, lineTo: ponto,
    fillRect: (x, y, w, h) => { ponto(x, y); ponto(x + w, y + h) },
    arc: (x, y, r) => { ponto(x - r, y - r); ponto(x + r, y + r) },
    ellipse: (x, y, rx, ry) => { ponto(x - rx, y - ry); ponto(x + rx, y + ry) },
    createRadialGradient: () => gradiente, createLinearGradient: () => gradiente,
  }
  const ctx = new Proxy({}, {
    get: (_o, k) => (...a: number[]) => { log.push(`${String(k)}:${a.join(',')}`); return metodos[String(k)]?.(...a) },
    set: (_o, k, v) => { log.push(`${String(k)}=${String(v)}`); return true },
  }) as unknown as CanvasRenderingContext2D
  const centro = { x: 0, y: 0 }
  camada({ ctx, ms, tier, duracao: e.duracao[tier]!, origem: centro, alvo: centro, angulo: 0, raio: RAIO,
    pele: e.pele ?? PELES.FIRE, rng: rngSemeado(7), pedir: n => n })
  return { log, pontos }
}

const casos: [string, EntradaDeCoreografia, Tier][] = [
  ...([1, 2, 3] as const).map(t => [`area T${t}`, FOGO_AREA[t], t] as [string, EntradaDeCoreografia, Tier]),
  ['lava_plume', FOGO_EM_AREA_POR_GOLPE.lava_plume, 2],
]

describe('fogo em area (Effekseer)', () => {
  it.each(casos)('%s: corpo e luz deterministicos, sem NaN e dentro do retangulo', (_n, e, tier) => {
    expect(e.luz).toBeDefined()
    const ret = retanguloDoEfeito({ x: 0, y: 0 }, { x: 0, y: 0 }, e.alcance, RAIO, e.margem)
    const dur = e.duracao[tier]!
    for (let ms = 0; ms <= dur; ms += 33) {
      for (const camada of [e.desenhar, e.luz!]) {
        const a = rodar(camada, e, tier, ms), b = rodar(camada, e, tier, ms)
        expect(a.log).toEqual(b.log)
        expect(a.log.join('|')).not.toMatch(/NaN|Infinity/)
        for (const [x, y] of a.pontos) {
          expect(x, `x em ${ms}ms`).toBeGreaterThanOrEqual(ret.x - 2)
          expect(x, `x em ${ms}ms`).toBeLessThanOrEqual(ret.x + ret.w + 2)
          expect(y, `y em ${ms}ms`).toBeGreaterThanOrEqual(ret.y - 2)
          expect(y, `y em ${ms}ms`).toBeLessThanOrEqual(ret.y + ret.h + 2)
        }
      }
    }
  })

  it('os instantes de impacto sao os da tabela do motor (servidor nao muda)', () => {
    const pares: [string, EntradaDeCoreografia, Tier][] = [
      ['incinerate', FOGO_AREA[1], 1], ['heat_wave', FOGO_AREA[2], 2], ['eruption', FOGO_AREA[3], 3],
      ['lava_plume', FOGO_EM_AREA_POR_GOLPE.lava_plume, 2],
    ]
    for (const [id, e, t] of pares) {
      const ims = e.impactos![t]!
      expect([...new Set(ims)].sort((a, b) => a - b), id).toEqual(IMPACTOS_DOS_GOLPES[id])
    }
  })

  it('Lava Plume resolve pro efeito proprio, nao mais pra familia Explosao', () => {
    expect(resolverVfx({ abilityId: 'lava_plume', area: true })?.entrada).toBe(FOGO_EM_AREA_POR_GOLPE.lava_plume)
    expect(resolverVfx({ abilityId: 'heat_wave', area: true })?.entrada).toBe(FOGO_AREA[2])
  })
})
