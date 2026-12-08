import { describe, expect, it } from 'vitest'
import { TIPOS_DE_GINASIO } from './ginasios'
import { ARENAS_DE_DUELO, arenaDoTipo, colisaoDaArenaDeDuelo, escolherArenaDeDuelo } from './arenasDeDuelo'
import { isCellBlocked, type MapDef } from './maps'

const comoMapa = (arquivo: string) => {
  const c = colisaoDaArenaDeDuelo(arquivo)!
  return { c, mapa: { collisionGrid: c.grid, colisaoDefineLimite: true, bounds: c.bounds } as unknown as MapDef }
}

describe('arenas de duelo', () => {
  it('todo tipo de ginasio tem a arena do proprio tipo', () => {
    for (const tipo of TIPOS_DE_GINASIO) expect(arenaDoTipo(tipo), tipo).toContain(`/arenas/${tipo.toLowerCase()}.jpg`)
  })

  it('cada arena: as duas bolas no campo, rival em cima, eu embaixo, fora do campo bloqueado', () => {
    for (const a of ARENAS_DE_DUELO) {
      const { c, mapa } = comoMapa(a.arquivo)
      const rival = c.spawnInimigo!
      expect(isCellBlocked(mapa, c.spawnPoint.x, c.spawnPoint.y), a.id).toBe(false)
      expect(isCellBlocked(mapa, rival.x, rival.y), a.id).toBe(false)
      expect(rival.y, a.id).toBeLessThan(c.spawnPoint.y)
      expect(isCellBlocked(mapa, 5, 5), a.id).toBe(true)
      expect(isCellBlocked(mapa, c.bounds.width - 5, c.bounds.height - 5), a.id).toBe(true)
      const distancia = c.spawnPoint.y - rival.y
      expect(distancia, a.id).toBeGreaterThan(250)
      expect(distancia, a.id).toBeLessThan(420)
    }
  })

  it('o sorteio do PvP e deterministico pela semente e usa varias arenas', () => {
    expect(escolherArenaDeDuelo(123)).toBe(escolherArenaDeDuelo(123))
    const vistas = new Set(Array.from({ length: 200 }, (_, i) => escolherArenaDeDuelo(i * 7919)))
    expect(vistas.size).toBeGreaterThan(12)
  })
})
