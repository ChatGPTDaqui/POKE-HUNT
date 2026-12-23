// Pedido do dono: no duelo da pra ver o OUTRO jogador. Toda arena, no celular e
// no PC, mostra os dois treinadores entre o placar e a doca.
import { describe, expect, it } from 'vitest'
import { ARENAS_DE_DUELO, colisaoDaArenaDeDuelo } from '@/data/arenasDeDuelo'
import { enquadrarDuelo } from './cameraDoDuelo'
import { ALTURA_DO_BONECO, lugarNoDuelo } from './treinadorEmCampo'
import { DEFAULT_ZOOM } from './zoom'

const TELAS = [
  { nome: 'celular', w: 375, h: 812, topo: 215, base: 150 },
  { nome: 'celular deitado', w: 812, h: 375, topo: 110, base: 70 },
  { nome: 'pc', w: 1440, h: 900, topo: 150, base: 110 },
]

describe('camera do duelo', () => {
  it.each(TELAS)('$nome: os dois treinadores cabem na faixa livre em toda arena', ({ w, h, topo, base }) => {
    for (const a of ARENAS_DE_DUELO) {
      const c = colisaoDaArenaDeDuelo(a.arquivo)!
      const meu = lugarNoDuelo(c.spawnPoint, c.spawnInimigo!).pe
      const dele = lugarNoDuelo(c.spawnInimigo!, c.spawnPoint).pe
      const cam = enquadrarDuelo({ meu, dele }, { w, h }, { topo, base })
      const y = (mundo: number) => (mundo - cam.y) * cam.zoom
      expect(cam.zoom, a.id).toBeLessThan(DEFAULT_ZOOM)
      expect(y(dele.y - ALTURA_DO_BONECO), a.id).toBeGreaterThanOrEqual(topo)
      expect(y(meu.y), a.id).toBeLessThanOrEqual(h - base)
      expect((meu.x - cam.x) * cam.zoom, a.id).toBeCloseTo(w / 2)
    }
  })
})
