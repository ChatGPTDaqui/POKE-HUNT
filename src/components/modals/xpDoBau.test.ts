import { describe, expect, it } from 'vitest'
import { fracaoDaBarra } from './XpDoBau'
import { xpGanhoNoBau } from './BauOfflineCentral'
import { SPECIES, pokeExpForLevel, type PokeInstance } from '@/data/pokes'

describe('XP do bau', () => {
  it('escolhe o POKE que ganhou EXP, com antes e depois', () => {
    const depois = [{ uid: 'a', speciesId: 'zubat', level: 9, exp: 900 }, { uid: 'b', speciesId: 'squirtle', level: 15, exp: 3262 }] as PokeInstance[]
    const x = xpGanhoNoBau([{ uid: 'a', level: 6, exp: 331 }, { uid: 'b', level: 15, exp: 3262 }], depois)
    expect(x).toMatchObject({ especieId: 'zubat', nivelAntes: 6, nivelDepois: 9 })
    expect(xpGanhoNoBau([{ uid: 'b', level: 15, exp: 3262 }], depois.slice(1))).toBeNull()
  })
  it('barra vai de 0 a 1 dentro do nivel', () => {
    const c = SPECIES.zubat.growthCurve
    expect(fracaoDaBarra('zubat', 6, pokeExpForLevel(6, c))).toBe(0)
    expect(fracaoDaBarra('zubat', 6, pokeExpForLevel(7, c))).toBe(1)
  })
})
