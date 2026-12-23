// O servidor reconstroi o mundo a cada janela (~30 s). Covil de lendario nao
// guardava o HP: o lendario renascia inteiro no servidor, derrubava o POKE que
// na tela ja tinha vencido, e luta de mais de uma janela nunca terminava.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { MAPS } from '@/data/maps'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld, stepWorld, type ProgressoDaSessao } from './simulation'
import { covilVencido, ehCovil } from './systems/vitoriaDoDuelo'

const COVIS = Object.values(MAPS).filter((m) => ehCovil(m)).map((m) => m.id)
const mundo = (id: string, progresso?: Partial<ProgressoDaSessao>) =>
  buildMapWorld(id, useGameStateStore.getState().team[0], {
    seed: 0, rng: createRng(1), counters: { entity: 1, effect: 1, pendingHit: 1 },
  }, progresso as ProgressoDaSessao | undefined)

describe('covil de lendario entre janelas do servidor', () => {
  beforeEach(() => {
    useGameStateStore.getState().resetToDefaults()
    useGameStateStore.getState().addPokeToTeam(createPokeInstance(createRng(7), 'entei', 100))
    useGameStateStore.getState().setActiveIndex(0)
  })

  it('existe covil no jogo, e o Lance nao e um deles', () => {
    expect(COVIS.length).toBeGreaterThan(0)
    expect(COVIS).not.toContain('boss_lance')
  })

  it('primeira janela: lendario inteiro e com a abertura', () => {
    const w = mundo(COVIS[0])
    expect(w.enemies[0].poke.hp).toBe(w.enemies[0].poke.stats.hp)
    expect(w.aberturaDoDuelo).not.toBeNull()
    expect(covilVencido(w)).toBe(false)
  })

  it('HP salvo volta em campo, sem repetir a abertura', () => {
    const w = mundo(COVIS[0], { sequenceIndex: 0, sequenceCleared: false, sequenceHp: 11 })
    expect(w.enemies.map((e) => e.poke.hp)).toEqual([11])
    expect(w.aberturaDoDuelo).toBeNull()
  })

  it('lendario caido nao renasce, nem com o tempo, e o POKE fica de pe', () => {
    const w = mundo(COVIS[0], { sequenceIndex: 0, sequenceCleared: false, sequenceHp: 0 })
    const hp = w.player!.poke.hp
    for (let t = 0; t < 600; t++) stepWorld(w, 0.1, useGameStateStore.getState(), { silent: true })
    expect(w.enemies.filter((e) => e.poke.hp > 0)).toEqual([])
    expect(w.player!.poke.hp).toBe(hp)
    expect(covilVencido(w)).toBe(true)
  })

  it('desmaiar nao tira EXP nem nivel', () => {
    const gs = useGameStateStore.getState()
    const w = mundo(COVIS[0])
    const { exp, level } = w.player!.poke
    w.player!.poke.hp = 1
    for (let t = 0; t < 1200 && w.player!.poke.hp > 0; t++) stepWorld(w, 0.1, gs, { silent: true })
    expect(w.player!.poke.hp).toBe(0)
    expect(w.player!.poke.exp).toBeGreaterThanOrEqual(exp)
    expect(w.player!.poke.level).toBeGreaterThanOrEqual(level)
  })
})
