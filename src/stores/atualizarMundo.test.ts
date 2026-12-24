// O mundo saiu do immer (24/12/2026). O que nao pode mudar: o RESULTADO da
// simulacao e a identidade do que ficou igual (e ela que segura o React).
import { produce, type Draft } from 'immer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { buildMapWorld, stepWorld } from '@/engine/simulation'
import type { WorldState } from '@/engine/types'
import { useGameStateStore } from './gameStateStore'
import { atualizarMundo } from './atualizarMundo'

type Atualizar = (w: WorldState, f: (d: WorldState) => void) => WorldState
const comImmer: Atualizar = (w, f) => produce(w, (d: Draft<WorldState>) => { f(d as WorldState) })

const ALVOS = [
  ['route_46', 'charmander', 12], ['mata_e1', 'pidgeotto', 30], ['mata_e5', 'charizard', 50], ['mata_e10', 'gengar', 90],
] as const

const inicial = useGameStateStore.getState()

function rodar(atualizar: Atualizar, [mapa, especie, nivel]: (typeof ALVOS)[number], semente: number, ticks: number) {
  // Uid entra em decisoes do motor (com quem lutar): sorteado, nem duas corridas
  // iguais batem.
  let n = 0
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => `00000000-0000-4000-8000-${String(n++).padStart(12, '0')}`)
  const poke = createPokeInstance(createRng(semente), especie, nivel)
  useGameStateStore.setState({ ...inicial, team: [structuredClone(poke)], activeIndex: 0 }, true)
  let w = buildMapWorld(mapa, poke, { seed: semente, rng: createRng(semente), counters: { entity: 1, effect: 1, pendingHit: 1 } })
  const fotos: string[] = []
  for (let i = 0; i < ticks; i++) {
    const estado = useGameStateStore.getState()
    w = atualizar(w, (d) => {
      const p = d.player!
      if (p.poke.hp < p.poke.stats.hp * 0.3) { p.poke.hp = p.poke.stats.hp; p.fainted = false }
      stepWorld(d, 1 / 60, estado, { silent: false })
    })
    if (i % 60 === 0 || i === ticks - 1) fotos.push(JSON.stringify({ ...w, mapDef: w.mapDef?.id }))
  }
  return fotos
}

describe('mesmo resultado do immer, tick a tick', () => {
  beforeEach(() => { useGameStateStore.setState(inicial, true) })
  afterEach(() => { vi.restoreAllMocks() })
  for (const alvo of ALVOS) for (const semente of [7, 42]) {
    it(`${alvo[0]} com ${alvo[1]}, semente ${semente}`, () => {
      const novo = rodar(atualizarMundo, alvo, semente, 1800)
      const immer = rodar(comImmer, alvo, semente, 1800)
      expect(novo.findIndex((foto, i) => foto !== immer[i])).toBe(-1)
    })
  }
})

describe('contrato de atualizarMundo', () => {
  const base = () => ({ a: { x: 1, y: { z: [1, { k: 2 }] } }, b: { n: 0 }, mapDef: { grade: ['0'] }, opc: 1 as number | undefined })

  it('nao toca no estado anterior e mantem a referencia do que ficou igual', () => {
    const antes = base()
    const copia = structuredClone(antes)
    const depois = atualizarMundo(antes, (d) => { d.a.x = 2; d.b.n = 5; d.b.n = 0 })
    expect(antes).toEqual(copia)
    expect(depois.a).not.toBe(antes.a)
    expect(depois.a.y).toBe(antes.a.y)
    expect(depois.b).toBe(antes.b)
    expect(depois.mapDef).toBe(antes.mapDef)
  })
  it('nada mudou: devolve o proprio estado, e o store nao avisa ninguem', () => {
    const antes = base()
    expect(atualizarMundo(antes, () => {})).toBe(antes)
  })
  it('lista: tirar do meio mantem os itens que andaram com os valores certos', () => {
    const antes = { l: [{ id: 1 }, { id: 2 }, { id: 3 }] }
    const depois = atualizarMundo(antes, (d) => { d.l.splice(1, 1) })
    expect(depois.l).toEqual([{ id: 1 }, { id: 3 }])
    expect(depois.l[0]).toBe(antes.l[0])
  })
  it('chave apagada some, e chave nova com `undefined` conta como mudanca', () => {
    const antes: { opc?: number; o: Record<string, unknown> } = { opc: 1, o: { a: 1 } }
    const depois = atualizarMundo(antes, (d) => { delete d.opc; d.o.b = undefined })
    expect('opc' in depois).toBe(false)
    expect('b' in depois.o).toBe(true)
    expect(atualizarMundo(antes, (d) => { delete d.o.a }).o).toEqual({})
  })
  it('objeto congelado vindo de outro store entra sem ser alterado', () => {
    const poke = Object.freeze({ hp: 3, ivs: Object.freeze({ a: 1 }) })
    const antes = { poke: { hp: 2, ivs: { a: 1 } } }
    expect(atualizarMundo(antes, (d) => { d.poke = poke }).poke).toBe(poke)
  })
  it('em desenvolvimento, escrever no estado publicado ou no mapa estoura', () => {
    const depois = atualizarMundo(base(), (d) => { d.a.x = 9 }, true)
    expect(() => { depois.a.x = 1 }).toThrow()
    expect(() => atualizarMundo(depois, (d) => { d.mapDef.grade[0] = '1' }, true)).toThrow()
  })
})
