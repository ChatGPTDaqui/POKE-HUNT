// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MoldurasPvp } from './MoldurasPvp'

afterEach(cleanup)

const temporada = { temporada: '2026-12', terminaEm: '2027-01-01T03:00:00Z', pico: 'ouro_2', molduras: ['prata', 'ouro'], equipada: null }

describe('Molduras do PvP', () => {
  it('liberadas escolhem, bloqueadas dizem o que falta', () => {
    const equipar = vi.fn(async () => {})
    render(<MoldurasPvp temporada={temporada} divisaoAtual="ouro_2" equipar={equipar} />)
    expect(screen.getByText('2 de 10 liberadas')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Moldura Automática' }).getAttribute('aria-pressed')).toBe('true')
    const platina = screen.getByRole('button', { name: 'Moldura Platina, bloqueada: alcance Platina' }) as HTMLButtonElement
    expect(platina.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Moldura Ouro' }))
    expect(equipar).toHaveBeenCalledWith('ouro')
  })

  it('tocar na já escolhida não chama o servidor', () => {
    const equipar = vi.fn(async () => {})
    render(<MoldurasPvp temporada={{ ...temporada, equipada: 'prata' }} divisaoAtual="ouro_2" equipar={equipar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Moldura Prata' }))
    expect(equipar).not.toHaveBeenCalled()
  })
})
