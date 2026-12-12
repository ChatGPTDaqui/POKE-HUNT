// Ensinar TM no POKE em campo so aparecia depois do F5: o sync de 5 s copia o
// POKE do mundo por cima do store e desfazia o refetch da acao.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { buildMapWorld, syncActivePokeToGameState } from '@/engine/simulation'
import { refletirPokeNoMundo } from './acoesRpc'

describe('refletirPokeNoMundo', () => {
  beforeEach(() => {
    const poke = createPokeInstance(createRng(3), 'charmander', 20)
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.setState({ team: [poke] })
    useWorldStore.setState(buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(3), counters: { entity: 1, effect: 1, pendingHit: 1 } }))
  })

  it('o golpe de TM chega ao POKE em campo e sobrevive ao sync de 5 s', () => {
    const noMundo = useWorldStore.getState().player!.poke
    const doServidor = { ...noMundo, golpesDeMaquina: ['flamethrower'], unlockedAbilities: [...noMundo.unlockedAbilities, 'flamethrower'] }
    useGameStateStore.setState({ team: [doServidor] })
    refletirPokeNoMundo(doServidor)
    syncActivePokeToGameState(useWorldStore.getState(), useGameStateStore.getState())
    expect(useGameStateStore.getState().team[0].golpesDeMaquina).toEqual(['flamethrower'])
    expect(useWorldStore.getState().player!.poke.unlockedAbilities).toContain('flamethrower')
  })

  it('mantem o HP ao vivo e o nivel quando a hunt esta a frente do gravado', () => {
    useWorldStore.getState().update((d) => { d.player!.poke.hp = 5; d.player!.poke.level = 25 })
    const noMundo = useWorldStore.getState().player!.poke
    refletirPokeNoMundo({ ...noMundo, level: 20, hp: noMundo.stats.hp, golpesDeMaquina: ['ember'] })
    const depois = useWorldStore.getState().player!.poke
    expect(depois.hp).toBe(5)
    expect(depois.level).toBe(25)
    expect(depois.golpesDeMaquina).toEqual(['ember'])
  })
})
