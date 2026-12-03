// Leitura da Especialidade para a tela de Maestria: nome do elemento em
// português, patente por elemento, elemento principal e contra quem o golpe
// do tipo é forte. Só apresentação: os números do bônus vêm de
// data/especialidades.ts, e quem cobra e confere é o servidor.
import {
  ESPECIALIDADE_BONUS_POR_NIVEL, ESPECIALIDADE_NIVEL_MAX, ESPECIALIDADE_TYPES,
  type EspecialidadeNiveis, type EspecialidadeTrilha,
} from '@/data/especialidades'
import { getEffectiveness } from '@/data/generated/typeChart.generated'
import type { ElementType } from '@/data/generated/types'

export const NOME_DO_ELEMENTO: Record<ElementType, string> = {
  NORMAL: 'Normal', FIRE: 'Fogo', WATER: 'Água', ELECTRIC: 'Elétrico', GRASS: 'Planta',
  ICE: 'Gelo', FIGHTING: 'Lutador', POISON: 'Veneno', GROUND: 'Terra', FLYING: 'Voador',
  PSYCHIC: 'Psíquico', BUG: 'Inseto', ROCK: 'Pedra', GHOST: 'Fantasma', DRAGON: 'Dragão',
  DARK: 'Sombrio', STEEL: 'Aço', FAIRY: 'Fada',
}

/** Níveis por elemento: as duas trilhas somadas (0 a 20). */
export const NIVEIS_POR_ELEMENTO = ESPECIALIDADE_NIVEL_MAX * 2

export interface Patente {
  id: 'nenhuma' | 'iniciado' | 'adepto' | 'especialista' | 'mestre' | 'grao_mestre'
  nome: string
  /** Total de níveis (dano + defesa) a partir do qual a patente vale. */
  min: number
}

// Degraus de 5 níveis: dá uma patente nova a cada ~2 níveis por trilha, e o
// topo só com as duas trilhas no 10 (o 10 pede a insígnia do ginásio do tipo).
export const PATENTES: readonly Patente[] = [
  { id: 'nenhuma', nome: 'Não iniciado', min: 0 },
  { id: 'iniciado', nome: 'Iniciado', min: 1 },
  { id: 'adepto', nome: 'Adepto', min: 5 },
  { id: 'especialista', nome: 'Especialista', min: 10 },
  { id: 'mestre', nome: 'Mestre', min: 15 },
  { id: 'grao_mestre', nome: 'Grão-Mestre', min: NIVEIS_POR_ELEMENTO },
]

export function patenteDe(total: number): Patente {
  let atual = PATENTES[0]
  for (const p of PATENTES) if (total >= p.min) atual = p
  return atual
}

export function proximaPatente(total: number): Patente | null {
  return PATENTES.find((p) => p.min > total) ?? null
}

export function totalDoElemento(niveis: EspecialidadeNiveis, tipo: ElementType): number {
  return (niveis[tipo]?.dano ?? 0) + (niveis[tipo]?.defesa ?? 0)
}

/** O elemento com mais níveis; empate fica com o primeiro da ordem. Null sem nenhum nível. */
export function elementoPrincipal(niveis: EspecialidadeNiveis): ElementType | null {
  let melhor: ElementType | null = null
  let max = 0
  for (const tipo of ESPECIALIDADE_TYPES) {
    const t = totalDoElemento(niveis, tipo)
    if (t > max) { max = t; melhor = tipo }
  }
  return melhor
}

/** Quantos elementos estão em cada patente (sem a "Não iniciado"). */
export function contagemPorPatente(niveis: EspecialidadeNiveis): Record<Patente['id'], number> {
  const c = Object.fromEntries(PATENTES.map((p) => [p.id, 0])) as Record<Patente['id'], number>
  for (const tipo of ESPECIALIDADE_TYPES) c[patenteDe(totalDoElemento(niveis, tipo)).id]++
  return c
}

/** Bônus em pontos percentuais no nível dado (2 por nível). */
export function bonusPct(nivel: number): number {
  return Math.round(nivel * ESPECIALIDADE_BONUS_POR_NIVEL * 100)
}

/** O efeito da trilha num golpe de 1.000, para o jogador sentir o número. */
export function exemploDoGolpe(trilha: EspecialidadeTrilha, nivel: number): number {
  const f = nivel * ESPECIALIDADE_BONUS_POR_NIVEL
  return Math.round(1000 * (trilha === 'dano' ? 1 + f : 1 - f))
}

/** Tipos (sozinhos) que levam dano dobrado de golpes deste tipo. */
export function forteContra(tipo: ElementType): ElementType[] {
  return ESPECIALIDADE_TYPES.filter((alvo) => getEffectiveness(tipo, alvo, null) > 1)
}
