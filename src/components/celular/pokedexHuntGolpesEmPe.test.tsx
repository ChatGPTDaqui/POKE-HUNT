// @vitest-environment jsdom
// Pokédex, Hunt e escolha de golpes no celular em pé: o que muda em relação à tela larga.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { createRng } from '@/core/rng'
import { estagioId } from '@/data/estagios'
import { MAPS } from '@/data/maps'
import { createPokeInstance, SPECIES, type PokeInstance } from '@/data/pokes'
import { progressoPorBiomaDefault } from '@/data/progressoDeBioma'
import { MovesetTable } from '@/components/shared/PokeStatDetail'
import { focusHunt, HuntMenu } from '@/features/hunt/HuntMenu'
import { PokedexMenu } from '@/features/pokedex/PokedexMenu'
import { fecharCamadaDoTopo } from '@/hooks/useFecharComEsc'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { TelaMovel } from './TelaMovel'

const setActiveAbilities = vi.hoisted(() => vi.fn())
vi.mock('@/engine/controller', () => ({ controller: { setActiveAbilities } }))

const fechar = vi.fn()
const montar = (filho: ReactNode) => render(<><div id="camada-hud" />
  <TelaMovel winKey="panel" zIndex={31} onClose={fechar} title="Tela">{filho}</TelaMovel></>)
const folha = (chave: string) => document.querySelector<HTMLElement>(`[data-window="${chave}"]`)
const seta = () => fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

let poke: PokeInstance
beforeEach(() => {
  fechar.mockClear(); setActiveAbilities.mockClear()
  poke = { ...createPokeInstance(createRng(3), 'charmander', 30), uid: 'p1', activeAbilities: ['ember', 'scratch'] }
  useGameStateStore.getState().resetToDefaults()
  useGameStateStore.setState({ team: [poke], activeIndex: 0, bagPokes: [], currentMapId: null, biomaProgress: { ...progressoPorBiomaDefault(), marinho: 3 } })
  useWorldStore.setState({ mapDef: null })
  useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true, huntVista: 'lista', huntContinent: 'biomas', huntSearchTerm: '', huntType: 'all', huntEstagioPedido: null })
})
afterEach(cleanup)

describe('Pokédex em pé', () => {
  it('só abre a ficha no toque, e a seta do topo fecha a ficha antes da tela', () => {
    montar(<PokedexMenu />)
    expect(folha('ficha-dex')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar Bulbasaur' }))
    expect(within(folha('ficha-dex')!).getByText('Onde encontrar')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Próximo →' }))
    expect(within(folha('ficha-dex')!).getAllByText(/Ivysaur/).length).toBeGreaterThan(0)
    seta()
    expect(folha('ficha-dex')).toBeNull()
    expect(fechar).not.toHaveBeenCalled()
    seta()
    expect(fechar).toHaveBeenCalledOnce()
  })

  it('a hunt atual entra na mesma fileira da região, só quando há hunt', () => {
    const { unmount } = montar(<PokedexMenu />)
    expect(screen.queryByRole('button', { name: /Hunt Atual/ })).toBeNull()
    unmount()
    const mapa = MAPS[estagioId('marinho', 1)]
    useWorldStore.setState({ mapDef: { ...mapa, collisionGrid: mapa.collisionGrid ?? null } })
    montar(<PokedexMenu />)
    fireEvent.click(screen.getByRole('button', { name: /Hunt Atual/ }))
    expect(screen.queryByRole('button', { name: 'Selecionar Bulbasaur' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Kanto' }))
    expect(screen.getByRole('button', { name: 'Selecionar Bulbasaur' })).toBeTruthy()
  })
})

describe('Hunt em pé', () => {
  it('Entrar fica na barra fixa, fora do que rola, e o Voltar sobe um nível', () => {
    montar(<HuntMenu />)
    fireEvent.click(screen.getByText('Marinho'))
    const entrar = screen.getByRole('button', { name: 'Entrar' })
    expect(entrar.closest('.trilha-barra')).toBeTruthy()
    expect(entrar.closest('.trilha-rolagem')).toBeNull()
    expect(screen.getByText('Avançar de estágio ao concluir').closest('[data-testid="mapa-da-trilha"]')).toBeNull()
    act(() => { fecharCamadaDoTopo() })
    expect(screen.getByText('Mata')).toBeTruthy()
    expect(fechar).not.toHaveBeenCalled()
  })

  it('quem vem da Pokédex cai no estágio pedido, com a busca limpa', () => {
    useUiStore.setState({ huntVista: 'mapa', huntSearchTerm: 'gengar' })
    focusHunt(MAPS[estagioId('marinho', 2)])
    montar(<HuntMenu />)
    expect(screen.getByText('Estágio 2')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Estágio 2' }).getAttribute('aria-pressed')).toBe('true')
    expect(useUiStore.getState()).toMatchObject({ huntSearchTerm: '', huntEstagioPedido: null })
    seta()
    expect(document.querySelector('[data-bioma="marinho"]'), 'o Voltar tem que cair no mapa').toBeTruthy()
  })

  it('o ponto do mapa abre em folha, e trocar de aba a fecha', () => {
    useUiStore.setState({ huntVista: 'mapa' })
    montar(<HuntMenu />)
    fireEvent.click(document.querySelector('[data-ponto="rota46"]') ?? document.querySelector('[data-ponto]')!)
    expect(folha('ponto-do-mapa')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Modo Pesadelo' }))
    expect(folha('ponto-do-mapa')).toBeNull()
  })
})

describe('Golpes em pé', () => {
  const tabela = () => montar(<MovesetTable poke={poke} species={SPECIES.charmander} />)
  const linha = (nome: string) => screen.getAllByRole('button').find((b) => b.className === 'linha-golpe-corpo' && b.textContent!.includes(nome))!

  it('a linha inteira põe e tira da fila, e a vaga de cima também tira', () => {
    tabela()
    fireEvent.click(linha('Growl'))
    expect(setActiveAbilities).toHaveBeenLastCalledWith('p1', ['ember', 'scratch', 'growl'])
    fireEvent.click(linha('Ember'))
    expect(setActiveAbilities).toHaveBeenLastCalledWith('p1', ['scratch'])
    fireEvent.click(screen.getByRole('button', { name: 'Tirar Scratch da fila' }))
    expect(setActiveAbilities).toHaveBeenLastCalledWith('p1', ['ember'])
  })

  it('o botão de informação abre a ficha sem mexer na fila', () => {
    tabela()
    fireEvent.click(screen.getByRole('button', { name: 'Ember: ver o que faz' }))
    expect(document.querySelector('.linha-golpe-ficha')).toBeTruthy()
    expect(setActiveAbilities).not.toHaveBeenCalled()
  })

  it('dentro da hunt a linha só abre a ficha, e a tela diz o motivo', () => {
    useGameStateStore.setState({ currentMapId: estagioId('marinho', 1) })
    tabela()
    expect(screen.getByText('Saia da hunt para trocar de golpe.')).toBeTruthy()
    fireEvent.click(linha('Ember'))
    expect(document.querySelector('.linha-golpe-ficha')).toBeTruthy()
    expect(setActiveAbilities).not.toHaveBeenCalled()
  })

  it('golpe que ainda não aprendeu fica em outra lista e não entra na fila', () => {
    tabela()
    expect(screen.getByText('Aprende depois')).toBeTruthy()
    fireEvent.click(linha('Flamethrower'))
    expect(setActiveAbilities).not.toHaveBeenCalled()
  })
})
