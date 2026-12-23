// Derrotados em coluna na lateral da arena (23/12/2026).
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { criarMundoArena } from '@/engine/arena'
import type { WorldState } from '@/engine/types'
import { CorposDoDuelo, DESLIZE_DO_CORPO, ESPERA_DO_CORPO, LADO_DA_COLUNA, lugarNaColuna } from './corposDoDuelo'

const LUGARES = { meu: { x: 350, y: 500 }, dele: { x: 350, y: 280 } }
const poke = (id: string, n: number) => createPokeInstance(createRng(n), id, 50, { uid: `${id}-${n}` })
const mundo = (): WorldState => criarMundoArena({
  semente: 1, meuTime: [poke('gengar', 1), poke('snorlax', 2)], rivalTime: [poke('pidgey', 3)], nomeDoRival: 'X',
})
const semDesvio = () => ({ x: 0, y: 0 })

describe('corpos do duelo', () => {
  it('cada lado tem a sua coluna, dentro da faixa que o celular mostra, e ela cresce para o meio', () => {
    const meu0 = lugarNaColuna(LUGARES, true, 0), dele0 = lugarNaColuna(LUGARES, false, 0)
    expect(Math.abs(meu0.x - 350)).toBeCloseTo(LADO_DA_COLUNA)
    expect(Math.sign(meu0.x - 350)).toBe(-Math.sign(dele0.x - 350))
    expect(lugarNaColuna(LUGARES, true, 5).y).toBeLessThan(meu0.y)
    expect(lugarNaColuna(LUGARES, false, 5).y).toBeGreaterThan(dele0.y)
  })

  it('cai no lugar, espera o desmaio e so depois desliza ate a coluna', () => {
    const w = mundo(), corpos = new CorposDoDuelo(), rival = w.enemies[0]
    rival.nascendo = false
    rival.poke.hp = 0
    corpos.atualizar(w, LUGARES, ESPERA_DO_CORPO / 2, semDesvio, false)
    expect(corpos.saiu(rival)).toBe(false)
    corpos.atualizar(w, LUGARES, ESPERA_DO_CORPO, semDesvio, false)
    expect(corpos.saiu(rival)).toBe(true)
    corpos.atualizar(w, LUGARES, DESLIZE_DO_CORPO, semDesvio, false)
    const alvo = lugarNaColuna(LUGARES, false, 0)
    expect(corpos.naColuna()[0].x).toBeCloseTo(alvo.x)
    expect(corpos.naColuna()[0].y).toBeCloseTo(alvo.y)
    // O motor nao sabe de nada.
    expect(rival.x).not.toBeCloseTo(alvo.x)
  })

  it('o meu POKE continua na coluna depois que o proximo entra na mesma entidade', () => {
    const w = mundo(), corpos = new CorposDoDuelo(), player = w.player!
    player.nascendo = false
    player.poke.hp = 0
    corpos.atualizar(w, LUGARES, 0.1, semDesvio, false)
    expect(corpos.meuCaido(player)).toBe(true)
    player.poke = w.arena!.meuTime[1]
    corpos.atualizar(w, LUGARES, 0.1, semDesvio, false)
    expect(corpos.naColuna().map((e) => e.poke.speciesId)).toEqual(['gengar'])
    expect(corpos.saiu(player)).toBe(false)
  })

  it('duelo novo comeca com as laterais vazias, e fora do duelo nao ha coluna', () => {
    const w = mundo(), corpos = new CorposDoDuelo()
    w.enemies[0].nascendo = false
    w.enemies[0].poke.hp = 0
    w.arena!.ticks = 500
    corpos.atualizar(w, LUGARES, 5, semDesvio, true)
    expect(corpos.naColuna()).toHaveLength(1)
    corpos.atualizar(mundo(), LUGARES, 0.1, semDesvio, true)
    expect(corpos.naColuna()).toHaveLength(0)
    corpos.atualizar(w, null, 0.1, semDesvio, true)
    expect(corpos.naColuna()).toHaveLength(0)
  })
})
