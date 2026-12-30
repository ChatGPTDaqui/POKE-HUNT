// Profissoes na caçada (29/12/2026): o aprendiz aprende assistindo, a isca puxa a
// especie e a bola que falha volta.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { profissoesVazias, type EstadoDasProfissoes } from '@/data/profissoes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld, stepWorld, LIVE_SIM_STEP_SECONDS } from './simulation'
import { maybeAutoCatch } from './systems/autoSystem'

const MAPA = 'igneo_e2'
const sequencia = (n: number) => ({ seed: n, rng: createRng(n), counters: { entity: 1, effect: 1, pendingHit: 1 } })
const com = (e: Partial<EstadoDasProfissoes>): EstadoDasProfissoes => ({ ...profissoesVazias(), ...e })

function cacar(talentos: Record<string, number>, offline = false) {
  useGameStateStore.getState().resetToDefaults()
  const lutador = createPokeInstance(createRng(5), 'squirtle', 40)
  const alunos = [createPokeInstance(createRng(6), 'oddish', 5), createPokeInstance(createRng(7), 'pidgey', 5)]
  useGameStateStore.setState({ team: [lutador, ...alunos], activeIndex: 0, items: { potion: 999 } } as never)
  const world = buildMapWorld(MAPA, lutador, sequencia(9), undefined, undefined, undefined, com({ talentos, aprendizes: alunos.map((a) => a.uid) }))
  for (let t = 0; t < 200; t += LIVE_SIM_STEP_SECONDS) stepWorld(world, LIVE_SIM_STEP_SECONDS, useGameStateStore.getState(), { silent: true, offline })
  const depois = useGameStateStore.getState().team
  return { world, feitos: world.feitos ?? {}, ganhou: alunos.map((a) => { const d = depois.find((p) => p.uid === a.uid)!; return d.level > a.level || d.exp > a.exp }) }
}

describe('Mentor na caçada', () => {
  it('sem talento ninguem aprende; com Lição, so o primeiro; com Turma, os dois', () => {
    expect(cacar({}).ganhou).toEqual([false, false])
    const um = cacar({ m_licao: 8 })
    expect(um.ganhou).toEqual([true, false])
    expect(um.feitos.aprendiz_vitoria).toBeGreaterThan(0)
    expect(um.feitos['abate_tipo:GRASS']).toBeUndefined()
    expect(cacar({ m_licao: 8, m_turma: 1 }).ganhou).toEqual([true, true])
  })
  it('Olhar atento conta os tipos do aprendiz, uma vez por vitoria', () => {
    const r = cacar({ m_licao: 1, m_olhar: 1 })
    expect(r.feitos['abate_tipo:GRASS']).toBe(r.feitos['abate_tipo:WATER'])
  })
  it('no bau offline so aprende com o Caderno de campo', () => {
    expect(cacar({ m_licao: 8 }, true).ganhou[0]).toBe(false)
    expect(cacar({ m_licao: 8, m_caderno: 6 }, true).ganhou[0]).toBe(true)
  })
})

describe('Pesquisador na caçada', () => {
  beforeEach(() => useGameStateStore.getState().resetToDefaults())
  const nascidos = (e?: EstadoDasProfissoes) => {
    const c: Record<string, number> = {}
    const poke = createPokeInstance(createRng(5), 'squirtle', 40)
    for (let i = 1; i <= 150; i++) for (const x of buildMapWorld(MAPA, poke, sequencia(i), undefined, undefined, undefined, e).enemies) c[x.poke.speciesId] = (c[x.poke.speciesId] ?? 0) + 1
    return c
  }
  it('a Isca puxa a especie escolhida', () => {
    const antes = nascidos()
    const rara = Object.entries(antes).sort((a, b) => a[1] - b[1]).find(([, n]) => n >= 10)![0]
    expect(nascidos(com({ talentos: { p_isca: 1 }, isca: rara }))[rara]).toBeGreaterThan(antes[rara] * 1.7)
    // Sem o talento a escolha guardada nao vale.
    expect(nascidos(com({ talentos: { p_faro: 0, p_bola: 1 }, isca: rara }))).toEqual(antes)
  })
  it('a segunda bola so sai depois da falha, e a recuperada volta', () => {
    const alvo = createPokeInstance(createRng(3), 'dragonite', 90)
    const jogar = (prof: { segundaBola: boolean; recuperaBola: number } | null) => {
      useGameStateStore.setState((s) => ({ items: { poke_ball: 5 }, autoToggles: { ...s.autoToggles, autoCatch: true } }) as never)
      // Multiplicador 0: toda bola falha.
      const r = maybeAutoCatch(createRng(1), useGameStateStore.getState(), alvo, false, 0, prof)
      return [r?.success, useGameStateStore.getState().items.poke_ball]
    }
    expect(jogar(null)).toEqual([false, 4])
    expect(jogar({ segundaBola: true, recuperaBola: 0 })).toEqual([false, 3])
    expect(jogar({ segundaBola: true, recuperaBola: 1 })).toEqual([false, 5])
  })
})
