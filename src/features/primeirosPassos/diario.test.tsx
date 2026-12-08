// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useDiarioStore } from '@/stores/diarioStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { ConteudoDoDiario } from './Diario'

vi.mock('@/data/remote/servidor', async (orig) => ({ ...(await orig<object>()), servidorAtivo: () => false }))

afterEach(cleanup)

beforeEach(() => {
  useGameStateStore.setState({ trainer: { name: 'T', level: 10, exp: 0 }, pokedexKills: {} })
  useDiarioStore.setState({
    carregado: true, dia: '2026-12-01', abatesBase: 0, coletados: new Set(), loginsNoMes: 6, sequencia: 6,
    // Sem servidor na bancada de teste: a "recarga" devolve o estado absoluto,
    // como o servidor faria (o cliente ja marcou o login de forma otimista).
    abrir: async () => useDiarioStore.setState({ coletados: new Set(['login']), loginsNoMes: 7, sequencia: 7 }),
  })
})

describe('Diário: calendário de prêmios', () => {
  it('mostra o mês, a sequência e o dia de hoje como prêmio da semana', () => {
    render(<ConteudoDoDiario />)
    expect(screen.getByText('Dezembro')).toBeTruthy()
    expect(screen.getByText(/6 dias seguidos/)).toBeTruthy()
    const hoje = screen.getByRole('button', { name: /^Dia 7, hoje:/ })
    expect(hoje.getAttribute('aria-label')).toContain('10 diamantes')
    expect(screen.getAllByRole('button', { name: /, coletado:/ })).toHaveLength(6)
  })

  it('tocar num dia mostra o prêmio inteiro dele', () => {
    render(<ConteudoDoDiario />)
    fireEvent.click(screen.getByRole('button', { name: /^Dia 28:/ }))
    expect(screen.getByText(/Dia 28 · prêmio da semana/)).toBeTruthy()
    expect(screen.getByText('30× Premier Ball')).toBeTruthy()
  })

  it('coletar revela os prêmios e marca o dia', async () => {
    render(<ConteudoDoDiario />)
    fireEvent.click(screen.getByRole('button', { name: /Coletar o dia 7/ }))
    const revelacao = await screen.findByRole('status')
    expect(within(revelacao).getByText('Dia 7 coletado!')).toBeTruthy()
    expect(within(revelacao).getByText('3× Revive')).toBeTruthy()
    expect(screen.getByText(/Volte amanhã para o dia 8/)).toBeTruthy()
    fireEvent.click(within(revelacao).getByRole('button', { name: 'Continuar' }))
    expect(screen.queryByText('Dia 7 coletado!')).toBeNull()
  })

  it('já coletado: mostra quanto falta e o próximo prêmio da semana', () => {
    useDiarioStore.setState({ coletados: new Set(['login']), loginsNoMes: 8 })
    render(<ConteudoDoDiario />)
    expect(screen.getByText(/Próximo em/)).toBeTruthy()
    expect(screen.getByText(/Em 6 dias: prêmio da semana com 15 diamantes/)).toBeTruthy()
  })
})
