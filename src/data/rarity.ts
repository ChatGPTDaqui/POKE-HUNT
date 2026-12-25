// Rarity is an independent per-instance roll (same moment/spirit as the
// isShiny roll in createPokeInstance — see pokes.js), NOT tied to species:
// any POKE of any species can come out Comum or Mythic. Weights sum to 100
// (a plain percentage), stat/sell multipliers and tag colors per the user's
// spec. Hardcoded here rather than spreadsheet-driven (like SHINY_CHANCE_AT_
// MAX_CATCH_RATE) since it's a fixed 6-row table, not a single tunable
// scalar the "Balanceamento de economia" formula system is built for.
import { weightedPick } from '@/core/random'
import type { Rng } from '@/core/rng'

export type RarityKey = 'comum' | 'incomum' | 'raro' | 'ultra' | 'legendary' | 'mythic'

export interface RarityDef {
  key: RarityKey
  label: string
  weight: number
  statMultiplier: number
  sellMultiplier: number
  color: string
}

export const RARITIES: Record<RarityKey, RarityDef> = {
  comum: {
    key: 'comum', label: 'COMUM', weight: 69.04,
    statMultiplier: 1, sellMultiplier: 1, color: '#9aa0a6',
  },
  incomum: {
    key: 'incomum', label: 'INCOMUM', weight: 22.7,
    statMultiplier: 1.15, sellMultiplier: 3, color: '#4ade80',
  },
  raro: {
    key: 'raro', label: 'RARO', weight: 7,
    statMultiplier: 1.35, sellMultiplier: 10, color: '#60a5fa',
  },
  ultra: {
    key: 'ultra', label: 'ULTRA', weight: 1,
    statMultiplier: 1.7, sellMultiplier: 40, color: '#a78bfa',
  },
  legendary: {
    key: 'legendary', label: 'LEGENDARY', weight: 0.25,
    statMultiplier: 2.2, sellMultiplier: 150, color: '#d4a017',
  },
  mythic: {
    key: 'mythic', label: 'MYTHIC', weight: 0.01,
    // Prismatica (17/12/2026): `color` e so a cor SOLIDA de reserva, pra
    // misturas (color-mix) e pro que nao aceita gradiente. Quem pinta texto,
    // borda ou fundo passa por `textoDaCor`/`bordaDaCor`/`fundoDaCor`, e o canvas
    // por `corNoCanvas`.
    statMultiplier: 3, sellMultiplier: 600, color: '#c77dff',
  },
}

/** O arco-iris da raridade mitica. */
export const PRISMA = 'linear-gradient(100deg, #ff5d8f, #ffa94d, #ffe066, #69db7c, #4dabf7, #9775fa, #ff5d8f)'

type Estilo = Record<string, string>

const ehPrismatica = (cor: string | null | undefined) => cor === RARITIES.mythic.color

/** Texto na cor da raridade; a mitica vira texto em arco-iris. */
export function textoDaCor(cor: string | null | undefined): Estilo {
  if (!cor) return {}
  if (!ehPrismatica(cor)) return { color: cor }
  return { backgroundImage: PRISMA, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', backgroundSize: '200% 100%', animation: 'prisma-corre 4s linear infinite' }
}

/** Fundo (chip, barra, etiqueta) na cor da raridade. */
export function fundoDaCor(cor: string | null | undefined): Estilo {
  if (!cor) return {}
  return { background: ehPrismatica(cor) ? PRISMA : cor }
}

/**
 * Borda na cor da raridade. A mitica pinta o arco-iris por tras e cobre o miolo
 * com `dentro` (o fundo que o elemento ja tinha), entao o canto arredondado
 * continua valendo — `border-image` ignoraria o raio.
 */
export function bordaDaCor(cor: string | null | undefined, dentro = 'var(--color-n900)'): Estilo {
  if (!cor) return {}
  if (!ehPrismatica(cor)) return { borderColor: cor }
  return {
    borderColor: 'transparent',
    background: `linear-gradient(${dentro}, ${dentro}) 0 0 / 100% 100% padding-box, ${PRISMA} 0 0 / 200% 100% border-box`,
    animation: 'prisma-borda 4s linear infinite',
  }
}

/**
 * Moldura completa (src/raridade.css): aro em metal com brilho que cresce com a
 * raridade e gira de ultra pra cima. `dentro` e o fundo do miolo.
 */
export function molduraDaRaridade(
  poke: { rarity?: string | null } | null | undefined, dentro?: string,
): { 'data-raridade': RarityKey; style: Estilo } {
  return { 'data-raridade': rarityOf(poke).key, style: dentro ? { '--mr-dentro': dentro } : {} }
}

/** A mais rara de uma lista (o grupo da vitrine do Mercado mistura varias). */
export function raridadeMaisAlta(chaves: readonly string[] | null | undefined): RarityKey {
  return (chaves ?? []).reduce<RarityKey>((alta, r) => (rarityRank(r) > rarityRank(alta) ? r as RarityKey : alta), 'comum')
}

/** No canvas a mitica gira pelo arco-iris com o tempo. */
export function corNoCanvas(cor: string, agoraMs = performance.now()): string {
  return ehPrismatica(cor) ? `hsl(${Math.round(agoraMs / 8) % 360} 95% 70%)` : cor
}

const RARITY_LIST = Object.values(RARITIES)

/** `multiplicador` vale para tudo acima de Comum; o Comum cede o espaco. */
export function rollRarity(rng: Rng, multiplicador = 1): RarityKey {
  if (multiplicador === 1) return weightedPick(rng, RARITY_LIST, (r) => r.weight).key
  const comum = 100 - (100 - RARITIES.comum.weight) * multiplicador
  return weightedPick(rng, RARITY_LIST, (r) => (r.key === 'comum' ? comum : r.weight * multiplicador)).key
}

// Saves written before this feature shipped have no `rarity` field on their
// POKE instances — treat those (and any unrecognized key) as Comum rather
// than migrating every save on load.
export function rarityOf(poke: { rarity?: string | null } | null | undefined): RarityDef {
  const key = poke?.rarity as RarityKey | undefined
  return (key && RARITIES[key]) || RARITIES.comum
}

/**
 * Realce de log: a PALAVRA da raridade pintada com a cor dela.
 *
 * Correcao de comportamento pedida explicitamente: a versao anterior pintava o
 * NOME do POKE ("Sentret" saia azul quando o POKE era raro), o que confundia
 * duas informacoes numa so — quem le nao tem como saber se o azul fala da
 * especie ou da raridade. Agora quem recebe a cor e a propria palavra
 * ("RARO"), e o nome fica na cor normal da linha.
 *
 * Devolve um objeto estrutural (`{texto, cor}`) em vez de importar o tipo
 * `ToastRealce` da store — `data/` nao depende de `stores/`, e o formato e
 * pequeno o bastante pra o TypeScript casar sozinho.
 */
export function realceDaRaridade(
  poke: { rarity?: string | null } | null | undefined,
): { texto: string; cor: string } {
  const def = rarityOf(poke)
  return { texto: def.label, cor: def.color }
}

// Ordinal rank (common -> mythic), for sort UIs — distinct from `weight`,
// which runs the opposite direction (more common = higher weight).
export const RARITY_ORDER: RarityKey[] = ['comum', 'incomum', 'raro', 'ultra', 'legendary', 'mythic']

export function rarityRank(key: string | undefined | null): number {
  const idx = RARITY_ORDER.indexOf(key as RarityKey)
  return idx === -1 ? 0 : idx
}
