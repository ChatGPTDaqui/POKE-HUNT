import { describe, expect, it } from 'vitest'
import type { GameStateStore } from '@/stores/gameStateStore'
import { itemOuInferior } from './autoSystem'

const com = (...ids: string[]) => ({ hasItem: (id: string) => ids.includes(id) }) as unknown as GameStateStore

describe('item que acabou cai para o inferior', () => {
  it('bola: desce um nível por vez e nunca sobe', () => {
    expect(itemOuInferior(com('premier_ball', 'ultra_ball'), 'premier_ball')).toBe('premier_ball')
    expect(itemOuInferior(com('ultra_ball', 'poke_ball'), 'premier_ball')).toBe('ultra_ball')
    expect(itemOuInferior(com('great_ball', 'poke_ball'), 'premier_ball')).toBe('great_ball')
    expect(itemOuInferior(com('premier_ball'), 'poke_ball')).toBeNull()
    expect(itemOuInferior(com('poke_ball'), '')).toBeNull()
  })
  it('poção segue a mesma regra', () => {
    expect(itemOuInferior(com('super_potion', 'potion'), 'max_potion')).toBe('super_potion')
    expect(itemOuInferior(com('max_potion'), 'hyper_potion')).toBeNull()
  })
})
