// Os 64 itens seguraveis (61 de 16/12/2026 + 3 Berries da leva de 12/2026), um a um, no combate de verdade (16/12/2026).
//
// Item que para de ser consultado falha calado: o POKE so bate um pouco menos.
// Por isso cada item tem a SUA prova aqui, com o numero exato, e o primeiro
// teste reprova item do catalogo sem prova.
import { describe, expect, it } from 'vitest'

import { createRng } from '@/core/rng'
import { getAbility, TURNO_SEGUNDOS } from '@/data/abilities'
import { ITENS_SEGURAVEIS } from '@/data/itensSeguraveis'
import { createPokeInstance } from '@/data/pokes'
import type { ElementType } from '@/data/generated/types'
import { cloneParaArena } from '../arena'
import { buildMapWorld } from '../simulation'
import { criarInimigoDeTeste } from '../testes/inimigoDeTeste'
import type { WorldEntity, WorldState } from '../types'
import { golpeErrou, resolveEntryHook, updateCombat, velocidadeEfetiva } from './combatSystem'
import { registrarUsoDoItem } from './itemSegurado'
import { tickStatus } from './statusSystem'

const IV = { hp: 20, atkFis: 20, atkEsp: 20, def: 20, defEsp: 20, speed: 20 }
interface Opcoes {
  eu?: string; alvo?: string; item?: string | null; itemDoAlvo?: string | null
  trait?: string; traitDoAlvo?: string; semente?: number; pessimista?: boolean
}

function cenario(o: Opcoes = {}) {
  const rng = createRng(o.semente ?? 11)
  const poke = createPokeInstance(rng, o.eu ?? 'rattata', 50, { rarity: 'comum', ivs: IV, nature: 'hardy' })
  poke.trait = o.trait ?? 'pickup'
  poke.itemSegurado = o.item ?? null
  const world = buildMapWorld('route_46', poke, { seed: 0, rng, counters: { entity: 1, effect: 1, pendingHit: 1 } })
  world.pessimista = o.pessimista ?? true
  const player = world.player!
  player.cooldowns = {}
  player.globalCooldown = 999
  const enemy = criarInimigoDeTeste(world, o.alvo ?? 'rattata', 50, { x: player.x, y: player.y })
  enemy.poke.trait = o.traitDoAlvo ?? 'pickup'
  enemy.poke.itemSegurado = o.itemDoAlvo ?? null
  enemy.globalCooldown = 999
  enemy.targetId = player.id
  player.targetId = enemy.id
  world.enemies = [enemy]
  for (const e of [player, enemy]) vida(e, 80_000)
  return { world, player, enemy }
}

function vida(e: WorldEntity, hp: number, max = hp) {
  e.poke.stats = { ...e.poke.stats, hp: max }
  e.poke.hp = hp
}

function bater(world: WorldState, de: WorldEntity, em: WorldEntity, golpe: string, extra: object = {}) {
  world.pendingHits.push({
    id: `hit-${world.counters.pendingHit++}`, timer: 0, attackerId: de.id, targetId: em.id, ability: getAbility(golpe)!, ...extra,
  })
  updateCombat(world, 0, { silent: true })
}

/** Dano de um golpe do jogador, sem critico nem variacao. */
function dano(golpe: string, o: Opcoes = {}): number {
  const { world, player, enemy } = cenario(o)
  bater(world, player, enemy, golpe)
  return 80_000 - enemy.poke.hp
}

/** Dano com o item dividido pelo dano sem ele. */
function razao(golpe: string, o: Opcoes, onde: 'item' | 'itemDoAlvo' = 'item'): number {
  return dano(golpe, o) / dano(golpe, { ...o, [onde]: null })
}
/** O dano e inteiro e pequeno: a folga e a do arredondamento. */
function esperar(golpe: string, o: Opcoes, mult: number, onde?: 'item' | 'itemDoAlvo') {
  const base = dano(golpe, { ...o, [onde ?? 'item']: null })
  expect(Math.abs(razao(golpe, o, onde) - mult)).toBeLessThan(3 / base + 0.005)
}

