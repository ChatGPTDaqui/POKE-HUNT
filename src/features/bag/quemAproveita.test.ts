import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { aceitaTm, TM_ITEMS } from '@/data/maquinas'
import { quemAproveita } from './quemAproveita'

const poke = (especie: string, nivel = 50) => createPokeInstance(createRng(3), especie, nivel)

describe('quem da equipe aproveita o item', () => {
  it('TM lista so quem aprende, e quem ja sabe vem depois', () => {
    const tm = Object.keys(TM_ITEMS).find((id) =>
      aceitaTm('charmander', id) && !aceitaTm('magikarp', id)
      && !poke('charmander').unlockedAbilities.includes(TM_ITEMS[id].golpe))!
    const sabe = { ...poke('charmander'), golpesDeMaquina: [TM_ITEMS[tm].golpe] }
    const dica = quemAproveita(tm, [sabe, poke('magikarp'), poke('charmander')])!
    expect(dica.lista.map((x) => x.motivo)).toEqual(['Pode aprender', 'Já sabe'])
  })

  it('pedra lista quem evolui com ela, pelo caminho da franquia', () => {
    const equipe = [poke('jigglypuff', 80), poke('pikachu', 80)]
    expect(quemAproveita('stone_fairy', equipe)!.lista.map((x) => x.poke.speciesId)).toEqual(['jigglypuff'])
    expect(quemAproveita('stone_normal', equipe)!.lista).toEqual([])
  })

  it('reviver lista so desmaiado', () => {
    const caido = { ...poke('pikachu'), hp: 0 }
    expect(quemAproveita('revive', [poke('eevee'), caido])!.lista.map((x) => x.poke.uid)).toEqual([caido.uid])
  })

  it('item sem relacao com a equipe, ou equipe vazia, nao mostra nada', () => {
    expect(quemAproveita('pokeball', [poke('eevee')])).toBeNull()
    expect(quemAproveita('revive', [])).toBeNull()
  })
})
