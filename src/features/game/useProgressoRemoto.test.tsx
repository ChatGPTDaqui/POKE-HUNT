// @vitest-environment jsdom
//
// A demo pendente entra ANTES da leitura do save (24/12/2026). Na ordem
// contraria a conta nova abriria vazia, o jogador escolheria outro inicial e a
// RPC recusaria o progresso dele. E falha na entrega nunca trava o boot.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

const passos: string[] = []
let pendente = true
let entrega: () => Promise<string> = async () => 'ok'

vi.mock('@/stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ user: { id: 'u1' } }),
}))
vi.mock('@/stores/gameStateStore', () => ({
  defaultGameStateData: () => ({}),
  useGameStateStore: { persist: { rehydrate: async () => { passos.push('hidratar') } } },
}))
vi.mock('@/stores/mochilaStore', () => ({ useMochilaStore: { getState: () => ({ reiniciar: () => {} }) } }))
vi.mock('@/data/remote/gameStatePersistence', () => ({
  configurarPersistencia: () => { passos.push('configurar'); return 1 },
  limparPersistencia: () => {}, flushAgora: async () => {}, erroDaUltimaCarga: () => null,
}))
vi.mock('./bootDaSessao', () => ({ retomarHuntSeHavia: async () => {}, reiniciarBootDaSessao: () => {} }))
vi.mock('@/data/remote/concluirDemo', () => ({
  lerDemoPendente: () => (pendente ? {} : null),
  entregarDemoPendente: async () => {
    const r = await entrega()
    passos.push(`entrega:${r}`)
    return r
  },
}))

import { useProgressoRemoto } from './useProgressoRemoto'

beforeEach(() => {
  passos.length = 0
  pendente = true
  entrega = async () => 'ok'
})

describe('a demo pendente no boot', () => {
  it.each(['ok', 'recusado', 'falhou'])('entrega (%s) antes de hidratar e libera o jogo', async (resultado) => {
    entrega = async () => resultado
    const { result } = renderHook(() => useProgressoRemoto())
    await waitFor(() => expect(result.current.fase).toBe('pronto'))
    expect(passos).toEqual(['configurar', `entrega:${resultado}`, 'hidratar'])
  })

  it('sem pendente hidrata direto', async () => {
    pendente = false
    const { result } = renderHook(() => useProgressoRemoto())
    await waitFor(() => expect(result.current.fase).toBe('pronto'))
    expect(passos).toEqual(['configurar', 'hidratar'])
  })

  it('quem saiu da conta no meio da entrega nao hidrata', async () => {
    let soltar = (_: string) => {}
    entrega = () => new Promise((r) => { soltar = r })
    const { unmount } = renderHook(() => useProgressoRemoto())
    unmount()
    soltar('ok')
    await waitFor(() => expect(passos).toContain('entrega:ok'))
    await new Promise((r) => setTimeout(r, 0))
    expect(passos).not.toContain('hidratar')
  })
})