const GOLPE_DO_TIPO: Record<ElementType, string> = {
  NORMAL: 'body_slam', FIRE: 'flamethrower', WATER: 'surf', ELECTRIC: 'thunderbolt', GRASS: 'energy_ball', ICE: 'ice_beam',
  FIGHTING: 'brick_break', POISON: 'sludge_bomb', GROUND: 'earthquake', FLYING: 'drill_peck', PSYCHIC: 'psychic', BUG: 'x_scissor',
  ROCK: 'rock_slide', GHOST: 'shadow_ball', DRAGON: 'dragon_claw', DARK: 'crunch', STEEL: 'iron_head', FAIRY: 'moonblast',
}

function provaDeTipo(item: string) {
  const tipo = ITENS_SEGURAVEIS[item].efeito.poderPorTipo!.tipos[0]
  const alvo = tipo === 'GHOST' ? 'growlithe' : 'rattata'
  expect(getAbility(GOLPE_DO_TIPO[tipo])!.type).toBe(tipo)
  esperar(GOLPE_DO_TIPO[tipo], { item, alvo }, 1.2)
  expect(razao(GOLPE_DO_TIPO[tipo === 'WATER' ? 'FIRE' : 'WATER'], { item, alvo })).toBe(1)
}

/** Fracao de vezes em que `sorte` acontece. */
function taxa(n: number, sorte: (semente: number) => boolean): number {
  let sim = 0
  for (let i = 0; i < n; i++) if (sorte(i * 7919 + 1)) sim++
  return sim / n
}
function taxaDeErro(golpe: string, o: Opcoes, ajuste?: (p: WorldEntity, e: WorldEntity) => void): number {
  const { player, enemy } = cenario(o)
  ajuste?.(player, enemy)
  const rng = createRng(5)
  return taxa(6000, () => golpeErrou(rng, getAbility(golpe)!, player, enemy))
}
function taxaDeCritico(o: Opcoes): number {
  const { world, player, enemy } = cenario({ ...o, pessimista: false })
  const minimo = dano('body_slam', o)
  let criticos = 0
  for (let i = 0; i < 3000; i++) {
    enemy.poke.hp = 80_000
    bater(world, player, enemy, 'body_slam')
    // Sem critico o maximo e minimo / 0,85; com critico, pelo menos 1,5x o minimo.
    if (80_000 - enemy.poke.hp > minimo * 1.35) criticos++
  }
  return criticos / 3000
}
/** Um turno inteiro de status no jogador: devolve quanto o HP mudou. */
function turno(o: Opcoes, hp = 40_000, clima: WorldState['clima'] = null) {
  const { world, player } = cenario(o)
  player.poke.hp = hp
  world.clima = clima
  const r = tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01, clima?.tipo ?? null)
  return { mudou: player.poke.hp - r.dano - hp, player, r }
}
function climaDepoisDe(golpe: string, item: string | null): number {
  const { world, player, enemy } = cenario({ item })
  bater(world, player, enemy, golpe)
  return world.clima!.turnosRestantes
}
const provaDeClima = (item: string, golpe: string, outro: string) => {
  expect(climaDepoisDe(golpe, item)).toBeCloseTo(climaDepoisDe(golpe, null) * 1.6, 5)
  expect(climaDepoisDe(outro, item)).toBe(climaDepoisDe(outro, null))
}
function provaDeFlinch(item: string) {
  const acertou = (it: string | null, golpe: string) => taxa(1500, (semente) => {
    const { world, player, enemy } = cenario({ item: it, semente })
    enemy.globalCooldown = 0.5 // nao age agora; o flinch leva a 3
    bater(world, player, enemy, golpe)
    return enemy.globalCooldown > 1
  })
  expect(acertou(null, 'tackle')).toBe(0)
  expect(acertou(item, 'tackle')).toBeGreaterThan(0.07)
  expect(acertou(item, 'tackle')).toBeLessThan(0.13)
  expect(acertou(item, 'growl')).toBe(0)
}
const PROVAS: Record<string, () => void> = {
  ...Object.fromEntries(Object.values(ITENS_SEGURAVEIS).filter((i) => i.degrau === 'comum' && i.efeito.poderPorTipo).map((i) => [i.id, () => provaDeTipo(i.id)])),
  muscle_band: () => { esperar('body_slam', { item: 'muscle_band' }, 1.1); expect(razao('surf', { item: 'muscle_band' })).toBe(1) },
  wise_glasses: () => { esperar('surf', { item: 'wise_glasses' }, 1.1); expect(razao('body_slam', { item: 'wise_glasses' })).toBe(1) },
  wide_lens: () => {
    // Hydro Pump: 80% vira 88%.
    expect(taxaDeErro('hydro_pump', {})).toBeCloseTo(0.2, 1)
    expect(Math.abs(taxaDeErro('hydro_pump', { item: 'wide_lens' }) - 0.12)).toBeLessThan(0.02)
  },
  zoom_lens: () => {
    const com = (minha: number) => taxaDeErro('hydro_pump', { item: 'zoom_lens' }, (p) => { p.poke.stats.speed = minha })
    expect(Math.abs(com(1) - 0.04)).toBeLessThan(0.015)
    expect(Math.abs(com(900) - 0.2)).toBeLessThan(0.02)
  },
  quick_claw: () => {
    const { player } = cenario({ item: 'quick_claw' })
    const rng = createRng(3)
    const t = taxa(5000, () => { registrarUsoDoItem(rng, player, getAbility('tackle')!, 'alvo'); return player.garraNesteUso === true })
    expect(Math.abs(t - 0.2)).toBeLessThan(0.02)
    // E o golpe marcado resolve antes do inimigo mais rapido, que morre sem bater.
    const luta = (naFrente: boolean) => {
      const { world, player: p, enemy } = cenario({ item: 'quick_claw' })
      p.poke.stats.speed = 1
      enemy.poke.stats.speed = 500
      vida(enemy, 1)
      world.pendingHits.push({ id: 'b', timer: 0, attackerId: enemy.id, targetId: p.id, ability: getAbility('tackle')! })
      bater(world, p, enemy, 'tackle', { naFrente })
      return p.poke.hp
    }
    expect(luta(true)).toBe(80_000)
    expect(luta(false)).toBeLessThan(80_000)
  },
  heat_rock: () => provaDeClima('heat_rock', 'sunny_day', 'rain_dance'),
  damp_rock: () => provaDeClima('damp_rock', 'rain_dance', 'sunny_day'),
  smooth_rock: () => provaDeClima('smooth_rock', 'sandstorm', 'sunny_day'),
  icy_rock: () => {
    provaDeClima('icy_rock', 'hail', 'sunny_day')
    // Clima de habilidade tambem dura mais.
    const turnos = (item: string | null) => {
      const { world, player, enemy } = cenario({ item, trait: 'sand_stream' })
      resolveEntryHook(world, player, enemy, true)
      return world.clima!.turnosRestantes
    }
    expect(turnos('smooth_rock')).toBeCloseTo(turnos(null) * 1.6, 5)
  },
  light_clay: () => {
    const escudo = (golpe: string, qual: 'reflect' | 'lightScreen', item: string | null) => {
      const { world, player, enemy } = cenario({ item })
      bater(world, player, enemy, golpe)
      return player.escudos![qual]!
    }
    expect(escudo('reflect', 'reflect', 'light_clay')).toBeCloseTo(escudo('reflect', 'reflect', null) * 1.6, 5)
    expect(escudo('light_screen', 'lightScreen', 'light_clay')).toBeCloseTo(escudo('light_screen', 'lightScreen', null) * 1.6, 5)
  },
  big_root: () => {
    const cura = (item: string | null) => {
      const { world, player, enemy } = cenario({ item })
      player.poke.hp = 1000
      bater(world, player, enemy, 'giga_drain')
      return player.poke.hp - 1000
    }
    expect(cura('big_root') / cura(null)).toBeCloseTo(1.3, 1)
  },
  bright_powder: () => {
    expect(taxaDeErro('body_slam', {})).toBe(0)
    expect(Math.abs(taxaDeErro('body_slam', { itemDoAlvo: 'bright_powder' }) - 0.1)).toBeLessThan(0.015)
    expect(taxaDeErro('swords_dance', { itemDoAlvo: 'bright_powder' })).toBe(0)
  },
  safety_goggles: () => {
    const areia = { tipo: 'areia' as const, turnosRestantes: 9, origem: 'golpe' as const }
    expect(turno({}, 40_000, areia).mudou).toBeLessThan(0)
    expect(turno({ item: 'safety_goggles' }, 40_000, areia).mudou).toBe(0)
    const dorme = (itemDoAlvo: string | null) => {
      const { world, player, enemy } = cenario({ itemDoAlvo })
      bater(world, player, enemy, 'spore')
      return enemy.poke.status?.tipo
    }
    expect(dorme(null)).toBe('sleep')
    expect(dorme('safety_goggles')).toBeUndefined()
  },
  protective_pads: () => {
    const perdeu = (item: string | null, itemDoAlvo: string | null, traitDoAlvo?: string) => {
      const { world, player, enemy } = cenario({ item, itemDoAlvo, traitDoAlvo })
      bater(world, player, enemy, 'tackle')
      return 80_000 - player.poke.hp
    }
    expect(perdeu(null, null, 'rough_skin')).toBeGreaterThan(0)
    expect(perdeu('protective_pads', null, 'rough_skin')).toBe(0)
    expect(perdeu('protective_pads', 'rocky_helmet')).toBe(0)
  },
  scope_lens: () => { expect(Math.abs(taxaDeCritico({}) - 1 / 24)).toBeLessThan(0.015); expect(Math.abs(taxaDeCritico({ item: 'scope_lens' }) - 1 / 8)).toBeLessThan(0.025) },
  razor_claw: () => { expect(Math.abs(taxaDeCritico({ item: 'razor_claw' }) - 1 / 8)).toBeLessThan(0.025) },
  kings_rock: () => provaDeFlinch('kings_rock'),
  razor_fang: () => provaDeFlinch('razor_fang'),
  expert_belt: () => {
    esperar('brick_break', { item: 'expert_belt' }, 1.2)
    expect(razao('surf', { item: 'expert_belt' })).toBe(1)
  },
  shell_bell: () => {
    const { world, player, enemy } = cenario({ item: 'shell_bell' })
    player.poke.hp = 1000
    bater(world, player, enemy, 'body_slam')
    expect(player.poke.hp - 1000).toBe(Math.round((80_000 - enemy.poke.hp) / 8))
  },
  rocky_helmet: () => {
    const { world, player, enemy } = cenario({ itemDoAlvo: 'rocky_helmet' })
    bater(world, player, enemy, 'surf')
    expect(player.poke.hp).toBe(80_000)
    bater(world, player, enemy, 'tackle')
    expect(80_000 - player.poke.hp).toBe(Math.round(80_000 / 6))
  },
  focus_band: () => {
    const aguenta = (itemDoAlvo: string | null) => taxa(2000, (semente) => {
      const { world, player, enemy } = cenario({ itemDoAlvo, semente })
      vida(enemy, 5, 200)
      bater(world, player, enemy, 'body_slam')
      return enemy.poke.hp === 1
    })
    expect(aguenta(null)).toBe(0)
    expect(Math.abs(aguenta('focus_band') - 0.1)).toBeLessThan(0.025)
  },
  metronome: () => {
    const { world, player, enemy } = cenario({ item: 'metronome' })
    const danos = (golpe: string) => {
      registrarUsoDoItem(world.rng, player, getAbility(golpe)!, 'alvo')
      enemy.poke.hp = 80_000
      bater(world, player, enemy, golpe)
      return 80_000 - enemy.poke.hp
    }
    const serie = Array.from({ length: 8 }, () => danos('body_slam'))
    serie.forEach((d, i) => expect(Math.abs(d / serie[0] - Math.min(2, 1 + 0.2 * i))).toBeLessThan(0.05))
    // Golpe alternado no meio nao zera; alvo novo zera.
    danos('tackle')
    expect(Math.abs(danos('body_slam') / serie[0] - 2)).toBeLessThan(0.05)
    registrarUsoDoItem(world.rng, player, getAbility('body_slam')!, 'outro')
    enemy.poke.hp = 80_000
    bater(world, player, enemy, 'body_slam')
    expect(80_000 - enemy.poke.hp).toBe(serie[0])
  },
  black_sludge: () => {
    expect(turno({ eu: 'ekans', trait: 'intimidate', item: 'black_sludge' }).mudou).toBe(5000)
    expect(turno({ item: 'black_sludge' }).mudou).toBe(-10_000)
  },
  toxic_orb: () => {
    expect(turno({ item: 'toxic_orb' }).player.poke.status?.tipo).toBe('poison')
    expect(turno({ eu: 'ekans', item: 'toxic_orb' }).player.poke.status ?? null).toBeNull()
  },
  flame_orb: () => {
    expect(turno({ item: 'flame_orb' }).player.poke.status?.tipo).toBe('burn')
    expect(turno({ eu: 'growlithe', item: 'flame_orb' }).player.poke.status ?? null).toBeNull()
  },
  light_ball: () => {
    esperar('body_slam', { eu: 'pikachu', item: 'light_ball' }, 2)
    esperar('surf', { eu: 'pikachu', item: 'light_ball' }, 2)
    expect(razao('surf', { eu: 'raichu', item: 'light_ball' })).toBe(1)
  },
  thick_club: () => {
    for (const eu of ['cubone', 'marowak']) esperar('body_slam', { eu, item: 'thick_club' }, 2)
    expect(razao('surf', { eu: 'cubone', item: 'thick_club' })).toBe(1)
    expect(razao('body_slam', { item: 'thick_club' })).toBe(1)
  },
  stick: () => { expect(taxaDeCritico({ eu: 'farfetch_d', item: 'stick' })).toBeGreaterThan(0.32); expect(taxaDeCritico({ item: 'stick' })).toBeLessThan(0.07) },
  metal_powder: () => {
    esperar('body_slam', { alvo: 'ditto', itemDoAlvo: 'metal_powder' }, 0.5, 'itemDoAlvo')
    expect(razao('surf', { alvo: 'ditto', itemDoAlvo: 'metal_powder' }, 'itemDoAlvo')).toBe(1)
  },
  quick_powder: () => {
    const v = (eu: string, item: string | null) => velocidadeEfetiva(cenario({ eu, item }).player)
    expect(v('ditto', 'quick_powder') / v('ditto', null)).toBeCloseTo(2, 1)
    expect(v('rattata', 'quick_powder')).toBe(v('rattata', null))
  },
  deep_sea_tooth: () => { esperar('surf', { eu: 'clamperl', item: 'deep_sea_tooth' }, 2); expect(razao('surf', { item: 'deep_sea_tooth' })).toBe(1) },
  deep_sea_scale: () => esperar('psychic', { alvo: 'clamperl', itemDoAlvo: 'deep_sea_scale' }, 0.5, 'itemDoAlvo'),
  soul_dew: () => {
    for (const eu of ['latios', 'latias']) for (const g of ['psychic', 'dragon_claw']) esperar(g, { eu, item: 'soul_dew' }, 1.2)
    expect(razao('psychic', { item: 'soul_dew' })).toBe(1)
  },
  life_orb: () => {
    esperar('body_slam', { item: 'life_orb' }, 1.3)
    const custo = (trait: string | undefined, golpe: string) => {
      const { world, player, enemy } = cenario({ item: 'life_orb', trait })
      bater(world, player, enemy, golpe)
      return 80_000 - player.poke.hp
    }
    expect(custo(undefined, 'body_slam')).toBe(8000)
    expect(custo(undefined, 'growl')).toBe(0)
    expect(custo('magic_guard', 'body_slam')).toBe(0)
    expect(custo('sheer_force', 'body_slam')).toBe(0)
    expect(custo('sheer_force', 'tackle')).toBe(8000)
    // Area: dois alvos, um custo so.
    const { world, player, enemy } = cenario({ item: 'life_orb' })
    const outro = criarInimigoDeTeste(world, 'rattata', 50, { x: player.x, y: player.y })
    vida(outro, 80_000)
    world.enemies.push(outro)
    registrarUsoDoItem(world.rng, player, getAbility('surf')!, 'alvo')
    for (const alvo of [enemy, outro]) bater(world, player, alvo, 'surf', { uso: player.usosDeGolpe })
    expect(80_000 - player.poke.hp).toBe(8000)
  },
  choice_band: () => { esperar('body_slam', { item: 'choice_band' }, 1.5); expect(razao('surf', { item: 'choice_band' })).toBe(1) },
  choice_specs: () => { esperar('surf', { item: 'choice_specs' }, 1.5); expect(razao('body_slam', { item: 'choice_specs' })).toBe(1) },
  choice_scarf: () => {
    expect(velocidadeEfetiva(cenario({ item: 'choice_scarf' }).player) / velocidadeEfetiva(cenario().player)).toBeCloseTo(1.5, 1)
  },
  leftovers: () => {
    expect(turno({ item: 'leftovers' }).mudou).toBe(5000)
    expect(turno({ item: 'leftovers' }, 80_000).mudou).toBe(0)
    expect(turno({}).mudou).toBe(0)
  },
  eviolite: () => {
    for (const g of ['body_slam', 'surf']) {
      esperar(g, { itemDoAlvo: 'eviolite' }, 1 / 1.5, 'itemDoAlvo')
      expect(razao(g, { alvo: 'raticate', itemDoAlvo: 'eviolite' }, 'itemDoAlvo')).toBe(1)
    }
  },
  assault_vest: () => {
    esperar('surf', { itemDoAlvo: 'assault_vest' }, 1 / 1.5, 'itemDoAlvo')
    expect(razao('body_slam', { itemDoAlvo: 'assault_vest' }, 'itemDoAlvo')).toBe(1)
  },
  // Os dois de recompensa provam o numero em economySystem / simulation.
  amulet_coin: () => expect(ITENS_SEGURAVEIS.amulet_coin.efeito.ouro).toBe(1.25),
  lucky_egg: () => expect(ITENS_SEGURAVEIS.lucky_egg.efeito.expDoPoke).toBe(1.5),
  // Berries (leva 12/2026): uma mordida por luta, com metade do HP ou menos.
  oran_berry: () => provaDeBerry('oran_berry', 12_000),
  sitrus_berry: () => provaDeBerry('sitrus_berry', 20_000),
  lum_berry: () => {
    const { world, player } = cenario({ item: 'lum_berry' })
    player.poke.status = { tipo: 'burn', turnosRestantes: 5 }
    tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01, null)
    expect(player.poke.status).toBeNull()
    // Comeu: o segundo status da mesma luta fica.
    player.poke.status = { tipo: 'paralysis', turnosRestantes: 5 }
    tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01, null)
    expect(player.poke.status?.tipo).toBe('paralysis')
  },
}

