// Farm offline por taxa (bau) — as travas anti-exploit da regra aprovada em
// 08/12/2026 (docs/planos/2026-12-08-farm-offline-brainstorm.md, secao 4b).
import { describe, expect, it } from 'vitest'
import type { PerfStats } from '#engine'
import {
  calcularBau, sessaoFoiAusencia, BAU_TETO_SEGUNDOS, BAU_AMOSTRA_MINIMA_SEGUNDOS,
} from './bauOffline.js'
import { registrarCustoDaAmostra } from './progresso.js'

const H = 3600 * 1000
const FIM = 10 * H

/** Amostra de 1h ao vivo, 100 abates, 3600 de ouro e 7200 de XP (1/s e 2/s). */
function perf(extra: Partial<PerfStats> = {}): PerfStats {
  return { gold: 3600, xp: 7200, mobs: 100, shinys: 0, since: FIM - H, ...extra }
}

describe('calcularBau', () => {
  it('fase confortavel (sem gasto): metade da taxa, ate o teto de 12h', () => {
    const r = calcularBau({ perf: perf(), itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + 14 * H })
    if (typeof r === 'string') throw new Error(r)
    expect(r.creditadoSegundos).toBe(BAU_TETO_SEGUNDOS)
    expect(r.limitadoPor).toBe('teto')
    expect(r.gold).toBe(Math.floor(12 * 3600 * 0.5))
    expect(r.xp).toBe(12 * 3600)
  })

  it('ausencia menor que o teto paga so a ausencia', () => {
    const r = calcularBau({ perf: perf(), itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + 2 * H })
    if (typeof r === 'string') throw new Error(r)
    expect(r.creditadoSegundos).toBe(2 * 3600)
    expect(r.limitadoPor).toBe('ausencia')
  })

  it('EXPLOIT da fase dificil: queimar pocao limita o tempo pago a autonomia', () => {
    // 60 pocoes/h ao vivo, 30 no estoque: aguenta 30 min, nao 8h.
    const r = calcularBau({
      perf: perf({ consumidos: { potion: 60 } }), itens: { potion: 30 }, fimDaAmostraMs: FIM, agoraMs: FIM + 8 * H,
    })
    if (typeof r === 'string') throw new Error(r)
    expect(r.limitadoPor).toBe('autonomia')
    expect(r.creditadoSegundos).toBe(30 * 60)
    expect(r.itensConsumidos).toEqual({ potion: 30 })
    expect(r.gold).toBe(Math.floor(30 * 60 * 0.5))
  })

  it('item que acabou zera a autonomia', () => {
    const r = calcularBau({
      perf: perf({ consumidos: { potion: 10 } }), itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + 8 * H,
    })
    if (typeof r === 'string') throw new Error(r)
    expect(r.creditadoSegundos).toBe(0)
  })

  it('amostra curta (jogar 5 min e fechar) nao paga', () => {
    const r = calcularBau({
      perf: perf({ since: FIM - 5 * 60 * 1000 }), itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + 8 * H,
    })
    expect(r).toBe('amostra')
  })

  it('desmaio nos ultimos 15 min ao vivo nao paga', () => {
    const r = calcularBau({
      perf: perf({ semDesmaioDesde: FIM - (BAU_AMOSTRA_MINIMA_SEGUNDOS - 60) * 1000 }),
      itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + 8 * H,
    })
    expect(r).toBe('desmaio')
  })

  it('poucos abates nao paga', () => {
    expect(calcularBau({ perf: perf({ mobs: 3 }), itens: {}, fimDaAmostraMs: FIM, agoraMs: FIM + H })).toBe('amostra')
  })
})

describe('sessaoFoiAusencia', () => {
  const base = new Date(FIM).toISOString()
  it('saida explicita (fecha no mesmo instante do flush) nao e ausencia', () => {
    expect(sessaoFoiAusencia({ last_flush_at: base, closed_at: new Date(FIM + 2000).toISOString() })).toBe(false)
  })
  it('fechada por abandono (30 min sem flush) e ausencia', () => {
    expect(sessaoFoiAusencia({ last_flush_at: base, closed_at: new Date(FIM + 31 * 60 * 1000).toISOString() })).toBe(true)
  })
  it('sessao ainda aberta nao e ausencia', () => {
    expect(sessaoFoiAusencia({ last_flush_at: base, closed_at: null })).toBe(false)
  })
})

describe('registrarCustoDaAmostra', () => {
  it('soma consumo e reinicia a contagem limpa no desmaio', () => {
    const p = perf({ consumidos: { potion: 2 }, semDesmaioDesde: 0 })
    registrarCustoDaAmostra(p, { itemsConsumed: { potion: 3, revive: 1, poke_ball: 9 }, mortesDoJogador: 1 }, 1234)
    expect(p.consumidos).toEqual({ potion: 5, revive: 1 })
    expect(p.semDesmaioDesde).toBe(1234)
  })
})
