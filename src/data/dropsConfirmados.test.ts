import { expect, it } from 'vitest'
import { dropsNaFila, enfileirarDrop, retirarDrops } from './dropsConfirmados'

it('a fila de itens confirmados guarda os 8 mais recentes e se esvazia ao ser lida', () => {
  for (let i = 0; i < 10; i++) enfileirarDrop(`item_${i}`)
  expect(dropsNaFila()).toBe(8)
  expect(retirarDrops()[0]).toBe('item_2')
  expect(retirarDrops()).toEqual([])
})