function provaDeBerry(item: string, cura: number) {
  const { world, player } = cenario({ item })
  player.poke.hp = 40_000
  tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01, null)
  expect(player.poke.hp).toBe(40_000 + cura)
  // Acima da metade nao come; e depois de comer nao come de novo.
  player.poke.hp = 40_000
  tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01, null)
  expect(player.poke.hp).toBe(40_000)
  const acima = cenario({ item })
  acima.player.poke.hp = 60_000
  tickStatus(acima.world.rng, acima.player, TURNO_SEGUNDOS + 0.01, null)
  expect(acima.player.poke.hp).toBe(60_000)
}

describe('cada item seguravel faz o que a descricao diz', () => {
  it('o catalogo tem 64 itens e nenhum sem prova', () => {
    expect(Object.keys(ITENS_SEGURAVEIS)).toHaveLength(64)
    expect(Object.keys(ITENS_SEGURAVEIS).filter((id) => !PROVAS[id])).toEqual([])
  })
  for (const [id, prova] of Object.entries(PROVAS)) it(id, prova)
})

/** Roda a luta de verdade, com a IA escolhendo, e conta os golpes do jogador. */
function lutar(item: string | null, golpes: string[], segundos: number, alvo = 'rattata', rotacao = false) {
  const { world, player, enemy } = cenario({ item, alvo })
  player.globalCooldown = 0
  player.poke.activeAbilities = golpes
  player.poke.unlockedAbilities = golpes
  player.poke.rotacaoDeGolpes = rotacao
  player.state = enemy.state = 'engaged'
  const usados: string[] = []
  let visto = 0
  for (let t = 0; t < segundos; t += 0.05) {
    updateCombat(world, 0.05, { silent: true })
    for (const h of world.pendingHits) {
      const n = Number(h.id.split('-')[1])
      if (h.attackerId === player.id && n >= visto) { usados.push(h.ability.id); visto = n + 1 }
    }
  }
  return { usados, player, enemy }
}

