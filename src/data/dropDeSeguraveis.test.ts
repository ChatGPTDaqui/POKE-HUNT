import { describe, expect, it } from 'vitest'
import { createRng, nextFloat } from '@/core/rng'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld, handleEnemyDefeated } from '@/engine/simulation'
import { BIOMA_POR_CHAVE, SUB_BIOMA_POR_CHAVE } from './biomas'
import { CHANCE_POR_DEGRAU, lugaresDoSeguravel, MULTIPLICADOR_DO_PROTETOR, SEGURAVEIS_POR_SALA, sortearSeguravel } from './dropDeSeguraveis'
import { ITENS_SEGURAVEIS } from './itensSeguraveis'
import { createPokeInstance, SPECIES } from './pokes'

const itens = Object.values(ITENS_SEGURAVEIS)

describe('onde cada seguravel cai', () => {
  it('todo lugar existe e todo item cai em pelo menos uma sala', () => {
    for (const item of itens) {
      for (const b of item.onde.biomas ?? []) expect(BIOMA_POR_CHAVE[b], `${item.id}: ${b}`).toBeDefined()
      for (const s of item.onde.subBiomas ?? []) expect(SUB_BIOMA_POR_CHAVE[s], `${item.id}: ${s}`).toBeDefined()
      expect(Object.values(SEGURAVEIS_POR_SALA).some((l) => l.some((d) => d.itemId === item.id)), item.id).toBe(true)
      expect(lugaresDoSeguravel(item).length).toBeGreaterThan(0)
    }
  })
  it('toda especie citada existe no jogo', () => {
    for (const item of itens) for (const e of item.efeito.especies ?? []) expect(SPECIES[e], `${item.id}: ${e}`).toBeDefined()
  })
  it('a soma de chances de uma sala cabe num sorteio, ate com protetor', () => {
    for (const [sala, l] of Object.entries(SEGURAVEIS_POR_SALA)) {
      expect(l.reduce((t, d) => t + d.chance, 0) * MULTIPLICADOR_DO_PROTETOR, sala).toBeLessThan(0.2)
    }
  })
  it('degrau melhor e sempre mais raro', () => {
    const c = CHANCE_POR_DEGRAU
    expect(c.comum > c.incomum && c.incomum > c.raro && c.raro > c.epico).toBe(true)
  })
})

describe('sorteio', () => {
  const taxa = (sala: string, protetor: boolean, n = 400_000) => {
    const rng = createRng(9)
    const r: Record<string, number> = {}
    for (let i = 0; i < n; i++) { nextFloat(rng); const id = sortearSeguravel(sala, protetor, rng.state); if (id) r[id] = (r[id] ?? 0) + 1 }
    return r
  }
  it('a frequencia sorteada bate com a tabela', () => {
    for (const sala of ['pikachu-colony', 'celadon-mansion']) {
      const r = taxa(sala, true)
      for (const { itemId, chance } of SEGURAVEIS_POR_SALA[sala]) {
        const esperado = chance * MULTIPLICADOR_DO_PROTETOR * 400_000
        expect(Math.abs((r[itemId] ?? 0) - esperado), itemId).toBeLessThan(5 * Math.sqrt(esperado) + 3)
      }
    }
  })
  it('sem sala nao cai nada', () => expect(sortearSeguravel(null, true, 1)).toBeNull())
})

describe('recompensa do abate', () => {
  const abate = (item: string | null) => {
    useGameStateStore.getState().resetToDefaults()
    const poke = createPokeInstance(createRng(7), 'charmander', 20)
    poke.itemSegurado = item
    const world = buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    const ouroAntes = useGameStateStore.getState().wallet.gold
    const r = handleEnemyDefeated(world, world.enemies[0], useGameStateStore.getState(), { silent: true })
    return { xp: r.xp, ouro: useGameStateStore.getState().wallet.gold - ouroAntes, treinador: useGameStateStore.getState().trainer.exp }
  }
  it('Amulet Coin: 25% mais ouro e nada de EXP', () => {
    const sem = abate(null), com = abate('amulet_coin')
    expect(Math.abs(com.ouro - sem.ouro * 1.25)).toBeLessThanOrEqual(1)
    expect(com.xp).toBe(sem.xp)
  })
  it('Lucky Egg: 50% mais EXP pro POKE, e a do treinador nao muda', () => {
    const sem = abate(null), com = abate('lucky_egg')
    expect(com.xp).toBe(Math.round(sem.xp * 1.5))
    expect(com.treinador).toBe(sem.treinador)
    expect(com.ouro).toBe(sem.ouro)
  })
})
