import { describe, expect, it } from 'vitest'
import { chavesDoJogo, limparSeHouveReset } from './resetGlobal'

function storage(inicial: Record<string, string>): Storage {
  const m = new Map(Object.entries(inicial))
  return {
    get length() { return m.size },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v) },
    removeItem: (k) => { m.delete(k) },
    clear: () => m.clear(),
  }
}

describe('reset global no navegador', () => {
  it('apaga dados do jogo e mantém preferências e idioma', () => {
    expect(chavesDoJogo(['novo-poke-idle:tutoriais-vistos', 'novo-poke-idle:hud-scale', 'poke.idioma', 'poke:ultima-hunt']))
      .toEqual(['novo-poke-idle:tutoriais-vistos', 'poke:ultima-hunt'])
  })
  it('limpa uma vez por reset', () => {
    const s = storage({ 'novo-poke-idle:skin-do-treinador': 'x', 'poke.idioma': 'en' })
    expect(limparSeHouveReset('2026-12-11T15:00:00Z', s)).toBe(true)
    expect(s.getItem('novo-poke-idle:skin-do-treinador')).toBeNull()
    expect(s.getItem('poke.idioma')).toBe('en')
    s.setItem('novo-poke-idle:skin-do-treinador', 'y')
    expect(limparSeHouveReset('2026-12-11T15:00:00Z', s)).toBe(false)
    expect(s.getItem('novo-poke-idle:skin-do-treinador')).toBe('y')
  })
})
