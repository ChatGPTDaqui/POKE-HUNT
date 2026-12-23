import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { motivoDeEquipeInvalida } from '@/data/ginasios'
import { forcaNoDuelo, melhorEquipe } from './sugestaoDeEquipe'

const poke = (id: string, nivel: number, n = 1) => createPokeInstance(createRng(5), id, nivel, { uid: `${id}-${n}` })

describe('sugestao de equipe do ginasio', () => {
  it('prefere quem tem vantagem de tipo quando o nivel e o mesmo', () => {
    const rivais = ['blastoise', 'vaporeon']
    expect(forcaNoDuelo(poke('raichu', 100), 100, rivais)).toBeGreaterThan(forcaNoDuelo(poke('arcanine', 100), 100, rivais))
  })
  it('acima do teto o nivel nao conta mais', () => {
    expect(forcaNoDuelo(poke('raichu', 400), 100, [])).toBe(forcaNoDuelo(poke('raichu', 100), 100, []))
  })
  it('nunca passa de 2 da mesma especie, e quem enfrenta melhor o 1º do lider abre', () => {
    const caixa = [1, 2, 3, 4].map((n) => poke('snorlax', 100, n))
      .concat(['raichu', 'arcanine', 'machamp', 'pidgeot', 'gengar'].map((id) => poke(id, 100)))
    const equipe = melhorEquipe(caixa, 100, ['blastoise'])
    expect(motivoDeEquipeInvalida(equipe.map((p) => p.speciesId), null)).toBeNull()
    expect(equipe[0].speciesId).toBe('raichu')
  })
})
