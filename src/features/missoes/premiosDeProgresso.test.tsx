// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const acao = vi.hoisted(() => vi.fn())
vi.mock('@/data/remote/acoesRpc', () => ({ executarAcaoRpc: acao }))
vi.mock('@/data/remote/autoridade', () => ({ liquidar: async () => {} }))
import { PremiosDeProgresso } from './PremiosDeProgresso'
import { usePremiosStore } from '@/stores/premiosStore'
import { useGameStateStore } from '@/stores/gameStateStore'

beforeEach(() => {
  acao.mockReset().mockResolvedValue({ mensagem: 'ok' })
  useGameStateStore.setState({ biomaProgress: { mata: 10, nightmare_mata: 11 } })
  usePremiosStore.setState({ carregar: async () => {}, estado: { coletados: [], dominio: {}, insignias: {}, niveis: {} } })
})
afterEach(cleanup)

it('coleta de uma vez so os que nao pedem escolha', async () => {
  render(<PremiosDeProgresso />)
  fireEvent.click(screen.getByRole('button', { name: 'Coletar 2 de uma vez' }))
  await waitFor(() => expect(acao.mock.calls.map(([a]) => a.chave)).toEqual(['bioma:mata', 'profundo:mata:1']))
  await waitFor(() => expect(screen.getByText('Prêmios de progresso (1)')).toBeTruthy())
})

it('o premio com escolha so libera depois do item', async () => {
  usePremiosStore.setState({ estado: { coletados: ['bioma:mata', 'profundo:mata:1'], dominio: {}, insignias: {}, niveis: {} } })
  render(<PremiosDeProgresso />)
  const botao = screen.getByRole('button', { name: 'Coletar' }) as HTMLButtonElement
  expect(botao.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Item segurável'), { target: { value: 'charcoal' } })
  fireEvent.click(botao)
  await waitFor(() => expect(acao).toHaveBeenCalledWith({ tipo: 'coletarPremioDeProgresso', chave: 'pesadelo:mata', escolha: 'charcoal' }))
})

it('recusa do servidor interrompe a coleta em lote', async () => {
  acao.mockRejectedValue(new Error('nao'))
  render(<PremiosDeProgresso />)
  fireEvent.click(screen.getByRole('button', { name: 'Coletar 2 de uma vez' }))
  await waitFor(() => expect((screen.getByRole('button', { name: 'Coletar 2 de uma vez' }) as HTMLButtonElement).disabled).toBe(false))
  expect(acao).toHaveBeenCalledTimes(1)
})
