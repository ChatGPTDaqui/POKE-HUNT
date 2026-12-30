// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { ARVORES, profissoesVazias } from '@/data/profissoes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { ProfissoesMenu } from './ProfissoesMenu'

const { aprender } = vi.hoisted(() => ({ aprender: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@/data/remote/profissoesRpc', () => ({
  aprenderTalento: aprender, configurarProfissao: vi.fn(), resetarProfissao: vi.fn(),
  lerProgressoDasProvas: vi.fn().mockResolvedValue({ provas: { mentor: [0, 0, 0], criador: [0, 0, 0], pesquisador: [0, 0, 0] }, hoje: {} }),
}))

const abrir = (gold: number) => {
  useGameStateStore.setState((s) => ({ profissoes: profissoesVazias(), wallet: { ...s.wallet, gold } }))
  render(<QueryClientProvider client={new QueryClient()}><ProfissoesMenu /></QueryClientProvider>)
}
beforeEach(() => { vi.useFakeTimers(); aprender.mockClear() })
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('menu de Profissões', () => {
  it('abre no primeiro talento; toque curto nao gasta, segurar aprende', async () => {
    abrir(1e9)
    const botao = screen.getByRole('button', { name: 'Segure para aprender' })
    fireEvent.pointerDown(botao, { button: 0 })
    act(() => { vi.advanceTimersByTime(200) })
    fireEvent.pointerUp(botao)
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(aprender).not.toHaveBeenCalled()
    fireEvent.pointerDown(botao, { button: 0 })
    await act(async () => { await vi.advanceTimersByTimeAsync(560) })
    fireEvent.pointerUp(botao)
    expect(aprender).toHaveBeenCalledExactlyOnceWith('m_licao')
  })
  it('sem ouro o botao explica e nao compra', async () => {
    abrir(10)
    const botao = screen.getByRole('button', { name: 'Ouro insuficiente' })
    fireEvent.pointerDown(botao, { button: 0 })
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    fireEvent.click(botao)
    expect(aprender).not.toHaveBeenCalled()
  })
  it('marco trancado mostra a prova e o titulo', () => {
    abrir(1e9)
    fireEvent.click(screen.getByRole('button', { name: /^Aula prática:/ }))
    expect(screen.getByText('Vença 300 batalhas com um aprendiz')).toBeTruthy()
    expect(screen.getByText('Monitor')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Complete os talentos desta etapa' }).getAttribute('aria-disabled')).toBe('true')
  })
  for (const [idioma, dic] of [['en', EN], ['es', ES]] as const) {
    it(`catalogo traduzido em ${idioma}`, () => {
      const t = criarTradutor(dic)
      const textos = ARVORES.flatMap((a) => [a.nome, a.lema, ...a.titulos, ...a.provas.map((p) => p.texto), ...a.talentos.flatMap((x) => [x.nome, x.efeito(1), x.efeito(x.max)])])
      expect(textos.filter((x) => t.traduzir(x) == null)).toEqual([])
    })
  }
})
