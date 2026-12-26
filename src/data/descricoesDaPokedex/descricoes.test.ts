import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { SPECIES } from '@/data/pokes'
import PT from './pt.json'
import EN from './en.json'
import ES from './es.json'

const IDIOMAS = { pt: PT, en: EN, es: ES } as Record<string, Record<string, string>>

describe('descrições da Pokédex', () => {
  for (const [idioma, textos] of Object.entries(IDIOMAS)) {
    it(`toda espécie do jogo tem descrição em ${idioma}`, () => {
      expect(Object.keys(SPECIES).filter((id) => !textos[id]?.trim())).toEqual([])
    })
    it(`nenhuma descrição se repete em ${idioma}`, () => {
      const vistos = Object.values(textos)
      expect(vistos.filter((t, i) => vistos.indexOf(t) !== i)).toEqual([])
    })
  }

  it('nenhum idioma ficou com o texto de outro', () => {
    expect(Object.keys(PT).filter((id) => new Set(Object.values(IDIOMAS).map((t) => t[id])).size !== 3)).toEqual([])
  })

  it('os JSON são exatamente o que o script gera', () => {
    expect(() => execFileSync(process.execPath, ['scripts/pokedex/gerar-descricoes.mjs', '--conferir'], { stdio: 'pipe' })).not.toThrow()
  })
})
