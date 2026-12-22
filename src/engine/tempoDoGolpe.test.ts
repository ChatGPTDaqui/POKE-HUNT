import { describe, expect, it } from 'vitest'
import { ABILITIES, TURNO_SEGUNDOS } from '@/data/abilities'
import { comPeso } from './partitura'
import { arquetipoDoGolpe, tempoDoGolpe } from './tempoDoGolpe'

const golpes = Object.values(ABILITIES)

describe('tempo do golpe', () => {
  it.each([true, false])('todo golpe do catalogo cabe no turno (duelo: %s)', (duelo) => {
    const estouram = golpes.filter((g) => {
      const t = tempoDoGolpe(g, duelo, g.maxHits ?? 1)
      return t.soltura >= TURNO_SEGUNDOS || comPeso(t.partitura, 'climax').duracao >= TURNO_SEGUNDOS * 1000
        || t.apice < 0 || t.impacto < t.apice || t.pose < t.impacto
    }).map((g) => g.id)
    expect(estouram).toEqual([])
  })

  it('cada golpe cai no gesto certo', () => {
    const gesto = (id: string) => arquetipoDoGolpe(ABILITIES[id])
    expect(['blaze_kick', 'shadow_ball', 'flamethrower', 'fury_swipes', 'earthquake', 'swords_dance', 'rock_throw'].map(gesto))
      .toEqual(['contato', 'projetil', 'feixe', 'rajada', 'canal', 'canal', 'projetil'])
  })

  it('no campo a frase e mais curta que no duelo', () => {
    for (const id of ['blaze_kick', 'shadow_ball', 'flamethrower']) {
      expect(tempoDoGolpe(ABILITIES[id], false).impacto).toBeLessThan(tempoDoGolpe(ABILITIES[id], true).impacto)
    }
  })
})
