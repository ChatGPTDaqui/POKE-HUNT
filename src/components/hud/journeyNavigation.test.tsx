// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { ActionDock, SheetMais, destinosDaGrade } from './ActionDock'
import { ColunaDeAtalhos, TELAS_NA_COLUNA } from './ColunaDeAtalhos'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { useDiarioStore } from '@/stores/diarioStore'
import { MAPS } from '@/data/maps'
import { readFileSync } from 'node:fs'

const journeyCss = readFileSync('src/components/game/journey.css', 'utf8')

const pendencias = vi.hoisted(() => ({ total: 0, descricao: null as string | null }))

vi.mock('@/hooks/usePendencias', () => ({
  usePendenciasDoMercado: () => 0, usePendenciasDoSocial: () => ({ total: pendencias.total }), fraseDasPendencias: () => pendencias.descricao,
}))
vi.mock('@/components/auto/estoqueBaixo', () => ({ useEstoqueBaixoNoAuto: () => false, LIMIAR_ESTOQUE_BAIXO: 10 }))
vi.mock('@/components/hud/AbilityHud', () => ({ AbilityHud: () => <span>Controles de golpes</span> }))
vi.mock('@/components/hud/StatusEffectsBar', () => ({ StatusEffectsBar: () => null }))
vi.mock('@/features/primeirosPassos/useDestaqueDoPasso', () => ({ useDestaqueDoPasso: () => ({ classe: '', aoTocar() {} }) }))
vi.mock('@/features/primeirosPassos/useDesbloqueio', () => ({ useTrancas: () => () => null, avisarTrancado: vi.fn() }))
beforeEach(() => {
  pendencias.total = 0
  pendencias.descricao = null
  useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true, currentScreen: null, moreOpen: false, viagemAoHospital: null })
  useWorldStore.setState({ mapDef: null })
  useDiarioStore.setState({ painelAberto: false })
})
afterEach(cleanup)
describe('navegação Jornada', () => {
  it('não reintroduz fileiras mobile ou expansão do primeiro destino', () => {
    const regra = journeyCss.match(/\.journey-navigation-left, \.journey-navigation-right \{([^}]+)\}/)?.[1]
    expect(regra).toContain('repeat(4, minmax(max(44px, 2em), 1fr))')
    expect(regra).toContain('overflow-x: auto')
    expect(journeyCss).not.toContain('.journey-navigation-left > :first-child')
    expect(journeyCss).not.toContain('repeat(2, minmax(44px, 1fr))')
    expect(journeyCss).toContain('minmax(0, 1fr) max(52px, 3.6em) minmax(0, 1fr)')
  })
  it('mantém o aviso de mensagens apenas no Social, fora de Mais', () => {
    useUiStore.setState({ viewportWidth: 1366, viewportHeight: 844, coarsePointer: false })
    pendencias.total = 2
    pendencias.descricao = '1 mensagem por ler e 1 item por coletar'
    render(<ActionDock />)
    const social = screen.getByRole('button', { name: 'Social' })
    expect(within(social).getByLabelText('Social: 1 mensagem por ler e 1 item por coletar')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mais' }).textContent).not.toContain('2')
  })
  // Celular (12/12/2026): Pokédex, Social e Mercado descem para o Mais e a barra
  // deixa de rolar de lado.
  it.each([320, 390, 600])('no celular a barra tem seis destinos, sem rolar, em %ipx', width => {
    useUiStore.setState({ viewportWidth: width, viewportHeight: 844 })
    render(<ActionDock />)
    const nomes = within(screen.getByRole('navigation')).getAllByRole('button').map(b => b.getAttribute('aria-label'))
    expect(nomes).toEqual(['Equipe', 'Mochila', 'Hunt', 'Loja', 'Hospital', 'Mais'])
  })
  it.each([844, 1366])('mantém nove destinos na mesma ordem e Hunt no quinto slot em %ipx', width => {
    useUiStore.setState({ viewportWidth: width, viewportHeight: width === 844 ? 390 : 844 })
    render(<ActionDock />)
    const nomes = within(screen.getByRole('navigation')).getAllByRole('button').map(b => b.getAttribute('aria-label'))
    expect(nomes).toEqual(['Equipe', 'Mochila', 'Pokédex', 'Social', 'Hunt', 'Loja', 'Hospital', 'Mercado', 'Mais'])
    expect(screen.getByRole('navigation').querySelectorAll('.equipment-art')).toHaveLength(9)
    for (const side of ['left', 'right']) {
      expect(screen.getByRole('navigation').querySelector(`.journey-navigation-${side}`)?.children).toHaveLength(4)
    }
    expect(within(screen.getByRole('navigation')).getByText('Hospital')).toBeTruthy()
  })
  it('abre Social diretamente pela barra', () => {
    useUiStore.setState({ viewportWidth: 1366, coarsePointer: false })
    render(<ActionDock />)
    fireEvent.click(screen.getByRole('button', { name: 'Social' }))
    expect(useUiStore.getState().currentScreen).toBe('social')
  })
  it('troca menus em um toque e esconde só os controles visuais de combate', () => {
    render(<ActionDock />)
    expect(screen.getByText('Controles de golpes')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mochila' }))
    expect(useUiStore.getState().currentScreen).toBe('mochila')
    expect(screen.queryByText('Controles de golpes')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Equipe' }))
    expect(useUiStore.getState().currentScreen).toBe('equipe')
  })
  it('no Hospital com outra tela aberta, só a tela aberta fica acesa', () => {
    useUiStore.setState({ currentScreen: 'mercado', viewportWidth: 1366, coarsePointer: false })
    render(<ActionDock />)
    const hospital = screen.getByRole('button', { name: 'Hospital' })
    expect(hospital.getAttribute('aria-pressed')).toBe('false')
    expect(hospital.getAttribute('aria-current')).toBe('location')
    expect(screen.getByRole('button', { name: 'Mercado' }).getAttribute('aria-pressed')).toBe('true')
  })
  it('preserva marcar e cancelar viagem ao Hospital', () => {
    const map = Object.values(MAPS)[0]
    useWorldStore.setState({ mapDef: { ...map, collisionGrid: map.collisionGrid ?? null } })
    render(<ActionDock />)
    fireEvent.click(screen.getByRole('button', { name: 'Hospital' }))
    expect(useUiStore.getState().viagemAoHospital).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hospital' }))
    expect(useUiStore.getState().viagemAoHospital).toBeNull()
  })
  it('recolhe controles sob o Diário e volta à navegação em um toque', () => {
    useDiarioStore.setState({ painelAberto: true })
    render(<ActionDock />)
    expect(screen.queryByText('Controles de golpes')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mochila' }))
    expect(useDiarioStore.getState().painelAberto).toBe(false)
    expect(useUiStore.getState().currentScreen).toBe('mochila')
  })
  it('coloca Missões antes dos atalhos, com nomes acessíveis e sem textos visíveis', () => {
    render(<ColunaDeAtalhos />)
    expect(TELAS_NA_COLUNA.map(d => d.screen)).toEqual(['calc', 'pvp', 'tasks', 'especialidades'])
    const coluna = document.querySelector<HTMLElement>('[data-journey-shortcuts]')!
    expect(within(coluna).getAllByRole('button').map(b => b.getAttribute('aria-label')))
      .toEqual(['Missões', 'Calculadora', 'PvP', 'Contratos', 'Especialidades', 'Bônus de atributos'])
    expect(within(coluna).queryByRole('button', { name: /Perfil do treinador/ })).toBeNull()
    expect(coluna.textContent).not.toContain('Missões')
    fireEvent.click(screen.getByRole('button', { name: 'Missões' }))
    expect(useUiStore.getState().currentScreen).toBe('missoes')
  })
  it('agrupa o guia sem perder destinos ou repetir os atalhos fixos', () => {
    useUiStore.setState({ moreOpen: true, viewportWidth: 1366, coarsePointer: false })
    render(<div id="camada-hud"><SheetMais /></div>)
    const social = screen.getByRole('region', { name: 'Encontrar outros treinadores' })
    expect(within(social).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Troca', 'Ranking'])
    const tools = screen.getByRole('region', { name: 'Consultar e ajustar' })
    expect(within(tools).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Wiki', 'Tutoriais', 'Patch notes', 'Ajustes'])
    // Destino novo na grade sem grupo aqui some do celular (Ginasios, 23/10/2026).
    const noGuia = [...social.querySelectorAll('button'), ...tools.querySelectorAll('button')].map(b => b.getAttribute('aria-label'))
    expect(noGuia.sort()).toEqual(destinosDaGrade().map(d => d.label).sort())
    cleanup()
    useUiStore.setState({ viewportWidth: 390, coarsePointer: true })
    render(<div id="camada-hud"><SheetMais /></div>)
    const colecao = screen.getByRole('region', { name: 'Coleção e comércio' })
    expect(within(colecao).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Pokédex', 'Mercado'])
    expect(within(screen.getByRole('region', { name: 'Encontrar outros treinadores' })).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Social', 'Troca', 'Ranking'])
    cleanup()
    useUiStore.setState({ viewportWidth: 1366, coarsePointer: false })
    render(<div id="camada-hud"><SheetMais /></div>)
    const tools2 = screen.getByRole('region', { name: 'Consultar e ajustar' })
    fireEvent.click(within(tools2).getByRole('button', { name: 'Wiki' }))
    expect(useUiStore.getState().currentScreen).toBe('wiki')
    expect(useUiStore.getState().moreOpen).toBe(false)
  })
})
