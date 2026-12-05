import { describe, expect, it } from 'vitest'
import type { ConquistaDaTela } from '@/data/conquistas'
import { faixaDeRaridade, ordenarConquistas, pertoDeFechar, textoDoPct } from './raridade'

const c = (id: string, ordem: number, alvo: number, extra: Partial<ConquistaDaTela> = {}): ConquistaDaTela => ({
  id, nome: id, descricao: '', categoria: 'cacada', nivel: 'prata', pontos: 25, secreta: false,
  ordem, ref: null, alvo, unidade: null, ...extra,
})

describe('raridade global', () => {
  it('faixas da PlayStation nas bordas', () => {
    expect(faixaDeRaridade(50).nome).toBe('Comum')
    expect(faixaDeRaridade(49.9).nome).toBe('Incomum')
    expect(faixaDeRaridade(15).nome).toBe('Rara')
    expect(faixaDeRaridade(5).nome).toBe('Muito rara')
    expect(faixaDeRaridade(4.9).nome).toBe('Ultra rara')
    expect(faixaDeRaridade(0).nome).toBe('Ultra rara')
    expect(textoDoPct(12.5)).toBe('12,5%')
  })

  it('quase la: so o que comecou e falta, sem secretas nem impossiveis', () => {
    const cat = [
      c('a', 1, 100), c('b', 2, 100), c('c', 3, 100, { secreta: true }),
      c('d', 4, 100, { nivel: 'impossivel' }), c('e', 5, 100), c('f', 6, 100),
    ]
    const progresso = { a: 10, b: 90, c: 99, d: 99, e: 0, f: 50 }
    expect(pertoDeFechar(cat, { f: 'x' }, progresso).map((x) => x.c.id)).toEqual(['b', 'a'])
  })

  it('ordem "perto" manda as fechadas pro fim; "raras" do menor % pro maior', () => {
    const cat = [c('a', 1, 10), c('b', 2, 10), c('x', 3, 10)]
    expect(ordenarConquistas(cat, 'perto', { a: 2, b: 8 }, null, { x: 'd' }).map((k) => k.id)).toEqual(['b', 'a', 'x'])
    expect(ordenarConquistas(cat, 'raras', {}, { a: 40, b: 3, x: 12 }).map((k) => k.id)).toEqual(['b', 'x', 'a'])
    expect(ordenarConquistas(cat, 'raras', {}, null).map((k) => k.id)).toEqual(['a', 'b', 'x'])
  })
})
