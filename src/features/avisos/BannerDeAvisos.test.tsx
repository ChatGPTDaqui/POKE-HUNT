// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BannerDeAvisos, reiniciarBannerDeAvisos } from './BannerDeAvisos'
import { AVISO_ATUAL } from '@/data/avisos'
import { FIM_DO_ANO_NOVO_MS } from '@/data/anoNovo'
import { sortedPatchNotes } from '@/data/patchNotes'
import { usePresenteStore } from '@/stores/presenteStore'
import { useUiStore } from '@/stores/uiStore'

describe('banner de avisos', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(FIM_DO_ANO_NOVO_MS)
    reiniciarBannerDeAvisos()
    useUiStore.setState({ currentScreen: null })
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('até 03/01 mostra o banner de Ano Novo, que leva à aba Em construção', () => {
    vi.spyOn(Date, 'now').mockReturnValue(FIM_DO_ANO_NOVO_MS - 1)
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.getByText('Feliz Ano Novo, treinador!')).toBeTruthy()
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
    act(() => { fireEvent.click(screen.getByText('Ver o que vem aí')) })
    expect(useUiStore.getState().abaDePatchNotes).toBe('futuro')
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

  it('espera a resposta sobre o presente antes de abrir', () => {
    usePresenteStore.setState({ verificando: true })
    render(<BannerDeAvisos hasStarter bloqueado={false} />)
    expect(screen.queryByText(AVISO_ATUAL.titulo)).toBeNull()
    act(() => { usePresenteStore.getState().definirPendente(false) })
    expect(screen.getByText(AVISO_ATUAL.titulo)).toBeTruthy()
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
