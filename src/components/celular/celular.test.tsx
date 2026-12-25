// @vitest-environment jsdom
// Celular em pé (25/12/2026): cinco abas, uma fileira de golpes, menus em tela
// inteira. Os `data-alvo` daqui são contrato com o roteiro da demo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { MAPS } from '@/data/maps'
import { createPokeInstance, SPECIES } from '@/data/pokes'
import { createRng } from '@/core/rng'
import { ANCORA_DO_JOGADOR, ancoraNaAreaLivre } from '@/render/ancoraDaCamera'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useToastStore } from '@/stores/toastStore'
import { deviceModeDe, useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { destinosDaGrade, TELAS_NA_BARRA } from '@/components/hud/ActionDock'
import { TELAS_NA_COLUNA } from '@/components/hud/ColunaDeAtalhos'
import { HudEmPe } from './HudEmPe'
import { GRUPOS_DO_MAIS } from './MaisEmPe'
import fonteDaUltimaHunt from '@/components/hud/BotaoUltimaHunt.tsx?raw'
import fonteDoRoteiro from '@/features/demo/roteiro.ts?raw'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/components/celular/celular.css', 'utf8')

const pendencias = vi.hoisted(() => ({ social: 0, mercado: 0 }))
const demo = vi.hoisted(() => ({ ativa: false }))
vi.mock('@/lib/modoDemo', async (original) => ({ ...(await original<object>()), demoAtiva: () => demo.ativa }))
vi.mock('@/hooks/usePendencias', () => ({
  usePendenciasDoMercado: () => pendencias.mercado, usePendenciasDoSocial: () => ({ total: pendencias.social }),
  fraseDasPendencias: () => pendencias.social ? '2 mensagens por ler' : null,
}))
vi.mock('@/components/auto/estoqueBaixo', () => ({ useEstoqueBaixoNoAuto: () => false, LIMIAR_ESTOQUE_BAIXO: 10 }))
vi.mock('@/components/auto/AutoFloatingPanel', () => ({ AutoWindow: () => null }))
vi.mock('@/features/primeirosPassos/FaixaDoPasso', () => ({ FaixaDoPasso: () => <div data-faixa-do-passo /> }))
vi.mock('@/features/primeirosPassos/useDestaqueDoPasso', () => ({ useDestaqueDoPasso: () => ({ classe: '', aoTocar() {} }) }))
vi.mock('@/features/primeirosPassos/useDesbloqueio', () => ({ useTrancas: () => () => null, avisarTrancado: vi.fn() }))

/** A camada existe antes da HUD, como no jogo (os menus saem por portal). */
function Tela() {
  const [, pronta] = useState<HTMLElement | null>(null)
  return <div id="camada-hud" ref={pronta}><HudEmPe /></div>
}

const mapa = Object.values(MAPS)[0]
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  demo.ativa = false; pendencias.social = 0; pendencias.mercado = 0
  useGameStateStore.getState().resetToDefaults()
  useGameStateStore.setState({ team: ['bulbasaur', 'squirtle'].map((id, i) => createPokeInstance(createRng(i + 1), id, 10)), activeIndex: 0 })
  useWorldStore.setState({ player: null, sala: null, clima: null, mapDef: { ...mapa, collisionGrid: mapa.collisionGrid ?? null } })
  useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true, currentScreen: null, moreOpen: false,
    autoOpen: false, perfilOpen: false, chatEmTela: false, analyzerOpen: false, viagemAoHospital: null })
  usePokeProfileStore.getState().close()
})
afterEach(cleanup)
const aba = (nome: string) => within(screen.getByRole('navigation')).getByRole('button', { name: nome })

