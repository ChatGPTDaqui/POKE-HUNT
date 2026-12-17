import { describe, expect, it } from 'vitest'
import { liberadosAgora, novidades } from './novidades'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'

describe('bolinha de novidade', () => {
  it('so o que foi liberado e ainda nao visto acende', () => {
    expect(novidades(['a', 'b', 'c'], ['a', 'c'])).toEqual(['b'])
    expect(novidades(['a'], ['a'])).toEqual([])
  })

  it('patente nova de Especialidade vira uma chave nova', () => {
    const antes = liberadosAgora({}, { FIRE: { dano: 0, defesa: 0 } } as never)
    const depois = liberadosAgora({}, { FIRE: { dano: 3, defesa: 2 } } as never)
    expect(antes.especialidades).toEqual([])
    expect(novidades(depois.especialidades, antes.especialidades)).toEqual(['patente:FIRE:adepto'])
  })

  it('skin gratis nunca acende; a de conquista acende quando a conquista sai', () => {
    const daConquista = SKINS_DO_TREINADOR.find((s) => s.desbloqueio.t === 'conquista')!
    const id = (daConquista.desbloqueio as { id: string }).id
    expect(liberadosAgora({}, undefined).perfil.some((k) => k.startsWith('skin:'))).toBe(false)
    expect(liberadosAgora({ [id]: '2026-12-17' }, undefined).perfil).toContain(`skin:${daConquista.id}`)
  })
})