describe('combinacoes', () => {
  const ARSENAL = ['body_slam', 'surf', 'swords_dance', 'tackle']
  it('Choice Band so usa golpe fisico, Specs so especial, e sem item a IA mistura', () => {
    expect(new Set(lutar(null, ARSENAL, 60).usados).size).toBeGreaterThan(1)
    expect([...new Set(lutar('choice_band', ARSENAL, 60).usados)].sort()).toEqual(['body_slam', 'tackle'])
    expect([...new Set(lutar('choice_specs', ARSENAL, 60).usados)]).toEqual(['surf'])
    expect(lutar('choice_scarf', ['thunder_wave', 'body_slam'], 60, 'rattata', true).usados).not.toContain('thunder_wave')
  })
  it('Choice sem golpe da categoria nao trava a luta', () => {
    expect(lutar('choice_specs', ['body_slam', 'tackle'], 60).usados.length).toBeGreaterThan(3)
  })
  it('Metronome cresce numa luta de verdade', () => {
    const { player } = lutar('metronome', ARSENAL, 40)
    expect(Math.max(...Object.values(player.repeticaoDoItem!.usos))).toBeGreaterThan(2)
  })
  it('Assault Vest nunca usa golpe de status', () => {
    const com = (item: string | null) => lutar(item, ['thunder_wave', 'body_slam'], 60, 'rattata', true).usados
    expect(com(null)).toContain('thunder_wave')
    expect(com('assault_vest')).not.toContain('thunder_wave')
    expect(com('assault_vest').length).toBeGreaterThan(3)
  })
  it('Embargo desliga o item', () => {
    const { world, player, enemy } = cenario({ item: 'life_orb' })
    player.embargoRestante = 5
    bater(world, player, enemy, 'body_slam')
    expect(80_000 - enemy.poke.hp).toBe(dano('body_slam'))
    expect(player.poke.hp).toBe(80_000)
  })
  it('Guts ignora o corte fisico da queimadura e ainda ganha 50%; sem Guts, metade', () => {
    const bate = (trait: string, queimado: boolean) => {
      const { world, player, enemy } = cenario({ trait })
      player.poke.status = queimado ? { tipo: 'burn', turnosRestantes: null } : null
      enemy.poke.stats = { ...enemy.poke.stats, hp: 80_000 }
      enemy.poke.hp = 80_000
      bater(world, player, enemy, 'body_slam')
      return 80_000 - enemy.poke.hp
    }
    expect(bate('guts', true) / bate('guts', false)).toBeCloseTo(1.5, 1)
    expect(bate('pickup', true) / bate('pickup', false)).toBeCloseTo(0.5, 1)
  })
  it('Toxic Orb liga Guts', () => {
    expect(dano('body_slam', { trait: 'guts', item: 'toxic_orb' })).toBe(dano('body_slam', { trait: 'guts' }))
    const { world, player, enemy } = cenario({ trait: 'guts', item: 'toxic_orb' })
    tickStatus(world.rng, player, TURNO_SEGUNDOS + 0.01)
    bater(world, player, enemy, 'body_slam')
    expect((80_000 - enemy.poke.hp) / dano('body_slam')).toBeCloseTo(1.5, 1)
  })
  it('Life Orb pode derrubar quem usa', () => {
    const { world, player, enemy } = cenario({ item: 'life_orb' })
    player.poke.hp = 10
    bater(world, player, enemy, 'body_slam')
    expect(player.poke.hp).toBe(0)
    expect(player.fainted).toBe(true)
  })
  it('PvP e ginasio ignoram o item', () => {
    expect(cloneParaArena(cenario({ item: 'life_orb' }).player.poke).itemSegurado).toBeNull()
  })
  it('item neutro nao muda a sequencia de RNG da luta', () => {
    const a = lutar(null, ARSENAL, 30), b = lutar('light_clay', ARSENAL, 30)
    expect(b.usados).toEqual(a.usados)
    expect(b.enemy.poke.hp).toBe(a.enemy.poke.hp)
  })
})
