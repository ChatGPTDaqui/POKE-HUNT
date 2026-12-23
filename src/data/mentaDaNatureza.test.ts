import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createRng, nextFloat } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { buildMapWorld } from '@/engine/simulation'
import { awardKillLoot, sellAllItems } from '@/engine/systems/economySystem'
import { useGameStateStore } from '@/stores/gameStateStore'
import { CHANCE_DA_MENTA, custoDaTrocaDeNatureza, MENTA_DA_NATUREZA, sortearMenta } from './mentaDaNatureza'
import { sortearEstrela } from './eventoDeNatal'
import { NATURE_LIST } from './natures'

describe('Menta da Natureza', () => {
  it('cai 1 vez a cada 25.000 abates, 5 vezes mais no protetor, sem andar junto com a Estrela', () => {
    expect(CHANCE_DA_MENTA).toBe(1 / 25_000)
    const rng = createRng(77)
    let comum = 0, protetor = 0, juntas = 0
    for (let i = 0; i < 2_500_000; i++) { // esperado: 100 e 500
      nextFloat(rng)
      const p = sortearMenta(true, rng.state)
      if (sortearMenta(false, rng.state)) comum++
      if (p) { protetor++; if (sortearEstrela(true, rng.state, 0)) juntas++ }
    }
    expect(comum).toBeGreaterThan(65)
    expect(comum).toBeLessThan(140)
    expect(protetor).toBeGreaterThan(420)
    expect(protetor).toBeLessThan(580)
    expect(juntas).toBeLessThan(5)
  })

  it('o abate credita no servidor; baú offline e predição do cliente, não; e o RNG do mundo não se move', () => {
    const poke = createPokeInstance(createRng(7), 'charmander', 20)
    const world = buildMapWorld('mata_e1', poke, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    const abates = (evento: boolean, soPredicao: boolean) => {
      useGameStateStore.getState().resetToDefaults()
      const rng = createRng(99)
      const inimigo = { ...world.enemies[0], isProtetor: true }
      for (let i = 0; i < 40_000; i++) awardKillLoot(rng, useGameStateStore.getState(), inimigo, world.mapDef!, [], null, soPredicao, { evento })
      return { mentas: useGameStateStore.getState().items[MENTA_DA_NATUREZA] ?? 0, rng: rng.state }
    }
    const servidor = abates(true, false), offline = abates(false, false), predicao = abates(true, true)
    expect(servidor.mentas).toBeGreaterThan(0)
    expect([offline.mentas, predicao.mentas]).toEqual([0, 0])
    expect([offline.rng, predicao.rng]).toEqual([servidor.rng, servidor.rng])
  })

  it('"vender tudo" não leva a Menta', () => {
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.getState().addItem(MENTA_DA_NATUREZA, 2)
    sellAllItems(useGameStateStore.getState())
    expect(useGameStateStore.getState().items[MENTA_DA_NATUREZA]).toBe(2)
  })

  it('preço cresce com o nível, com piso de 1 milhão', () => {
    expect([1, 50, 100, 466].map(custoDaTrocaDeNatureza)).toEqual([1_000_000, 1_000_000, 2_000_000, 9_320_000])
  })

  it.each(['0_menta_da_natureza_public', '1_menta_da_natureza_dev'])('o banco cobra e sorteia igual (%s)', (nome) => {
    const sql = readFileSync(`supabase/migrations/2026122315030${nome}.sql`, 'utf8')
    expect(sql).toContain('v_custo := greatest(1000000, 20000::bigint * v_poke.level);')
    const lista = /unnest\(array\[([^\]]+)\]/.exec(sql)![1].match(/[a-z]+/g)
    expect(lista).toEqual(NATURE_LIST.map((n) => n.key))
  })
})
