// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const { pedirAcao } = vi.hoisted(() => ({ pedirAcao: vi.fn() }))
vi.mock('@/data/remote/autoridade', async (orig) => ({ ...await orig<object>(), pedirAcao }))
vi.mock('@/features/bag/useMochila', () => ({ useMochila: () => ({ carregada: true, carregando: false, erro: null }) }))

import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { MENTA_DA_NATUREZA } from '@/data/mentaDaNatureza'
import { useGameStateStore } from '@/stores/gameStateStore'
import { HerbalistaMenu } from './HerbalistaMenu'

const poke = createPokeInstance(createRng(1), 'charmander', 120, { nature: 'adamant', uid: 'p1' })
const botao = () => screen.getByRole('button', { name: /Sortear outra Natureza/ }) as HTMLButtonElement
const escolher = () => fireEvent.change(screen.getByLabelText('POKE que vai trocar de Natureza'), { target: { value: 'p1' } })

describe('Melissa, a herbalista', () => {
  beforeEach(() => {
    pedirAcao.mockReset()
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.setState({ team: [poke], bagPokes: [], items: { [MENTA_DA_NATUREZA]: 1 }, wallet: { gold: 2_400_000, diamonds: 0 } })
  })
  afterEach(cleanup)

  it('manda o que o jogador viu e mostra o antes e o depois', async () => {
    pedirAcao.mockImplementation(async () => {
      useGameStateStore.setState({ team: [{ ...poke, nature: 'jolly' }], items: {}, wallet: { gold: 0, diamonds: 0 } })
      return true
    })
    render(<HerbalistaMenu />)
    expect(botao().disabled).toBe(true)
    escolher()
    expect(botao().textContent).toContain('2.400.000')
    fireEvent.click(botao())
    expect(await screen.findByText(/Jolly/)).toBeTruthy()
    expect(screen.getByText(/Adamant/).tagName).toBe('S')
    expect(pedirAcao.mock.calls[0][0]).toEqual({ tipo: 'trocarNatureza', pokeUid: 'p1', natureza: 'adamant', custo: 2_400_000 })
    expect(botao().disabled).toBe(true)
  })

  it('sem Menta, com ela trancada ou sem ouro, diz o motivo e não deixa trocar', () => {
    useGameStateStore.setState({ wallet: { gold: 2_399_999, diamonds: 0 } })
    render(<HerbalistaMenu />)
    escolher()
    expect(screen.getByText('Ouro insuficiente.')).toBeTruthy()
    cleanup()
    useGameStateStore.setState({ lockedItems: { [MENTA_DA_NATUREZA]: true } })
    render(<HerbalistaMenu />)
    expect(screen.getByText('Destranque a Menta na Mochila para usar.')).toBeTruthy()
    cleanup()
    useGameStateStore.setState({ items: {} })
    render(<HerbalistaMenu />)
    escolher()
    expect(screen.getByText('Você não tem Menta da Natureza.')).toBeTruthy()
    expect(botao().disabled).toBe(true)
  })
})
