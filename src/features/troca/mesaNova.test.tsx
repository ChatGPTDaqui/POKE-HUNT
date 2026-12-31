// @vitest-environment jsdom
//
// O que a troca refeita (31/12/2026) promete: a oferta mostra a raridade, presente
// pede um segundo sim, mudança do outro trava o botão, e POKE devolvido volta a
// aparecer na Mochila sem recarregar o jogo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const base = {
  id: 's1', anfitriaoId: 'eu', convidadoId: 'ele', estado: 'aberta', criadaEm: '2026-12-31T00:00:00Z', expiraEm: '2999-01-01T00:00:00Z',
  encerradaPor: null as string | null, encerradaEm: null, versao: 1, versaoConfirmadaAnfitriao: null as number | null, versaoConfirmadaConvidado: null,
}
const linha = (id: string, donoId: string, speciesId: string, raridade: string) => ({
  id, sessaoId: 's1', donoId, tipo: 'poke', pokeUid: id, itemId: null, quantidade: 1, speciesId, nivel: 15, shiny: false, raridade, ivPercent: 70, poke: null,
})
const meu = linha('p1', 'eu', 'bulbasaur', 'common')
const dele = linha('p2', 'ele', 'charmander', 'legendary')

const h = vi.hoisted(() => ({
  viva: null as unknown, fim: null as unknown, mesa: [] as unknown[], mudou: () => {},
  confirmar: vi.fn(), pushToast: vi.fn(), invalidar: vi.fn(), carregar: vi.fn(), id: 0,
}))
vi.mock('@/data/remote/trocaRpc', () => ({
  minhaTrocaViva: async () => h.viva, lerTroca: async () => h.fim, lerMesa: async () => h.mesa,
  assinarMinhaTroca: (_: string, f: () => void) => { h.mudou = f; return () => {} },
  confirmarTroca: h.confirmar, encerrarTroca: vi.fn(),
}))
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: { nome: 'Amigo' } }), useMutation: () => ({ mutate: () => {}, isPending: false }) }))
vi.mock('@/stores/authStore', () => ({ useAuthStore: (f: (s: unknown) => unknown) => f({ user: { id: 'eu' } }) }))
vi.mock('@/stores/toastStore', () => ({ useToastStore: { getState: () => ({ pushToast: h.pushToast }) } }))
vi.mock('@/stores/mochilaStore', () => ({
  mochilaCarregada: () => true,
  useMochilaStore: { getState: () => ({ carregada: true, invalidar: h.invalidar, carregar: h.carregar }) },
}))
vi.mock('./EscolherNaMochila', () => ({ EscolherNaMochila: () => null }))

import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { TrocaMenu } from './TrocaMenu'

const mudar = () => act(async () => { h.mudou(); await Promise.resolve() })

beforeEach(() => {
  vi.clearAllMocks()
  h.viva = { ...base }
  h.fim = null
  h.mesa = [meu, dele]
  h.confirmar.mockResolvedValue({ ...base, versaoConfirmadaAnfitriao: 1 })
})
afterEach(() => { cleanup(); useConfirmDialogStore.getState().close() })

describe('mesa de troca refeita', () => {
  it('a oferta do outro mostra a raridade do POKE', async () => {
    render(<TrocaMenu />)
    expect((await screen.findByLabelText('Amigo oferece')).textContent).toMatch(/lend|legend/i)
  })

  it('confirmar com os dois lados cheios vai direto', async () => {
    render(<TrocaMenu />)
    fireEvent.click(await screen.findByText('Confirmar minha parte'))
    await waitFor(() => expect(h.confirmar).toHaveBeenCalledTimes(1))
  })

  it('entregar sem receber pede um segundo sim', async () => {
    h.mesa = [meu]
    render(<TrocaMenu />)
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByText('Confirmar minha parte'))
    expect(h.confirmar).not.toHaveBeenCalled()
    const { request } = useConfirmDialogStore.getState()
    expect(request?.title).toBe('Entregar sem receber nada?')
    await act(async () => { request?.onConfirm() })
    expect(h.confirmar).toHaveBeenCalledTimes(1)
  })

  it('o outro mexeu na oferta: avisa e trava o botão', async () => {
    h.viva = { ...base, versaoConfirmadaAnfitriao: 1 }
    render(<TrocaMenu />)
    await screen.findByText('Desfazer minha confirmação')
    h.viva = { ...base, versao: 2, versaoConfirmadaAnfitriao: 1 }
    h.mesa = [meu]
    await mudar()
    const botao = (await screen.findByText(/A oferta mudou, confira/)).closest('button')
    expect(botao?.disabled).toBe(true)
    expect(h.pushToast.mock.calls[0][0]).toMatch(/sua confirmação caiu/)
  })

  it.each(['expirada', 'cancelada'])('mesa %s com POKE meu: a Mochila é relida', async (estado) => {
    render(<TrocaMenu />)
    await screen.findByText('Confirmar minha parte')
    h.viva = null
    h.fim = { ...base, estado, encerradaPor: 'ele' }
    await mudar()
    await waitFor(() => expect(h.carregar).toHaveBeenCalledTimes(1))
    expect(h.pushToast).toHaveBeenCalledTimes(1)
  })
})
