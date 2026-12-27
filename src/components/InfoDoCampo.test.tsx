// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { criarInimigoDeTeste } from '@/engine/testes/inimigoDeTeste'
import { baseStatTotal } from '@/data/spawnStrength'
import { useCampoApontadoStore } from '@/stores/campoApontadoStore'
import { useWorldStore } from '@/stores/worldStore'
import { InfoDoCampo } from './InfoDoCampo'

const caixa = { x: 100, y: 100, w: 40, h: 40 }
const alvo = criarInimigoDeTeste({ counters: { entity: 1, effect: 1, pendingHit: 1 } }, 'charizard', 30, { x: 0, y: 0 })
const apontar = (efeitoId: string | null) => act(() => useCampoApontadoStore.getState().apontar({ donoId: alvo.id, efeitoId, caixa }))

beforeEach(() => { act(() => useWorldStore.setState({ player: null, enemies: [{ ...alvo, silenciadoAte: 7 }] } as never)) })
afterEach(() => { act(() => useCampoApontadoStore.getState().apontar(null)); cleanup() })

it('no POKE: HP total, os dois tipos e a soma dos status base', () => {
  render(<InfoDoCampo />)
  expect(screen.queryByTestId('info-do-campo')).toBeNull()
  apontar(null)
  const t = screen.getByTestId('info-do-campo').textContent!
  expect(t).toContain('Charizard')
  expect(t).toContain(`${alvo.poke.stats.hp} / ${alvo.poke.stats.hp}`)
  expect(t).toContain('FIRE'); expect(t).toContain('FLYING')
  expect(t).toContain(`Total base${baseStatTotal('charizard')}`)
  expect(t).toContain('Provocado')
})

it('no simbolo: nome, prazo e o que faz; fica mesmo se o efeito acabar, ate a seta sair', () => {
  render(<InfoDoCampo />)
  apontar('provocado')
  const t = screen.getByTestId('info-do-campo').textContent!
  expect(t).toContain('Provocado'); expect(t).toContain('acaba em 7s'); expect(t).toContain('Só usa golpes de dano.')
  act(() => useWorldStore.setState({ enemies: [] } as never))
  expect(screen.getByTestId('info-do-campo').textContent).toContain('Provocado')
  act(() => useCampoApontadoStore.getState().apontar(null))
  expect(screen.queryByTestId('info-do-campo')).toBeNull()
})
