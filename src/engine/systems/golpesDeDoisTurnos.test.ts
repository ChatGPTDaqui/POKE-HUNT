// "Se o golpe tem 2 turnos deve ser na pratica tambem" (18/12/2026).
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, SPECIES } from '@/data/pokes'
import { getAbility, isDamagingAbility, TURNO_SEGUNDOS } from '@/data/abilities'
import { GOLPES_COM_ATRASO, GOLPES_COM_PREPARO, GOLPES_COM_RECARGA, turnosDoGolpe } from '@/data/golpesDeDoisTurnos'
import { DESENHOS_DE_PREPARO } from '@/render/preparoDoGolpe'
import { typedAoeMoveKey } from '@/data/typedAoeMoves'
import { createEnemyEntity } from '../entity'
import { buildMapWorld } from '../simulation'
import { tickAttackAnimTimers } from './animationSystem'
import { golpeErrou, updateCombat } from './combatSystem'

const DT = 0.05

/** Jogador com um golpe so contra um alvo que aguenta muito; o alvo nao age. */
function cena(golpe: string, { inimigoAge = false, duelo = false } = {}) {
  const rng = createRng(7)
  const poke = createPokeInstance(rng, 'charmander', 40)
  poke.unlockedAbilities = [...poke.unlockedAbilities, golpe]
  poke.activeAbilities = [golpe]
  poke.disabledAbilities = { [typedAoeMoveKey(SPECIES.charmander.type)]: true, basic_attack: true }
  const counters = { entity: 1, effect: 1, pendingHit: 1 }
  const world = buildMapWorld('route_46', poke, { seed: 0, rng, counters })
  world.rng = createRng(3)
  world.clima = null
  const player = world.player!
  player.poke.stats = { ...player.poke.stats, hp: 5000 }
  player.poke.hp = 5000
  const inimigo = createEnemyEntity(world.counters, { poke: createPokeInstance(rng, 'machop', 40), x: player.x + 20, y: player.y, encounterId: 'route_46_rattata' })
  inimigo.poke.stats = { ...inimigo.poke.stats, hp: 50000, speed: 1 }
  inimigo.poke.hp = 50000
  inimigo.poke.trait = 'guts' // No Guard furaria o esconderijo
  inimigo.state = 'engaged'
  inimigo.targetId = player.id
  player.state = 'engaged'
  world.enemies = [inimigo]
  world.mapDef = { ...world.mapDef!, passiveEnemies: !inimigoAge, encarada: duelo }
  const rodar = (segundos: number) => {
    for (let i = 0; i < Math.round(segundos / DT); i++) { updateCombat(world, DT); tickAttackAnimTimers(world, DT) }
  }
  /** Segundos ate o alvo perder HP (Infinity se nao perder). */
  const ateODano = (limite = 30) => {
    const hp = inimigo.poke.hp
    for (let t = 0; t < limite; t += DT) { rodar(DT); if (inimigo.poke.hp < hp) return t }
    return Infinity
  }
  return { world, player, inimigo, rodar, ateODano }
}

describe('golpes de dois turnos', () => {
  it('a tabela so tem golpe que existe e causa dano, e todo preparo tem desenho', () => {
    for (const id of [...Object.keys(GOLPES_COM_PREPARO), ...Object.keys(GOLPES_COM_ATRASO), ...GOLPES_COM_RECARGA]) {
      expect(isDamagingAbility(getAbility(id)), id).toBe(true)
    }
    expect([...DESENHOS_DE_PREPARO].sort()).toEqual(Object.keys(GOLPES_COM_PREPARO).sort())
  })

  it.each(Object.keys(GOLPES_COM_PREPARO).filter((id) => id !== 'bide'))('%s gasta um turno se preparando antes de bater', (id) => {
    const c = cena(id)
    c.rodar(DT * 2)
    expect(c.player.preparando?.abilityId).toBe(id)
    const t = c.ateODano()
    expect(t).toBeGreaterThanOrEqual(TURNO_SEGUNDOS * 0.95)
    expect(t).toBeLessThan(30)
  })

  it('Solar Beam sai direto no sol', () => {
    const c = cena('solar_beam')
    c.world.clima = { tipo: 'sol' } as never
    expect(c.ateODano()).toBeLessThan(TURNO_SEGUNDOS * 0.9)
    expect(turnosDoGolpe('solar_beam', 'sol')).toBe(1)
  })

  it('Skull Bash sobe a Defesa enquanto se prepara', () => {
    const c = cena('skull_bash')
    c.rodar(DT * 2)
    expect(c.player.estagios.def).toBe(1)
  })

  it('escondido, so o golpe certo alcanca', () => {
    const c = cena('dig')
    c.rodar(DT * 2)
    expect(golpeErrou(createRng(1), getAbility('thunderbolt')!, c.inimigo, c.player)).toBe(true)
    expect(golpeErrou(createRng(1), getAbility('swords_dance')!, c.inimigo, c.player)).toBe(false)
  })

  it('Focus Punch e cancelado se apanhar', () => {
    const c = cena('focus_punch')
    c.rodar(DT * 2)
    c.player.preparando!.dano = 10
    c.rodar(TURNO_SEGUNDOS)
    expect(c.inimigo.poke.hp).toBe(50000)
  })

  it('Bide aguenta dois turnos e devolve o dobro do que levou', () => {
    const c = cena('bide')
    c.rodar(DT * 2)
    c.player.preparando!.dano = 300
    expect(c.ateODano()).toBeGreaterThanOrEqual(TURNO_SEGUNDOS * 1.9)
    expect(50000 - c.inimigo.poke.hp).toBe(600)
  })

  it.each(Object.entries(GOLPES_COM_ATRASO))('%s cai %i turno(s) depois', (id, turnos) => {
    const c = cena(id)
    const t = c.ateODano()
    expect(t).toBeGreaterThanOrEqual(TURNO_SEGUNDOS * turnos * 0.95)
    expect(t).toBeLessThan(TURNO_SEGUNDOS * (turnos + 1))
  })

  it.each([...GOLPES_COM_RECARGA])('%s perde a vez seguinte', (id) => {
    const c = cena(id)
    expect(c.ateODano()).toBeLessThan(TURNO_SEGUNDOS)
    expect(c.player.globalCooldown).toBeGreaterThan(TURNO_SEGUNDOS)
  })

  it('no duelo a recarga custa uma vez inteira', () => {
    const c = cena('hyper_beam', { duelo: true, inimigoAge: true })
    for (let t = 0; t < 15 && c.inimigo.poke.hp === 50000; t += DT) c.rodar(DT)
    expect(c.player.perdeVez?.motivo).toBe('recarga')
    const hp = c.inimigo.poke.hp
    for (let t = 0; t < 15 && c.player.perdeVez; t += DT) c.rodar(DT)
    expect(c.player.perdeVez).toBeUndefined()
    // A vez passou em branco: so o aviso, nenhum dano.
    expect(c.world.effects.some((e) => 'text' in e && e.text === 'Recarregando')).toBe(true)
    expect(c.inimigo.poke.hp).toBe(hp)
  })
})
