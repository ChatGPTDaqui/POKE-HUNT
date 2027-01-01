// @vitest-environment jsdom
// Pedido do dono (22/12/2026): aviso de batalha e de chefe nao cobre menu aberto.
import { readFileSync, readdirSync } from 'node:fs'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { CAMADA_DOS_AVISOS } from '@/components/camadaDosAvisos'
import { RecompensasDeCampo, ToastStack } from '@/components/toasts/ToastStack'
import { anuncioDoChefeStore } from '@/stores/anuncioDoChefeVanilla'
import { toastStore } from '@/stores/toastStoreVanilla'
import { useUiStore } from '@/stores/uiStore'
import { AnuncioDoChefe } from './AnuncioDoChefe'

const FUNDO_DOS_PAINEIS = 30
const camada = (el: Element | null) => Number(/z-\[(\d+)\]/.exec(el?.className ?? '')?.[1])

afterEach(() => {
  cleanup()
  toastStore.setState({ toasts: [] })
})

it('a camada dos avisos fica entre os efeitos (25) e o fundo dos paineis (30)', () => {
  const z = Number(/\d+/.exec(CAMADA_DOS_AVISOS)![0])
  expect(z).toBeGreaterThan(25)
  expect(z).toBeLessThan(FUNDO_DOS_PAINEIS)
})

it('todo aviso de batalha usa a camada, sem z proprio na frente dos menus', () => {
  const avisos = ['AvisoDoChefe', 'AnuncioDoChefe', 'CampoOverlay', 'TituloDoDuelo',
    'LanceModals', 'VoltaDoCovil', 'SalaCountdownModal', 'SplashDeSala', 'CamadaDeCelebracao']
  const existentes = readdirSync('src/components/modals')
  for (const nome of avisos) {
    expect(existentes).toContain(`${nome}.tsx`)
    const codigo = readFileSync(`src/components/modals/${nome}.tsx`, 'utf8')
    expect(codigo, nome).toContain('CAMADA_DOS_AVISOS')
    for (const [, z] of codigo.matchAll(/z-\[(\d+)\]/g)) expect(Number(z), nome).toBeLessThan(FUNDO_DOS_PAINEIS)
  }
})

it('o banner de shiny e a excecao: fica na frente de tudo', () => {
  const codigo = readFileSync('src/components/modals/AnuncioDeShiny.tsx', 'utf8')
  expect(Number(/z-\[(\d+)\]/.exec(codigo)![1])).toBeGreaterThan(1000)
})

it('a vinheta do chefe continua desenhada, so que atras', () => {
  anuncioDoChefeStore.setState({ atual: { id: 1, tipo: 'lord', speciesId: 'gyarados', isShiny: false } } as never)
  render(<AnuncioDoChefe />)
  expect(camada(document.querySelector('.chefe-anuncio'))).toBeLessThan(FUNDO_DOS_PAINEIS)
  anuncioDoChefeStore.setState({ atual: null } as never)
})

it('recompensa de campo fica atras da HUD inteira; erro de uma acao continua na frente', () => {
  useUiStore.setState({ viewportWidth: 1440, viewportHeight: 900 } as never)
  toastStore.getState().pushToast('Item encontrado: Potion', 'loot', 'world')
  toastStore.getState().pushToast('Ouro insuficiente.', 'error', 'world')
  const { container: frente } = render(<ToastStack />)
  expect(frente.textContent).toBe('Ouro insuficiente.')
  expect(camada(frente.firstElementChild)).toBeGreaterThan(60)
  const { container: fundo } = render(<RecompensasDeCampo />)
  expect(fundo.textContent).toBe('Item encontrado: Potion')
  // Sem z proprio, quem vem depois na arvore (a HUD) pinta por cima.
  expect(fundo.firstElementChild!.className).not.toMatch(/(^|\s)-?z-/)
  for (const tela of ['src/features/game/components/JogoCarregado.tsx', 'src/features/demo/JogoDaDemo.tsx']) {
    const codigo = readFileSync(tela, 'utf8')
    expect(codigo.indexOf('<RecompensasDeCampo />'), tela).toBeGreaterThan(-1)
    expect(codigo.indexOf('<RecompensasDeCampo />'), tela).toBeLessThan(codigo.indexOf('id="camada-hud"'))
  }
})
