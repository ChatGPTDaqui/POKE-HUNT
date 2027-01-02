// Habilidades de HUNT: as que nos jogos agem fora da luta (achar item, atrair
// selvagem) e que aqui viram bonus de loot, de captura e de spawn.
//
// VALEM DA EQUIPE INTEIRA (01/01/2027, pedido do dono): basta um POKE vivo com a
// habilidade, em campo ou na reserva. Repetida nao acumula: dois Frisk valem um.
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

/** Habilidades do POKE em campo e das reservas vivas (`world.banco`). */
export type TraitsDaEquipe = readonly (string | null)[]

/** Agem com o portador em campo OU na reserva. */
export const TRAITS_DE_CACADA: readonly string[] = [
  'arena_trap', 'shadow_tag', 'magnet_pull', 'frisk', 'pickup', 'honey_gather', 'pickpocket', 'illuminate',
]

/** A tabela de loot como a equipe a ve (Frisk sobe todas as chances). */
export function dropsComTrait(drops: MapItemDrop[], traits: TraitsDaEquipe): MapItemDrop[] {
  if (!traits.includes('frisk')) return drops
  return drops.map((d) => ({ ...d, chance: Math.min(1, d.chance * FRISK_MULTIPLICADOR) }))
}

/** Fator do tempo de respawn de selvagem com o portador na equipe. */
export function fatorDeRespawnPorTrait(traits: TraitsDaEquipe): number {
  return traits.includes('illuminate') ? ILLUMINATE_FATOR_DE_RESPAWN : 1
}
