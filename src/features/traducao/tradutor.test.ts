import { describe, expect, it } from 'vitest'
import { criarTradutor } from './tradutor'

const t = criarTradutor({
  'Mochila': 'Bag',
  'Nível #': 'Level #',
  '{0} capturou {1}!': '{0} caught {1}!',
  'Poké Bola': 'Poké Ball',
  '# de # vitórias': '# of # wins',
  '{0} {1}': 'nunca',
})

describe('tradutor', () => {
  it('traduz texto exato preservando espaços das pontas', () => {
    expect(t.traduzir('  Mochila ')).toBe('  Bag ')
    expect(t.traduzir('Mochila\n   ')).toBe('Bag\n   ')
  })
  it('devolve os números no lugar de #', () => {
    expect(t.traduzir('Nível 42')).toBe('Level 42')
    expect(t.traduzir('3 de 1.250 vitórias')).toBe('3 of 1.250 wins')
  })
  it('padrões traduzem também o trecho capturado', () => {
    expect(t.traduzir('Ash capturou Poké Bola!')).toBe('Ash caught Poké Ball!')
  })
  it('sem entrada devolve null (fica em português)', () => {
    expect(t.traduzir('Texto desconhecido')).toBeNull()
    expect(t.traduzir('123/456')).toBeNull()
  })
  it('ignora padrão feito só de lacunas', () => {
    expect(t.traduzir('qualquer coisa')).toBeNull()
  })
})
