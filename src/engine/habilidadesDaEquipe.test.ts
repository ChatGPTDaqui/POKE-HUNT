// 01/01/2027: habilidade de caçada vale da RESERVA. O teste passa pela simulação
// de verdade (`stepWorld` monta o banco, `handleEnemyDefeated` paga), porque as
// funções puras já funcionavam quando o motor só olhava o POKE em campo.
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { ILLUMINATE_FATOR_DE_RESPAWN, TRAITS_DE_CACADA } from '@/data/traitsDeHunt'
import { descricaoDaTrait } from '@/data/traitInfo'
import { useGameStateStore } from '@/stores/gameStateStore'
import { buildMapWorld, handleEnemyDefeated, stepWorld } from './simulation'

const ABATES = 600

function mundo(traitDaReserva: string | null, { mapa = 'mata_e1', hpDaReserva = 1 } = {}) {
  const ativo = { ...createPokeInstance(createRng(7), 'rattata', 40), trait: 'run_away' }
  const reserva = { ...createPokeInstance(createRng(8), 'rattata', 40), trait: traitDaReserva ?? 'run_away' }
  reserva.hp *= hpDaReserva
  useGameStateStore.setState({ team: [ativo, reserva] })
  const world = buildMapWorld(mapa, ativo, { seed: 0, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
  stepWorld(world, 0.01, useGameStateStore.getState(), { silent: true })
  return world
}

/** Mesmas sementes nos dois lados: o que muda é só a habilidade da reserva. */
function cacar(trait: string | null, opcoes?: { hpDaReserva?: number; especie?: string }) {
  const world = mundo(trait, opcoes)
  const alvo = world.enemies.find((e) => !e.isProtetor)!
  if (opcoes?.especie) alvo.poke = createPokeInstance(createRng(9), opcoes.especie, 5)
  let itens = 0, pocoes = 0, capturas = 0
  for (let i = 0; i < ABATES; i++) {
    world.rng = createRng(1000 + i)
    const r = handleEnemyDefeated(world, alvo, useGameStateStore.getState(), { silent: true })
    itens += r.droppedItems.length
    pocoes += r.droppedItems.filter((id) => id === 'potion').length
    if (r.captured) capturas++
  }
  return { itens, pocoes, capturas }
}

describe('habilidade de caçada na reserva', () => {
  beforeEach(() => {
    const gs = useGameStateStore.getState()
    gs.resetToDefaults()
    gs.setAutoToggle('autoCatch', true)
    gs.addItem('poke_ball', 100_000)
  })

  it.each(['arena_trap', 'shadow_tag'])('%s aumenta as capturas', (trait) => {
    expect(cacar(trait).capturas).toBeGreaterThan(cacar(null).capturas)
  })

  it('magnet_pull só ajuda contra Aço', () => {
    expect(cacar('magnet_pull', { especie: 'magnemite' }).capturas).toBeGreaterThan(cacar(null, { especie: 'magnemite' }).capturas)
    expect(cacar('magnet_pull', { especie: 'rattata' }).capturas).toBe(cacar(null, { especie: 'rattata' }).capturas)
  })

  it.each(['frisk', 'pickup', 'pickpocket'])('%s aumenta os itens', (trait) => {
    expect(cacar(trait).itens).toBeGreaterThan(cacar(null).itens)
  })

  it('honey_gather acha Poção', () => {
    expect(cacar('honey_gather').pocoes).toBeGreaterThan(cacar(null).pocoes + ABATES * 0.05)
  })

  it('illuminate encurta a volta dos selvagens', () => {
    const espera = (trait: string | null) => {
      const world = mundo(trait)
      world.enemies = []
      world.respawnTimer = 0
      stepWorld(world, 0.01, useGameStateStore.getState(), { silent: true })
      return world.respawnTimer!
    }
    expect(espera('illuminate') / espera(null)).toBeCloseTo(ILLUMINATE_FATOR_DE_RESPAWN, 5)
  })

  it('reserva desmaiada não conta', () => {
    expect(cacar('honey_gather', { hpDaReserva: 0 })).toEqual(cacar(null, { hpDaReserva: 0 }))
  })
})

it('a descrição diz que vale em campo ou na reserva', () => {
  for (const t of [...TRAITS_DE_CACADA, 'telepathy']) expect(descricaoDaTrait(t), t).toMatch(/^Em campo ou na reserva: /)
  for (const t of ['friend_guard', 'healer']) expect(descricaoDaTrait(t), t).toMatch(/^Da reserva da equipe, na caçada: /)
})
