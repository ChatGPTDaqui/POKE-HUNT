// `/estado?parcial=1&continuar=1`: a entrada leva o estado e o flush num pedido so.
import { beforeEach, describe, expect, it, vi } from 'vitest'

let sessao: Record<string, unknown> | null = null
let flush: unknown = null
const passos: string[] = []

vi.mock('./auth.js', () => ({ autenticar: vi.fn(async () => ({ id: 'j1' })) }))
vi.mock('./db.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./db.js')>()),
  selecionar: vi.fn(async () => (sessao ? [sessao] : [])),
  atualizar: vi.fn(async (_c: unknown, caminho: string) => { passos.push(`patch ${caminho.split('?')[0]}`) }),
}))
vi.mock('./progresso.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./progresso.js')>()),
  aplicarFlush: vi.fn(async () => { passos.push('flush'); if (flush instanceof Error) throw flush; return flush }),
  carregarEstado: vi.fn(async () => { passos.push('reler'); return { ouro: 2, bagPokes: [], pokedexKills: { pidgey: { normal: 9, shiny: 0 } } } }),
  comEstadoParaEscrita: vi.fn(async (_c: unknown, _u: string, fn: (x: unknown) => unknown) => { passos.push('estado'); return fn({ estado: { ouro: 1 }, entregas: [] }) }),
}))

const { criarApp } = await import('./appSessao.js')
const { FLUSH_OCUPADO } = await import('./progresso.js')
const app = criarApp({ supabaseUrl: 'http://x', serviceRoleKey: 'k', origensPermitidas: [] })
const pedir = async (busca = '?parcial=1&continuar=1') => (await app(new Request(`http://x/estado${busca}`))).json()
const resultado = (over = {}) => ({
  segundosCreditados: 30, truncado: false, resumo: { kills: 3 }, piso: {}, encerrada: null,
  sala: { indice: 1 }, clima: null, protetor: null, conquistasNovas: ['a'],
  estado: { ouro: 99, bagPokes: [{ uid: 'novo' }] }, ...over,
})

beforeEach(() => {
  passos.length = 0
  sessao = { id: 's1', map_id: 'campo_aberto_e1', last_flush_at: new Date().toISOString() }
  flush = resultado()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('entrada numa chamada so', () => {
  it('faz o flush antes de ler e devolve os dois', async () => {
    const r = await pedir()
    expect(passos).toEqual(['flush', 'reler'])
    // O estado e o RELIDO (Pokedex inteira), nunca o parcial do flush.
    expect(r.estado).toMatchObject({ ouro: 2, bagPokes: [], pokedexKills: { pidgey: { normal: 9 } } })
    expect(r.estadoParcial).toBe(true)
    expect(r.continuacao).toMatchObject({
      segundosCreditados: 30, sala: { indice: 1 }, sessaoEncerrada: null, conquistasNovas: ['a'], bagDaJanela: [{ uid: 'novo' }],
    })
    expect(r.continuacao).not.toHaveProperty('estado')
  })

  it('cacada que acabou em desmaio sai da hunt antes de reler', async () => {
    flush = resultado({ encerrada: 'desmaio' })
    const r = await pedir()
    expect(passos).toEqual(['flush', 'patch game_sessions', 'patch players', 'reler'])
    expect(r.continuacao.sessaoEncerrada).toBe('desmaio')
  })

  it.each([
    ['sem sessao aberta', () => { sessao = null }, ['estado']],
    ['na sequencia do Lance', () => { sessao = { ...sessao, map_id: 'boss_lance' } }, ['estado']],
    ['com outro flush em voo', () => { flush = FLUSH_OCUPADO }, ['flush', 'estado']],
    ['com o flush falhando', () => { flush = new Error('banco') }, ['flush', 'estado']],
  ])('%s responde so o estado', async (_n, preparar, esperado) => {
    preparar()
    const r = await pedir()
    expect(passos).toEqual(esperado)
    expect(r).toEqual({ estado: { ouro: 1 }, estadoParcial: true })
  })

  it('quem nao pede (cliente antigo) nao dispara flush', async () => {
    await pedir('?parcial=1')
    await pedir('')
    expect(passos).toEqual(['estado', 'estado'])
  })
})
