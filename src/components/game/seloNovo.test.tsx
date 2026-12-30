// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { useSeloNovoDeProfissoes } from './SeloNovo'

vi.mock('@/stores/uiStore', () => ({ useUiStore: (s: (e: { currentScreen: string | null }) => unknown) => s({ currentScreen: null }) }))

const memoria = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => memoria.get(k) ?? null, setItem: (k: string, v: string) => void memoria.set(k, v) })
Object.defineProperty(window, 'localStorage', { value: globalThis.localStorage, configurable: true })
afterEach(cleanup)

it('mostra o selo ate o jogador abrir Profissoes, e lembra disso', () => {
  const { result } = renderHook(() => useSeloNovoDeProfissoes())
  expect(result.current.novo).toBe(true)
  act(() => result.current.marcarVisto())
  expect(result.current.novo).toBe(false)
  expect(renderHook(() => useSeloNovoDeProfissoes()).result.current.novo).toBe(false)
})
