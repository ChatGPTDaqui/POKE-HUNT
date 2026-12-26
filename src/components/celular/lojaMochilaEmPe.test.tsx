// @vitest-environment jsdom
// Loja e Mochila no celular em pé: o que muda em relação à tela larga, e o Voltar.
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { createRng } from '@/core/rng'
import { ITEMS } from '@/data/items'
import { createPokeInstance } from '@/data/pokes'
import { useVoltarFechaPainel } from '@/features/game/hooks/useVoltarFechaPainel'
import { BagMenu } from '@/features/bag/BagMenu'
import { ShopMenu } from '@/features/shop/ShopMenu'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { useUiStore } from '@/stores/uiStore'

vi.mock('@/data/remote/mercadoRpc', async (orig) => ({ ...(await orig<object>()), precoDeReferencia: async () => [] }))
vi.mock('@/features/bag/useMochila', () => ({ useMochila: () => ({ carregada: true, erro: null }) }))
vi.mock('@/data/remote/autoridade', async (orig) => ({
  ...(await orig<object>()),
  pedirAcao: vi.fn(async (_a: unknown, local: () => unknown) => { local(); return true }),
  pedirAcaoComLocal: vi.fn(async (_a: unknown, local: () => unknown) => ({ ok: true, local: local() })),
}))

function tela(w: number, h: number) {
  act(() => useUiStore.setState({ viewportWidth: w, viewportHeight: h, coarsePointer: w < 900 }))
}
function montar(filho: ReactNode) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={cliente}><div id="camada-hud" />{filho}</QueryClientProvider>)
}
const folha = (chave: string) => document.querySelector(`[data-window="${chave}"]`)

