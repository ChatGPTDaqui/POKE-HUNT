// Nenhuma luta prende a hunt (23/12/2026): cura sem PP, luta arrastada,
// selvagem imune e morte sem credito.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { getAbility } from '@/data/abilities'
import { useGameStateStore } from '@/stores/gameStateStore'
import { CANSACO_COMECA, CANSACO_TOTAL, forcaDaCura, SELVAGEM_SEM_DANO_LIMITE } from './cansacoDaLuta'
import { createEnemyEntity, curarNaLuta, heal } from './entity'
import { ehCuraPura } from './ppDeCura'
import { buildMapWorld, stepWorld } from './simulation'
import { executarRodadaDeDuelo, tickRodadaDeDuelo } from './systems/rodadaDeDuelo'
import type { WorldState } from './types'

function luta(meus: string[], rival: string, dele: string[], nv = 40) {
  const rng = createRng(5)
  const poke = createPokeInstance(rng, 'rattata', nv)
  poke.unlockedAbilities = [...new Set([...poke.unlockedAbilities, ...meus])]
  poke.activeAbilities = meus
  const world = buildMapWorld('route_46', poke, { seed: 0, rng, counters: { entity: 1, effect: 1, pendingHit: 1 } })
  const player = world.player!
  const b = createPokeInstance(rng, rival, nv, { isShiny: false } as never)
  b.isShiny = false
  b.activeAbilities = dele
  const enemy = createEnemyEntity(world.counters, { poke: b, x: player.x + 60, y: player.y, encounterId: 'route_46_rattata' })
  world.enemies = [enemy]
  world.respawnTimer = 1e9
  return { world, player, enemy }
}
const passo = (world: Parameters<typeof stepWorld>[0]) => stepWorld(world, 1 / 30, useGameStateStore.getState(), { silent: true })

describe('luta sem fim', () => {
  beforeEach(() => useGameStateStore.getState().resetToDefaults())

  it('todo golpe que so cura gasta PP, inclusive os de codigo proprio', () => {
    for (const id of ['rest', 'wish', 'pain_split', 'ingrain', 'aqua_ring', 'recover']) expect(ehCuraPura(getAbility(id)!), id).toBe(true)
    expect(ehCuraPura(getAbility('giga_drain')!)).toBe(false)
  })

  it('a cura some aos poucos; a pocao nao', () => {
    expect(forcaDaCura(undefined)).toBe(1)
    expect(forcaDaCura(CANSACO_COMECA)).toBe(1)
    expect(forcaDaCura((CANSACO_COMECA + CANSACO_TOTAL) / 2)).toBeCloseTo(0.5)
    const { player } = luta(['tackle'], 'rattata', ['tackle'])
    player.poke.hp = 1
    player.tempoDeLuta = CANSACO_TOTAL
    expect(curarNaLuta(player, 20)).toBe(0)
    expect(player.poke.hp).toBe(1)
    heal(player, 20)
    expect(player.poke.hp).toBe(21)
  })

  it('o relogio da luta anda e recomeca com outro POKE em campo', () => {
    const { world, player, enemy } = luta(['growl', 'tackle'], 'snorlax', ['growl', 'tackle'])
    player.poke.stats = { ...player.poke.stats, hp: 9999 }
    for (let i = 0; i < 300; i++) { player.poke.hp = player.poke.stats.hp; passo(world) }
    expect(enemy.tempoDeLuta).toBeGreaterThan(2)
    expect(player.tempoDeLuta).toBe(enemy.tempoDeLuta)
    player.poke = { ...player.poke, uid: 'outro' }
    passo(world)
    expect(enemy.tempoDeLuta).toBeLessThan(0.1)
  })

  it('o selvagem que nao da pra ferir vai embora; o shiny fica', () => {
    for (const shiny of [false, true]) {
      const { world, player, enemy } = luta(['tackle'], 'gastly', ['spite'])
      enemy.poke.isShiny = shiny
      for (let i = 0; i < 30 * (SELVAGEM_SEM_DANO_LIMITE + 10); i++) {
        player.poke.hp = player.poke.stats.hp
        passo(world)
      }
      expect(world.enemies.some((e) => e.id === enemy.id), `shiny ${shiny}`).toBe(shiny)
      expect(enemy.deathHandled ?? false).toBe(false)
    }
  })

  it('morte por caminho sem credito ainda conta como abate', () => {
    const { world, enemy } = luta(['growl'], 'rattata', ['growl'])
    enemy.poke.hp = 0 // o que a confusao faz: tira a vida fora de resolveHit
    expect(passo(world)).toHaveLength(1)
    expect(enemy.deathHandled).toBe(true)
  })

  it('no duelo, quem nao tem golpe perde a vez em vez de parar a luta', () => {
    const rodada = { numero: 1, ordem: ['p', 'r'], indice: 0, espera: 0, golpes: {} }
    const p = { id: 'p', kind: 'player', globalCooldown: 0, poke: { hp: 9 } }
    const r = { id: 'r', kind: 'enemy', globalCooldown: 0, poke: { hp: 9 } }
    const world = { rodadaDeDuelo: rodada } as unknown as WorldState
    let agiu = 0
    for (let i = 0; i < 60 * 4; i++) {
      tickRodadaDeDuelo(world, 1 / 60)
      executarRodadaDeDuelo(world, p as never, [r as never], { velocidade: () => 1, escolher: () => null }, {
        jogador: () => {}, inimigo: () => { agiu++; r.globalCooldown = 3 },
      })
    }
    expect(agiu).toBe(1)
  })
})