describe('casca do celular em pé', () => {
  it('tem cinco abas na ordem, com Hunt no meio', () => {
    render(<Tela />)
    expect(within(screen.getByRole('navigation')).getAllByRole('button').map((b) => b.getAttribute('aria-label')))
      .toEqual(['Equipe', 'Mochila', 'Hunt', 'Loja', 'Mais'])
  })

  it('troca de menu num toque, esconde o combate e volta ao campo ao tocar na aba acesa', () => {
    render(<Tela />)
    expect(screen.getByRole('button', { name: 'Automações' })).toBeTruthy()
    fireEvent.click(aba('Mochila'))
    expect(useUiStore.getState().currentScreen).toBe('mochila')
    expect(screen.queryByRole('button', { name: 'Automações' })).toBeNull()
    fireEvent.click(aba('Loja'))
    expect(useUiStore.getState().currentScreen).toBe('loja')
    fireEvent.click(aba('Loja'))
    expect(useUiStore.getState().currentScreen).toBeNull()
  })

  it('a aba acesa com um perfil por cima fecha só o perfil', () => {
    render(<Tela />)
    fireEvent.click(aba('Equipe'))
    const poke = useGameStateStore.getState().team[0]
    act(() => usePokeProfileStore.getState().showProfile(poke, SPECIES[poke.speciesId]))
    fireEvent.click(aba('Equipe'))
    expect(usePokeProfileStore.getState().open).toBeNull()
    expect(useUiStore.getState().currentScreen).toBe('equipe')
  })

  it('nenhum destino da tela larga fica sem caminho no celular', () => {
    const noMais = GRUPOS_DO_MAIS.flatMap((g) => g.destinos.map((d) => d.id))
    expect(new Set(noMais).size).toBe(noMais.length)
    const comAba = ['equipe', 'mochila', 'loja']
    for (const tela of [...TELAS_NA_BARRA, ...TELAS_NA_COLUNA.map((d) => d.screen), ...destinosDaGrade().map((d) => d.screen)]) {
      expect([...comAba, ...noMais], tela).toContain(tela)
    }
    expect(noMais.filter((id) => comAba.includes(id))).toEqual([])
  })

  it('o selo do Mais soma os selos de dentro', () => {
    pendencias.social = 2; pendencias.mercado = 1
    render(<Tela />)
    expect(within(aba('Mais')).getByRole('status').textContent).toBe('3')
    fireEvent.click(aba('Mais'))
    expect(within(screen.getByRole('button', { name: 'Social' })).getByLabelText('Social: 2 mensagens por ler')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Wiki' }))
    expect(useUiStore.getState().currentScreen).toBe('wiki')
    expect(useUiStore.getState().moreOpen).toBe(false)
  })

  it('chat nasce fechado e abre em tela, sem mexer na escolha guardada da tela larga', () => {
    const guardado = useUiStore.getState().chatOpen
    render(<Tela />)
    expect(document.querySelector('[data-window="chat"]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir chat' }))
    expect(document.querySelector('[data-window="chat"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(document.querySelector('[data-window="chat"]')).toBeNull()
    expect(useUiStore.getState().chatOpen).toBe(guardado)
  })

  it('com o chat fechado, a linha nova do log aparece e some sozinha', () => {
    vi.useFakeTimers()
    try {
      render(<Tela />)
      act(() => useToastStore.getState().pushToast('Bulbasaur capturado!', 'success', 'combat'))
      expect(screen.getByText('Bulbasaur capturado!')).toBeTruthy()
      act(() => { vi.advanceTimersByTime(4100) })
      expect(screen.queryByText('Bulbasaur capturado!')).toBeNull()
    } finally { vi.useRealTimers() }
  })

  it('marca e cancela a viagem ao Hospital, e o botão some quando já se está lá', () => {
    render(<Tela />)
    fireEvent.click(screen.getByRole('button', { name: 'Hospital' }))
    expect(useUiStore.getState().viagemAoHospital).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hospital' }))
    expect(useUiStore.getState().viagemAoHospital).toBeNull()
    act(() => useWorldStore.setState({ mapDef: null }))
    expect(screen.queryByRole('button', { name: 'Hospital' })).toBeNull()
  })

  it('na demo todo alvo do roteiro existe, e o que ela não ensina some', () => {
    demo.ativa = true
    render(<Tela />)
    const daHud = [...fonteDoRoteiro.matchAll(/\[data-(?:alvo="doca-[a-z]+"|journey-hunt|auto-toggle)\]/g)].map((m) => m[0])
    expect(daHud.length).toBeGreaterThan(3)
    for (const alvo of daHud) expect(document.querySelector(alvo), alvo).toBeTruthy()
    for (const nome of ['Mais', 'Missões', 'Abrir chat']) expect(screen.queryByRole('button', { name: nome })).toBeNull()
  })

  it('o teclado aberto não troca a casca: o campo continua montado', () => {
    // 390x844 com teclado de 336px e barra do navegador: sobram 300px visíveis.
    expect(deviceModeDe(390, 300, true, 336).mode).toBe('compacto')
    expect(deviceModeDe(844, 390, true).mode).toBe('deitado')
    expect(deviceModeDe(844, 160, true, 230).mode).toBe('deitado')
  })

  it('girar com o chat aberto não deixa um menu fantasma aberto', () => {
    const { unmount } = render(<Tela />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir chat' }))
    unmount()
    expect(useUiStore.getState().chatEmTela).toBe(false)
  })

  it('a folha de Bônus fecha junto com o Mais e não volta sozinha', () => {
    render(<Tela />)
    fireEvent.click(aba('Mais'))
    fireEvent.click(screen.getByRole('button', { name: 'Bônus' }))
    expect(document.querySelector('[data-window="efeitos"]')).toBeTruthy()
    fireEvent.click(aba('Loja'))
    fireEvent.click(aba('Mais'))
    expect(document.querySelector('[data-window="efeitos"]')).toBeNull()
  })

  it('o botão da última hunt recebe o toque', () => {
    expect(fonteDaUltimaHunt).toContain('pointer-events-auto')
  })

  it('golpe, reserva e botões não descem do alvo de 44px nem o texto de 12px', () => {
    // 320px é a menor tela: (100vw - 47px) / 6.
    expect((320 - 47) / 6).toBeGreaterThan(44)
    expect(css).toContain('calc((100vw - 47px) / 6)')
    for (const [, px] of css.matchAll(/font-size: (\d+)px/g)) expect(Number(px)).toBeGreaterThanOrEqual(12)
  })
})

describe('âncora da câmera em pé', () => {
  it('põe o POKE no meio da faixa livre, e não no meio da tela', () => {
    expect(ancoraNaAreaLivre(844, 56, 176)).toBeCloseTo((56 + 668) / 2 / 844 + 0.03, 5)
    expect(ancoraNaAreaLivre(844, 56, 560)).toBeLessThan(0.3) // folha do Auto aberta
  })
  it('não sai do quadro com medida absurda', () => {
    expect(ancoraNaAreaLivre(0, 0, 0)).toBe(ANCORA_DO_JOGADOR)
    expect(ancoraNaAreaLivre(600, 56, 900)).toBeGreaterThanOrEqual(0.12)
  })
})

describe('alvo de toque dos primitivos', () => {
  const index = readFileSync('src/index.css', 'utf8')
  it('o CSS conhece as duas grafias da classe usada nos componentes', () => {
    expect(index).toContain(':is(.jogo-botao, .jogo-botão)')
    expect(index).toContain(':is(.jogo-botao-icone, .jogo-botão-ícone)')
  })
})
