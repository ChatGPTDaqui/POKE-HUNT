// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const { pedirAcao, lerSorteiosDeIv } = vi.hoisted(() => ({ pedirAcao: vi.fn(), lerSorteiosDeIv: vi.fn() }))
vi.mock('@/data/remote/autoridade', async (orig) => ({ ...await orig<object>(), pedirAcao }))
vi.mock('@/data/remote/servidor', async (orig) => ({ ...await orig<object>(), servidorAtivo: () => true }))
vi.mock('@/data/remote/sorteioDeIv', () => ({ lerSorteiosDeIv }))
vi.mock('./useMochila', () => ({ useMochila: () => ({ carregada: true, carregando: false, erro: null }) }))

import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { ESTRELA_DE_NATAL } from '@/data/eventoDeNatal'
import { useGameStateStore } from '@/stores/gameStateStore'
import { SorteiosDeIvsEsperando, UsarEstrela } from './SorteioDeIvs'

const ivs = (n: number) => ({ hp: n, atkFis: n, atkEsp: n, def: n, defEsp: n, speed: n })
const poke = createPokeInstance(createRng(1), 'charmander', 10, { ivs: ivs(10), uid: 'p1' })

const montar = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SorteiosDeIvsEsperando /><UsarEstrela />
  </QueryClientProvider>,
)

describe('usar a Estrela de Natal', () => {
  beforeEach(() => {
    pedirAcao.mockReset().mockResolvedValue(true)
    lerSorteiosDeIv.mockReset().mockResolvedValue([])
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.setState({ team: [poke], bagPokes: [], items: { [ESTRELA_DE_NATAL]: 1 }, currentMapId: null })
  })
  afterEach(cleanup)

  it('sorteia para o POKE escolhido e mostra a comparação', async () => {
    montar()
    const botao = screen.getByRole('button', { name: 'Sortear IVs' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('POKE que vai ter os IVs sorteados'), { target: { value: 'p1' } })
    lerSorteiosDeIv.mockResolvedValue([{ pokeUid: 'p1', ivs: { ...ivs(31), speed: 4 } }])
    fireEvent.click(botao)
    expect(await screen.findByText('IVs novos para Charmander')).toBeTruthy()
    expect(pedirAcao.mock.calls[0][0]).toEqual({ tipo: 'sortearIvs', pokeUid: 'p1' })
    expect(screen.getAllByText('▲21').length).toBe(5)
    expect(screen.getByText('▼6')).toBeTruthy()
  })

  it.each([['Ficar com os novos', true], ['Manter os antigos', false]] as const)('"%s" resolve o sorteio', async (nome, aceitar) => {
    // Sem Estrela na Mochila: a escolha em aberto aparece mesmo assim.
    useGameStateStore.setState({ items: {} })
    lerSorteiosDeIv.mockResolvedValue([{ pokeUid: 'p1', ivs: ivs(20) }])
    montar()
    const botao = await screen.findByRole('button', { name: nome })
    lerSorteiosDeIv.mockResolvedValue([])
    fireEvent.click(botao)
    await waitFor(() => expect(screen.queryByText('IVs novos para Charmander')).toBeNull())
    expect(pedirAcao.mock.calls[0][0]).toEqual({ tipo: 'resolverIvs', pokeUid: 'p1', aceitar })
  })
})
