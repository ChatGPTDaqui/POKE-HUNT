// 04/12/2026: no duelo, quem derruba o adversario volta pra frente da propria
// bola (casaNoDuelo.ts) em vez de passear a esmo ate o proximo entrar.
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, type PokeInstance } from '@/data/pokes'
import { criarMundoArena, stepArena } from '../arena'
import { isDead } from '../entity'
import { LIVE_SIM_STEP_SECONDS } from '../simulation'
import { CHEGOU_EM_CASA } from './casaNoDuelo'
import { POSE_DE_VITORIA } from './vitoriaDoDuelo'

const IV = { hp: 31, atkFis: 31, atkEsp: 31, def: 31, defEsp: 31, speed: 31 }
function time(seed: number, especies: string[], nivel: number): PokeInstance[] {
  const rng = createRng(seed)
  return especies.map((id) => createPokeInstance(rng, id, nivel, { ivs: { ...IV }, rarity: 'legendary' }))
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

describe('volta ao lugar no duelo', () => {
  it('o vencedor volta pra frente da propria bola no intervalo da troca, virado pro rival', () => {
    const world = criarMundoArena({
      semente: 5, meuTime: time(1, ['dragonite'], 80), rivalTime: time(2, ['rattata', 'rattata'], 5), nomeDoRival: 'R',
    })
    const arena = world.arena!
    // Ate o primeiro rival cair (o dragonite fica longe da propria bola).
    let i = 0
    for (; i < 60 * 60 && world.enemies.every((e) => !isDead(e)); i++) stepArena(world, LIVE_SIM_STEP_SECONDS)
    expect(world.enemies.some((e) => isDead(e))).toBe(true)
    // Intervalo da troca: ninguem vivo do outro lado. O jogador anda pra casa
    // (sem sortear nada) ate o proximo entrar, e espera a apresentacao parado.
    const longe = dist(world.player!, arena.meuSpawn)
    for (let k = 0; k < 60 * 3 && !world.enemies.some((e) => !isDead(e)); k++) stepArena(world, LIVE_SIM_STEP_SECONDS)
    expect(dist(world.player!, arena.meuSpawn)).toBeLessThan(longe - 60)
    expect(world.player!.state).not.toBe('wander')
    // Olha pro lado do rival (a bola verde fica a direita da amarela no palco).
    expect(Math.sign(world.player!.facing.x)).toBe(Math.sign(arena.rivalSpawn.x - arena.meuSpawn.x))
  })

  it('so comemora a vitoria depois de chegar em casa', () => {
    const world = criarMundoArena({
      semente: 9, meuTime: time(1, ['dragonite'], 80), rivalTime: time(2, ['rattata'], 5), nomeDoRival: 'R',
    })
    for (let i = 0; i < 60 * 60 && world.arena!.resultado === 'lutando'; i++) stepArena(world, LIVE_SIM_STEP_SECONDS)
    expect(world.arena!.resultado).toBe('vitoria')
    const comemorando = () => world.player!.animOverride === POSE_DE_VITORIA
    for (let k = 0; k < 60 * 4 && !comemorando(); k++) {
      // Enquanto nao comemora, ainda nao chegou.
      expect(dist(world.player!, world.arena!.meuSpawn)).toBeGreaterThan(CHEGOU_EM_CASA)
      stepArena(world, LIVE_SIM_STEP_SECONDS)
    }
    expect(world.player!.animOverride).toBe(POSE_DE_VITORIA)
    expect(dist(world.player!, world.arena!.meuSpawn)).toBeLessThanOrEqual(CHEGOU_EM_CASA)
  })
})
