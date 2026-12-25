import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, expNaCurvaAtual, pokeExpForLevel } from './pokes'
import { expProgressForInstance, grantExp } from '@/engine/systems/progressionSystem'
import { SPECIES } from './pokes'

/** Requisito da curva FLUCTUATING como era ate 25/12/2026. */
const antiga = (n: number) => Math.round(Math.floor((n ** 3 * (Math.floor(n / 2) + 32)) / 50) * 1.3)

describe('EXP salva na curva FLUCTUATING antiga', () => {
  it.each([110, 150, 200, 250, 400])('Lv %i mantem o nivel e a fracao da barra', (nivel) => {
    const curva = 'FLUCTUATING'
    const meio = Math.round((antiga(nivel) + antiga(nivel + 1)) / 2)
    const nova = expNaCurvaAtual(nivel, meio, curva)
    const [lo, hi] = [pokeExpForLevel(nivel, curva), pokeExpForLevel(nivel + 1, curva)]
    expect(nova).toBeGreaterThanOrEqual(lo)
    expect(nova).toBeLessThan(hi)
    expect((nova - lo) / (hi - lo)).toBeCloseTo(0.5, 1)
    expect(expNaCurvaAtual(nivel, nova, curva), 'converter de novo nao muda').toBe(nova)
  })

  it('o primeiro abate nao da varios niveis de uma vez', () => {
    const p = { ...createPokeInstance(createRng(1), 'breloom', 200, {}), exp: antiga(200) }
    const r = grantExp(p, 1)
    expect(r.poke.level).toBe(200)
    const barra = expProgressForInstance(p, SPECIES.breloom)
    expect(barra.into).toBeLessThan(barra.needed)
  })

  it('nao toca em outra curva nem em quem esta ate o 100', () => {
    expect(expNaCurvaAtual(200, 9e9, 'SLOW')).toBe(9e9)
    expect(expNaCurvaAtual(100, 9e9, 'FLUCTUATING')).toBe(9e9)
  })
})
