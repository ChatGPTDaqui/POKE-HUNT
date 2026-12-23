// @vitest-environment jsdom
// Equipe do desafio: comeca com a equipe de caca, o destronar so aceita o tipo,
// a escolha (golpes/rotacao) vai pro desafio e fica lembrada.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { EquipeDoDesafio } from './EquipeDoDesafio'

const insetos = ['scyther', 'pinsir', 'heracross', 'scizor', 'butterfree', 'beedrill']
  .map((id, i) => createPokeInstance(createRng(i + 1), id, 100, { uid: `${id}-1` }))
const outros = ['rattata', 'pidgey', 'spearow', 'zubat', 'geodude', 'machop']
  .map((id, i) => createPokeInstance(createRng(i + 20), id, 100, { uid: `${id}-1` }))

const RIVAIS = ['scizor', 'heracross']
const LIVRE = { insignia: null, destronar: null }
const TAXAS = { insignia: 5_000_000, destronar: 10_000_000 }

beforeEach(() => {
  window.localStorage.clear()
  useGameStateStore.setState({ team: outros, bagPokes: insetos })
  useMochilaStore.setState({ carregada: true, erro: null })
})
afterEach(() => cleanup())

describe('EquipeDoDesafio', () => {
  it('pela insignia comeca com a equipe de caca e desafia com ela', async () => {
    const user = userEvent.setup()
    const aoDesafiar = vi.fn()
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={aoDesafiar} />)
    await user.click(screen.getByRole('button', { name: /Desafiar pela insígnia/ }))
    const [duelo, slots] = aoDesafiar.mock.calls[0]
    expect(duelo).toBe('insignia')
    expect(slots.map((s: { pokemonId: string }) => s.pokemonId)).toEqual(outros.map((p) => p.uid))
  })

  it('para destronar so entra o tipo; Rotacao vai junto e fica lembrada', async () => {
    const user = userEvent.setup()
    const aoDesafiar = vi.fn()
    const { unmount } = render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={aoDesafiar} />)
    await user.click(screen.getByRole('button', { name: /Para destronar/ }))
    // Equipe de caca nao tem BUG: comeca vazia e bloqueada.
    expect(screen.getByText('Faltam 6 POKEs BUG no nível 100 ou acima.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Adicionar POKE à vaga 1' }))
    // Escolher ja leva pra proxima vaga vazia, sem reabrir a caixa.
    for (let i = 0; i < 6; i++) {
      const caixa = screen.getByRole('region', { name: `Escolher POKE para a vaga ${i + 1}` })
      expect(within(caixa).queryByText('Rattata')).toBeNull()
      await user.click(within(caixa).getAllByRole('button').filter((b) => b.classList.contains('montador-item'))[0])
    }
    await user.click(screen.getAllByRole('button', { name: 'Golpes' })[0])
    await user.click(screen.getByRole('radio', { name: /Rotação/ }))
    await user.click(screen.getByRole('button', { name: /Desafiar para destronar/ }))
    const [duelo, slots] = aoDesafiar.mock.calls[0]
    expect(duelo).toBe('destronar')
    expect(slots).toHaveLength(6)
    expect(slots[0].rotacao).toBe(true)

    unmount()
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={aoDesafiar} />)
    await user.click(screen.getByRole('button', { name: /Para destronar/ }))
    expect(screen.queryByText(/Faltam/)).toBeNull()
  })

  it('as setas mudam a ordem de entrada, e a ordem vai pro desafio', async () => {
    const user = userEvent.setup()
    const aoDesafiar = vi.fn()
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={aoDesafiar} />)
    expect((screen.getByRole('button', { name: 'Subir Rattata' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Descer Machop' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Descer Rattata' }))
    await user.click(screen.getByRole('button', { name: 'Subir Machop' }))
    await user.click(screen.getByRole('button', { name: /Desafiar pela insígnia/ }))
    expect(aoDesafiar.mock.calls[0][1].map((s: { pokemonId: string }) => s.pokemonId))
      .toEqual(['pidgey-1', 'rattata-1', 'spearow-1', 'zubat-1', 'machop-1', 'geodude-1'])
  })

  it('"Montar para mim" fecha uma equipe valida, so do tipo no destronar', async () => {
    const user = userEvent.setup()
    const aoDesafiar = vi.fn()
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={aoDesafiar} />)
    await user.click(screen.getByRole('button', { name: /Para destronar/ }))
    await user.click(screen.getByRole('button', { name: /Montar para mim/ }))
    await user.click(screen.getByRole('button', { name: /Desafiar para destronar/ }))
    expect(aoDesafiar.mock.calls[0][1].map((s: { pokemonId: string }) => s.pokemonId).sort()).toEqual(insetos.map((p) => p.uid).sort())
  })

  it('nivel do ginasio so vale para destronar', async () => {
    const user = userEvent.setup()
    const fraco = createPokeInstance(createRng(40), 'caterpie', 99, { uid: 'caterpie-1' })
    useGameStateStore.setState({ team: [...insetos.slice(0, 5), fraco], bagPokes: [] })
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={LIVRE} taxas={TAXAS} ocupado={false} aoDesafiar={vi.fn()} />)
    expect((screen.getByRole('button', { name: /Desafiar pela insígnia/ }) as HTMLButtonElement).disabled).toBe(false)
    await user.click(screen.getByRole('button', { name: /Para destronar/ }))
    expect(screen.getByText('Falta 1 POKE BUG no nível 100 ou acima.')).toBeTruthy()
    expect((screen.getByRole('button', { name: /Desafiar para destronar/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('bloqueio de fora (ouro, limite) trava o botao e aparece', () => {
    render(<EquipeDoDesafio tipo="BUG" teto={100} rivais={RIVAIS} bloqueios={{ insignia: 'Precisa de 5.000.000 de ouro.', destronar: null }} taxas={TAXAS} ocupado={false} aoDesafiar={vi.fn()} />)
    expect((screen.getByRole('button', { name: /Desafiar pela insígnia/ }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('Precisa de 5.000.000 de ouro.')).toBeTruthy()
  })
})
