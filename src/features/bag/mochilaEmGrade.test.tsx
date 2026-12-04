// @vitest-environment jsdom
//
// PH-118 — a Mochila passou de lista de linhas pra grade quadriculada.
//
// O QUE ESTE TESTE TRANCA
//
// A linha antiga carregava TUDO de uma vez: icone, nome, quantidade, descricao,
// cadeado e "Usar". A grade nao tem onde por texto — o slot e um quadrado com
// sprite — entao nome, descricao e acoes passaram pra uma ficha que aparece
// DEPOIS de escolher.
//
// Essa e a troca que pode perder funcionalidade em silencio: a tela continua
// bonita e o inventario continua certo, e o que falta e um botao que ninguem
// procura. Os casos abaixo afirmam que a ficha existe, que ela e do item
// escolhido, e que trancado da as caras SEM precisar selecionar (numa lista o
// cadeado tinha coluna propria; numa grade, se ele nao estiver no slot, o
// jogador descobre a trava so ao tentar vender).
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, act, within } from '@testing-library/react'

import { useGameStateStore } from '@/stores/gameStateStore'
import { ITEMS } from '@/data/items'
import { LOTE_INCREMENTAL } from '@/components/game/Paginacao'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ItensTab } from './BagMenu'

// A ficha do item mostra o preco medio do Mercado (27/10/2026), que e uma
// query: o teste precisa do provider e de uma RPC que nao vai a rede.
vi.mock('@/data/remote/mercadoRpc', async (orig) => ({ ...(await orig<object>()), precoDeReferencia: async () => [] }))
function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={cliente}><ItensTab /></QueryClientProvider>)
}

// A ficha tem cadeado e "Usar", e os dois falam com o servidor. O que este
// teste mede e a TELA, entao as duas pontas viram espiao.
vi.mock('@/data/remote/autoridade', () => ({
  pedirAcao: vi.fn(async (_acao: unknown, local: () => void) => { local(); return { ok: true } }),
  pedirAcaoComLocal: vi.fn(),
}))
vi.mock('@/engine/controller', () => ({ controller: { useItem: vi.fn() } }))

const BALL = 'poke_ball'
const POCAO = Object.keys(ITEMS).find((id) => ITEMS[id].kind === 'potion')!

beforeEach(() => {
  useGameStateStore.setState({
    items: { [BALL]: 30, [POCAO]: 4 },
    lockedItems: { [POCAO]: true },
    team: [],
  })
})
afterEach(cleanup)

