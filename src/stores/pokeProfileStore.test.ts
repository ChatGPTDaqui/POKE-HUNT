import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, SPECIES } from '@/data/pokes'
import { usePokeProfileStore } from './pokeProfileStore'

const rng = createRng(1)
const lista = ['pidgey', 'rattata', 'zubat'].map((id) => createPokeInstance(rng, id, 5))
const aberto = () => usePokeProfileStore.getState().open!
const irPara = (passo: -1 | 1) => usePokeProfileStore.getState().irPara(passo, 'golpes')

describe('setas do perfil', () => {
  beforeEach(() => usePokeProfileStore.getState().showProfile(lista[0], SPECIES.pidgey, undefined, lista))

  it('anda pela lista, trocando a especie e mantendo a aba', () => {
    irPara(1)
    expect([aberto().poke.uid, aberto().species.id, aberto().aba]).toEqual([lista[1].uid, 'rattata', 'golpes'])
    irPara(-1)
    expect(aberto().poke.uid).toBe(lista[0].uid)
  })

  it('nas pontas nao da a volta', () => {
    irPara(-1)
    expect(aberto().poke.uid).toBe(lista[0].uid)
    irPara(1); irPara(1); irPara(1)
    expect(aberto().poke.uid).toBe(lista[2].uid)
  })
})
