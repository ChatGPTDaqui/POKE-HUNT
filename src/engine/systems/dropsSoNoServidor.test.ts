// Incidente de 12/12/2026: TM "dropado" so na tela do cliente sumia da Mochila.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/data/maquinas', async (orig) => {
  const real = await orig<typeof import('@/data/maquinas')>()
  return { ...real, sortearTm: () => Object.values(real.TM_ITEMS)[0] }
})

import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld } from '../simulation'
import { awardKillLoot } from './economySystem'

function abate(soPredicao: boolean) {
  const gs = useGameStateStore.getState()
  gs.resetToDefaults()
  const poke = createPokeInstance(createRng(7), 'charmander', 20)
  const world = buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
  const rng = createRng(3)
  const loot = awardKillLoot(rng, useGameStateStore.getState(), world.enemies[0], world.mapDef!, [{ itemId: 'potion', chance: 1 }], 'FIRE', soPredicao)
  const tms = Object.keys(useGameStateStore.getState().items).filter((id) => id.startsWith('tm_'))
  return { loot, tms, rngFinal: rng.state }
}

describe('drops sob autoridade', () => {
  it('o cliente sob autoridade nao credita nem mostra drop nenhum (TM, Pedra, item)', () => {
    const antes = { ...useGameStateStore.getState().items }
    const { loot, tms } = abate(true)
    expect(tms).toEqual([])
    expect(loot.droppedItems).toEqual([])
    const depois = useGameStateStore.getState().items
    expect(depois.potion ?? 0).toBe(antes.potion ?? 0)
  })
  it('o RNG avanca igual com e sem a flag (servidor e cliente seguem em sincronia)', () => {
    // mesmo rng inicial nos dois caminhos -> estado final igual
    const { rngFinal: a } = abate(true)
    const { rngFinal: b } = abate(false)
    expect(a).toBe(b)
  })
  it('o servidor (sem a flag) credita o TM sorteado', () => {
    const { tms } = abate(false)
    expect(tms.length).toBe(1)
  })
})
