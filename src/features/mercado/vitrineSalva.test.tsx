// @vitest-environment jsdom
// Vitrine por raridade e escolhas guardadas ate fechar o jogo (23/12/2026).
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RARITY_ORDER } from '@/data/rarity'

const rpc = vi.hoisted(() => ({ vitrineDePokes: vi.fn(async () => ({ grupos: [], total: 0 })), precoDeReferencia: vi.fn(async () => []) }))
vi.mock('@/data/remote/mercadoRpc', async (orig) => ({ ...(await orig<object>()), ...rpc }))

import { MercadoMenu } from './MercadoMenu'
import { useVitrineSalva } from './vitrineSalva'

const abrir = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MercadoMenu /></QueryClientProvider>)

beforeEach(() => { useVitrineSalva.setState(useVitrineSalva.getInitialState(), true); sessionStorage.clear() })
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('vitrine do Mercado', () => {
  it('abre por raridade, e os filtros continuam depois de fechar e reabrir o Mercado', async () => {
    const user = userEvent.setup()
    const tela = abrir()
    await user.click(screen.getByRole('button', { name: /Pokémon/ }))
    await waitFor(() => expect(rpc.vitrineDePokes).toHaveBeenLastCalledWith(expect.objectContaining({ ordem: 'raridade', pagina: 0 })))
    await user.click(await screen.findByRole('button', { name: /Filtros/ }))
    await user.type(screen.getByPlaceholderText('Nome, tipo, habilidade, golpe...'), 'abra')
    await user.click(screen.getByRole('checkbox', { name: 'Shiny' }))
    tela.unmount()
    rpc.vitrineDePokes.mockClear()

    abrir()
    await waitFor(() => expect(rpc.vitrineDePokes).toHaveBeenCalledWith(expect.objectContaining({ especies: expect.arrayContaining(['abra']), shinyOnly: true })))
    expect(JSON.parse(sessionStorage.getItem('mercado-vitrine')!).state).toMatchObject({ busca: 'abra', shinyOnly: true, tipo: 'pokes' })
  })

  it('mudar filtro volta pra primeira pagina, e Limpar filtros desfaz tudo', async () => {
    const user = userEvent.setup()
    useVitrineSalva.setState({ tipo: 'pokes', pagina: 4 })
    abrir()
    await user.click(await screen.findByRole('button', { name: /Filtros/ }))
    await user.click(screen.getByRole('checkbox', { name: 'MYTHIC' }))
    expect(useVitrineSalva.getState()).toMatchObject({ pagina: 0 })
    expect(useVitrineSalva.getState().raridades).not.toContain('mythic')
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(useVitrineSalva.getState().raridades).toContain('mythic')
  })

  it('o SQL conhece as raridades na mesma ordem do jogo', () => {
    const sql = readFileSync('supabase/migrations/20261223150100_mercado_por_raridade_public.sql', 'utf8')
    const lista = /array_position\(array\[([^\]]+)\]/.exec(sql)![1].split(',').map((s) => s.trim().replace(/'/g, ''))
    expect(lista).toEqual([...RARITY_ORDER])
  })
})
