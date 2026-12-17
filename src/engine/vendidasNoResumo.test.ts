// O resumo da simulação lista as capturas que a auto-venda vendeu (sugestão de
// jogador, 15/12/2026), para o cliente poder avisar no chat.
import { expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { simulateWorldSeconds, VENDIDAS_NO_RESUMO, type KillResult } from './systems/offlineSimSystem'

const abate = (vendido: boolean, n: number): KillResult => ({
  gold: 10 + (vendido ? 50 : 0), ouroDeAutoVenda: vendido ? 50 : 0, xp: 1, leveledUp: false, trainerLeveledUp: false,
  isShiny: false, captured: false, capturedPoke: null, droppedItems: [],
  vendidoPoke: vendido ? { ...createPokeInstance(createRng(n), 'rattata', 1), uid: `v${n}` } : null,
})

function simular(porPasso: KillResult[][]) {
  let i = 0
  const world = { player: { poke: { level: 1 } } } as never
  const gameState = { items: {}, trainer: { level: 1 } } as never
  return simulateWorldSeconds({ world, gameState, seconds: porPasso.length, stepSeconds: 1, stepFn: () => porPasso[i++] ?? [] })
}

it('lista cada captura vendida, com o ouro dela', () => {
  const r = simular([[abate(true, 1), abate(false, 2)], [abate(true, 3)]])
  expect(r.autoVendidos).toBe(2)
  expect(r.vendidos?.map((v) => [v.uid, v.speciesId, v.ouro])).toEqual([['v1', 'rattata', 50], ['v3', 'rattata', 50]])
})

it('a lista tem teto, mas a contagem não', () => {
  const r = simular([Array.from({ length: VENDIDAS_NO_RESUMO + 5 }, (_, n) => abate(true, n))])
  expect(r.vendidos).toHaveLength(VENDIDAS_NO_RESUMO)
  expect(r.autoVendidos).toBe(VENDIDAS_NO_RESUMO + 5)
})
