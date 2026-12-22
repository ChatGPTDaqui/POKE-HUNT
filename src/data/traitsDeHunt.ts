// Habilidades de HUNT: as que nos jogos agem fora da luta (achar item, atrair
// selvagem) e que aqui viram bonus de loot e de spawn do POKE que lutou.
//
// Por que existem: eram as habilidades "sem efeito" mais faceis de reler num
// idle. Pickup/Honey Gather achavam item depois da batalha; Illuminate atraia
// encontro; Frisk revelava item; Pickpocket roubava. Aqui o equivalente e o
// abate — o unico "depois da batalha" que este jogo tem.
//
// Tudo e PURO e sem RNG proprio: quem sorteia e `awardKillLoot`, com o RNG do
// mundo, e SO quando o portador tem a habilidade. Quem nao tem nao gasta
// numero nenhum da sequencia — o resto do jogo segue identico ao de antes.
import type { MapItemDrop } from './generated/types'

/** Pickup: chance de achar UM item extra da tabela de loot da sala. */
export const PICKUP_CHANCE = 0.1
/** Honey Gather: chance de achar uma Poção (o "mel" deste jogo). */
export const HONEY_GATHER_CHANCE = 0.1
export const HONEY_GATHER_ITEM = 'potion'
/** Pickpocket: chance de levar uma copia extra do primeiro item que caiu. */
export const PICKPOCKET_CHANCE = 0.15
/** Frisk: as chances da tabela de loot sobem nesta proporcao. */
export const FRISK_MULTIPLICADOR = 1.25
/** Illuminate: o respawn de selvagem fica neste fator do tempo normal. */
export const ILLUMINATE_FATOR_DE_RESPAWN = 0.8

/** A tabela de loot como o portador a ve (Frisk sobe todas as chances). */
export function dropsComTrait(drops: MapItemDrop[], trait: string | null | undefined): MapItemDrop[] {
  if (trait !== 'frisk') return drops
  return drops.map((d) => ({ ...d, chance: Math.min(1, d.chance * FRISK_MULTIPLICADOR) }))
}

/** Fator do tempo de respawn de selvagem com o portador em campo. */
export function fatorDeRespawnPorTrait(trait: string | null | undefined): number {
  return trait === 'illuminate' ? ILLUMINATE_FATOR_DE_RESPAWN : 1
}
