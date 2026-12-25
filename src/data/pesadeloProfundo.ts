// PESADELO PROFUNDO (25/12/2026): cinco graus por bioma depois do estagio 10 do
// Pesadelo, para quem ja tem a equipe em Legendary. Os graus sao os estagios 11 a
// 15 da trilha (data/estagios.ts); aqui ficam a forca, os premios e a regra de
// equipe que o Lord de cada grau exige.
import { BIOMA_POR_CHAVE } from './biomas'
import type { ElementType } from './generated/types'
import { ESTAGIOS_POR_BIOMA, grauDoProfundo, NIVEIS_DO_PROFUNDO, parseEstagioIdOuEspelho } from './estagios'
import { SPECIES } from './pokes'

/**
 * Quanto os inimigos de cada grau lutam acima dos proprios atributos.
 *
 * Simulado (6 biomas x 5 especies, Legendary no nivel do piso, Especialidade 8):
 * o grau fecha em 20 a 35 min, com 2,5 a 5 min so nos chefes; no estagio 10 a
 * mesma equipe quase nao desmaia.
 */
export const FORCA_DO_PROFUNDO: readonly number[] = [1.5, 1.6, 1.7, 1.85, 2]
/**
 * A EXP acompanha a forca: inimigo mais duro cai mais devagar, e com um bonus fixo
 * de 15% o Profundo rendia MENOS por hora que o estagio 10.
 */
export const EXP_DO_PROFUNDO: readonly number[] = [1.75, 1.9, 2.05, 2.25, 2.5]
export const RARIDADE_DO_PROFUNDO = 2
export const SEGURAVEL_DO_PROFUNDO = 3

export interface RegraDoGrau {
  /** Quantas especies diferentes a equipe precisa ter. */
  especies?: number
  /** Quantos POKEs do tipo da casa do bioma. */
  doTipo?: number
  /** O Lord cai para um POKE que nao e o de maior nivel da equipe. */
  semOMaisAlto?: boolean
}

export const REGRAS_DO_PROFUNDO: readonly RegraDoGrau[] = [
  { especies: 6 },
  { doTipo: 2 },
  { semOMaisAlto: true },
  { especies: 6, doTipo: 3 },
  { especies: 6, doTipo: 3, semOMaisAlto: true },
]

export interface Profundo { grau: number; bioma: string; tipo: ElementType; forca: number; exp: number; nivel: number; regra: RegraDoGrau }

export function profundo(bioma: string, grau: number): Profundo {
  return {
    grau, bioma, tipo: BIOMA_POR_CHAVE[bioma].tipo, forca: FORCA_DO_PROFUNDO[grau - 1], exp: EXP_DO_PROFUNDO[grau - 1],
    nivel: NIVEIS_DO_PROFUNDO[grau - 1], regra: REGRAS_DO_PROFUNDO[grau - 1],
  }
}

const POR_MAPA = new Map<string, Profundo | null>()
/** O grau deste mapa, ou `null` fora do Pesadelo Profundo. */
export function profundoDoMapa(mapId: string): Profundo | null {
  let p = POR_MAPA.get(mapId)
  if (p === undefined) {
    const grau = grauDoProfundo(mapId)
    p = grau ? profundo(parseEstagioIdOuEspelho(mapId)!.bioma, grau) : null
    POR_MAPA.set(mapId, p)
  }
  return p
}

type PokeDaEquipe = { speciesId: string; level: number }
export interface ItemDaRegra { chave: 'especies' | 'doTipo' | 'semOMaisAlto'; tem: number; alvo: number; ok: boolean }

/** Cada exigencia do grau e se a equipe a cumpre. `ativo` = indice de quem luta. */
export function conferirRegra(p: Pick<Profundo, 'regra' | 'tipo'>, equipe: readonly PokeDaEquipe[], ativo: number): ItemDaRegra[] {
  const itens: ItemDaRegra[] = []
  const { especies, doTipo, semOMaisAlto } = p.regra
  if (especies) {
    const tem = new Set(equipe.map((x) => x.speciesId)).size
    itens.push({ chave: 'especies', tem, alvo: especies, ok: tem >= especies })
  }
  if (doTipo) {
    const tem = equipe.filter((x) => SPECIES[x.speciesId]?.type === p.tipo || SPECIES[x.speciesId]?.type2 === p.tipo).length
    itens.push({ chave: 'doTipo', tem, alvo: doTipo, ok: tem >= doTipo })
  }
  if (semOMaisAlto) {
    const emCampo = equipe[ativo]
    const ok = Boolean(emCampo) && equipe.some((x, i) => i !== ativo && x.level >= emCampo.level)
    itens.push({ chave: 'semOMaisAlto', tem: ok ? 1 : 0, alvo: 1, ok })
  }
  return itens
}

export const regraCumprida = (p: Pick<Profundo, 'regra' | 'tipo'>, equipe: readonly PokeDaEquipe[], ativo: number) =>
  conferirRegra(p, equipe, ativo).every((i) => i.ok)

/** O grau mais fundo ja vencido num bioma (0 = nenhum), a partir do progresso salvo. */
export const grausVencidos = (estagioLimpoNoPesadelo: number) => Math.max(0, estagioLimpoNoPesadelo - ESTAGIOS_POR_BIOMA)
