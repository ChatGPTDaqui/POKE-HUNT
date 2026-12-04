// O LUGAR DE CADA LADO NO DUELO (04/12/2026, pedido do dono junto da nova
// coreografia: "o que o pokemon vai fazer apos derrotar o poke inimigo, se vai
// retornar ao local apropriado").
//
// ANTES: no intervalo entre um POKE caido e o proximo entrar, o vencedor sem
// alvo caia no `wander` da hunt e saia passeando a esmo pela arena (sorteando
// destinos com `world.rng`). O substituto nascia na bola e tinha de ir buscar o
// vencedor onde quer que ele tivesse parado.
//
// AGORA: no duelo (`mapDef.encarada`), quem fica sem adversario volta andando
// pra frente da PROPRIA bola e espera la, virado pro lado do rival — como nos
// jogos, cada um no seu canto. O jogador usa a bola amarela (arena: `meuSpawn`;
// Lance: a pintada na arte), o rival a dele (`spawnPoint`).
//
// E motor, nao desenho: cliente e servidor rodam o mesmo passo, e a volta nao
// sorteia nada. Nao mexe em dano, ordem nem regra: so em onde o proximo
// encontro comeca.
import { spawnInimigoParaSala, spawnPointParaSala } from '@/data/maps'
import type { Point, WorldState } from '../types'

/** Mais perto que isto da casa (px de mundo) = chegou. Acima do ARRIVE_THRESHOLD (4) do movimento. */
export const CHEGOU_EM_CASA = 6

export interface CasaNoDuelo {
  /** Onde o POKE do jogador espera. */
  meu: Point
  /** Onde o do rival espera (pra onde o jogador olha). */
  dele: Point
}

/** As duas casas do duelo atual, ou `null` fora de duelo / sem bola pintada. */
export function casasDoDuelo(world: Pick<WorldState, 'mapDef' | 'arena' | 'sala'>): CasaNoDuelo | null {
  const mapDef = world.mapDef
  if (!mapDef?.encarada) return null
  if (world.arena) return { meu: world.arena.meuSpawn, dele: world.arena.rivalSpawn }
  const meu = spawnPointParaSala(mapDef.id, world.sala)
  const dele = spawnInimigoParaSala(mapDef.id, world.sala)
  return meu && dele ? { meu, dele } : null
}

/** Ja esta na casa? */
export function estaEmCasa(corpo: Point, casa: Point): boolean {
  return Math.hypot(corpo.x - casa.x, corpo.y - casa.y) <= CHEGOU_EM_CASA
}

/** Vira o corpo pra `para` (sem mudar a posicao). */
export function olharPara(corpo: Point & { facing: Point }, para: Point): void {
  const dx = para.x - corpo.x, dy = para.y - corpo.y
  const n = Math.hypot(dx, dy)
  if (n > 0) corpo.facing = { x: dx / n, y: dy / n }
}
