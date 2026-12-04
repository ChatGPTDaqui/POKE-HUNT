import { describe, expect, it } from 'vitest'
import {
  ARREMESSO_POR_GRAU, CoreografiaDoDuelo, DISTANCIA_DE_CONTATO, INVESTIDA_NO_DUELO, PREPARO_NO_DUELO,
  alcanceDaInvestida,
  arremessoNoDuelo, partituraDaInvestida, poeiraDoArremesso, saltitoDaGuarda, trancoDaCamera,
} from './coreografiaDoDuelo'
import type { ImpactoVisual } from '@/engine/types'

// Pose de 8 quadros de 4 ticks: RushFrame 2, HitFrame 4, ReturnFrame 6.
const DUR = [4, 4, 4, 4, 4, 4, 4, 4]

describe('partitura da investida no duelo', () => {
  it('encolhe no preparo, dispara ate colar, segura no contato e salta de volta', () => {
    expect(partituraDaInvestida(DUR, 2, 4, 6, 0).ao).toBeCloseTo(0)
    const preparo = partituraDaInvestida(DUR, 2, 4, 6, 7.9)
    expect(preparo.fase).toBe('preparo')
    expect(preparo.ao).toBeLessThan(-PREPARO_NO_DUELO * 0.9)
    const meio = partituraDaInvestida(DUR, 2, 4, 6, 12)
    expect(meio.fase).toBe('investida')
    // Acelera: na metade do tempo ainda nao chegou na metade do caminho.
    expect(meio.ao).toBeLessThan(INVESTIDA_NO_DUELO / 2)
    expect(partituraDaInvestida(DUR, 2, 4, 6, 16)).toMatchObject({ ao: INVESTIDA_NO_DUELO, fase: 'contato' })
    const volta = partituraDaInvestida(DUR, 2, 4, 6, 28)
    expect(volta.fase).toBe('volta')
    expect(volta.salto).toBeGreaterThan(0)
    expect(volta.ao).toBeLessThan(INVESTIDA_NO_DUELO)
    expect(partituraDaInvestida(DUR, 2, 4, 6, 32)).toMatchObject({ ao: 0, salto: 0 })
  })

  it('a investida vai ate encostar no alvo, sem atravessar nem ficar no ar', () => {
    expect(alcanceDaInvestida(34)).toBe(34 - DISTANCIA_DE_CONTATO)
    expect(alcanceDaInvestida(10)).toBeGreaterThan(0)
    expect(alcanceDaInvestida(200)).toBeLessThan(40)
    expect(alcanceDaInvestida(undefined)).toBe(INVESTIDA_NO_DUELO)
  })

  it('sem quadros de preparo, a investida parte do lugar', () => {
    expect(partituraDaInvestida(DUR, 0, 4, 6, 0)).toMatchObject({ ao: 0, fase: 'investida' })
  })
})

const impacto = (p: Partial<ImpactoVisual>): ImpactoVisual => ({ grau: 3, angulo: 0, idade: 0, pulsos: 1, intervalo: 0, hitstop: 0.07, ...p })

describe('arremesso de quem levou', () => {
  it('fica parado no hitstop e depois e jogado no sentido do golpe, mais longe no golpe forte', () => {
    expect(arremessoNoDuelo(impacto({ idade: 0.05 }))).toEqual({ dx: 0, dy: 0 })
    expect(arremessoNoDuelo(impacto({ idade: 0.3 })).dx).toBeCloseTo(ARREMESSO_POR_GRAU[3])
    expect(arremessoNoDuelo(impacto({ grau: 1, idade: 0.3 })).dx).toBeCloseTo(ARREMESSO_POR_GRAU[1])
    expect(arremessoNoDuelo(impacto({ angulo: Math.PI, idade: 0.3 })).dx).toBeLessThan(0)
  })

  it('levanta poeira so do grau 2 pra cima, e ela some', () => {
    expect(poeiraDoArremesso(impacto({ grau: 1, idade: 0.1 }))).toEqual([])
    expect(poeiraDoArremesso(impacto({ idade: 0.1 }))).toHaveLength(3)
    expect(poeiraDoArremesso(impacto({ idade: 1 }))).toEqual([])
  })
})

describe('tranco da camera', () => {
  it('so nos impactos fortes e so no instante do contato', () => {
    expect(trancoDaCamera([impacto({ grau: 2 })])).toEqual({ dx: 0, dy: 0 })
    expect(trancoDaCamera([impacto({})]).dx).toBeGreaterThan(0)
    expect(trancoDaCamera([impacto({ idade: 0.5 })])).toEqual({ dx: 0, dy: 0 })
  })
})

describe('guarda e volta ao lugar', () => {
  const corpo = {
    id: 'p1', poke: { speciesId: 'x', hp: 10 }, battleAnim: { name: 'Idle' as const, durations: [1] },
    animFrame: 0, animElapsed: 0, attackAnimTimer: 0, facing: { x: 1, y: 0 },
  }

  it('saltita parado em Idle; no golpe, nao', () => {
    const alturas = [0.1, 0.2, 0.3].map((t) => saltitoDaGuarda(corpo, t))
    expect(Math.min(...alturas)).toBeLessThan(0)
    expect(saltitoDaGuarda({ ...corpo, attackAnimTimer: 0.3 }, 0.2)).toBe(0)
    expect(saltitoDaGuarda({ ...corpo, poke: { speciesId: 'x', hp: 0 } }, 0.2)).toBe(0)
  })

  it('quando o golpe acaba no meio, o corpo desliza de volta em vez de teletransportar', () => {
    const c = new CoreografiaDoDuelo()
    const e = {}
    c.avancar(1 / 60)
    expect(c.corpo(e, { dx: 20, dy: 0 }, true).dx).toBe(20)
    c.avancar(1 / 60)
    const depois = c.corpo(e, { dx: 0, dy: 0 }, false).dx
    expect(depois).toBeGreaterThan(15)
    expect(depois).toBeLessThan(20)
    // Mesmo quadro, segunda chamada (sombra, corpo por cima): nao anda de novo.
    expect(c.corpo(e, { dx: 0, dy: 0 }, false).dx).toBe(depois)
    for (let k = 0; k < 60; k++) {
      c.avancar(1 / 60)
      c.corpo(e, { dx: 0, dy: 0 }, false)
    }
    expect(c.corpo(e, { dx: 0, dy: 0 }, false).dx).toBe(0)
  })

  it('deixa rastro de silhuetas so enquanto investe', () => {
    const c = new CoreografiaDoDuelo()
    const e = {}
    for (let k = 0; k < 6; k++) {
      c.avancar(1 / 60)
      c.corpo(e, { dx: k * 3, dy: 0 }, true)
    }
    expect(c.rastro(e).length).toBeGreaterThan(0)
    for (let k = 0; k < 20; k++) {
      c.avancar(1 / 60)
      c.corpo(e, { dx: 22, dy: 0 }, false)
    }
    expect(c.rastro(e)).toEqual([])
  })
})
