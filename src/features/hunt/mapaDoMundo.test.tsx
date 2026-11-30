// @vitest-environment jsdom
//
// O menu Hunt abre no MAPA DO MUNDO (30/11/2026): os 12 biomas sao regioes
// clicaveis e os desafios (Rota 46, Cidade, Treinamento, Ginasios, Lance,
// covis lendarios) sao pontos. Este teste cobre o que o jogador faz com ele.
import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useUiStore } from '@/stores/uiStore'
import { MAPS } from '@/data/maps'
import { BIOMAS } from '@/data/biomas'
import { HuntMenu, focusHunt } from './HuntMenu'

function comEquipe(continentes: string[] = ['biomas', 'nightmare']) {
  useGameStateStore.setState({
    team: [{
      uid: 'p1', speciesId: 'charmander', level: 10, hp: 30,
      stats: { hp: 30 }, isShiny: false, ivs: {},
    }],
    activeIndex: 0,
    unlockedMaps: Object.keys(MAPS),
    unlockedContinents: continentes,
    biomaProgress: Object.fromEntries(BIOMAS.map((b) => [b.chave, 5])),
    pokedexKills: { rattata: 50 },
  } as never)
}

const regioes = () => document.querySelectorAll('[data-bioma]')
const ponto = (id: string) => document.querySelector(`[data-ponto="${id}"]`) as HTMLElement | null

beforeEach(() => {
  comEquipe()
  useUiStore.setState({ huntContinent: 'biomas', huntSearchTerm: '', huntType: 'all', huntVista: 'mapa' } as never)
})
afterEach(() => { useWorldStore.setState({ mapDef: null } as never); cleanup() })

describe('mapa do mundo no menu Hunt', () => {
  it('abre no mapa, com uma regiao por bioma', () => {
    render(<HuntMenu />)
    expect(regioes()).toHaveLength(BIOMAS.length)
    expect(screen.getByRole('group', { name: 'Mapa do mundo' })).toBeTruthy()
  })

  it('tocar numa regiao abre a trilha daquele bioma', async () => {
    render(<HuntMenu />)
    const mata = BIOMAS.find((b) => b.chave === 'mata')!
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${mata.nome}:`) }))
    expect(regioes()).toHaveLength(0)
    expect(screen.getAllByText(new RegExp(mata.nome)).length).toBeGreaterThan(0)
  })

  it('tocar na Rota 46 mostra o cartao dela com Entrar', async () => {
    render(<HuntMenu />)
    await userEvent.click(ponto('rota46')!)
    expect(screen.getByText(MAPS.route_46.name)).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Entrar$/ })).toBeTruthy()
  })

  it('Lance e Treinamento existem no Mundo; covis lendarios nao', () => {
    render(<HuntMenu />)
    expect(ponto('lance')).toBeTruthy()
    expect(ponto('treinamento')).toBeTruthy()
    expect(ponto('covis')).toBeNull()
  })

  it('no Modo Pesadelo aparecem os covis, e o Lance some', async () => {
    useUiStore.setState({ huntContinent: 'nightmare' } as never)
    render(<HuntMenu />)
    expect(ponto('lance')).toBeNull()
    await userEvent.click(ponto('covis')!)
    expect(screen.getByText(MAPS.boss_mewtwo.name)).toBeTruthy()
  })

  it('Pesadelo trancado avisa no mapa', () => {
    comEquipe(['biomas'])
    useUiStore.setState({ huntContinent: 'nightmare' } as never)
    render(<HuntMenu />)
    expect(screen.getByText(/Derrote o Campeão Lance para abrir o Modo Pesadelo/)).toBeTruthy()
  })

  it('o ponto Ginasios leva pra aba de Ginasios', async () => {
    render(<HuntMenu />)
    await userEvent.click(ponto('ginasios')!)
    expect(useUiStore.getState().huntContinent).toBe('ginasios')
  })

  it('a Cidade oferece Hospital, Loja e Mercado', async () => {
    render(<HuntMenu />)
    await userEvent.click(ponto('cidade')!)
    for (const nome of ['Hospital', 'Loja', 'Mercado']) {
      expect(screen.getByRole('button', { name: nome })).toBeTruthy()
    }
  })

  it('a busca apaga as regioes que nao batem', () => {
    useUiStore.setState({ huntSearchTerm: 'Gélido' } as never)
    render(<HuntMenu />)
    const opacidade = (chave: string) => (document.querySelector(`[data-bioma="${chave}"]`) as HTMLElement).style.opacity
    expect(opacidade('gelido')).toBe('1')
    expect(opacidade('igneo')).not.toBe('1')
  })

  it('a hunt em andamento ganha o selo na regiao dela', () => {
    useWorldStore.setState({ mapDef: MAPS.mata_e3 } as never)
    render(<HuntMenu />)
    const svg = screen.getByRole('group', { name: 'Mapa do mundo' })
    expect(within(svg as unknown as HTMLElement).getByText('EM CAÇADA')).toBeTruthy()
  })

  it('o botao de vista alterna pra lista, e focusHunt (Pokedex) cai na lista', async () => {
    render(<HuntMenu />)
    await userEvent.click(screen.getByRole('button', { name: 'Ver em lista' }))
    expect(useUiStore.getState().huntVista).toBe('lista')
    useUiStore.getState().setHuntVista('mapa')
    focusHunt(MAPS.boss_lance)
    expect(useUiStore.getState().huntVista).toBe('lista')
  })
})
