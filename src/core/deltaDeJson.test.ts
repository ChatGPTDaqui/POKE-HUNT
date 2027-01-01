import { describe, expect, it } from 'vitest'
import { aplicarDiferenca, diferenca } from './deltaDeJson'

// Gerador deterministico: o mesmo caso falha sempre igual.
let semente = 7
const sorteio = (n: number) => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente % n }
function valor(fundo: number): unknown {
  const t = sorteio(fundo > 0 ? 7 : 5)
  if (t === 0) return null
  if (t === 1) return sorteio(5)
  if (t === 2) return ['a', 'v', 'o', ''][sorteio(4)]
  if (t === 3) return sorteio(2) === 0
  if (t === 4) return sorteio(1000) / 7
  if (t === 5) return Array.from({ length: sorteio(4) }, () => valor(fundo - 1))
  return Object.fromEntries(Array.from({ length: sorteio(5) }, () => [['v', 'o', 'a', 'r', 'x'][sorteio(5)], valor(fundo - 1)]))
}

describe('deltaDeJson', () => {
  it('aplicar a diferenca sobre a base devolve exatamente o novo', () => {
    for (let i = 0; i < 5000; i++) {
      const base = valor(4)
      const novo = valor(4)
      const copia = structuredClone(base)
      // Passa pela rede: o delta chega como texto.
      const delta = JSON.parse(JSON.stringify(diferenca(base, novo) ?? null)) ?? undefined
      expect(aplicarDiferenca(base, delta)).toEqual(novo)
      expect(base).toEqual(copia)
      if (!delta) expect(base).toEqual(novo)
    }
  })

  it('so leva o campo que mudou', () => {
    expect(diferenca({ a: 1, t: [{ x: 1, y: 2 }] }, { a: 1, t: [{ x: 1, y: 3 }] }))
      .toEqual({ o: { t: { a: { 0: { o: { y: { v: 3 } } } } } } })
  })

  it('delta que nao casa com a base lanca, em vez de montar estado errado', () => {
    expect(() => aplicarDiferenca(3, { o: { x: { v: 1 } } })).toThrow()
    expect(() => aplicarDiferenca({}, { a: { 0: { v: 1 } } })).toThrow()
  })
})
