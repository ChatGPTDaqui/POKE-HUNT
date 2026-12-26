// @vitest-environment jsdom
// Equipe, ficha do POKE e Missões no celular em pé: o que muda em relação à tela larga.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, type PokeInstance } from '@/data/pokes'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { StatDetail } from '@/components/shared/PokeStatDetail'
import { TeamMenu } from '@/features/team/TeamMenu'
import { useConvidarTroca } from '@/features/troca/useConvidarTroca'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'

const controle = vi.hoisted(() => ({ setActiveTeamIndex: vi.fn(async () => undefined), removeFromTeam: vi.fn(async () => undefined), evolvePoke: vi.fn(async () => undefined) }))
vi.mock('@/engine/controller', () => ({ controller: controle }))

vi.mock('@/data/remote/trocaRpc', () => ({ abrirTroca: vi.fn(async () => undefined) }))

const novo = (especie: string, nivel: number, uid: string, semente: number): PokeInstance => ({ ...createPokeInstance(createRng(semente), especie, nivel), uid })
const emPe = () => useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true })
const linha = (nome: string) => screen.getByRole('button', { name: `Selecionar ${nome}` })

beforeEach(() => {
  vi.clearAllMocks()
  useGameStateStore.getState().resetToDefaults()
  useGameStateStore.setState({ team: [novo('charmander', 30, 'a', 1), novo('squirtle', 12, 'b', 2)], activeIndex: 0, bagPokes: [] })
  useWorldStore.setState({ mapDef: null })
  usePokeProfileStore.setState(usePokeProfileStore.getInitialState(), true)
  emPe()
})
afterEach(cleanup)

describe('Equipe em pé', () => {
  it('o primeiro toque escolhe e o segundo abre a ficha', () => {
    const abrir = vi.fn()
    usePokeProfileStore.setState({ showProfile: abrir })
    render(<TeamMenu />)
    fireEvent.click(linha('Squirtle'))
    expect(linha('Squirtle').getAttribute('aria-pressed')).toBe('true')
    expect(abrir).not.toHaveBeenCalled()
    fireEvent.click(linha('Squirtle'))
    expect(abrir.mock.calls[0][0].uid).toBe('b')
  })

  it('a barra age sobre o escolhido, e quem já luta não pode ser posto em campo de novo', () => {
    render(<TeamMenu />)
    const barra = () => within(screen.getByRole('group', { name: /^Ações de/ }))
    expect(barra().getByRole('button', { name: 'Em campo' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(linha('Squirtle'))
    fireEvent.click(barra().getByRole('button', { name: 'Pôr em campo' }))
    expect(controle.setActiveTeamIndex).toHaveBeenCalledWith(1)
  })

  it('não deixa retirar o único POKE', () => {
    useGameStateStore.setState({ team: [novo('charmander', 30, 'a', 1)] })
    render(<TeamMenu />)
    expect(screen.getByRole('button', { name: 'Retirar' }).hasAttribute('disabled')).toBe(true)
  })
})

it('a ficha em pé mostra a descrição da espécie e os seis atributos', async () => {
  const { container } = render(<StatDetail poke={novo('charmander', 30, 'a', 1)} weaknessSection={null} />)
  await waitFor(() => expect(container.querySelector('[data-descricao-da-especie]')).toBeTruthy())
  expect(container.querySelectorAll('.ficha-atributo')).toHaveLength(6)
})

describe('Folha de detalhe', () => {
  it('em pé abre por cima da tela; na tela larga fica no lugar', () => {
    const ver = () => render(<><div id="camada-hud" /><main><FolhaDeDetalhe winKey="teste" titulo="Título" aberta onFechar={() => {}} vazio={null}>corpo</FolhaDeDetalhe></main></>)
    ver()
    expect(document.querySelector('main')!.textContent).toBe('')
    expect(document.querySelector('[data-window="teste"]')!.textContent).toContain('corpo')
    cleanup()
    useUiStore.setState({ viewportWidth: 1400, viewportHeight: 900, coarsePointer: false })
    ver()
    expect(document.querySelector('main')!.textContent).toContain('corpo')
    expect(document.querySelector('[data-window="teste"]')).toBeNull()
  })
})

it('convidar para trocar pela ficha pública fecha a ficha, que cobriria a mesa', async () => {
  useUiStore.setState({ currentScreen: 'ranking', perfilPublicoAlvo: { userId: 'u-3', nome: 'Lorelai' } })
  const cliente = new QueryClient()
  const { result } = renderHook(() => useConvidarTroca(), { wrapper: ({ children }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider> })
  result.current.convidar('u-3')
  await waitFor(() => expect(useUiStore.getState().currentScreen).toBe('troca'))
  expect(useUiStore.getState().perfilPublicoAlvo).toBeNull()
})

it('os textos novos existem em inglês e espanhol', () => {
  for (const t of ['Ver ficha', 'Pode evoluir', 'Atributos', 'Traços', 'Forças e fraquezas', 'Ficha do POKE', 'Vaga #', 'Golpes do POKE: {0}', 'No Ranking, toque no nome do treinador e use Trocar. No Social, use o ícone de troca da conversa.', 'Pôr em campo', 'Em campo', 'Retirar', 'Explicações do jogo', 'Tutoriais', 'Ajustes', 'Calculadora']) {
    expect(EN[t], t).toBeTruthy(); expect(ES[t], t).toBeTruthy()
  }
})
