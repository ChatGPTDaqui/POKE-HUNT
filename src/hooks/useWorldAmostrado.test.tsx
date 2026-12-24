// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWorldStore, type WorldStore } from '@/stores/worldStore'
import { INTERVALO_DE_AMOSTRA_MS, useWorldAmostrado } from './useWorldAmostrado'

let renders = 0
let visto: number | undefined
function Alvo() {
  renders += 1
  visto = useWorldAmostrado((s) => s.player, (p) => p?.poke.uid)?.globalCooldown
  return null
}
const por = (uid: string, globalCooldown: number) => act(() => {
  useWorldStore.setState({ player: { poke: { uid }, globalCooldown } as unknown as WorldStore['player'] })
})

beforeEach(() => { vi.useFakeTimers(); renders = 0; por('a', 0) })
afterEach(() => { cleanup(); useWorldStore.setState({ player: null }); vi.useRealTimers() })

describe('useWorldAmostrado', () => {
  it('60 ticks num segundo viram cerca de 10 renders, e o ultimo valor chega', () => {
    render(<Alvo />)
    renders = 0
    for (let i = 1; i <= 60; i++) { por('a', i); act(() => { vi.advanceTimersByTime(1000 / 60) }) }
    act(() => { vi.advanceTimersByTime(INTERVALO_DE_AMOSTRA_MS) })
    expect(renders).toBeLessThanOrEqual(12)
    expect(renders).toBeGreaterThanOrEqual(8)
    expect(visto).toBe(60)
  })

  it('trocar o POKE em campo aparece na hora', () => {
    render(<Alvo />)
    por('a', 1)
    por('b', 7)
    expect(visto).toBe(7)
  })
})
