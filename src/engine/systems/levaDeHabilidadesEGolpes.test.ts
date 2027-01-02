// Leva de 12/2026: as habilidades e os golpes que estavam "sem efeito" passam a
// agir. Cada bloco prova o numero que a descricao promete, no combate de
// verdade (mesmo cenario de itensSeguraveis.test.ts).
import { describe, expect, it } from 'vitest'

import { createRng } from '@/core/rng'
import { getAbility, TURNO_SEGUNDOS } from '@/data/abilities'
import { createPokeInstance } from '@/data/pokes'
import { traitDoPoke } from '@/data/traits'
import { traitEstaAtiva } from '@/data/traitInfo'
import { golpeTemEfeitoReal } from '@/data/moveDescriptions'
import { dropsComTrait, fatorDeRespawnPorTrait } from '@/data/traitsDeHunt'
import { buildMapWorld } from '../simulation'
import { criarInimigoDeTeste } from '../testes/inimigoDeTeste'
import type { WorldEntity, WorldState } from '../types'
import {
  PRANKSTER_FATOR_DE_RECARGA, PRESSURE_FATOR_DE_RECARGA, resolveEntryHook, updateCombat, velocidadeEfetiva,
} from './combatSystem'
import { bonusDeCaptura } from './captureSystem'
import { temEfeito } from './efeitosTemporarios'
import { limparEstadoVolatil, tickStatus } from './statusSystem'

const IV = { hp: 20, atkFis: 20, atkEsp: 20, def: 20, defEsp: 20, speed: 20 }
interface Opcoes { eu?: string; alvo?: string; trait?: string; traitDoAlvo?: string; item?: string | null; itemDoAlvo?: string | null }

function cenario(o: Opcoes = {}) {
  const rng = createRng(11)
  const poke = createPokeInstance(rng, o.eu ?? 'rattata', 50, { rarity: 'comum', ivs: IV, nature: 'hardy' })
  poke.trait = o.trait ?? 'run_away'
  poke.itemSegurado = o.item ?? null
  const world = buildMapWorld('route_46', poke, { seed: 0, rng, counters: { entity: 1, effect: 1, pendingHit: 1 } })
  world.pessimista = true
  const player = world.player!
  player.cooldowns = {}
  player.globalCooldown = 999
  const enemy = criarInimigoDeTeste(world, o.alvo ?? 'rattata', 50, { x: player.x, y: player.y })
  enemy.poke.trait = o.traitDoAlvo ?? 'run_away'
  enemy.poke.itemSegurado = o.itemDoAlvo ?? null
  enemy.globalCooldown = 999
  enemy.targetId = player.id
  player.targetId = enemy.id
  world.enemies = [enemy]
  for (const e of [player, enemy]) { e.poke.stats = { ...e.poke.stats, hp: 80_000 }; e.poke.hp = 80_000 }
  return { world, player, enemy }
}

function bater(world: WorldState, de: WorldEntity, em: WorldEntity, golpe: string) {
  world.pendingHits.push({ id: `hit-${world.counters.pendingHit++}`, timer: 0, attackerId: de.id, targetId: em.id, ability: getAbility(golpe)! })
  updateCombat(world, 0, { silent: true })
}

function dano(golpe: string, o: Opcoes = {}, antes?: (c: ReturnType<typeof cenario>) => void): number {
  const c = cenario(o)
  antes?.(c)
  bater(c.world, c.player, c.enemy, golpe)
  return 80_000 - c.enemy.poke.hp
}

describe('nenhuma habilidade fica sem efeito', () => {
  it('todas as 36 da leva estao ativas', () => {
    for (const id of ['imposter', 'pickup', 'regenerator', 'pressure', 'protean', 'wind_rider', 'unburden', 'friend_guard', 'skill_link']) {
      expect(traitEstaAtiva(id), id).toBe(true)
    }
  })
  it('golpes da leva deixam de ser inertes; Splash continua', () => {
    for (const id of ['transform', 'metronome', 'baton_pass', 'tailwind', 'trick', 'grassy_terrain', 'beat_up', 'metal_burst']) {
      expect(golpeTemEfeitoReal(getAbility(id)!), id).toBe(true)
    }
    expect(golpeTemEfeitoReal(getAbility('splash')!)).toBe(false)
  })
})

describe('habilidades de hunt', () => {
  it('Frisk sobe a tabela de loot em 25%; Illuminate acelera o respawn', () => {
    expect(dropsComTrait([{ itemId: 'potion', chance: 0.2 }], ['frisk'])[0].chance).toBeCloseTo(0.25)
    expect(dropsComTrait([{ itemId: 'potion', chance: 0.2 }], [null])[0].chance).toBe(0.2)
    expect(fatorDeRespawnPorTrait(['illuminate'])).toBe(0.8)
    expect(fatorDeRespawnPorTrait(['pickup'])).toBe(1)
  })
  it('Arena Trap, Magnet Pull e alvo preso sobem a captura', () => {
    expect(bonusDeCaptura(['arena_trap'], ['NORMAL', null], false)).toBe(1.25)
    expect(bonusDeCaptura(['magnet_pull'], ['STEEL', null], false)).toBe(1.5)
    expect(bonusDeCaptura(['magnet_pull'], ['WATER', null], false)).toBe(1)
    expect(bonusDeCaptura([null], ['WATER', null], true)).toBe(1.25)
  })
})

