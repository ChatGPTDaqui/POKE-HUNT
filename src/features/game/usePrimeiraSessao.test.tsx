// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { usePrimeiraSessao } from './usePrimeiraSessao'

const conta = (idadeEmHoras: number) => useAuthStore.setState({
  user: { id: 'u1', created_at: new Date(Date.now() - idadeEmHoras * 3600_000).toISOString() } as never,
})

describe('usePrimeiraSessao', () => {
  const rpc = vi.fn(() => Promise.resolve({ data: null, error: null }))

  beforeEach(() => {
    vi.useFakeTimers()
    rpc.mockClear()
    vi.spyOn(supabase, 'rpc').mockImplementation(rpc as never)
    useUiStore.setState({ currentScreen: null })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    useAuthStore.setState({ user: null })
  })

  it('manda a entrada, o marco da tela nova e o tempo, sem repetir marco', () => {
    conta(1)
    const hook = renderHook(() => usePrimeiraSessao())
    expect(rpc).toHaveBeenLastCalledWith('registrar_primeira_sessao', { p_tela: 'inicial', p_segundos: 0, p_marcos: ['entrou'] })

    useUiStore.setState({ currentScreen: 'loja' })
    vi.advanceTimersByTime(1000)
    expect(rpc).toHaveBeenLastCalledWith('registrar_primeira_sessao', { p_tela: 'loja', p_segundos: 1, p_marcos: ['abriu_loja'] })

    // Tela sem marco nao envia sozinha: vai junto do proximo envio.
    useUiStore.setState({ currentScreen: 'chat' as never })
    vi.advanceTimersByTime(59_000)
    expect(rpc).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1000)
    expect(rpc).toHaveBeenLastCalledWith('registrar_primeira_sessao', { p_tela: 'chat', p_segundos: 60, p_marcos: [] })
    expect(rpc).toHaveBeenCalledTimes(3)
    hook.unmount()
  })

  it('nao registra conta com mais de 24 horas', () => {
    conta(25)
    renderHook(() => usePrimeiraSessao())
    vi.advanceTimersByTime(60_000)
    expect(rpc).not.toHaveBeenCalled()
  })
})
