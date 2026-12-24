// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let usuario: string | null = 'a'
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: usuario ? { access_token: `t-${usuario}`, user: { id: usuario } } : null } }) } },
}))
vi.mock('./urlDoServidor', () => ({ BASE_DO_SERVIDOR: 'http://s', ROTA_DA_ENTRADA: '/estado?entrada', urlDoServidor: (c: string) => `http://s${c}` }))

const { adiantarEstado, consumirContinuacao, consumirEstadoAdiantado } = await import('./estadoAdiantado')
const buscar = vi.fn()

beforeEach(() => {
  usuario = 'a'
  localStorage.clear()
  window.history.replaceState(null, '', '/jogo')
  buscar.mockReset().mockResolvedValue({ ok: true, json: async () => ({ estado: { gold: 7 } }) })
  vi.stubGlobal('fetch', buscar)
})
afterEach(async () => { await consumirEstadoAdiantado(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('estado adiantado', () => {
  it('e entregue uma vez so', async () => {
    await adiantarEstado()
    expect(await consumirEstadoAdiantado()).toEqual({ estado: { gold: 7 } })
    expect(await consumirEstadoAdiantado()).toBeNull()
  })

  describe('com o flush junto', () => {
    const comFlush = { estado: { gold: 7, bagPokes: [] }, estadoParcial: true, continuacao: { sala: { indice: 2 }, resumo: { kills: 1 }, bagDaJanela: [{ uid: 'n' }] } }
    beforeEach(() => { buscar.mockResolvedValue({ ok: true, json: async () => structuredClone(comFlush) }) })

    it('a leitura sai limpa e a continuacao no formato do flush, uma vez so', async () => {
      await adiantarEstado()
      const leitura = await consumirEstadoAdiantado()
      expect(leitura).toEqual({ estado: { gold: 7, bagPokes: [] }, estadoParcial: true })
      const flush = await consumirContinuacao<{ estado: object }>()
      expect(flush).toEqual({ sala: { indice: 2 }, resumo: { kills: 1 }, estado: { gold: 7, bagPokes: [{ uid: 'n' }] }, estadoParcial: true })
      expect(flush!.estado).not.toBe(leitura!.estado)
      expect(await consumirContinuacao()).toBeNull()
    })

    it('nao serve pra outra conta nem depois de velha', async () => {
      await adiantarEstado()
      await consumirEstadoAdiantado()
      usuario = 'b'
      expect(await consumirContinuacao()).toBeNull()
      usuario = 'a'
      await adiantarEstado()
      await consumirEstadoAdiantado()
      vi.useFakeTimers({ now: Date.now() + 11000 })
      expect(await consumirContinuacao()).toBeNull()
    })
  })

  it('servidor antigo, sem continuacao, segue pelo flush proprio', async () => {
    await adiantarEstado()
    await consumirEstadoAdiantado()
    expect(await consumirContinuacao()).toBeNull()
  })

  it('nao serve pra outra conta', async () => {
    await adiantarEstado()
    usuario = 'b'
    expect(await consumirEstadoAdiantado()).toBeNull()
  })

  it('nao serve depois de velho', async () => {
    await adiantarEstado()
    vi.useFakeTimers({ now: Date.now() + 16000 })
    expect(await consumirEstadoAdiantado()).toBeNull()
  })

  it('falha vira leitura normal, sem erro', async () => {
    buscar.mockRejectedValue(new TypeError('rede'))
    await adiantarEstado()
    expect(await consumirEstadoAdiantado()).toBeNull()
  })

  it.each([
    ['sem sessao', () => { usuario = null }],
    ['com demo pendente', () => { localStorage.setItem('poke-demo:pendente', '{}') }],
    ['no link de e-mail', () => { window.history.replaceState(null, '', '/#access_token=x&type=recovery') }],
    ['fora das paginas do jogo', () => { window.history.replaceState(null, '', '/admin') }],
  ])('%s nao pede nada', async (_n, preparar) => {
    preparar()
    await adiantarEstado()
    expect(buscar).not.toHaveBeenCalled()
  })
})
