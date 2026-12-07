// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BannerDeAvisos, reiniciarBannerDeAvisos } from './BannerDeAvisos'
import { AVISO_ATUAL } from '@/data/avisos'
import { sortedPatchNotes } from '@/data/patchNotes'
import { useUiStore } from '@/stores/uiStore'

describe('banner de avisos', () => {
  beforeEach(() => {
    reiniciarBannerDeAvisos()
    useUiStore.setState({ currentScreen: null, abaDeAjustes: 'geral' })
  })
  afterEach(cleanup)

  it('abre ao entrar com o aviso e as últimas atualizações', () => {
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.getByText(AVISO_ATUAL.titulo)).toBeTruthy()
    expect(screen.getByText(sortedPatchNotes()[0].title)).toBeTruthy()
  })

  it('espera o relatório do farm offline fechar', () => {
    const { rerender } = render(<BannerDeAvisos hasStarter bloqueado />)
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
    rerender(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.getByText(AVISO_ATUAL.titulo)).toBeTruthy()
  })

  it('não aparece na sessão em que o jogador escolheu o inicial', () => {
    const { rerender } = render(<BannerDeAvisos hasStarter={false} bloqueado={false} />)
    rerender(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
  })

  it('abre uma vez só por carregamento', () => {
    const { unmount } = render(<BannerDeAvisos hasStarter bloqueado={false} />)
    unmount()
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
  })

  it('o botão leva às patch notes nas Configurações', () => {
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    act(() => { fireEvent.click(screen.getByText('Ver patch notes')) })
    expect(useUiStore.getState().currentScreen).toBe('config')
    expect(useUiStore.getState().abaDeAjustes).toBe('patch')
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
  })
})
