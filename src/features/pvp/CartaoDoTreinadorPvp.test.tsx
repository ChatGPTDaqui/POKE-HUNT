// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTitulosPublicosStore } from '@/stores/titulosPublicosStore'
import { CartaoDoTreinadorPvp } from './CartaoDoTreinadorPvp'

vi.mock('@/data/remote/rankingRpc', () => ({ perfilPublico: async () => ({ nome: 'Rafa' }) }))

afterEach(cleanup)

const rank = { mmr: 1200, partidas: 79, pdl: 64, divisao: 'ouro_2', vitorias: 48, derrotas: 31, partidasHoje: 2, resetEm: '' }

function desenhar() {
  useTitulosPublicosStore.setState({ porUsuario: { u1: 'Domador de Dragões' }, pedir: () => {} })
  render(<QueryClientProvider client={new QueryClient()}><CartaoDoTreinadorPvp rank={rank} userId="u1" /></QueryClientProvider>)
}

describe('Cartão do treinador no PvP', () => {
  it('mostra nome, título, divisão, PDL e aproveitamento', async () => {
    desenhar()
    expect(await screen.findByText('Rafa')).toBeTruthy()
    expect(screen.getByText('Domador de Dragões')).toBeTruthy()
    expect(screen.getByText('Ouro II')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Ouro II' })).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('64')
    expect(screen.getByText('Faltam 36 PDL para Ouro III')).toBeTruthy()
    expect(screen.getByText('61%')).toBeTruthy()
  })

  it('a trilha marca a liga atual', () => {
    desenhar()
    const itens = screen.getByRole('list', { name: 'Ligas' }).querySelectorAll('li')
    expect([...itens].map((li) => li.dataset.estado)).toEqual(['passou', 'passou', 'atual', 'futura', 'futura', 'futura'])
  })
})

describe('Cartão com temporada', () => {
  it('mostra a temporada, o pico e usa a moldura equipada', async () => {
    useTitulosPublicosStore.setState({ porUsuario: {}, pedir: () => {} })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CartaoDoTreinadorPvp rank={rank} userId="u1"
          temporada={{ temporada: '2026-12', terminaEm: '2099-01-01T03:00:00Z', pico: 'ouro_3', molduras: ['prata'], equipada: 'prata' }} />
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/Temporada de Dezembro · termina em \d+ dias/)).toBeTruthy()
    expect(screen.getByText('Ouro III')).toBeTruthy()
    expect(document.querySelector('.pvp-moldura')!.getAttribute('data-moldura')).toBe('prata')
  })
})
