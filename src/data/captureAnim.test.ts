import { describe, it, expect } from 'vitest'

import { corpoForaDaBola, INICIO_DA_ABSORCAO, FIM_DA_ABSORCAO } from './captureAnim'
describe('POKE entra na bola durante o raio vermelho', () => {
  it('inteiro antes do raio, dentro da bola depois', () => {
    expect(corpoForaDaBola(0)).toBe(1)
    expect(corpoForaDaBola(INICIO_DA_ABSORCAO)).toBe(1)
    expect(corpoForaDaBola((INICIO_DA_ABSORCAO + FIM_DA_ABSORCAO) / 2)).toBeCloseTo(0.75)
    expect(corpoForaDaBola(FIM_DA_ABSORCAO)).toBe(0)
  })
})
