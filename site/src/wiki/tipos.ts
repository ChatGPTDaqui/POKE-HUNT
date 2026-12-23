// Nome de cada tipo por idioma, para as páginas de tipo e seus endereços. O
// português vem do jogo. Em espanhol, DARK é "Siniestro", o nome que se busca
// (o dicionário do jogo traduz "Sombrio" como o bioma).
import { NOME_DO_TIPO } from '@/data/nomesDosTipos'
import type { ElementType } from '@/data/generated/types'

const EN: Record<ElementType, string> = {
  NORMAL: 'Normal', FIRE: 'Fire', WATER: 'Water', ELECTRIC: 'Electric', GRASS: 'Grass',
  ICE: 'Ice', FIGHTING: 'Fighting', POISON: 'Poison', GROUND: 'Ground', FLYING: 'Flying',
  PSYCHIC: 'Psychic', BUG: 'Bug', ROCK: 'Rock', GHOST: 'Ghost', DRAGON: 'Dragon',
  DARK: 'Dark', STEEL: 'Steel', FAIRY: 'Fairy',
}
const ES: Record<ElementType, string> = {
  NORMAL: 'Normal', FIRE: 'Fuego', WATER: 'Agua', ELECTRIC: 'Eléctrico', GRASS: 'Planta',
  ICE: 'Hielo', FIGHTING: 'Lucha', POISON: 'Veneno', GROUND: 'Tierra', FLYING: 'Volador',
  PSYCHIC: 'Psíquico', BUG: 'Bicho', ROCK: 'Roca', GHOST: 'Fantasma', DRAGON: 'Dragón',
  DARK: 'Siniestro', STEEL: 'Acero', FAIRY: 'Hada',
}
export const NOMES_DOS_TIPOS = { pt: NOME_DO_TIPO, en: EN, es: ES }
export const slugDoTipo = (t: ElementType) => t.toLowerCase()
