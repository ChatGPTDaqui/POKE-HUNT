// @vitest-environment jsdom
// A bolinha so acende se o dado chegou antes de o jogador abrir a tela.
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/data/remote/servidor', async (orig) => ({ ...await orig<object>(), servidorAtivo: () => true }))

import type { Contrato, Mural } from '@/data/ovos'
import { PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { useMuralStore } from '@/data/remote/muralRpc'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePassosStore } from '@/stores/passosStore'
import { usePremiosStore } from '@/stores/premiosStore'
import { useRecadosStore } from '@/stores/recadosStore'
import { usePendenciasDeMissoes, usePendenciasDosAtalhos } from './pendenciasDeMissoes'
import { precisaRelerOMural, useCarregarPendencias } from './useCarregarPendencias'

const abates: Contrato = { slot: 1, speciesId: 'rattata', baseId: 'rattata', raridade: 'comum', tipo: 'abates', alvo: 10, base: 0, reivindicado: false, chave: null, feito: null } as Contrato
const mural = (contratos: Contrato[], dia = '2027-01-01'): Mural => ({ dia, refreshes: 0, trocaDeUso: false, contratos })
const carregar = { mural: vi.fn(async () => {}), premios: vi.fn(async () => {}), recados: vi.fn(async () => {}) }

beforeEach(() => {
  Object.values(carregar).forEach((f) => f.mockClear())
  useMuralStore.setState({ mural: null, carregar: carregar.mural })
  usePremiosStore.setState({ carregar: carregar.premios })
  useRecadosStore.setState({ carregar: carregar.recados })
  usePassosStore.setState({ carregado: true, reivindicados: new Set(PRIMEIROS_PASSOS.map((p) => p.id)), niveisColetados: new Set() })
})

describe('pendências carregam com a HUD', () => {
  it('lê mural, prêmios e recados sem abrir nenhuma tela', () => {
    renderHook(() => useCarregarPendencias())
    expect(carregar.mural).toHaveBeenCalledTimes(1)
    expect(carregar.premios).toHaveBeenCalledTimes(1)
    expect(carregar.recados).toHaveBeenCalledTimes(1)
  })
  it('espera os passos antes de criar o mural', () => {
    usePassosStore.setState({ carregado: false })
    renderHook(() => useCarregarPendencias())
    expect(carregar.mural).not.toHaveBeenCalled()
  })
  it('contrato cumprido acende Contratos', () => {
    useGameStateStore.setState({ pokedexKills: { rattata: { normal: 10, shiny: 0 } } as never, ovos: [] })
    useMuralStore.setState({ mural: mural([abates]) })
    expect(renderHook(() => usePendenciasDosAtalhos()).result.current.tasks).toBe(1)
  })
  it('prêmio de nível de treinador acende Missões, e apaga ao coletar', () => {
    useGameStateStore.setState((s) => ({ trainer: { ...s.trainer, level: 5 } }))
    const antes = renderHook(() => usePendenciasDeMissoes()).result.current.objetivos!
    usePassosStore.setState({ niveisColetados: new Set([5]) })
    expect(renderHook(() => usePendenciasDeMissoes()).result.current.objetivos).toBe(antes - 1)
  })
  it('só relê o mural na virada do dia ou com contrato de uso em andamento', () => {
    expect(precisaRelerOMural(null)).toBe(true)
    expect(precisaRelerOMural(mural([abates]), '2027-01-01')).toBe(false)
    expect(precisaRelerOMural(mural([abates]), '2027-01-02')).toBe(true)
  })
})
