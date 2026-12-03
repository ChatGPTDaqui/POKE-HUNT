// Nome em português de cada tipo elemental, para texto de tela. O id do tipo
// (FIRE, WATER...) continua sendo a chave em todo o resto do jogo.
import type { ElementType } from './generated/types'

export const NOME_DO_TIPO: Record<ElementType, string> = {
  NORMAL: 'Normal', FIRE: 'Fogo', WATER: 'Água', ELECTRIC: 'Elétrico', GRASS: 'Planta',
  ICE: 'Gelo', FIGHTING: 'Lutador', POISON: 'Veneno', GROUND: 'Terra', FLYING: 'Voador',
  PSYCHIC: 'Psíquico', BUG: 'Inseto', ROCK: 'Pedra', GHOST: 'Fantasma', DRAGON: 'Dragão',
  DARK: 'Sombrio', STEEL: 'Aço', FAIRY: 'Fada',
}

export function nomeDoTipo(tipo: ElementType): string {
  return NOME_DO_TIPO[tipo] ?? tipo
}
