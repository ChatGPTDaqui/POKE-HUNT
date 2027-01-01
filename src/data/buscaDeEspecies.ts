// Busca por qualquer palavra, em todos os menus: espécie, POKE do jogador e item.
// Nome, tipo, habilidade (nome e descrição), golpe, região e bioma.
// Cada palavra digitada tem que aparecer.
import { SPECIES } from './pokes'
import { getAbility } from './abilities'
import { traitsDaEspecie, nomeDaTrait, traitDoPoke } from './traits'
import { descricaoDaTrait } from './traitInfo'
import { regionOfSpecies, REGION_LABEL } from './regions'
import { BIOMAS } from './biomas'
import { SUB_BIOMA_ESPECIES } from './generated/subBiomas.generated'
import { ITEMS } from './items'
import { naturezaDe } from './natures'
import { RARITIES } from './rarity'
import type { PokeInstance } from './pokes'
import type { ElementType } from './generated/types'

const TIPO_EM_PT: Partial<Record<ElementType, string>> = {
  NORMAL: 'normal', FIRE: 'fogo', WATER: 'água', GRASS: 'planta', ELECTRIC: 'elétrico', ICE: 'gelo',
  FIGHTING: 'lutador', POISON: 'venenoso', GROUND: 'terra', FLYING: 'voador', PSYCHIC: 'psíquico',
  BUG: 'inseto', ROCK: 'pedra', GHOST: 'fantasma', DRAGON: 'dragão', DARK: 'sombrio', STEEL: 'aço', FAIRY: 'fada',
}

export const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export const palavrasDaBusca = (termo: string) => semAcento(termo).split(/\s+/).filter(Boolean)

const textoDoTipo = (t: ElementType | null | undefined) => (t ? [t, TIPO_EM_PT[t] ?? ''] : [])

const textoDaTrait = (t: string) => [t.replace(/_/g, ' '), nomeDaTrait(t) ?? '', descricaoDaTrait(t)]

interface Indice {
  /** Tudo o que a espécie é, menos as habilidades que ela PODE ter. */
  base: Map<string, string>
  /** `base` + habilidades possíveis + onde vive: o que a Pokédex e o Mercado procuram. */
  completo: Map<string, string>
  /** `completo` sem região e bioma: nas Hunts o lugar é o próprio cartão. */
  semLocal: Map<string, string>
}

let indice: Indice | null = null

function montar(): Indice {
  const biomasDa = new Map<string, Set<string>>()
  for (const bioma of BIOMAS) {
    for (const sub of bioma.subBiomas) {
      for (const linha of (SUB_BIOMA_ESPECIES as Record<string, readonly unknown[]>)[sub.chave] ?? []) {
        const id = typeof linha === 'string' ? linha : (linha as { speciesId: string }).speciesId
        if (!biomasDa.has(id)) biomasDa.set(id, new Set())
        biomasDa.get(id)!.add(bioma.nome)
      }
    }
  }
  const base = new Map<string, string>()
  const completo = new Map<string, string>()
  const semLocal = new Map<string, string>()
  for (const s of Object.values(SPECIES)) {
    const textos = [
      s.name,
      ...textoDoTipo(s.type),
      ...textoDoTipo(s.type2),
      ...s.abilities.map((a) => getAbility(a.key)?.name ?? a.key),
    ]
    const locais = [REGION_LABEL[regionOfSpecies(s.id)] ?? '', ...(biomasDa.get(s.id) ?? [])]
    const traits = traitsDaEspecie(s.id)
    const idsDeTrait = traits ? [...traits.normais, ...(traits.oculta ? [traits.oculta] : [])] : []
    const comTraits = [...textos, ...idsDeTrait.flatMap(textoDaTrait)]
    base.set(s.id, semAcento([...textos, ...locais].join(' | ')))
    semLocal.set(s.id, semAcento(comTraits.join(' | ')))
    completo.set(s.id, semAcento([...comTraits, ...locais].join(' | ')))
  }
  return { base, completo, semLocal }
}

const contem = (texto: string, palavras: string[]) => palavras.every((p) => texto.includes(p))

export function especieCombina(speciesId: string, palavras: string[]): boolean {
  indice ??= montar()
  return contem(indice.completo.get(speciesId) ?? '', palavras)
}

export function especieCombinaNaHunt(speciesId: string, palavras: string[]): boolean {
  indice ??= montar()
  return contem(indice.semLocal.get(speciesId) ?? '', palavras)
}

/** Espécies que casam com o termo. Vai para o servidor filtrar a vitrine do Mercado. */
export function especiesQueCombinam(termo: string): string[] {
  const palavras = palavrasDaBusca(termo)
  return Object.keys(SPECIES).filter((id) => especieCombina(id, palavras))
}

/**
 * Um POKE que o jogador TEM: vale a habilidade dele (não as que a espécie pode
 * ter), mais golpes de TM, item segurado, natureza, raridade e shiny.
 */
export function pokeCombina(poke: PokeInstance, palavras: string[]): boolean {
  if (!palavras.length) return true
  indice ??= montar()
  const trait = traitDoPoke(poke)
  const textos = [
    indice.base.get(poke.speciesId) ?? '',
    ...(trait ? textoDaTrait(trait) : []),
    ...(poke.golpesDeMaquina ?? []).map((g) => getAbility(g)?.name ?? g),
    poke.itemSegurado ? ITEMS[poke.itemSegurado]?.name ?? '' : '',
    naturezaDe(poke)?.nome ?? '',
    RARITIES[poke.rarity]?.label ?? '',
    poke.isShiny ? 'shiny' : '',
  ]
  return contem(semAcento(textos.join(' | ')), palavras)
}

/** Item: nome, descrição e, nas TMs e pedras, o golpe e o tipo. */
export function itemCombina(itemId: string, palavras: string[]): boolean {
  if (!palavras.length) return true
  const item = ITEMS[itemId]
  if (!item) return false
  const golpe = item.kind === 'tm' ? getAbility(item.golpe) : null
  const textos = [
    item.name,
    item.description,
    ...(golpe ? [golpe.name, ...textoDoTipo(golpe.type)] : []),
    ...(item.kind === 'stone' ? textoDoTipo(item.stoneType) : []),
  ]
  return contem(semAcento(textos.join(' | ')), palavras)
}
