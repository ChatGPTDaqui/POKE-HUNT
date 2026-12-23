// Endereços da Wiki e das Dicas em cada idioma. A chave é o slug em português,
// que é também o endereço da página em português; os textos linkam sempre para o
// caminho em português e `caminho()` troca pelo do idioma da página.
import { ROUTES } from './i18n.mjs'
import { POSTS } from './blog/posts'
import { BIOMAS_DA_WIKI, TIPOS } from './wiki/dados'
import { NOMES_DOS_TIPOS, slugDoTipo } from './wiki/tipos'
import { tradutorDe } from './traducao/texto'

export type Lang = 'pt' | 'en' | 'es'
export type Caminhos = Record<Lang, string>

const WIKI_SLUGS: Record<string, { en: string; es: string }> = {
  comecando: { en: 'getting-started', es: 'primeros-pasos' },
  mundo: { en: 'world', es: 'mundo' },
  biomas: { en: 'biomes', es: 'biomas' },
  pokedex: { en: 'pokedex', es: 'pokedex' },
  tipos: { en: 'type-chart', es: 'tabla-de-tipos' },
  combate: { en: 'combat', es: 'combate' },
  status: { en: 'status-conditions', es: 'estados' },
  natureza: { en: 'nature-and-ability', es: 'naturaleza' },
  progresso: { en: 'progression', es: 'progreso' },
  raridade: { en: 'rarity-and-shiny', es: 'rareza-y-shiny' },
  jogadores: { en: 'players', es: 'jugadores' },
}

const DICAS_SLUGS: Record<string, { en: string; es: string }> = {
  'melhores-jogos-idle-de-pokemon': { en: 'best-pokemon-idle-games', es: 'mejores-juegos-idle-de-pokemon' },
  'erros-de-iniciante': { en: 'beginner-mistakes', es: 'errores-de-principiante' },
  'como-bater-mais-forte': { en: 'how-to-hit-harder', es: 'como-pegar-mas-fuerte' },
  especialidades: { en: 'specialties', es: 'especialidades' },
  'quando-evoluir': { en: 'when-to-evolve', es: 'cuando-evolucionar' },
  'status-e-clima': { en: 'status-and-weather', es: 'estados-y-clima' },
  'o-que-e-poke-inspiration': { en: 'what-is-poke-inspiration', es: 'que-es-poke-inspiration' },
  'como-cacar-shiny': { en: 'how-to-hunt-shinies', es: 'como-cazar-shiny' },
  'guia-dos-biomas': { en: 'biome-guide', es: 'guia-de-biomas' },
  'como-ganhar-ouro': { en: 'how-to-earn-gold', es: 'como-ganar-oro' },
}

const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Slug em português ('' = índice, 'biomas/mata' = um bioma) → caminho por idioma. */
export function rotaDaWiki(slug: string): Caminhos {
  if (!slug) return ROUTES.wiki as Caminhos
  const [secao, chave] = slug.split('/')
  const s = WIKI_SLUGS[secao]
  if (!s) throw new Error(`Seção da Wiki sem endereço em rotas.ts: ${secao}`)
  if (secao === 'tipos' && chave) {
    const tipo = TIPOS.find((t) => slugDoTipo(t) === chave)
    if (!tipo) throw new Error(`Tipo desconhecido: ${chave}`)
    const fim = (l: Lang) => `${slugify(NOMES_DOS_TIPOS[l][tipo])}/`
    return { pt: `/wiki/tipos/${fim('pt')}`, en: `/en/wiki/${s.en}/${fim('en')}`, es: `/es/wiki/${s.es}/${fim('es')}` }
  }
  const bioma = chave && BIOMAS_DA_WIKI.find((b) => b.chave === chave)
  if (chave && !bioma) throw new Error(`Bioma desconhecido: ${chave}`)
  const fim = (l: 'en' | 'es') => (bioma ? `${slugify(tradutorDe(l).traduzir(bioma.nome) ?? bioma.nome)}/` : '')
  return { pt: `/wiki/${slug}/`, en: `/en/wiki/${s.en}/${fim('en')}`, es: `/es/wiki/${s.es}/${fim('es')}` }
}

export function rotaDaDica(slug: string): Caminhos {
  const s = DICAS_SLUGS[slug]
  if (!s) throw new Error(`Dica sem endereço em rotas.ts: ${slug}`)
  return { pt: `/dicas/${slug}/`, en: `${ROUTES.blog.en}${s.en}/`, es: `${ROUTES.blog.es}${s.es}/` }
}

const porCaminhoPt = new Map<string, Caminhos>([
  ...TIPOS.map((t) => [`/wiki/tipos/${slugDoTipo(t)}/`, rotaDaWiki(`tipos/${slugDoTipo(t)}`)] as const),
  ...(Object.values(ROUTES) as Caminhos[]).map((r) => [r.pt, r] as const),
  ...['', ...Object.keys(WIKI_SLUGS), ...BIOMAS_DA_WIKI.map((b) => `biomas/${b.chave}`)].map((s) => [rotaDaWiki(s).pt, rotaDaWiki(s)] as const),
  ...POSTS.map((p) => [rotaDaDica(p.slug).pt, rotaDaDica(p.slug)] as const),
])

/** Troca um link interno em português pelo do idioma; sem versão, fica em português. */
export function caminho(href: string, lang: Lang): string {
  const [, base, resto] = /^([^?#]*)(.*)$/.exec(href)!
  return (porCaminhoPt.get(base)?.[lang] ?? base) + resto
}
