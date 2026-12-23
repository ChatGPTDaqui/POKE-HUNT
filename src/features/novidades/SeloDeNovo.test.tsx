// @vitest-environment jsdom
// A bolinha chega ate o item novo, e so apaga quando ele aparece (23/12/2026).
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'
import { SeletorDeSkin } from '@/features/perfil/SeletorDeSkin'
import { useAuthStore } from '@/stores/authStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useNovidadesStore } from './novidades'

const nova = SKINS_DO_TREINADOR.find((s) => s.desbloqueio.t === 'conquista')!
const conquista = (nova.desbloqueio as { id: string }).id
let olhos: ((e: { isIntersecting: boolean }[]) => void)[] = []

beforeEach(() => {
  olhos = []
  localStorage.clear()
  globalThis.IntersectionObserver = class {
    constructor(cb: (e: { isIntersecting: boolean }[]) => void) { olhos.push(cb) }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver
  useAuthStore.setState({ user: { id: 'u1' } as never })
  useNovidadesStore.setState({ uid: 'u1', vistos: { perfil: [], especialidades: [] } })
  useConquistasStore.setState({ carregado: true, desbloqueadas: { [conquista]: '2026-12-23' } as never })
})
afterEach(() => cleanup())

describe('selo de item novo', () => {
  it('a skin nova vem primeiro, com o selo; conta como vista so ao aparecer, e o selo fica na visita', () => {
    render(<SeletorDeSkin userId="u1" />)
    const primeira = within(screen.getByTestId('seletor-de-skin')).getAllByRole('button')[0]
    expect(primeira.getAttribute('aria-label')).toBe(nova.nome)
    expect(within(primeira).getByText('Novo')).toBeTruthy()
    expect(useNovidadesStore.getState().vistos!.perfil).toEqual([])
    act(() => olhos.forEach((cb) => cb([{ isIntersecting: true }])))
    expect(useNovidadesStore.getState().vistos!.perfil).toContain(`skin:${nova.id}`)
    expect(within(primeira).getByText('Novo')).toBeTruthy()
    cleanup()
    render(<SeletorDeSkin userId="u1" />)
    expect(screen.queryByText('Novo')).toBeNull()
  })
})
