import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from './pokes'
import type { RarityKey } from './rarity'

// Regra do dono (26/12/2026): shiny só nasce de Ultra para cima.
describe('shiny só de Ultra para cima', () => {
  const nasceShiny = (rarity: RarityKey) => {
    const rng = createRng(5)
    // Multiplicador no teto: com chance 100%, só a raridade decide.
    return createPokeInstance(rng, 'gyarados', 10, { rarity, multiplicadorDeShiny: 100_000 }).isShiny
  }

  it('Comum, Incomum e Raro nunca', () => {
    expect((['comum', 'incomum', 'raro'] as const).map(nasceShiny)).toEqual([false, false, false])
  })

  it('Ultra, Lendário e Mítico podem', () => {
    expect((['ultra', 'legendary', 'mythic'] as const).map(nasceShiny)).toEqual([true, true, true])
  })
})
