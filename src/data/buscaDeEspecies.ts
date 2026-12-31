// Busca por qualquer palavra na Pokédex e na Wiki: nome, tipo, habilidade (nome
// e descrição), golpe, região e bioma. Cada palavra digitada tem que aparecer.
import { SPECIES } from './pokes'
import { getAbility } from './abilities'
import { traitsDaEspecie, nomeDaTrait } from './traits'
import { descricaoDaTrait } from './traitInfo'
import { regionOfSpecies, REGION_LABEL } from './regions'
import { BIOMAS } from './biomas'
import { SUB_BIOMA_ESPECIES } from './generated/subBiomas.generated'
import type { ElementType } from './generated/types'

const TIPO_EM_PT: Partial<Record<ElementType, string>> = {
  NORMAL: 'normal', FIRE: 'fogo', WATER: 'água', GRASS: 'planta', ELECTRIC: 'elétrico', ICE: 'gelo',
  FIGHTING: 'lutador', POISON: 'venenoso', GROUND: 'terra', FLYING: 'voador', PSYCHIC: 'psíquico',
  BUG: 'inseto', ROCK: 'pedra', GHOST: 'fantasma', DRAGON: 'dragão', DARK: 'sombrio', STEEL: 'aço', FAIRY: 'fada',
}

export const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export const palavrasDaBusca = (termo: string) => semAcento(termo).split(/\s+/).filter(Boolean)

let indice: Map<string, string> | null = null

function montar(): Map<string, string> {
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
  return new Map(Object.values(SPECIES).map((s) => {
    const traits = traitsDaEspecie(s.id)
    const idsDeTrait = traits ? [...traits.normais, ...(traits.oculta ? [traits.oculta] : [])] : []
    const textos = [
      s.name,
      ...[s.type, s.type2].flatMap((t) => (t ? [t, TIPO_EM_PT[t] ?? ''] : [])),
      ...idsDeTrait.flatMap((t) => [t.replace(/_/g, ' '), nomeDaTrait(t) ?? '', descricaoDaTrait(t)]),
      ...s.abilities.map((a) => getAbility(a.key)?.name ?? a.key),
      REGION_LABEL[regionOfSpecies(s.id)] ?? '',
      ...(biomasDa.get(s.id) ?? []),
    ]
    return [s.id, semAcento(textos.join(' | '))]
  }))
}

export function especieCombina(speciesId: string, palavras: string[]): boolean {
  indice ??= montar()
  const texto = indice.get(speciesId) ?? ''
  return palavras.every((p) => texto.includes(p))
}
