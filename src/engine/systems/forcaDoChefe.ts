// Chefe (Guardian, Lord e os lendarios das hunts BOSS) luta com o dobro dos seis
// atributos, e todo inimigo do Pesadelo Profundo luta acima do proprio nivel. O
// buff e da LUTA, e nao do POKE: capturado, ele recalcula os atributos do zero
// (captureSystem) e entra na Mochila com os normais.
import type { PokeInstance } from '@/data/pokes'
import { profundoDoMapa } from '@/data/pesadeloProfundo'

export const FORCA_DO_CHEFE = 2

export function comForca(poke: PokeInstance, forca: number): PokeInstance {
  if (forca === 1) return poke
  const s = poke.stats
  const vezes = (n: number) => Math.round(n * forca)
  const stats = {
    hp: vezes(s.hp), atkFis: vezes(s.atkFis), atkEsp: vezes(s.atkEsp),
    def: vezes(s.def), defEsp: vezes(s.defEsp), speed: vezes(s.speed),
  }
  return { ...poke, stats, hp: stats.hp }
}

/** Quanto um inimigo desta hunt luta acima dos proprios atributos. */
export function forcaDoInimigo(mapId: string, chefe: boolean): number {
  return (chefe ? FORCA_DO_CHEFE : 1) * (profundoDoMapa(mapId)?.forca ?? 1)
}
