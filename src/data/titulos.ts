// Titulos do treinador (21/10/2026, design aprovado pelo dono): um catalogo so
// com os titulos de CONQUISTA (Ouro/Impossivel/Platina, que ja existiam) e os
// 54 de ESPECIALIDADE (Aprendiz nv 3, Especialista nv 7, Mestre nv 10, por
// tipo). Cada titulo tem uma GEMA, a raridade visual dele — paleta propria,
// separada da raridade dos POKE (pedido do dono).
//
// O servidor confere a posse em `definir_titulo` (migration
// 20261021130000_titulos_de_especialidade): conquista desbloqueada OU nivel de
// Especialidade alcancado. `titulos.test.ts` tranca degraus, ids e o SQL.
import { CATALOGO_DE_CONQUISTAS } from './generated/conquistas.generated'
import { NOME_DA_CATEGORIA, type CategoriaDeConquista, type NivelDeConquista } from './conquistas'
import type { ElementType } from './generated/types'
import type { EspecialidadeNiveis } from './especialidades'
import { NOME_DO_TIPO } from './nomesDosTipos'
import { ARVORES, idDoTituloDeProfissao, marcoDaCamada, type Camada, type EstadoDasProfissoes } from './profissoes'

export type Gema = 'ambar' | 'jade' | 'safira' | 'rubi' | 'diamante'
export const GEMAS: readonly Gema[] = ['ambar', 'jade', 'safira', 'rubi', 'diamante']

/** Cores e efeitos de cada gema — lidos pelo CSS (perfil) e pelo canvas (campo). */
export const VISUAL_DA_GEMA: Record<Gema, {
  nome: string
  /** Cor solida (lista, ranking, contorno). */
  cor: string
  /** Paradas do degrade animado; uma so = texto chapado. */
  degrade: readonly string[]
  /** Brilho em volta do texto (0 = nenhum). */
  brilho: number
  /** Ornamento nas pontas (Rubi ✦, Diamante ✧). */
  ornamento: string | null
  /** Particulas no campo. */
  particulas: 'nenhuma' | 'faiscas' | 'orbita'
  /** Moldura em volta do texto (so Diamante). */
  moldura: boolean
}> = {
  ambar: { nome: 'Âmbar', cor: '#d9a35b', degrade: ['#d9a35b'], brilho: 0, ornamento: null, particulas: 'nenhuma', moldura: false },
  jade: { nome: 'Jade', cor: '#4fd1a5', degrade: ['#4fd1a5'], brilho: 6, ornamento: null, particulas: 'nenhuma', moldura: false },
  safira: { nome: 'Safira', cor: '#5b9bff', degrade: ['#3d7bff', '#7fd6ff', '#3d7bff'], brilho: 4, ornamento: null, particulas: 'nenhuma', moldura: false },
  rubi: { nome: 'Rubi', cor: '#ff5470', degrade: ['#ff3b5c', '#ffb199', '#ff3b5c'], brilho: 8, ornamento: '✦', particulas: 'faiscas', moldura: false },
  diamante: { nome: 'Diamante', cor: '#d8f6ff', degrade: ['#ffffff', '#b9f3ff', '#ffd6f6', '#fff6c2', '#ffffff'], brilho: 10, ornamento: '✧', particulas: 'orbita', moldura: true },
}

export const GEMA_DA_CONQUISTA: Partial<Record<NivelDeConquista, Gema>> = {
  ouro: 'safira', impossivel: 'rubi', platina: 'diamante',
}

/** Degraus de Especialidade que dao titulo (maior nivel entre dano e defesa). */
export const DEGRAUS_DE_ESPECIALIDADE = [
  { nivel: 3, prefixo: 'Aprendiz', gema: 'ambar' },
  { nivel: 7, prefixo: 'Especialista', gema: 'jade' },
  { nivel: 10, prefixo: 'Mestre', gema: 'safira' },
] as const satisfies readonly { nivel: number; prefixo: string; gema: Gema }[]

export const SUFIXO_DO_TIPO: Record<ElementType, string> = {
  NORMAL: 'da Tradição', FIRE: 'das Chamas', WATER: 'das Marés', ELECTRIC: 'dos Trovões',
  GRASS: 'da Relva', ICE: 'do Gelo', FIGHTING: 'do Combate', POISON: 'do Veneno',
  GROUND: 'da Terra', FLYING: 'dos Céus', PSYCHIC: 'da Mente', BUG: 'dos Insetos',
  ROCK: 'das Rochas', GHOST: 'dos Espectros', DRAGON: 'dos Dragões', DARK: 'da Escuridão',
  STEEL: 'do Aço', FAIRY: 'das Fadas',
}

export interface Titulo {
  id: string
  nome: string
  gema: Gema
  origem: 'conquista' | 'especialidade' | 'selo' | 'profissao'
}

/**
 * Selos (05/12/2026, inspirados nos Seals do Destiny): fechar TODAS as Bronze,
 * Prata e Ouro de uma categoria, secretas incluidas. O servidor confere a mesma
 * conta em `definir_titulo` (migration conquistas_v2).
 */
export const TITULO_DO_SELO: Record<CategoriaDeConquista, string> = {
  anime_s1: 'Veterano de Kanto',
  anime_s2: 'Campeão do Arquipélago',
  colecao: 'Curador',
  cacada: 'Rastreador',
  genetica: 'Geneticista',
  combate: 'Estrategista',
  treinador: 'Incansável',
  social: 'Lenda da Liga',
  universo: 'Historiador',
}
export const GEMA_DO_SELO: Gema = 'rubi'
export const idDoTituloDeSelo = (categoria: CategoriaDeConquista) => `selo:${categoria}`

