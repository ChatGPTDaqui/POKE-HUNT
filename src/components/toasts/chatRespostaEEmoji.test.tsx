// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AbaMundo } from './ChatLog'
import { useChatStore } from '@/stores/chatStore'

const enviarChat = vi.fn(async () => {})
vi.mock('@/data/remote/chatRealtime', () => ({
  enviarChat: (...a: unknown[]) => enviarChat(...(a as [])),
  lerChat: async () => ({ mensagens: [] }), assinarChatAoVivo: () => () => {}, mensagemAindaVisivel: () => true,
}))
vi.mock('@/features/social/usePedirAmizade', () => ({ usePedirAmizade: () => ({ pedir() {}, enviando: false, souEu: () => false }) }))
vi.mock('@/components/shared/AvatarDoTreinador', () => ({ AvatarDoTreinador: () => null }))

const msg = (id: string, nome: string, body: string, anexos: never[] | object[] = []) =>
  ({ id, user_id: id, trainer_name: nome, body, anexos: anexos as never, created_at: new Date().toISOString() })

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  enviarChat.mockClear()
  useChatStore.setState({ iniciarAoVivo: () => () => {}, rascunho: '', anexos: [], resposta: null, mensagens: [msg('a', 'Ana', 'onde pega eevee?')] })
})
afterEach(cleanup)

describe('chat: resposta e emoji', () => {
  it('responder manda a citação junto e limpa depois', async () => {
    render(<AbaMundo />)
    fireEvent.click(screen.getByRole('button', { name: 'Responder Ana' }))
    useChatStore.getState().setRascunho('na sala especial')
    await useChatStore.getState().enviar()
    expect(enviarChat).toHaveBeenCalledWith('na sala especial', [{ kind: 'resposta', id: 'a', nome: 'Ana', texto: 'onde pega eevee?' }], 'mundo')
    expect(useChatStore.getState().resposta).toBeNull()
  })
  it('a citação mostra a original, não a cópia que veio na resposta', () => {
    useChatStore.setState({ mensagens: [msg('a', 'Ana', 'onde pega eevee?'),
      msg('b', 'Bia', 'sei lá', [{ kind: 'resposta', id: 'a', nome: 'Ana', texto: 'texto trocado' }])] })
    render(<AbaMundo />)
    expect(screen.queryByText('texto trocado', { exact: false })).toBeNull()
    expect(screen.getAllByText('onde pega eevee?', { exact: false })).toHaveLength(2)
  })
  it('emoji entra no rascunho e respeita o limite', () => {
    render(<AbaMundo />)
    fireEvent.click(screen.getByRole('button', { name: 'Emojis' }))
    fireEvent.click(screen.getByRole('button', { name: '🔥' }))
    expect(useChatStore.getState().rascunho).toBe('🔥')
    useChatStore.getState().setRascunho('x'.repeat(239))
    useChatStore.getState().inserirEmoji('🔥')
    expect(useChatStore.getState().rascunho).toHaveLength(239)
  })
})
