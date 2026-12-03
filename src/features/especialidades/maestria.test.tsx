// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ESPECIALIDADE_TYPES, especialidadeNiveisDefault } from '@/data/especialidades'
import { useGameStateStore } from '@/stores/gameStateStore'
import { EspecialidadesMenu } from './EspecialidadesMenu'
import {
  NOME_DO_ELEMENTO, bonusPct, elementoPrincipal, exemploDoGolpe, forteContra, patenteDe, proximaPatente,
} from './maestria'

vi.mock('@/data/remote/especialidadeRpc', () => ({ minhasMissoesDeEspecialidade: vi.fn().mockResolvedValue([]) }))
vi.mock('@/stores/uiStore', async (orig) => ({
  ...(await orig<typeof import('@/stores/uiStore')>()),
  useDeviceMode: () => ({ compacto: false }),
}))

afterEach(cleanup)

describe('maestria', () => {
  it('patentes a cada 5 níveis, Grão-Mestre só com 20', () => {
    expect([0, 1, 4, 5, 10, 15, 19, 20].map((t) => patenteDe(t).nome))
      .toEqual(['Não iniciado', 'Iniciado', 'Iniciado', 'Adepto', 'Especialista', 'Mestre', 'Mestre', 'Grão-Mestre'])
    expect(proximaPatente(12)?.nome).toBe('Mestre')
    expect(proximaPatente(20)).toBeNull()
  })

  it('todo elemento tem nome em português', () => {
    for (const t of ESPECIALIDADE_TYPES) expect(NOME_DO_ELEMENTO[t]).toBeTruthy()
  })

  it('elemento principal é o de mais níveis; sem níveis, nenhum', () => {
    const n = especialidadeNiveisDefault()
    expect(elementoPrincipal(n)).toBeNull()
    n.WATER = { dano: 2, defesa: 1 }
    n.GHOST = { dano: 4, defesa: 0 }
    expect(elementoPrincipal(n)).toBe('GHOST')
  })

  it('bônus e exemplo seguem os 2% por nível', () => {
    expect(bonusPct(7)).toBe(14)
    expect(exemploDoGolpe('dano', 7)).toBe(1140)
    expect(exemploDoGolpe('defesa', 5)).toBe(900)
  })

  it('Fogo é forte contra Planta', () => {
    expect(forteContra('FIRE')).toContain('GRASS')
    expect(forteContra('FIRE')).not.toContain('WATER')
  })
})

describe('menu de Especialidades', () => {
  it('mostra patente na grade e os bônus no detalhe', () => {
    const n = especialidadeNiveisDefault()
    n.FIRE = { dano: 7, defesa: 5 }
    useGameStateStore.setState({ especialidades: n })
    render(<QueryClientProvider client={new QueryClient()}><EspecialidadesMenu /></QueryClientProvider>)

    expect(screen.getByText('Especialista em Fogo')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fogo: Especialista, dano 7, defesa 5' }))
    const bonus = screen.getByLabelText('Bônus ativos')
    expect(within(bonus).getByText('+14%')).toBeTruthy()
    expect(within(bonus).getByText('−10%')).toBeTruthy()
    expect(screen.getByLabelText('Trilha de dano: nível 7 de 10')).toBeTruthy()
    expect(screen.getByText(/faltam 3 para Mestre/)).toBeTruthy()
  })
})
