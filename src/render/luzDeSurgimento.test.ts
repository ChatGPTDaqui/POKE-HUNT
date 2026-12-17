import { describe, expect, it } from 'vitest'
import { corpoNoSurgimento, DURACAO_DA_LUZ_MS, LuzDeSurgimento } from './luzDeSurgimento'

describe('surgimento do POKE no mapa', () => {
  it('dura quase dois segundos', () => {
    expect(DURACAO_DA_LUZ_MS).toBeGreaterThanOrEqual(1500)
  })

  it('o corpo nasce invisivel, passa do tamanho e assenta em 100%', () => {
    expect(corpoNoSurgimento(0.1, false)).toEqual({ escala: 0, alfa: 0 })
    const pico = Math.max(...[0.4, 0.42, 0.43, 0.44].map((t) => corpoNoSurgimento(t, false).escala))
    expect(pico).toBeGreaterThan(1.05)
    expect(corpoNoSurgimento(0.6, false)).toEqual({ escala: 1, alfa: 1 })
    expect(corpoNoSurgimento(null, false)).toEqual({ escala: 1, alfa: 1 })
  })

  it('movimento reduzido: sem escala, so aparece', () => {
    for (const t of [0.1, 0.3, 0.6]) expect(corpoNoSurgimento(t, true).escala).toBe(1)
  })

  it('a fase acaba e o POKE fica normal', () => {
    const luz = new LuzDeSurgimento()
    const e = { id: 'a', nascendo: false } as never
    luz.atualizar([e], 1000)
    expect(luz.fase('a', 1000 + DURACAO_DA_LUZ_MS / 2)).toBeCloseTo(0.5)
    expect(luz.fase('a', 1000 + DURACAO_DA_LUZ_MS)).toBeNull()
  })
})
