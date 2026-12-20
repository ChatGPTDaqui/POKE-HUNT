import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRng, nextFloat } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { buildMapWorld } from '@/engine/simulation'
import { awardKillLoot, sellAllItems } from '@/engine/systems/economySystem'
import { useGameStateStore } from '@/stores/gameStateStore'
import { CHANCE_DA_ESTRELA, ESTRELA_DE_NATAL, FIM_DO_NATAL_MS, natalAtivo, sortearEstrela } from './eventoDeNatal'

const DURANTE = FIM_DO_NATAL_MS - 1

/** Estados de RNG como os do jogo: a sequencia do mundo avancando. */
function contar(n: number, protetor: boolean, agora = DURANTE) {
  const rng = createRng(2512)
  let caiu = 0
  for (let i = 0; i < n; i++) {
    nextFloat(rng)
    if (sortearEstrela(protetor, rng.state, agora)) caiu++
  }
  return caiu
}

describe('Estrela de Natal', () => {
  afterEach(() => vi.restoreAllMocks())

  it('cai 1 vez a cada 9.500 abates, e 5 vezes mais no protetor', () => {
    expect(CHANCE_DA_ESTRELA).toBe(1 / 9_500)
    const n = 1_900_000 // esperado: 200 e 1.000
    const comum = contar(n, false)
    const protetor = contar(n, true)
    expect(comum).toBeGreaterThan(150)
    expect(comum).toBeLessThan(250)
    expect(protetor).toBeGreaterThan(880)
    expect(protetor).toBeLessThan(1_120)
  })

  it('para de cair na virada de 31/12 para 1/1 em Brasília', () => {
    expect(new Date(FIM_DO_NATAL_MS).toISOString()).toBe('2027-01-01T03:00:00.000Z')
    expect(natalAtivo(DURANTE)).toBe(true)
    expect(natalAtivo(FIM_DO_NATAL_MS)).toBe(false)
    expect(contar(100_000, true, FIM_DO_NATAL_MS)).toBe(0)
  })

  it('o abate credita no servidor, e não no baú offline nem na predição do cliente', () => {
    vi.spyOn(Date, 'now').mockReturnValue(DURANTE)
    const poke = createPokeInstance(createRng(7), 'charmander', 20)
    const world = buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    const abates = (evento: boolean, soPredicao: boolean) => {
      useGameStateStore.getState().resetToDefaults()
      const rng = createRng(99)
      const inimigo = { ...world.enemies[0], isProtetor: true }
      for (let i = 0; i < 20_000; i++) awardKillLoot(rng, useGameStateStore.getState(), inimigo, world.mapDef!, [], null, soPredicao, { evento })
      return { estrelas: useGameStateStore.getState().items[ESTRELA_DE_NATAL] ?? 0, rng: rng.state }
    }
    const servidor = abates(true, false)
    const offline = abates(false, false)
    const predicao = abates(true, true)
    expect(servidor.estrelas).toBeGreaterThan(0)
    expect(offline.estrelas).toBe(0)
    expect(predicao.estrelas).toBe(0)
    // O sorteio do evento nao desloca a sequencia do mundo.
    expect(offline.rng).toBe(servidor.rng)
    expect(predicao.rng).toBe(servidor.rng)
  })

  it('"vender tudo" não leva a Estrela', () => {
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.getState().addItem(ESTRELA_DE_NATAL, 2)
    sellAllItems(useGameStateStore.getState())
    expect(useGameStateStore.getState().items[ESTRELA_DE_NATAL]).toBe(2)
  })
})
