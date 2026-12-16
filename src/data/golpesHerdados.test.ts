import { describe, expect, it } from 'vitest'
import { SPECIES, createPokeInstance } from './pokes'
import { activeAbilitiesSelvagem, golpesAprendidosAte, semGolpeDeDano } from './activeAbilities'
import { createRng } from '@/core/rng'
import { evolvePokeInstance } from '@/engine/systems/progressionSystem'
import { pokeToRow, rowToPoke } from './remote/playerMapper'

describe('golpes das formas anteriores', () => {
  it('Wurmple evolui pra Silcoon/Cascoon e continua com golpe de dano DEPOIS de salvar e carregar', () => {
    const wurmple = createPokeInstance(createRng(1), 'wurmple', 7, {})
    for (const alvo of ['silcoon', 'cascoon']) {
      const r = evolvePokeInstance(wurmple, { hasItem: () => true } as never, alvo)
      if (!r || 'blocked' in r) throw new Error('nao evoluiu')
      const carregado = rowToPoke({ ...pokeToRow('u', r.updatedPoke, 'team', 0), created_at: '2026-12-16T00:00:00Z' } as never)
      expect(carregado.speciesId).toBe(alvo)
      for (const g of wurmple.unlockedAbilities) expect(carregado.unlockedAbilities).toContain(g)
      for (const g of wurmple.activeAbilities!) expect(carregado.activeAbilities).toContain(g)
      expect(semGolpeDeDano(carregado, SPECIES[alvo], false)).toBe(false)
    }
  })
  it('nenhuma evolucao perde golpe, em nenhum nivel (menos a Explosao do tipo antigo)', () => {
    for (const s of Object.values(SPECIES)) for (const o of s.evolutionOptions ?? []) for (const n of [o.atLevel, 60, 100]) {
      if (n < o.atLevel) continue
      const depois = new Set(golpesAprendidosAte(SPECIES[o.to], n))
      const perdidos = golpesAprendidosAte(s, n).filter((g) => !g.startsWith('aoe50_') && !depois.has(g))
      expect(perdidos, `${s.id} -> ${o.to} nv ${n}`).toEqual([])
    }
  })
  it('selvagem segue so com o learnset da propria especie', () => {
    expect(activeAbilitiesSelvagem(SPECIES.silcoon, 10)).toEqual(['harden'])
  })
})
