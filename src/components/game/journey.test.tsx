// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ChatsCircle } from '@phosphor-icons/react'
import { Painel } from './Painel'
import { JourneyDestination } from './JourneyDestination'
import { GameButton } from './controls'
import { useUiStore } from '@/stores/uiStore'

beforeEach(() => {
  const camada = document.createElement('div')
  camada.id = 'camada-hud'
  document.body.append(camada)
  useUiStore.setState({ viewportWidth: 390, viewportHeight: 844, coarsePointer: true,
    footerHeight: 160, navHeight: 64, reservasHeight: 0 })
})
afterEach(() => {
  cleanup()
  document.getElementById('camada-hud')?.remove()
})

describe('fundação Jornada opt-in', () => {
  it.each([844, 1366])('reserva espaço real para a equipe fixa sem cobrir o conteúdo em %ipx', width => {
    const deitado = width === 844
    useUiStore.setState({ viewportWidth: width, viewportHeight: deitado ? 390 : 844, coarsePointer: deitado,
      trilhoHeight: 60, reservasHeight: deitado ? 224 : 56 })
    render(<Painel winKey="panel" widthEm={28} zIndex={31} snap="cheia" onClose={vi.fn()} title="Mochila">Conteúdo</Painel>)
    const panel = document.querySelector<HTMLElement>('[data-window]')!
    if (deitado) {
      expect(panel.style.left).toBe('52px')
      expect(panel.style.right).toBe('56px')
      expect(panel.style.maxWidth).toContain('108px')
      expect(panel.style.top).toContain('60px')
    } else {
      expect(panel.style.top).toContain('116px')
      expect(panel.style.maxHeight).toContain('180px')
    }
  })
  it('no celular em pé o menu ocupa a tela inteira até as abas, e as abas trocam de menu sem fechar antes', () => {
    const fechar = vi.fn()
    render(<Painel winKey="panel" widthEm={28} zIndex={31} snap="conteudo" onClose={fechar} title="Mochila">Conteúdo</Painel>)
    const tela = document.querySelector<HTMLElement>('[data-window]')!
    expect(tela.hasAttribute('data-tela-movel')).toBe(true)
    expect(tela.style.bottom).toBe('64px')
    expect(tela.style.left).toBe('')
    fireEvent.pointerDown(document.body)
    expect(fechar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(fechar).toHaveBeenCalledTimes(1)
  })
  it('no celular em pé o Auto continua folha curta, com a batalha à vista', () => {
    render(<Painel winKey="auto" widthEm={28} zIndex={40} snap="conteudo" onClose={vi.fn()} title="Automações">Rotinas</Painel>)
    const folha = document.querySelector<HTMLElement>('[data-window="auto"]')!
    expect(folha.hasAttribute('data-tela-movel')).toBe(false)
    expect(folha.style.maxHeight).toContain('62%')
    expect(folha.style.bottom).toBe('64px')
  })
  it.each([390, 1366])('preserva legado e encaminha aparência em %ipx', (width) => {
    useUiStore.setState({ viewportWidth: width, viewportHeight: 844, coarsePointer: width < 900 })
    const props = { winKey: 'panel' as const, widthEm: 28, zIndex: 31, onClose: vi.fn(), title: 'Mais' }
    const view = render(<Painel {...props} appearance="legacy">Conteúdo</Painel>)
    expect(document.querySelector('[data-window]')?.getAttribute('data-appearance')).toBe('legacy')
    view.rerender(<Painel {...props}>Conteúdo</Painel>)
    expect(document.querySelector('[data-window]')?.getAttribute('data-appearance')).toBe('journey')
    expect(screen.getByText('Conteúdo')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: width < 900 ? 'Voltar' : 'Fechar' }))
    expect(props.onClose).toHaveBeenCalledTimes(1)
  })

  it('mantém snap curto acima do rodapé medido, sem capturar toques da navegação', () => {
    useUiStore.setState({ viewportWidth: 1024 }) // tablet de dedo: folha
    const fechar = vi.fn()
    render(<Painel appearance="journey" winKey="panel" widthEm={28} zIndex={31} snap="conteudo" onClose={fechar} title="Mais">
      <button data-keep-open>Destino</button>
    </Painel>)
    const sheet = document.querySelector<HTMLElement>('[data-window]')!
    expect(sheet.style.bottom).toContain('160px')
    expect(sheet.style.bottom).toContain('0.5em')
    expect(sheet.style.height).toBe('')
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Destino' }))
    expect(fechar).not.toHaveBeenCalled()
    fireEvent.pointerDown(document.body)
    expect(fechar).toHaveBeenCalledTimes(1)
  })

  it('ajusta por conteúdo por padrão sem impedir expansão explícita', () => {
    useUiStore.setState({ viewportWidth: 1024 })
    const props = { winKey: 'profile' as const, widthEm: 28, zIndex: 46, onClose: vi.fn(), title: 'Ficha' }
    const view = render(<Painel {...props}>Ficha curta</Painel>)
    const sheet = document.querySelector<HTMLElement>('[data-window]')!
    expect(sheet.style.top).toBe('')
    expect(sheet.style.height).toBe('')
    expect(sheet.style.maxHeight).toContain('calc(')
    view.rerender(<Painel {...props} snap="cheia">Lista longa</Painel>)
    expect(sheet.style.top).not.toBe('')
    expect(sheet.style.bottom).toContain('64px')
  })

  it('mantém mensagem, contador acessível e ação de um destino', () => {
    const abrir = vi.fn()
    render(<JourneyDestination label="Social" Icon={ChatsCircle} badge={3} detalhe="2 mensagens · 1 anexo" onClick={abrir} />)
    expect(screen.getByRole('status').getAttribute('aria-label')).toBe('Social: 2 mensagens · 1 anexo')
    fireEvent.click(screen.getByRole('button'))
    expect(abrir).toHaveBeenCalledTimes(1)
  })

  it('não transforma cadeado em botão inerte: mantém explicação no toque', () => {
    const explicar = vi.fn()
    render(<JourneyDestination label="Social" Icon={ChatsCircle} trancado="estagio_2" onClick={explicar} />)
    const button = screen.getByRole('button')
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('data-locked')).toBe('true')
    fireEvent.click(button)
    expect(explicar).toHaveBeenCalledTimes(1)
  })

  it('mantém carregamento e bloqueio dos controles ao acrescentar o gancho visual', () => {
    const acao = vi.fn()
    render(<GameButton variant="primary" carregando onClick={acao}>Confirmar</GameButton>)
    const button = screen.getByRole('button')
    expect(button.getAttribute('data-game-button')).toBe('primary')
    expect(button.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(button)
    expect(acao).not.toHaveBeenCalled()
  })
})
