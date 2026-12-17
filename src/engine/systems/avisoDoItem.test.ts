import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { getAbility } from '@/data/abilities'
import { ITENS_SEGURAVEIS } from '@/data/itensSeguraveis'
import { createPokeInstance } from '@/data/pokes'
import { avisoDoItem } from './avisoDoItem'

function poke(especie: string, golpes: string[], trait = 'pickup') {
  const p = createPokeInstance(createRng(5), especie, 60)
  return { ...p, trait, unlockedAbilities: golpes, activeAbilities: golpes } as typeof p
}
const nome = (id: string) => getAbility(id)!.name

describe('aviso de item que atrapalha', () => {
  it('Choice: avisa com metade ou menos do arsenal, e quando nada serve', () => {
    const tyranitar = poke('tyranitar', ['giga_impact', 'hyper_beam', 'stone_edge', 'crunch'])
    expect(avisoDoItem(tyranitar, 'choice_specs')).toBe(`Com este item, o POKE só vai usar 1 de 4 golpes: ${nome('hyper_beam')}.`)
    expect(avisoDoItem(tyranitar, 'choice_band')).toBeNull()
    expect(avisoDoItem(poke('tyranitar', ['stone_edge', 'crunch']), 'choice_specs')).toContain('não tem golpe especial')
  })
  it('golpe desligado pelo jogador nao conta', () => {
    const p = poke('tyranitar', ['hyper_beam', 'stone_edge', 'crunch'])
    expect(avisoDoItem({ ...p, disabledAbilities: { stone_edge: true, crunch: true } }, 'choice_specs')).toBeNull()
  })
  it('Assault Vest e Choice Scarf: diz qual golpe de status para', () => {
    const p = poke('rattata', ['tackle', 'quick_attack', 'tail_whip'])
    for (const item of ['assault_vest', 'choice_scarf', 'choice_band']) {
      expect(avisoDoItem(p, item)).toBe(`Com este item, o POKE deixa de usar: ${nome('tail_whip')}.`)
    }
    expect(avisoDoItem(poke('rattata', ['tackle']), 'assault_vest')).toBeNull()
  })
  it('Black Sludge: so quem e Venenoso, ou quem nao sofre dano indireto', () => {
    expect(avisoDoItem(poke('rattata', ['tackle']), 'black_sludge')).toContain('Venenoso')
    expect(avisoDoItem(poke('gengar', ['tackle']), 'black_sludge')).toBeNull()
    expect(avisoDoItem(poke('rattata', ['tackle'], 'magic_guard'), 'black_sludge')).toBeNull()
  })
  it('Orbs: calado para imune, para quem aproveita e para Facade', () => {
    expect(avisoDoItem(poke('rattata', ['tackle']), 'toxic_orb')).toContain('veneno')
    expect(avisoDoItem(poke('rattata', ['tackle'], 'guts'), 'toxic_orb')).toBeNull()
    expect(avisoDoItem(poke('rattata', ['tackle'], 'immunity'), 'toxic_orb')).toBeNull()
    expect(avisoDoItem(poke('gengar', ['tackle']), 'toxic_orb')).toBeNull()
    expect(avisoDoItem(poke('rattata', ['tackle'], 'guts'), 'flame_orb')).toBeNull()
    expect(avisoDoItem(poke('rattata', ['facade']), 'flame_orb')).toBeNull()
    expect(avisoDoItem(poke('charmeleon', ['tackle']), 'flame_orb')).toBeNull()
    expect(avisoDoItem(poke('rattata', ['tackle']), 'flame_orb')).toContain('queimadura')
  })
  it('os outros itens nunca avisam', () => {
    const comAviso = ['choice_band', 'choice_specs', 'choice_scarf', 'assault_vest', 'black_sludge', 'toxic_orb', 'flame_orb']
    const p = poke('rattata', ['tackle', 'tail_whip'])
    for (const id of Object.keys(ITENS_SEGURAVEIS)) if (!comAviso.includes(id)) expect(avisoDoItem(p, id), id).toBeNull()
  })
})
