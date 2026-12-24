// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let usuario: string | null = 'a'
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: usuario ? { access_token: `t-${usuario}`, user: { id: usuario } } : null } }) } },
}))
vi.mock('./urlDoServidor', () => ({ BASE_DO_SERVIDOR: 'http://s', ROTA_DO_ESTADO: '/estado', urlDoServidor: (c: string) => `http://s${c}` }))

const { adiantarEstado, consumirEstadoAdiantado } = await import('./estadoAdiantado')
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