describe('Mochila em grade (PH-118)', () => {
  it('filtra categorias reais e não mantém ficha de um item fora do filtro', () => {
    renderizar()
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` }))
    const gavetas = screen.getByRole('radiogroup', { name: 'Categoria dos itens' })
    // Só aparecem gavetas com alguma coisa: Captura e Cura, sem Status nem TMs.
    expect(within(gavetas).queryByRole('radio', { name: /^TMs/ })).toBeNull()
    fireEvent.click(within(gavetas).getByRole('radio', { name: /^Cura/ }))
    expect(screen.queryByRole('radio', { name: `${ITEMS[BALL].name} (x30)` })).toBeNull()
    expect(screen.queryByText(ITEMS[BALL].description)).toBeNull()
    expect(screen.getByRole('radio', { name: `${ITEMS[POCAO].name} (x4) — trancado` })).toBeTruthy()
    fireEvent.click(within(gavetas).getByRole('radio', { name: /^Todos/ }))
    expect(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` })).toBeTruthy()
  })
  it('a ficha diz o efeito real e quanto o item vale na Loja', () => {
    renderizar()
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` }))
    expect(screen.getByText('Captura ×1')).toBeTruthy()
    expect(screen.getByText(/Multiplica a chance de captura/)).toBeTruthy()
    expect(screen.getByText(/de ouro na Loja/).textContent).toContain(String(ITEMS[BALL].sellPrice * 30))
    expect(screen.getByRole('button', { name: 'Comprar mais' })).toBeTruthy()
  })

  it('cada item e um slot com nome acessivel e contador', () => {
    renderizar()
    expect(screen.getByRole('radiogroup', { name: 'Itens da mochila' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` })).toBeTruthy()
    expect(screen.getByText('30')).toBeTruthy()
  })

  it('item trancado se anuncia no proprio slot', () => {
    // Pelo ROTULO: e ele que o leitor de tela le, e a marca visual (cadeado no
    // canto) nao existe pra quem nao ve a tela.
    renderizar()
    expect(screen.getByRole('radio', { name: `${ITEMS[POCAO].name} (x4) — trancado` })).toBeTruthy()
  })

  it('sem escolher nada, nao ha ficha — e escolher abre a do item certo', () => {
    renderizar()
    // Antes de escolher: nenhuma descricao na tela. Se a ficha aparecesse
    // sozinha com o primeiro item, o jogador acharia que escolheu algo.
    expect(screen.queryByText(ITEMS[BALL].description)).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` }))
    expect(screen.getByText(ITEMS[BALL].description)).toBeTruthy()
    // A descricao do OUTRO item nao entra junto — a ficha e de um item so.
    expect(screen.queryByText(ITEMS[POCAO].description)).toBeNull()
  })

  it('a ficha traz o cadeado, que era a acao da linha', () => {
    renderizar()
    // Nenhum cadeado antes de escolher: ele mora na ficha.
    expect(screen.queryByRole('button', { name: 'Trancar' })).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` }))
    const trancar = screen.getByRole('button', { name: 'Trancar' })
    fireEvent.click(trancar)
    expect(useGameStateStore.getState().lockedItems[BALL]).toBe(true)
  })

  it('escolher o item trancado mostra a ficha com o botao de DESTRANCAR', () => {
    renderizar()
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[POCAO].name} (x4) — trancado` }))
    expect(screen.getByRole('button', { name: 'Destrancar' })).toBeTruthy()
  })

  it('item que zera fecha a ficha em vez de mostrar um item que nao existe', () => {
    // A ficha e derivada da lista de ids, e nao guardada em estado proprio.
    // Guardar o objeto do item deixaria uma ficha de "x0" na tela depois de usar
    // a ultima pocao — e o botao "Usar" continuaria ali.
    renderizar()
    fireEvent.click(screen.getByRole('radio', { name: `${ITEMS[BALL].name} (x30)` }))
    expect(screen.getByText(ITEMS[BALL].description)).toBeTruthy()

    // `act`: o store e externo ao React, entao sem isto o React 19 nao libera o
    // re-render antes das assercoes e o teste mediria o DOM velho.
    act(() => { useGameStateStore.setState({ items: { [POCAO]: 4 } }) })
    expect(screen.queryByText(ITEMS[BALL].description)).toBeNull()
    expect(screen.queryByRole('radio', { name: `${ITEMS[BALL].name} (x30)` })).toBeNull()
  })

  it('rolagem incremental (PH-558): comeca com um lote e revela mais ao chegar perto do fim', () => {
    // O catalogo real de itens (Stones + TM + genericos) ja passa do lote —
    // nao precisa forjar dado.
    const todosOsIds = Object.keys(ITEMS)
    expect(todosOsIds.length).toBeGreaterThan(LOTE_INCREMENTAL)
    useGameStateStore.setState({ items: Object.fromEntries(todosOsIds.map((id) => [id, 1])), lockedItems: {} })

    // jsdom nao calcula layout de verdade: ver a nota igual em tmsTab.test.tsx.
    const scrollHeightSpy = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000)
    const clientHeightSpy = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200)
    try {
      renderizar()
      // Só os slots da grade: os chips de gaveta também são `radio`.
      const grade = screen.getByRole('radiogroup', { name: 'Itens da mochila' })
      expect(within(grade).getAllByRole('radio')).toHaveLength(LOTE_INCREMENTAL)

      Object.defineProperty(grade, 'scrollTop', { configurable: true, value: 950 })
      fireEvent.scroll(grade)

      expect(within(grade).getAllByRole('radio')).toHaveLength(Math.min(LOTE_INCREMENTAL * 2, todosOsIds.length))
    } finally {
      scrollHeightSpy.mockRestore()
      clientHeightSpy.mockRestore()
    }
  })
})