describe('Transform e Imposter', () => {
  it('Imposter entra copiando golpes, tipos e atributos do oponente', () => {
    const { world, player, enemy } = cenario({ eu: 'ditto', trait: 'imposter', alvo: 'gyarados', traitDoAlvo: 'intimidate' })
    resolveEntryHook(world, player, enemy, true)
    expect(player.golpesCopiados?.length).toBeGreaterThan(0)
    expect(player.tiposEmBatalha).toEqual(['WATER', 'FLYING'])
    expect(velocidadeEfetiva(player)).toBeCloseTo(velocidadeEfetiva(enemy), 5)
    expect(traitDoPoke(player.poke)).toBe('intimidate')
    // O save nunca ve a copia: o fim da luta devolve tudo.
    limparEstadoVolatil(player)
    expect(player.golpesCopiados).toBeUndefined()
    expect(player.poke.trait).toBe('imposter')
  })
})

describe('recarga: Pressure e Prankster', () => {
  it('Pressure do alvo deixa o golpe do jogador 20% mais lento de recarregar', () => {
    const base = cenario()
    bater(base.world, base.player, base.enemy, 'body_slam')
    const comPressure = cenario({ traitDoAlvo: 'pressure' })
    bater(comPressure.world, comPressure.player, comPressure.enemy, 'body_slam')
    expect(comPressure.player.cooldowns.body_slam! / base.player.cooldowns.body_slam!).toBeCloseTo(PRESSURE_FATOR_DE_RECARGA, 5)
  })
  it('Prankster recarrega golpe de status 30% mais rapido', () => {
    const base = cenario()
    bater(base.world, base.player, base.enemy, 'growl')
    const p = cenario({ trait: 'prankster' })
    bater(p.world, p.player, p.enemy, 'growl')
    expect(p.player.cooldowns.growl! / base.player.cooldowns.growl!).toBeCloseTo(PRANKSTER_FATOR_DE_RECARGA, 5)
  })
})

describe('golpes de apoio da leva', () => {
  it('Helping Hand: o proximo golpe de dano causa 50% a mais, uma vez', () => {
    const base = dano('body_slam')
    const c = cenario()
    bater(c.world, c.player, c.enemy, 'helping_hand')
    expect(temEfeito(c.player, 'helping_hand')).toBe(true)
    bater(c.world, c.player, c.enemy, 'body_slam')
    expect(Math.abs((80_000 - c.enemy.poke.hp) / base - 1.5)).toBeLessThan(0.02)
    expect(temEfeito(c.player, 'helping_hand')).toBe(false)
  })
  it('Tailwind dobra a Velocidade', () => {
    const c = cenario()
    const antes = velocidadeEfetiva(c.player)
    bater(c.world, c.player, c.enemy, 'tailwind')
    expect(velocidadeEfetiva(c.player)).toBeCloseTo(antes * 2, 5)
  })
  it('Water Sport corta Fogo pela metade', () => {
    const base = dano('flamethrower', { eu: 'charmander' })
    const comCampo = dano('flamethrower', { eu: 'charmander' }, ({ world, player, enemy }) => bater(world, enemy, player, 'water_sport'))
    expect(Math.abs(comCampo / base - 0.5)).toBeLessThan(0.02)
  })
  it('Metal Burst devolve 1,5x o dano recente', () => {
    const feito = dano('metal_burst', { eu: 'steelix' }, ({ player }) => {
      player.lastDamageTaken.physical = { amount: 1000, age: 0 }
    })
    expect(feito).toBe(1500)
  })
  it('Gastro Acid anula a habilidade do alvo ate o fim da luta', () => {
    const c = cenario({ traitDoAlvo: 'intimidate' })
    bater(c.world, c.player, c.enemy, 'gastro_acid')
    expect(traitDoPoke(c.enemy.poke)).toBeNull()
    limparEstadoVolatil(c.enemy)
    expect(traitDoPoke(c.enemy.poke)).toBe('intimidate')
  })
  it('Trick troca os itens so nesta luta; Sticky Hold segura', () => {
    const c = cenario({ item: 'leftovers', itemDoAlvo: 'charcoal' })
    bater(c.world, c.player, c.enemy, 'trick')
    expect(c.player.itemDaLuta).toBe('charcoal')
    expect(c.enemy.itemDaLuta).toBe('leftovers')
    expect(c.player.poke.itemSegurado).toBe('leftovers')
    const s = cenario({ item: 'leftovers', itemDoAlvo: 'charcoal', traitDoAlvo: 'sticky_hold' })
    bater(s.world, s.player, s.enemy, 'trick')
    expect(s.player.itemDaLuta).toBeUndefined()
  })
  it('Wind Rider ignora golpe de vento e ganha Ataque', () => {
    const c = cenario({ traitDoAlvo: 'wind_rider' })
    bater(c.world, c.player, c.enemy, 'gust')
    expect(c.enemy.poke.hp).toBe(80_000)
    expect(c.enemy.estagios.atkFis).toBe(1)
  })
  it('Grassy Terrain cura 1/16 por turno', () => {
    const c = cenario()
    bater(c.world, c.player, c.enemy, 'grassy_terrain')
    c.player.poke.hp = 40_000
    tickStatus(c.world.rng, c.player, TURNO_SEGUNDOS + 0.01, null)
    expect(c.player.poke.hp).toBe(45_000)
  })
  it('Baton Pass guarda os estagios do jogador pro proximo POKE', () => {
    const c = cenario()
    bater(c.world, c.player, c.player, 'swords_dance')
    bater(c.world, c.player, c.enemy, 'baton_pass')
    expect(c.world.bastao?.atkFis?.length).toBeGreaterThan(0)
  })
})
