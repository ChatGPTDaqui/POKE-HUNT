// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

let falhar = false
vi.mock('@/features/ranking/RankingMenu', () => ({
  get RankingMenu() { if (falhar) throw new Error('rede'); return () => null },
}))

beforeEach(() => { vi.resetModules(); falhar = false })
afterEach(cleanup)

it('tela ja baixada aparece no primeiro desenho, sem passar por "Carregando"', async () => {
  const { baixarTela, useTela } = await import('./telas')
  await baixarTela('ranking')
  const { result } = renderHook(() => useTela('ranking'))
  expect(result.current.Tela).toBeTruthy()
})

it('falha de rede mostra o erro e "Tentar de novo" recupera', async () => {
  const { useTela } = await import('./telas')
  falhar = true
  const { result } = renderHook(() => useTela('ranking'))
  expect(result.current.Tela).toBeNull()
  await waitFor(() => expect(result.current.falhou).toBe(true))
  falhar = false
  act(() => result.current.tentarDeNovo())
  await waitFor(() => expect(result.current.Tela).toBeTruthy())
  expect(result.current.falhou).toBe(false)
})
