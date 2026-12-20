// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BannerDeAvisos, reiniciarBannerDeAvisos } from './BannerDeAvisos'
import { AVISO_ATUAL, AVISO_DE_NATAL } from '@/data/avisos'
import { FIM_DO_NATAL_MS } from '@/data/eventoDeNatal'
import { sortedPatchNotes } from '@/data/patchNotes'
import { useUiStore } from '@/stores/uiStore'

describe('banner de avisos', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(FIM_DO_NATAL_MS)
    reiniciarBannerDeAvisos()
    useUiStore.setState({ currentScreen: null })
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('mostra o evento de Natal até o fim de 31/12 e depois volta ao aviso de sempre', () => {
    vi.spyOn(Date, 'now').mockReturnValue(FIM_DO_NATAL_MS - 1)
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.getByText(AVISO_DE_NATAL.titulo)).toBeTruthy()
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
    act(() => { fireEvent.click(screen.getByText('Vamos caçar!')) })
    expect(screen.queryByText(AVISO_DE_NATAL.titulo)).toBeNull()
  })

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

  it('o botão leva às tela de Patch notes', () => {
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    act(() => { fireEvent.click(screen.getByText('Ver patch notes')) })
    expect(useUiStore.getState().currentScreen).toBe('patch')
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
  })
})
