// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ouvirDirecao } from './direcaoDoTeclado'

const aoMudar = vi.fn()
let ativo = true
let parar: () => void

function tecla(tipo: 'keydown' | 'keyup', code: string, alvo: EventTarget = document.body, extra: KeyboardEventInit = {}) {
  const e = new KeyboardEvent(tipo, { code, bubbles: true, cancelable: true, ...extra })
  alvo.dispatchEvent(e)
  return e
}

beforeEach(() => { ativo = true; aoMudar.mockClear(); parar = ouvirDirecao(() => ativo, aoMudar) })
afterEach(() => { parar(); document.body.innerHTML = '' })

describe('direção do teclado', () => {
  it('soma as teclas seguradas e volta a zero ao soltar', () => {
    tecla('keydown', 'KeyW')
    tecla('keydown', 'ArrowRight')
    expect(aoMudar).toHaveBeenLastCalledWith(1, -1)
    tecla('keyup', 'KeyW')
    tecla('keyup', 'ArrowRight')
    expect(aoMudar).toHaveBeenLastCalledWith(0, 0)
  })

  it('não rouba a letra de quem digita nem o atalho do navegador', () => {
    document.body.innerHTML = '<input><div data-window="chat"><button></button></div>'
    for (const alvo of [document.querySelector('input')!, document.querySelector('button')!]) {
      expect(tecla('keydown', 'KeyA', alvo).defaultPrevented).toBe(false)
    }
    tecla('keydown', 'KeyS', document.body, { ctrlKey: true })
    expect(aoMudar).not.toHaveBeenCalled()
  })

  it('fica quieto fora do Hospital e com painel aberto', () => {
    ativo = false
    tecla('keydown', 'KeyD')
    ativo = true
    document.body.innerHTML = '<div data-fecha-fora></div>'
    tecla('keydown', 'KeyD')
    expect(aoMudar).not.toHaveBeenCalled()
  })

  it('perder o foco da aba solta tudo', () => {
    tecla('keydown', 'KeyD')
    window.dispatchEvent(new Event('blur'))
    expect(aoMudar).toHaveBeenLastCalledWith(0, 0)
  })
})
