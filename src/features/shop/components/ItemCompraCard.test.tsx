// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getItem, SHOP_STOCK, type GeneratedItem } from '@/data/items'
import { useUiStore } from '@/stores/uiStore'
import { beneficioCurto, valorDaMochila, vitrine } from '../vitrine'
import { FichaCompra, ItemCompraCard } from './ItemCompraCard'

afterEach(cleanup)

const item = (id: string) => getItem(id) as GeneratedItem

describe('vitrine da Loja', () => {
  it('todo item à venda está numa prateleira, uma vez só', () => {
    const ids = vitrine().flatMap((g) => g.itens.map((i) => i.item.id))
    expect(ids.sort()).toEqual(SHOP_STOCK.map((s) => s.itemId).sort())
  })

  it('prateleira vai do mais fraco ao mais forte, com a barra subindo junto', () => {
    const captura = vitrine().find((g) => g.prateleira.id === 'captura')!.itens
    expect(captura.map((i) => i.item.id)).toEqual(['poke_ball', 'great_ball', 'ultra_ball', 'premier_ball'])
    expect(captura.at(-1)!.forcaRelativa).toBe(1)
    const cura = vitrine().find((g) => g.prateleira.id === 'cura')!.itens
    expect(cura.at(-1)!.item.id).toBe('max_potion')
    expect(cura.at(-2)!.forcaRelativa).toBeLessThan(1)
  })

  it('benefício em uma frase, em português', () => {
    expect(beneficioCurto(item('great_ball'))).toBe('Captura ×1,5')
    expect(beneficioCurto(item('max_potion'))).toBe('Cura todo o HP')
    expect(beneficioCurto(item('revive'))).toBe('Volta com 50% do HP')
    expect(beneficioCurto(item('antidote'))).toBe('Cura veneno')
    expect(beneficioCurto(item('full_heal'))).toBe('Cura todos os status')
  })

  it('valor da mochila poupa os trancados', () => {
    expect(valorDaMochila({ a: 2, b: 3, c: 0 }, { b: true }, () => 10)).toBe(20)
  })
})

describe('produto e ficha', () => {
  it('no celular o produto abre a ficha sem comprar', () => {
    useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true })
    const onAbrir = vi.fn()
    render(<ItemCompraCard item={item('poke_ball')} owned={12345} gold={99999} beneficio="Captura ×1"
      forcaRelativa={0.3} onAbrir={onAbrir} />)
    expect(screen.getByText('Na mochila:')).toBeTruthy()
    expect(screen.getByText(/×12.345/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Comprar Poké Ball' }))
    expect(onAbrir).toHaveBeenCalledTimes(1)
  })

  it('a ficha diz o que o item faz e quantos o ouro paga', () => {
    useUiStore.setState({ viewportWidth: 1400, viewportHeight: 900, coarsePointer: false })
    const it = item('great_ball')
    const onComprar = vi.fn()
    render(<FichaCompra item={it} owned={4} gold={it.buyPrice * 7 + 1} qty={2} ocupado={false} isPending={false}
      onQtyChange={vi.fn()} onExecutarAtalho={vi.fn()} onComprar={onComprar} />)
    expect(screen.getByText('Captura ×1,5')).toBeTruthy()
    expect(screen.getByText(/Multiplica a chance de captura por 1,5x/)).toBeTruthy()
    expect(screen.getByText('Seu ouro paga').nextElementSibling!.textContent).toBe('7')
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`Comprar 2 · ${(it.buyPrice * 2).toLocaleString('pt-BR')}`) }))
    expect(onComprar).toHaveBeenCalledTimes(1)
  })
})