beforeEach(() => {
  const poke = { ...createPokeInstance(createRng(7), 'rattata', 12), uid: 'p1' }
  useMochilaStore.setState({ carregada: true })
  useGameStateStore.setState({ items: { poke_ball: 30, potion: 4 }, lockedItems: {}, bagPokes: [poke], team: [], currentMapId: null })
  useUiStore.setState({ currentScreen: null, moreOpen: false, folhaDoMais: null, autoOpen: false, perfilOpen: false, chatEmTela: false, analyzerOpen: false })
  tela(390, 844)
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Loja em pé', () => {
  it('abre comprando, com os alvos da demo, e não mostra a venda junto', () => {
    montar(<ShopMenu />)
    expect(document.querySelector('[data-alvo="produto-poke_ball"]')).toBeTruthy()
    expect(document.querySelector('.grade-da-venda')).toBeNull()
    fireEvent.click(document.querySelector('[data-alvo="produto-potion"]')!)
    expect(folha('compra:potion')).toBeTruthy()
    expect(document.querySelector('[data-alvo="mais-10-potion"]')).toBeTruthy()
  })

  it('trocar para Vender fecha a folha de compra, e vender tudo pede confirmação', () => {
    montar(<ShopMenu />)
    fireEvent.click(document.querySelector('[data-alvo="produto-potion"]')!)
    fireEvent.click(screen.getByRole('button', { name: 'Vender' }))
    expect(folha('compra:potion')).toBeNull()
    const pedir = vi.fn()
    const antes = useConfirmDialogStore.getState().confirm
    act(() => useConfirmDialogStore.setState({ confirm: pedir }))
    fireEvent.click(screen.getByRole('button', { name: 'Vender tudo' }))
    act(() => useConfirmDialogStore.setState({ confirm: antes }))
    expect(pedir).toHaveBeenCalledOnce()
    expect(useGameStateStore.getState().items.poke_ball).toBe(30)
    expect(document.querySelector('.grade-da-venda')).toBeTruthy()
  })

  it('na tela larga as duas colunas continuam juntas', () => {
    tela(1400, 900)
    montar(<ShopMenu />)
    expect(document.querySelector('[data-alvo="produto-poke_ball"]')).toBeTruthy()
    expect(document.querySelector('.grade-da-venda')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Itens' })).toBeTruthy()
  })
})

describe('Mochila em pé', () => {
  it('o primeiro toque no slot já abre a ficha numa folha', () => {
    montar(<BagMenu />)
    // No desenho, e com dedo: era ali que a bolha engolia o toque.
    const desenho = screen.getByRole('radio').querySelector('img')!
    fireEvent.pointerDown(desenho, { pointerType: 'touch' })
    fireEvent.click(desenho)
    expect(folha('mochila:poke')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Itens' }))
    expect(folha('mochila:poke')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS.poke_ball.name} (x30)` }))
    expect(folha('mochila:item')?.textContent).toContain('Captura ×1')
  })

  it('mochila vazia ainda deixa abrir a auto-venda', () => {
    useGameStateStore.setState({ bagPokes: [] })
    montar(<BagMenu />)
    fireEvent.click(screen.getByRole('button', { name: /^Auto-venda/ }))
    expect(folha('mochila:auto-venda')).toBeTruthy()
  })

  it('ficha e auto-venda nunca ficam abertas juntas', () => {
    montar(<BagMenu />)
    fireEvent.click(screen.getByRole('radio'))
    fireEvent.click(screen.getByRole('button', { name: /^Auto-venda/ }))
    expect(folha('mochila:auto-venda')).toBeTruthy()
    expect(folha('mochila:poke')).toBeNull()
    fireEvent.click(screen.getByRole('radio'))
    expect(folha('mochila:auto-venda')).toBeNull()
    expect(folha('mochila:poke')).toBeTruthy()
  })

  it('item que zera e volta não reabre a ficha sozinho', () => {
    montar(<BagMenu />)
    fireEvent.click(screen.getByRole('button', { name: 'Itens' }))
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS.potion.name} (x4)` }))
    expect(folha('mochila:item')).toBeTruthy()
    act(() => useGameStateStore.setState({ items: { poke_ball: 30 } }))
    act(() => useGameStateStore.setState({ items: { poke_ball: 30, potion: 1 } }))
    expect(folha('mochila:item')).toBeNull()
  })

  it('na tela larga a ficha fica ao lado da grade, sem folha', () => {
    tela(1400, 900)
    montar(<BagMenu />)
    fireEvent.click(screen.getByRole('radio'))
    expect(folha('mochila:poke')).toBeNull()
    expect(document.querySelector('.inventory-detail')).toBeTruthy()
  })
})

describe('Voltar do aparelho', () => {
  const popstate = (estado: unknown) => {
    vi.spyOn(history, 'state', 'get').mockReturnValue(estado)
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
  }

  it('fecha só a folha de cima e deixa o menu pronto para o próximo Voltar', () => {
    renderHook(() => useVoltarFechaPainel())
    act(() => useUiStore.getState().openScreen('mochila'))
    montar(<BagMenu />)
    fireEvent.click(screen.getByRole('radio'))
    const empilhar = vi.spyOn(history, 'pushState')
    popstate(null)
    expect(folha('mochila:poke')).toBeNull()
    expect(useUiStore.getState().currentScreen).toBe('mochila')
    expect(empilhar).toHaveBeenCalledOnce()
    popstate(null)
    expect(useUiStore.getState().currentScreen).toBeNull()
  })

  it('trocar de menu no mesmo toque não deixa o próximo Voltar sair do jogo', () => {
    const recuar = vi.spyOn(history, 'back').mockImplementation(() => {})
    renderHook(() => useVoltarFechaPainel())
    act(() => useUiStore.getState().openScreen('loja'))
    act(() => useUiStore.getState().closeScreen())
    expect(recuar).toHaveBeenCalledOnce()
    act(() => useUiStore.getState().openScreen('mochila'))
    const empilhar = vi.spyOn(history, 'pushState')
    // O `back()` atrasado do primeiro menu desfez a entrada do segundo.
    popstate(null)
    expect(empilhar).toHaveBeenCalledOnce()
    expect(useUiStore.getState().currentScreen).toBe('mochila')
  })
})
