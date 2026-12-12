// Incidente de 11/12/2026: um Zubat lendario "capturado" so na predicao do
// cliente entrou na mochila com animacao e aviso, e sumiu no flush. Sob
// autoridade o cliente NAO pode capturar — so o servidor sorteia e grava.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld, handleEnemyDefeated } from './simulation'

function mundo() {
  const poke = createPokeInstance(createRng(7), 'charmander', 20)
  return buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
}

describe('captura sob autoridade do servidor', () => {
  beforeEach(() => {
    const gs = useGameStateStore.getState()
    gs.resetToDefaults()
    gs.setAutoToggle('autoCatch', true)
    gs.addItem('poke_ball', 50)
  })

  function abater(sobAutoridade: boolean) {
    const world = mundo()
    world.salaSobAutoridade = sobAutoridade
    const inimigo = world.enemies.find((e) => !e.isProtetor)
    expect(inimigo, 'cenario sem inimigo comum').toBeDefined()
    const antes = useGameStateStore.getState().items.poke_ball ?? 0
    const r = handleEnemyDefeated(world, inimigo!, useGameStateStore.getState(), { silent: true })
    const depois = useGameStateStore.getState().items.poke_ball ?? 0
    return { r, gastou: antes - depois }
  }

  it('o cliente sob autoridade nao tenta capturar nem poe nada na mochila', () => {
    const bagAntes = useGameStateStore.getState().bagPokes.length
    const { r, gastou } = abater(true)
    expect(r.captured).toBe(false)
    expect(gastou).toBe(0)
    expect(useGameStateStore.getState().bagPokes.length).toBe(bagAntes)
  })

  it('o servidor (sem a flag) continua tentando a captura', () => {
    const { gastou } = abater(false)
    expect(gastou).toBe(1)
  })

  it('sob autoridade o treinador ainda ARREMESSA, sem resultado (12/12/2026)', () => {
    const world = mundo()
    world.salaSobAutoridade = true
    const inimigo = world.enemies.find((e) => !e.isProtetor)!
    const antes = useGameStateStore.getState().items.poke_ball
    handleEnemyDefeated(world, inimigo, useGameStateStore.getState(), {})
    const bola = world.effects.find((e) => e.type === 'captureAnim')
    expect(bola).toMatchObject({ estilo: 'semResultado', ballItemId: 'poke_ball' })
    expect(useGameStateStore.getState().items.poke_ball).toBe(antes)
  })
})
