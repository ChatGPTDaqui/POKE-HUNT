// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const enterMap = vi.fn(async () => true)
vi.mock('@/engine/controller', () => ({ controller: { enterMap: (...a: unknown[]) => enterMap(...(a as [])) } }))

import { MAPS } from '@/data/maps'
import { useUltimaHuntStore } from '@/stores/ultimaHuntStore'
import { BotaoUltimaHunt } from './BotaoUltimaHunt'

afterEach(() => { cleanup(); enterMap.mockClear() })

describe('botao de voltar a ultima hunt', () => {
  it('sem hunt lembrada, nao aparece', () => {
    useUltimaHuntStore.setState({ mapId: null })
    render(<BotaoUltimaHunt />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('id que nao existe mais, nao aparece', () => {
    useUltimaHuntStore.setState({ mapId: 'mapa_que_sumiu' })
    render(<BotaoUltimaHunt />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('mostra o nome e entra direto na hunt lembrada', async () => {
    useUltimaHuntStore.setState({ mapId: 'mata_e3' })
    render(<BotaoUltimaHunt />)
    const botao = screen.getByRole('button', { name: `Voltar à última hunt: ${MAPS.mata_e3.name}` })
    await userEvent.click(botao)
    expect(enterMap).toHaveBeenCalledWith('mata_e3')
  })

  it('lembrar grava no localStorage', () => {
    useUltimaHuntStore.getState().lembrar('route_46')
    expect(localStorage.getItem('poke:ultima-hunt')).toBe('route_46')
  })
})