const NIVEIS_DO_SELO = new Set<NivelDeConquista>(['bronze', 'prata', 'ouro'])

/** Conquistas que o selo da categoria pede: Bronze/Prata/Ouro, secretas incluidas. */
export function conquistasDoSelo(categoria: CategoriaDeConquista) {
  return CATALOGO_DE_CONQUISTAS.filter((c) => c.categoria === categoria && NIVEIS_DO_SELO.has(c.nivel))
}

export function seloCompleto(categoria: CategoriaDeConquista, desbloqueadas: Record<string, unknown>): boolean {
  const pedidas = conquistasDoSelo(categoria)
  return pedidas.length > 0 && pedidas.every((c) => Boolean(desbloqueadas[c.id]))
}

const GEMA_DA_PROFISSAO: Record<Camada, Gema> = { 1: 'jade', 2: 'safira', 3: 'rubi' }
const TALENTO_DO_TITULO = new Map(ARVORES.flatMap((a) =>
  ([1, 2, 3] as const).map((c) => [idDoTituloDeProfissao(a.id, c), marcoDaCamada(a, c).id] as const)))

export const idDoTituloDeEspecialidade = (tipo: ElementType, nivel: number) => `esp:${tipo}:${nivel}`

const TITULOS: Titulo[] = [
  ...CATALOGO_DE_CONQUISTAS
    .filter((c) => GEMA_DA_CONQUISTA[c.nivel])
    .map((c) => ({ id: c.id, nome: c.nome, gema: GEMA_DA_CONQUISTA[c.nivel]!, origem: 'conquista' as const })),
  ...(Object.keys(SUFIXO_DO_TIPO) as ElementType[]).flatMap((tipo) =>
    DEGRAUS_DE_ESPECIALIDADE.map((d) => ({
      id: idDoTituloDeEspecialidade(tipo, d.nivel),
      nome: `${d.prefixo} ${SUFIXO_DO_TIPO[tipo]}`,
      gema: d.gema as Gema,
      origem: 'especialidade' as const,
    }))),
  ...(Object.keys(TITULO_DO_SELO) as CategoriaDeConquista[]).map((cat) => ({
    id: idDoTituloDeSelo(cat), nome: TITULO_DO_SELO[cat], gema: GEMA_DO_SELO, origem: 'selo' as const,
  })),
  ...ARVORES.flatMap((a) => ([1, 2, 3] as const).map((c) => ({
    id: idDoTituloDeProfissao(a.id, c), nome: a.titulos[c - 1], gema: GEMA_DA_PROFISSAO[c], origem: 'profissao' as const,
  }))),
]
const POR_ID = new Map(TITULOS.map((t) => [t.id, t]))

export function todosOsTitulos(): readonly Titulo[] {
  return TITULOS
}

export function tituloPorId(id: string | null | undefined): Titulo | null {
  return id ? POR_ID.get(id) ?? null : null
}

/**
 * Como o titulo foi ganho, em pedacos (cada um vira um texto proprio, para a
 * traducao). `publico`: a tela e de OUTRO jogador, entao a conquista secreta nao
 * conta o que pede.
 */
export function origemDoTitulo(t: Titulo, { publico = false } = {}): string[] {
  if (t.origem === 'conquista') return origemDaConquista(t.id, publico)
  if (t.origem === 'selo') {
    const categoria = t.id.slice('selo:'.length) as CategoriaDeConquista
    return ['Selo de conquistas', NOME_DA_CATEGORIA[categoria], 'Todas as conquistas Bronze, Prata e Ouro da categoria.']
  }
  if (t.origem === 'profissao') {
    const [, arvore, camada] = t.id.split(':')
    const a = ARVORES.find((x) => x.id === arvore)!
    return ['Profissão', a.nome, marcoDaCamada(a, Number(camada) as Camada).nome]
  }
  const [, tipo, nivel] = t.id.split(':')
  return ['Especialidade', NOME_DO_TIPO[tipo as ElementType], `Nível ${nivel} em Dano ou Defesa.`]
}

export function origemDaConquista(id: string, publico = false): string[] {
  const c = CATALOGO_DE_CONQUISTAS.find((x) => x.id === id)
  if (!c) return []
  return publico && c.secreta ? ['Conquista secreta'] : ['Conquista', c.nome, c.descricao]
}

/** Titulos que o jogador tem, do mais raro pro menos. */
export function titulosDisponiveis(
  conquistasDesbloqueadas: Record<string, unknown>,
  especialidades: EspecialidadeNiveis | undefined,
  profissoes?: EstadoDasProfissoes,
): Titulo[] {
  const meus = TITULOS.filter((t) => {
    if (t.origem === 'conquista') return Boolean(conquistasDesbloqueadas[t.id])
    if (t.origem === 'selo') return seloCompleto(t.id.slice('selo:'.length) as CategoriaDeConquista, conquistasDesbloqueadas)
    if (t.origem === 'profissao') return (profissoes?.talentos[TALENTO_DO_TITULO.get(t.id)!] ?? 0) > 0
    const [, tipo, nivel] = t.id.split(':')
    const p = especialidades?.[tipo as ElementType]
    return p != null && Math.max(p.dano, p.defesa) >= Number(nivel)
  })
  return meus.sort((a, b) => GEMAS.indexOf(b.gema) - GEMAS.indexOf(a.gema) || a.nome.localeCompare(b.nome))
}
