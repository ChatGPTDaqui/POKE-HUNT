import { describe, expect, it } from 'vitest'
import { duracaoDoToast } from './ToastStack'

describe('tempo do aviso na tela', () => {
  it('nunca menos de 5s, cresce com o texto e para em 10s', () => {
    expect(duracaoDoToast('Ok')).toBe(5_000)
    expect(duracaoDoToast('x'.repeat(80))).toBe(6_800)
    expect(duracaoDoToast('x'.repeat(500))).toBe(10_000)
  })
})
