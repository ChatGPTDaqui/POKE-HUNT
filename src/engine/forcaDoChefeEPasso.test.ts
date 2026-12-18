// Chefe com o dobro dos atributos e Velocidade apressando o passo (18/12/2026).
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { SPECIES, computeStatsAtLevel, createPokeInstance, type PokeInstance } from '@/data/pokes'
import { ABATES_COMUNS_POR_SALA } from '@/data/biomas'
import { MAPS } from '@/data/maps'
import { useGameStateStore } from '@/stores/gameStateStore'
import { PLAYER_MOVE_SPEED } from './entity'
import { adotarProtetorDaAutoridade, buildMapWorld, stepWorld } from './simulation'
import { updateMovement } from './systems/movementSystem'
import { FORCA_DO_CHEFE } from './systems/forcaDoChefe'
import { fatorDePasso, GANHO_MAXIMO_DE_PASSO } from './systems/passoDoPoke'
import type { WorldState } from './types'

function mundo(hunt: string, nivel = 20): WorldState {
  return buildMapWorld(hunt, createPokeInstance(createRng(7), 'charmander', nivel), {
    seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 },
  })
}

function comChefe(): WorldState {
  const world = mundo('mata_e1')
  world.sala = { indice: 0, chave: 'volcano', abates: ABATES_COMUNS_POR_SALA, ciclos: 0 }
  world.enemies = []
  world.respawnTimer = 999
  return world
}

const normais = (p: PokeInstance) =>
  computeStatsAtLevel(SPECIES[p.speciesId], p.level, p.ivs, p.rarity, p.isShiny, p.nature)

describe('chefe com o dobro dos atributos', () => {
  beforeEach(() => { useGameStateStore.getState().resetToDefaults() })

  it('o chefe novo e o retomado do servidor dobram os seis atributos', () => {
    const gameState = useGameStateStore.getState()
    const novo = comChefe()
    stepWorld(novo, 0.01, gameState, { silent: true })
    const chefe = novo.enemies[0].poke
    for (const [chave, valor] of Object.entries(normais(chefe))) {
      expect(chefe.stats[chave as keyof typeof chefe.stats], chave).toBe(valor * FORCA_DO_CHEFE)
    }

    const retomado = comChefe()
    adotarProtetorDaAutoridade(retomado, { pendente: novo.protetorPendente!, resolvido: false })
    expect(retomado.enemies[0].poke.stats).toEqual(chefe.stats)
  })

  it('selvagem comum segue com os atributos normais', () => {
    const world = mundo('mata_e1')
    for (let i = 0; i < 50 && world.enemies.length === 0; i++) {
      stepWorld(world, 0.1, useGameStateStore.getState(), { silent: true })
    }
    const comum = world.enemies[0].poke
    expect(comum.stats).toEqual(normais(comum))
  })
})

describe('Velocidade apressa o passo', () => {
  it('sobe sempre, nunca desacelera e tem teto', () => {
    const fatores = [0, 10, 100, 200, 400, 5000].map(fatorDePasso)
    expect(fatores[0]).toBe(1)
    expect(fatores[2]).toBeCloseTo(1.2)
    expect(fatores[3]).toBeCloseTo(1.3)
    expect([...fatores].sort((a, b) => a - b)).toEqual(fatores)
    expect(fatores[5]).toBeLessThan(1 + GANHO_MAXIMO_DE_PASSO)
  })

  it('vale na caçada e nao vale em duelo', () => {
    const caca = mundo('mata_e1')
    caca.player!.poke.stats.speed = 200
    updateMovement(caca, 0.1)
    expect(caca.player!.moveSpeed).toBeGreaterThan(PLAYER_MOVE_SPEED * 1.2)

    const duelo = Object.values(MAPS).find((m) => m.encarada)!
    const arena = mundo(duelo.id)
    arena.player!.poke.stats.speed = 200
    updateMovement(arena, 0.1)
    expect(arena.player!.moveSpeed).toBe(PLAYER_MOVE_SPEED)
  })
})
