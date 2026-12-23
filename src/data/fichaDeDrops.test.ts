import { describe, expect, it } from 'vitest'
import { BIOMAS, LOOT } from './biomas'
import { SEGURAVEIS_POR_SALA } from './dropDeSeguraveis'
import { dropsDoLugar, lugaresDoItem, textoDaChance } from './fichaDeDrops'
import { getItem } from './items'
import { ITENS_SEGURAVEIS } from './itensSeguraveis'

describe('ficha de drops da Wiki', () => {
  it('cada lugar mostra exatamente o que o motor sorteia', () => {
    for (const b of BIOMAS) for (const s of [...b.subBiomas, ...(b.especiais ?? [])]) {
      const drops = dropsDoLugar(s)
      for (const d of [...LOOT[s.loot], ...(SEGURAVEIS_POR_SALA[s.chave] ?? [])]) {
        expect(drops).toContainEqual({ itemId: d.itemId, chance: d.chance })
      }
      expect(drops.every((d) => getItem(d.itemId) && d.chance > 0 && d.chance <= 1)).toBe(true)
    }
  })

  it('todo segurável tem lugar, do mais provável para o menos', () => {
    for (const id of Object.keys(ITENS_SEGURAVEIS)) {
      const c = lugaresDoItem(id).map((l) => l.chance)
      expect(c.length, id).toBeGreaterThan(0)
      expect(c).toEqual([...c].sort((a, b) => b - a))
    }
  })

  it('escreve chance grande em porcentagem e pequena também em 1 em N', () => {
    expect(textoDaChance(0.15)).toBe('15%')
    expect(textoDaChance(0.015)).toBe('1,5%')
    expect(textoDaChance(1 / 8000)).toBe('0,013% (1 em 8.000)')
  })
})
