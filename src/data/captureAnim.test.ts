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

import { quadroDaBolaEsperando } from './captureAnim'
describe('bola esperando o flush', () => {
  it('balanca em laco ate o resultado e entao toca o final certo', () => {
    expect(quadroDaBolaEsperando(1)).toEqual({ quadro: 10, sucesso: false })
    expect(quadroDaBolaEsperando(4.05).quadro).toBe(25)
    expect(quadroDaBolaEsperando(30).quadro).toBeGreaterThanOrEqual(25)
    expect(quadroDaBolaEsperando(30).quadro).toBeLessThan(40)
    expect(quadroDaBolaEsperando(30, true, 0.55)).toEqual({ quadro: 45, sucesso: true })
    expect(quadroDaBolaEsperando(30, false, 5)).toEqual({ quadro: 43, sucesso: false })
    // resultado chegou antes do balanco acabar: termina o balanco primeiro
    expect(quadroDaBolaEsperando(2, true, 0.1)).toEqual({ quadro: 20, sucesso: false })
  })
})
