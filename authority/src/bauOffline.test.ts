// Farm offline por taxa (bau) — as travas anti-exploit da regra aprovada em
// 08/12/2026 (docs/planos/2026-12-08-farm-offline-brainstorm.md, secao 4b).
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PerfStats, TaxaDoFarm } from '#engine'
import {
  taxaDaAmostra, tempoDoBau, somarAoBau, preverTaxa, sessaoFoiAusencia,
  BAU_TETO_SEGUNDOS, BAU_AMOSTRA_MINIMA_SEGUNDOS,
} from './bauOffline.js'
import { coletarBau } from './bauOffline.js'
import { criarEstadoDoJogador } from './estadoDoJogador.js'
import { createPokeInstance, createRng, defaultGameStateData } from '#engine'
import { registrarCustoDaAmostra } from './progresso.js'

const H = 3600 * 1000
const FIM = 10 * H
const MAPA = 'mata_e1'

/** Amostra de 1h ao vivo, 100 abates, 3600 de ouro e 7200 de XP (1/s e 2/s). */
function perf(extra: Partial<PerfStats> = {}): PerfStats {
  return { gold: 3600, xp: 7200, mobs: 100, shinys: 0, since: FIM - H, ...extra }
}
function taxa(extra: Partial<TaxaDoFarm> = {}): TaxaDoFarm {
  return { mapId: MAPA, pokeUid: 'p1', ouroPorSeg: 1, xpPorSeg: 2, consumoPorSeg: {}, ...extra }
}

describe('taxaDaAmostra', () => {
  it('amostra limpa vira taxa por segundo', () => {
    const t = taxaDaAmostra(perf({ consumidos: { potion: 36 } }), FIM, MAPA, 'p1')
    if (typeof t === 'string') throw new Error(t)
    expect(t.ouroPorSeg).toBe(1)
    expect(t.consumoPorSeg.potion).toBeCloseTo(0.01)
  })
  it('amostra curta (jogar 5 min e fechar) nao prova nada', () => {
    expect(taxaDaAmostra(perf({ since: FIM - 5 * 60 * 1000 }), FIM, MAPA, 'p1')).toBe('amostra')
  })
  it('poucos abates nao prova nada', () => {
    expect(taxaDaAmostra(perf({ mobs: 3 }), FIM, MAPA, 'p1')).toBe('amostra')
  })
  it('desmaio nos ultimos 15 min nao prova nada', () => {
    const p = perf({ semDesmaioDesde: FIM - (BAU_AMOSTRA_MINIMA_SEGUNDOS - 60) * 1000 })
    expect(taxaDaAmostra(p, FIM, MAPA, 'p1')).toBe('desmaio')
  })
})

describe('tempoDoBau', () => {
  it('fase confortavel: ate o teto de 12h', () => {
    const r = tempoDoBau({ taxa: taxa(), itens: {}, ausenciaSegundos: 14 * 3600 })
    expect(r.creditado).toBe(BAU_TETO_SEGUNDOS)
    expect(r.limitadoPor).toBe('teto')
  })
  it('ausencia menor que o teto paga so a ausencia', () => {
    const r = tempoDoBau({ taxa: taxa(), itens: {}, ausenciaSegundos: 2 * 3600 })
    expect(r.creditado).toBe(2 * 3600)
    expect(r.limitadoPor).toBe('ausencia')
  })
  it('EXPLOIT da fase dificil: queimar pocao limita o tempo a autonomia', () => {
    // 60 pocoes/h, 30 no estoque: aguenta 30 min, nao 12h.
    const r = tempoDoBau({
      taxa: taxa({ consumoPorSeg: { potion: 60 / 3600 } }), itens: { potion: 30 }, ausenciaSegundos: 12 * 3600,
    })
    expect(r.limitadoPor).toBe('autonomia')
    expect(r.creditado).toBe(30 * 60)
  })
  it('item que acabou zera o tempo', () => {
    const r = tempoDoBau({ taxa: taxa({ consumoPorSeg: { potion: 0.01 } }), itens: {}, ausenciaSegundos: 3600 })
    expect(r.creditado).toBe(0)
  })
})

