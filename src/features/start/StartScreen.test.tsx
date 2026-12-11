// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { controller } from '@/engine/controller'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAuthStore } from '@/stores/authStore'
import { StartScreen } from './StartScreen'

vi.mock('@/engine/controller', () => ({ controller: {
  definirNomeDoTreinador: vi.fn().mockResolvedValue(true), chooseStarter: vi.fn(),
} }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

it('mantém os três iniciais e só escolhe após confirmação explícita', async () => {
  useGameStateStore.setState({ trainer: { ...useGameStateStore.getState().trainer, name: 'Treinador' } })
  render(<StartScreen />)
  fireEvent.change(screen.getByPlaceholderText('Nome do treinador'), { target: { value: 'Treinador_Teste' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar e escolher meu POKE' }))
  // O nome recém-digitado aparece na saudação, e não o padrão antigo da store.
  expect(await screen.findByText(/Tudo certo, Treinador_Teste\./)).toBeTruthy()
  const escolhas = await screen.findAllByRole('button', { name: 'Escolher' })
  expect(escolhas).toHaveLength(3)
  for (const nome of ['Charmander', 'Squirtle', 'Bulbasaur']) expect(screen.getByRole('img', { name: nome })).toBeTruthy()
  expect(controller.chooseStarter).not.toHaveBeenCalled()
  fireEvent.click(escolhas[1])
  expect(controller.chooseStarter).toHaveBeenCalledWith('squirtle', { x: 0, y: 0 })
})

it('nome válido vindo do cadastro pula a pergunta repetida e mostra o tipo em português', () => {
  useAuthStore.setState({ user: { created_at: new Date().toISOString() } as never })
  useGameStateStore.setState({ trainer: { ...useGameStateStore.getState().trainer, name: 'Ash_Ketchum' } })
  render(<StartScreen />)
  expect(screen.queryByPlaceholderText('Nome do treinador')).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Escolher' })).toHaveLength(3)
  expect(screen.getByText(/Tipo Fogo\./)).toBeTruthy()
  expect(controller.definirNomeDoTreinador).not.toHaveBeenCalled()
})

it('nome com sufixo de colisão volta a pedir o nome', () => {
  useGameStateStore.setState({ trainer: { ...useGameStateStore.getState().trainer, name: 'Ash#ab12' } })
  render(<StartScreen />)
  expect(screen.getByPlaceholderText('Nome do treinador')).toBeTruthy()
})

it('conta antiga (reset do servidor) escolhe o nome de novo, já preenchido', () => {
  useAuthStore.setState({ user: { created_at: '2026-01-01T00:00:00Z' } as never })
  useGameStateStore.setState({ trainer: { ...useGameStateStore.getState().trainer, name: 'Ash_Ketchum' } })
  render(<StartScreen />)
  expect((screen.getByPlaceholderText('Nome do treinador') as HTMLInputElement).value).toBe('Ash_Ketchum')
})
