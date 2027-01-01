import { describe, expect, it } from 'vitest'
import { especiesQueCombinam, itemCombina, palavrasDaBusca, pokeCombina } from './buscaDeEspecies'
import { TM_ITEMS } from './maquinas'
import { getAbility } from './abilities'
import type { PokeInstance } from './pokes'

const poke = { speciesId: 'pikachu', rarity: 'comum', isShiny: false, trait: 'static' } as PokeInstance
const busca = palavrasDaBusca

describe('busca por qualquer palavra', () => {
  it('acha o POKE do jogador por nome, tipo, habilidade e golpe de TM', () => {
    const tm = Object.values(TM_ITEMS)[0]
    expect(pokeCombina(poke, busca('pika eletrico'))).toBe(true)
    expect(pokeCombina(poke, busca('static'))).toBe(true)
    expect(pokeCombina({ ...poke, golpesDeMaquina: [tm.golpe] }, busca(getAbility(tm.golpe)!.name))).toBe(true)
    expect(pokeCombina(poke, busca('xyz'))).toBe(false)
  })
  it('usa a habilidade do POKE, e não as que a espécie pode ter', () => {
    expect(especiesQueCombinam('lightning rod')).toContain('pikachu')
    expect(pokeCombina(poke, busca('lightning rod'))).toBe(false)
  })
  it('acha item TM pelo golpe e lista vazia quando nada casa', () => {
    const tm = Object.values(TM_ITEMS)[0]
    expect(itemCombina(tm.id, busca(getAbility(tm.golpe)!.name))).toBe(true)
    expect(especiesQueCombinam('xyzxyz')).toEqual([])
  })
})
