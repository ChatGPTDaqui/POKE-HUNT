// Chefe (Guardian, Lord e os lendarios das hunts BOSS) luta com o dobro dos seis
// atributos. O buff e da LUTA, e nao do POKE: capturado, ele recalcula os
// atributos do zero (captureSystem) e entra na Mochila com os normais.
import type { PokeInstance } from '@/data/pokes'

export const FORCA_DO_CHEFE = 2

export function comForcaDeChefe(poke: PokeInstance): PokeInstance {
  const s = poke.stats
  const stats = {
    hp: s.hp * FORCA_DO_CHEFE,
    atkFis: s.atkFis * FORCA_DO_CHEFE,
    atkEsp: s.atkEsp * FORCA_DO_CHEFE,
    def: s.def * FORCA_DO_CHEFE,
    defEsp: s.defEsp * FORCA_DO_CHEFE,
    speed: s.speed * FORCA_DO_CHEFE,
  }
  return { ...poke, stats, hp: stats.hp }
}
