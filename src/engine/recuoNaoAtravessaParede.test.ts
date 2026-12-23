import { describe, expect, it } from 'vitest'

import { COLLISION_GRID_CELL_SIZE as C } from '@/data/collisionConstants'
import type { MapDef } from '@/data/maps'
import { recuarAteParede } from './systems/corpoNoMapa'

// Roar, Whirlwind, Teleport e Volt Switch saltavam direto pro destino: o POKE
// caia dentro de parede e ficava preso ate o fim da sala.
const mapa = (fileira: string) => ({
  bounds: { width: fileira.length * C, height: 3 * C },
  collisionGrid: [fileira, fileira, fileira],
}) as unknown as MapDef

describe('recuo de golpe respeita parede', () => {
  it('para antes da parede, mesmo com chao livre do outro lado', () => {
    const corpo = { x: 30, y: 30, radius: 5 }
    recuarAteParede(corpo, 1, 0, 100, mapa('0000100000'))
    expect(corpo.x).toBeGreaterThan(60)
    expect(corpo.x).toBeLessThan(4 * C)
  })

  it('anda a distancia inteira com o caminho livre, em qualquer escala de direcao', () => {
    const corpo = { x: 30, y: 30, radius: 5 }
    recuarAteParede(corpo, 7, 0, 100, mapa('0000000000'))
    expect(corpo.x).toBeCloseTo(130)
  })

  it('sem mapa, so respeita a borda', () => {
    const corpo = { x: 30, y: 30, radius: 14 }
    recuarAteParede(corpo, -1, 0, 100, null)
    expect(corpo.x).toBe(14)
  })
})
