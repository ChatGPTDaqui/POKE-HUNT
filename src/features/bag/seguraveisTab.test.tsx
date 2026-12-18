// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { SeguraveisTab } from './SeguraveisTab'

const pedidos: unknown[] = []
vi.mock('./useMochila', () => ({ useMochila: () => ({ carregada: true, erro: null }) }))
vi.mock('@/data/remote/autoridade', () => ({
  pedirAcao: async (acao: unknown, local: () => unknown) => { pedidos.push(acao); return local() },
}))

const rattata = createPokeInstance(createRng(1), 'rattata', 10)
beforeEach(() => {
  cleanup()
  pedidos.length = 0
  useGameStateStore.setState({
    items: { leftovers: 1, charcoal: 2, light_ball: 1 }, lockedItems: {},
    team: [{ ...rattata, itemSegurado: 'charcoal' }], bagPokes: [], currentMapId: null,
  })
})
const escolher = (nome: RegExp) => fireEvent.click(screen.getByRole('radio', { name: nome }))

describe('Aba Seguráveis', () => {
  it('entrega o item e devolve o que o POKE segurava', async () => {
    render(<SeguraveisTab />)
    escolher(/^Leftovers/)
    fireEvent.change(screen.getByRole('combobox', { name: 'POKE que vai segurar o item' }), { target: { value: rattata.uid } })
    fireEvent.click(screen.getByRole('button', { name: 'Dar ao POKE' }))
    await waitFor(() => expect(useGameStateStore.getState().team[0].itemSegurado).toBe('leftovers'))
    expect(useGameStateStore.getState().items.charcoal).toBe(3)
    expect(useGameStateStore.getState().items.leftovers ?? 0).toBe(0)
    expect(pedidos).toEqual([{ tipo: 'segurarItem', pokeUid: rattata.uid, itemId: 'leftovers', itemAnterior: 'charcoal' }])
  })

  it('tira o item de quem esta usando', async () => {
    render(<SeguraveisTab />)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar' }))
    await waitFor(() => expect(useGameStateStore.getState().team[0].itemSegurado).toBeNull())
    expect(useGameStateStore.getState().items.charcoal).toBe(3)
  })

  it('nao oferece item de especie a quem nao aproveita', () => {
    render(<SeguraveisTab />)
    escolher(/^Light Ball/)
    expect(screen.getByText('Nenhum POKE seu aproveita este item.')).toBeTruthy()
  })

  it('avisa quando o item atrapalha o POKE escolhido, sem impedir', () => {
    useGameStateStore.setState({ items: { black_sludge: 1 } })
    render(<SeguraveisTab />)
    escolher(/^Black Sludge/)
    expect(screen.queryByText(/não é Venenoso/)).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: 'POKE que vai segurar o item' }), { target: { value: rattata.uid } })
    expect(screen.getByText(/não é Venenoso/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Dar ao POKE' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('cacando tambem deixa mudar', () => {
    useGameStateStore.setState({ currentMapId: 'mata_e2' })
    render(<SeguraveisTab />)
    expect((screen.getByRole('button', { name: 'Tirar' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
