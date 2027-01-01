import { beforeEach, describe, expect, it } from 'vitest'
import { diferenca } from '@/core/deltaDeJson'
import { comoBase, esquecerBaseDoFlush, flushComBase } from './baseDoFlush'

type R = { estado?: Record<string, unknown>; estadoDelta?: unknown; curta?: boolean }
const pedidos: Record<string, unknown>[] = []
/** Servidor que responde so a diferenca quando ha base, como appSessao.ts. */
const servidor = (estado: Record<string, unknown>) => async (texto: string): Promise<R> => {
  const corpo = JSON.parse(texto)
  pedidos.push(corpo)
  return corpo.base ? { estadoDelta: diferenca(corpo.base, estado) } : { estado }
}
const E1 = { wallet: { gold: 1 }, items: { potion: 3, ball: 1 }, bagPokes: [{ uid: 'a' }], pokedexKills: { x: 1 } }
const E2 = { wallet: { gold: 9 }, items: { potion: 2 }, bagPokes: [], pokedexKills: { y: 4 } }

beforeEach(() => { pedidos.length = 0; esquecerBaseDoFlush() })

describe('flush com base', () => {
  it('o primeiro pede inteiro; o seguinte manda a base e recebe o mesmo estado', async () => {
    expect(await flushComBase({ parcial: true }, servidor(E1))).toEqual({ estado: E1 })
    expect(pedidos[0]).toEqual({ parcial: true })
    expect(await flushComBase({ parcial: true }, servidor(E2))).toEqual({ estado: E2 })
    expect(pedidos[1]).toEqual({ parcial: true, base: { wallet: { gold: 1 }, items: { potion: 3, ball: 1 } } })
  })

  it('mexer no estado recebido nao altera a base', async () => {
    const r = comoBase({ estado: structuredClone(E1) })
    r.estado.wallet.gold = 777
    expect(await flushComBase({}, servidor(E2))).toEqual({ estado: E2 })
    expect(pedidos[0].base).toMatchObject({ wallet: { gold: 1 } })
  })

  it('dois flushes em voo aplicam cada um sobre a base que mandou', async () => {
    comoBase({ estado: E1 })
    const [a, b] = await Promise.all([flushComBase({}, servidor(E2)), flushComBase({}, servidor(E1))])
    expect(a.estado).toEqual(E2)
    expect(b.estado).toEqual(E1)
  })

  it('resposta curta ou servidor antigo passam direto', async () => {
    comoBase({ estado: E1 })
    expect(await flushComBase({}, async () => ({ curta: true }) as R)).toEqual({ curta: true })
    expect(await flushComBase({}, async () => ({ estado: E2 }) as R)).toEqual({ estado: E2 })
  })

  it('delta impossivel lanca e o proximo flush volta a pedir inteiro', async () => {
    comoBase({ estado: E1 })
    await expect(flushComBase({}, async () => ({ estadoDelta: { a: {} } }) as R)).rejects.toThrow()
    await flushComBase({}, servidor(E2))
    expect(pedidos[0].base).toBeUndefined()
  })
})