describe('somarAoBau', () => {
  it('ausencias somam ate o teto de 12h no total, e o consumo reservado conta', () => {
    const p = perf({ consumidos: { potion: 36 } }) // 0,01/s
    const itens = { potion: 300 } // aguenta 30000 s
    expect(somarAoBau({ perf: p, itens, mapId: MAPA, pokeUid: 'p1', fimDaAmostraMs: FIM, ausenciaSegundos: 20000, previsao: null })).toBe(20000)
    // Restam 100 pocoes (10000 s), e nao 300.
    expect(somarAoBau({ perf: p, itens, mapId: MAPA, pokeUid: 'p1', fimDaAmostraMs: FIM, ausenciaSegundos: 20000, previsao: null })).toBe(10000)
    expect(p.bauPendente?.creditadoSegundos).toBe(30000)
    expect(p.bauPendente?.partes).toHaveLength(2)
  })
  it('sem amostra e sem previsao, nada entra', () => {
    const p = perf({ mobs: 0 })
    expect(somarAoBau({ perf: p, itens: {}, mapId: MAPA, pokeUid: 'p1', fimDaAmostraMs: FIM, ausenciaSegundos: 3600, previsao: null })).toBe(0)
    expect(p.bauPendente).toBeUndefined()
  })
  it('sem amostra, vale a previsao do POKE em campo', () => {
    const p = perf({ mobs: 0 })
    const previsao = { taxa: taxa({ ouroPorSeg: 3 }), aguenta: null }
    expect(somarAoBau({ perf: p, itens: {}, mapId: MAPA, pokeUid: 'p1', fimDaAmostraMs: FIM, ausenciaSegundos: 3600, previsao })).toBe(3600)
    expect(p.bauPendente?.prevista).toBe(true)
    expect(p.bauPendente?.partes[0]).toMatchObject({ doPokeEmCampo: true, taxa: { ouroPorSeg: 3 } })
  })
  it('a previsao limita a amostra sortuda, e o POKE que cai de vez limita o tempo', () => {
    const p = perf() // 1 de ouro/s, 2 de XP/s
    const previsao = { taxa: taxa({ ouroPorSeg: 5, xpPorSeg: 0.5 }), aguenta: 600 }
    expect(somarAoBau({ perf: p, itens: {}, mapId: MAPA, pokeUid: 'p1', fimDaAmostraMs: FIM, ausenciaSegundos: 3600, previsao })).toBe(600)
    expect(p.bauPendente).toMatchObject({ limitadoPor: 'autonomia', partes: [{ taxa: { ouroPorSeg: 1, xpPorSeg: 0.5 } }] })
  })
})

