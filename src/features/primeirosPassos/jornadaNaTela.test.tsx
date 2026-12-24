// @vitest-environment jsdom
// A faixa do campo e a aba por capítulos: um pronto passa na frente, "Ir" leva ao
// lugar, e fechar um capítulo comemora mesmo com a janela Missões aberta.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CamadaDeCelebracao } from '@/components/modals/CamadaDeCelebracao'
import { DURACAO_DE_CAPITULO_MS } from '@/data/marcoDaCelebracao'
import { MAPS } from '@/data/maps'
import { PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { celebracaoStore } from '@/stores/celebracaoStoreVanilla'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { usePassosStore } from '@/stores/passosStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { CapitulosDaJornada } from './CapitulosDaJornada'
import { FaixaDoPasso } from './FaixaDoPasso'

const servidor = vi.hoisted(() => ({ ativo: false }))
vi.mock('@/data/remote/servidor', async (orig) => ({ ...(await orig<object>()), servidorAtivo: () => servidor.ativo }))

const idsDo = (n: number) => PRIMEIROS_PASSOS.filter(p => p.capitulo === n).map(p => p.id)
const reivindicar = (ids: string[]) => usePassosStore.setState({ carregado: true, reivindicados: new Set(ids), niveisColetados: new Set() })

beforeEach(() => {
  celebracaoStore.getState().limpar()
  useGameStateStore.setState({ trainer: { name: 'T', level: 1, exp: 0 }, pokedexKills: {}, team: [], bagPokes: [], biomaProgress: {} })
  useUiStore.setState({ currentScreen: null })
  useWorldStore.setState({ mapDef: null })
  reivindicar([])
})
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('faixa do campo', () => {
  it('mostra capítulo, prêmio e o botão Ir, que abre o destino', () => {
    render(<FaixaDoPasso />)
    expect(screen.getByText('Capítulo 1 · 1 de 4')).toBeTruthy()
    expect(screen.getByText('500 ouro + 50 Poké Ball')).toBeTruthy()
    expect(screen.getByText('EXP ×8')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ir para: Vença 10 selvagens' }))
    expect(useUiStore.getState().currentScreen).toBe('hunts')
  })

  it('caçando, o objetivo que se cumpre sozinho não oferece Ir', () => {
    useWorldStore.setState({ mapDef: MAPS.route_46 as never })
    render(<FaixaDoPasso />)
    expect(screen.queryByText('Ir')).toBeNull()
  })

  it('coleta um objetivo pronto fora da ordem', async () => {
    useGameStateStore.setState({ trainer: { name: 'T', level: 10, exp: 0 } })
    reivindicar(['treinador_5'])
    render(<FaixaDoPasso />)
    expect(screen.getByText('Chegue ao Lv 10 de Treinador')).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Coletar' })) })
    expect(usePassosStore.getState().reivindicados.has('treinador_10')).toBe(true)
    expect(screen.getByText('Vença 10 selvagens')).toBeTruthy()
  })

  it('na Rota 46, a hora de sair já vem com a dica aberta', () => {
    reivindicar([...idsDo(1), 'cinco_especies', 'nivel_8'])
    useWorldStore.setState({ mapDef: MAPS.route_46 as never })
    render(<FaixaDoPasso />)
    expect(screen.getByText(/A Rota 46 ficou pequena/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Ir para/ })).toBeTruthy()
  })
})

it('carrega a mochila enquanto a captura depende dela, e só enquanto depende', () => {
  servidor.ativo = true
  const carregar = vi.fn(async () => {})
  useMochilaStore.setState({ carregada: false, carregar })
  reivindicar(PRIMEIROS_PASSOS.filter(p => p.contaAMochila).map(p => p.id))
  render(<FaixaDoPasso />)
  expect(carregar).not.toHaveBeenCalled()
  act(() => reivindicar([]))
  expect(carregar).toHaveBeenCalledTimes(1)
  servidor.ativo = false
})

describe('jornada por capítulos', () => {
  it('os cinco capítulos aparecem, com o que os próximos liberam', () => {
    render(<CapitulosDaJornada />)
    for (let n = 1; n <= 5; n++) expect(screen.getByText(`Capítulo ${n}`)).toBeTruthy()
    expect(screen.getAllByText('Mercado').length).toBeGreaterThan(0)
  })

  it('a última coleta do capítulo comemora, e o cartão espera a janela fechar', async () => {
    useGameStateStore.setState({ trainer: { name: 'T', level: 5, exp: 0 } })
    reivindicar(idsDo(1).filter(id => id !== 'treinador_5'))
    useUiStore.setState({ currentScreen: 'missoes' })
    render(<><CapitulosDaJornada /><CamadaDeCelebracao /></>)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Coletar' })) })
    expect(celebracaoStore.getState().fila.map(f => f.celebracao)).toEqual([{ tipo: 'capitulo', capitulo: 1, seguinte: 2 }])
    expect(screen.queryByText('Capítulo 1 completo!')).toBeNull()

    vi.useFakeTimers()
    act(() => { vi.advanceTimersByTime(DURACAO_DE_CAPITULO_MS * 2) })
    expect(celebracaoStore.getState().fila).toHaveLength(1)
    act(() => { useUiStore.setState({ currentScreen: null }) })
    expect(screen.getByText('Capítulo 1 completo!')).toBeTruthy()
    expect(screen.getByText('A seguir: Capítulo 2')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(DURACAO_DE_CAPITULO_MS + 50) })
    expect(celebracaoStore.getState().fila).toHaveLength(0)
  })

  it('enquanto espera, o capítulo não segura a fila nem é descartado', () => {
    const c = celebracaoStore.getState()
    const shiny = (n: number) => ({ tipo: 'shiny' as const, especieId: 'rattata', nome: `R${n}` })
    c.celebrar({ tipo: 'capitulo', capitulo: 1 })
    c.celebrar(shiny(0))
    c.adiarAtual()
    for (let n = 1; n <= 8; n++) c.celebrar(shiny(n))
    const fila = celebracaoStore.getState().fila.map(f => f.celebracao)
    expect(fila[0]).toMatchObject({ tipo: 'shiny', nome: 'R0' })
    expect(fila).toContainEqual({ tipo: 'capitulo', capitulo: 1 })
    expect(fila.length).toBeLessThanOrEqual(4)
  })
})
