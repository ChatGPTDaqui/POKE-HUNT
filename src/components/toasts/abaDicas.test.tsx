// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AbaDicas } from './AbaDicas'
import { useDicasStore } from '@/stores/dicasStore'
import { useChatStore } from '@/stores/chatStore'
import { useUiStore } from '@/stores/uiStore'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  useDicasStore.setState({ itens: [], novas: false })
})
afterEach(cleanup)

describe('aba Dicas', () => {
  it('acumula dicas sem repetir e marca como novas até ser aberta', () => {
    for (let i = 0; i < 100; i++) useDicasStore.getState().proxima()
    const { itens, novas } = useDicasStore.getState()
    expect(new Set(itens.map((i) => i.id)).size).toBe(itens.length)
    expect(itens.every((i) => i.tipo === 'dica' && (i.dica.tipo === 'dica' || i.dica.tipo === 'curiosidade'))).toBe(true)
    expect(novas).toBe(true)
    render(<AbaDicas />)
    expect(useDicasStore.getState().novas).toBe(false)
  })
  it('mostra o histórico de chegadas e shinies sem repetir o que veio ao vivo', () => {
    useDicasStore.getState().capturouShiny('Bia', 'pikachu')
    useDicasStore.getState().carregarMural([
      { tipo: 'chegada', nome: 'Ana' },
      { tipo: 'shiny', nome: 'Bia', especie: 'pikachu' },
    ])
    expect(useDicasStore.getState().itens.map((i) => i.tipo)).toEqual(['shiny', 'chegada'])
    render(<AbaDicas />)
    expect(screen.getByText('capturou um shiny:')).toBeTruthy()
    expect(screen.getByText('acabou de chegar')).toBeTruthy()
  })
  it('boas-vindas preenche o Mundo sem enviar', () => {
    useDicasStore.getState().chegou('Ana')
    useDicasStore.getState().chegou('Ana')
    expect(useDicasStore.getState().itens).toHaveLength(1)
    render(<AbaDicas />)
    fireEvent.click(screen.getByRole('button', { name: 'Dar boas-vindas' }))
    expect(useChatStore.getState().rascunho).toBe('👋 Ana ')
    expect(useUiStore.getState().chatTab).toBe('mundo')
  })
})