describe('preverTaxa mede o POKE em campo, e nao outro do time', () => {
  afterEach(() => { vi.restoreAllMocks() })
  function time() {
    const e = defaultGameStateData()
    const forte = createPokeInstance(createRng(7), 'crobat', 114, {})
    const fraco = createPokeInstance(createRng(8), 'crobat', 30, {})
    e.team = [forte, fraco]
    e.items = { potion: 500 }
    return { e, forte, fraco }
  }
  it('POKE fraco rende menos que o forte na mesma hunt, sem mexer no estado', () => {
    // Semente fixa: em ~1% delas o POKE cai antes da primeira vitoria e nao ha previsao.
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((buf) => { (buf as Uint32Array)[0] = 7; return buf })
    const { e, forte, fraco } = time()
    const antes = structuredClone(e)
    const a = preverTaxa(e, 'mata_e8', forte.uid)!
    const b = preverTaxa(e, 'mata_e8', fraco.uid)
    expect(a.taxa.pokeUid).toBe(forte.uid)
    expect(a.taxa.ouroPorSeg).toBeGreaterThan(b?.taxa.ouroPorSeg ?? 0)
    expect(e).toEqual(antes)
  })
  it('POKE caido ou fora do time nao tem previsao', () => {
    const { e, forte } = time()
    expect(preverTaxa(e, MAPA, 'sumiu')).toBeNull()
    forte.hp = 0
    expect(preverTaxa(e, MAPA, forte.uid)).toBeNull()
  })
  it('bau antigo com taxa emprestada e refeito pelo POKE em campo', () => {
    const { e, forte } = time()
    e.perfStats = { ...perf(), bauPendente: {
      ausenciaSegundos: 3600, creditadoSegundos: 3600, autonomiaSegundos: null, limitadoPor: 'ausencia', faseDominada: true,
      partes: [{ segundos: 3600, taxa: taxa({ pokeUid: forte.uid, ouroPorSeg: 1e6, xpPorSeg: 1e6 }) }],
    } }
    const { store, dados } = criarEstadoDoJogador(e)
    const r = coletarBau(store, dados)!
    const real = preverTaxa(e, MAPA, forte.uid)!.taxa.ouroPorSeg
    // A taxa emprestada pagaria 1,8 bilhao; a folga de 10x e so pro sorteio.
    expect(r.gold).toBeLessThan(real * 3600 * 10)
    expect(r.bau?.prevista).toBe(true)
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
  it('soma consumo (sem bola) e reinicia a contagem limpa no desmaio', () => {
    const p = perf({ consumidos: { potion: 2 }, semDesmaioDesde: 0 })
    registrarCustoDaAmostra(p, { itemsConsumed: { potion: 3, revive: 1, poke_ball: 9 }, mortesDoJogador: 1 }, 1234)
    expect(p.consumidos).toEqual({ potion: 5, revive: 1 })
    expect(p.semDesmaioDesde).toBe(1234)
  })
})

describe('coletarBau (motor de verdade)', async () => {
  const { createPokeInstance, createRng, defaultGameStateData, MAPS } = await import('#engine')
  const { criarEstadoDoJogador } = await import('./estadoDoJogador.js')
  const { coletarBau, BAU_REFERENCIA_MAX_SEGUNDOS } = await import('./bauOffline.js')
  const mapa = MAPS.route_46 ? 'route_46' : Object.keys(MAPS).find((id) => !MAPS[id].sequence && !MAPS[id].noRewards)!

  function montar(ouroPorSeg: number) {
    const dados = defaultGameStateData()
    const poke = createPokeInstance(createRng(7), 'charmander', 40, {})
    dados.team = [poke]
    dados.activeIndex = 0
    dados.perfStats.bauPendente = {
      ausenciaSegundos: 4 * 3600, creditadoSegundos: 4 * 3600, autonomiaSegundos: null, limitadoPor: 'ausencia',
      partes: [{ segundos: 4 * 3600, taxa: { mapId: mapa, pokeUid: poke.uid, ouroPorSeg, xpPorSeg: ouroPorSeg, consumoPorSeg: {} } }],
    }
    return criarEstadoDoJogador(dados)
  }

  it('paga, limpa o bau e respeita o teto do mapa (amostra inflada nao passa da simulacao)', () => {
    const { store, dados } = montar(1e6)
    const ouroAntes = dados.wallet.gold
    const r = coletarBau(store, dados)
    expect(r).not.toBeNull()
    expect(dados.perfStats.bauPendente).toBeUndefined()
    // A taxa declarada (1e6/s) e absurda: o teto e a taxa da simulacao de
    // referencia, entao o ouro pago fica MUITO abaixo de 4h x 1e6 x 50%.
    expect(dados.wallet.gold - ouroAntes).toBeLessThan(4 * 3600 * 1e6 * 0.5 / 100)
    expect(r!.simulatedSeconds).toBeGreaterThan(0)
    expect(r!.kills).toBeGreaterThan(0)
    expect(dados.wallet.gold).toBeGreaterThan(ouroAntes)
    expect(BAU_REFERENCIA_MAX_SEGUNDOS).toBe(3600)
  })

  it('sem bau pendente nao paga nada', () => {
    const { store, dados } = montar(1)
    dados.perfStats.bauPendente = undefined
    expect(coletarBau(store, dados)).toBeNull()
  })
})

describe('coletarBau respeita o limite de CPU da Edge (546 em 15/12/2026)', () => {
  function abrir(orcamentoMs: number, partes = 1) {
    const e = defaultGameStateData()
    const poke = createPokeInstance(createRng(7), 'crobat', 114, {})
    e.team = [poke]
    const t = taxa({ mapId: 'mata_e1', pokeUid: poke.uid, ouroPorSeg: 0.5, xpPorSeg: 0.5 })
    e.perfStats = { ...perf(), bauPendente: {
      ausenciaSegundos: 55940, creditadoSegundos: 43200, autonomiaSegundos: null, limitadoPor: 'teto',
      partes: Array.from({ length: partes }, () => ({ segundos: 43200 / partes, taxa: t })),
    } }
    const { store, dados } = criarEstadoDoJogador(e)
    const inicio = performance.now()
    const r = coletarBau(store, dados, orcamentoMs)!
    return { r, dados, ms: performance.now() - inicio }
  }
  it('corta a simulacao no orcamento e ainda paga as 12h inteiras', () => {
    const { r, dados, ms } = abrir(150, 3)
    expect(ms).toBeLessThan(1000) // a hora inteira custa bem mais que isso
    expect(r.simulatedSeconds).toBe(43200)
    expect(r.gold).toBeGreaterThanOrEqual(Math.floor(43200 * 0.25) - 3)
    expect(dados.perfStats.bauPendente).toBeUndefined()
  })
  it('orcamento esgotado (servidor lento) nao zera o bau', () => {
    const { r } = abrir(0)
    expect(r.simulatedSeconds).toBe(43200)
    expect(r.gold).toBeGreaterThanOrEqual(Math.floor(43200 * 0.25) - 1)
  })
})

describe('bau de POKE de curva ERRATIC (Altaria, 15/12/2026)', () => {
  it('XP que passa do nivel 120 termina, em vez de subir de nivel pra sempre', () => {
    const e = defaultGameStateData()
    const poke = createPokeInstance(createRng(7), 'altaria', 94, {})
    e.team = [poke]
    // Mapa inexistente: sem simulacao, paga so a taxa (~1,5 milhao de XP).
    const t = taxa({ mapId: 'nao_existe', pokeUid: poke.uid, xpPorSeg: 70.6 })
    e.perfStats = { ...perf(), bauPendente: {
      ausenciaSegundos: 43200, creditadoSegundos: 43200, autonomiaSegundos: null, limitadoPor: 'teto',
      partes: [{ segundos: 43200, taxa: t }],
    } }
    const { store, dados } = criarEstadoDoJogador(e)
    const r = coletarBau(store, dados)!
    expect(r.xp).toBe(Math.floor(70.6 * 0.5 * 43200))
    expect(dados.team[0].level).toBeGreaterThan(120)
    expect(dados.team[0].level).toBeLessThan(150)
  })
})
