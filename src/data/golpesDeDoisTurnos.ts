// Golpes que gastam mais de um turno (18/12/2026, pedido do dono: "se o golpe
// tem 2 turnos deve ser na pratica tambem"). Ate aqui todos resolviam num
// disparo so, com o poder cheio, e a descricao prometia a preparacao.
//
// Tres familias:
//   PREPARO  gasta um turno se preparando e bate no seguinte;
//   ATRASO   o golpe sai agora, o POKE segue lutando e o dano cai depois;
//   RECARGA  bate agora e perde a vez seguinte.
import type { ClimaTipo } from '@/engine/types'
import type { StatDeEstagio } from './statusEffects'

/** Onde quem se prepara some. Fora de alcance, so alguns golpes o acertam. */
export type Esconderijo = 'ar' | 'chao' | 'agua' | 'sombra'

export interface PreparoDoGolpe {
  /** Turnos gastos antes de bater. */
  turnos: number
  escondido?: Esconderijo
  /** Atributo que sobe 1 estagio enquanto se prepara. */
  sobe?: StatDeEstagio
  /** Neste clima o golpe sai direto. */
  diretoNoClima?: ClimaTipo
  /** Apanhar durante a preparacao cancela o golpe. */
  perdeSeApanhar?: boolean
  /** O alvo vai junto e perde a vez. */
  levaOAlvo?: boolean
}

export const GOLPES_COM_PREPARO: Readonly<Record<string, PreparoDoGolpe>> = {
  solar_beam: { turnos: 1, diretoNoClima: 'sol' },
  razor_wind: { turnos: 1 },
  sky_attack: { turnos: 1 },
  skull_bash: { turnos: 1, sobe: 'def' },
  fly: { turnos: 1, escondido: 'ar' },
  bounce: { turnos: 1, escondido: 'ar' },
  sky_drop: { turnos: 1, escondido: 'ar', levaOAlvo: true },
  dig: { turnos: 1, escondido: 'chao' },
  dive: { turnos: 1, escondido: 'agua' },
  phantom_force: { turnos: 1, escondido: 'sombra' },
  focus_punch: { turnos: 1, perdeSeApanhar: true },
  bide: { turnos: 2 },
}

/** Turnos entre o uso e o dano. */
export const GOLPES_COM_ATRASO: Readonly<Record<string, number>> = { future_sight: 2, doom_desire: 1 }

export const GOLPES_COM_RECARGA: ReadonlySet<string> = new Set(['hyper_beam', 'giga_impact'])

/** Golpes que alcancam quem esta escondido, como nos jogos. */
const ALCANCA: Record<Esconderijo, ReadonlySet<string>> = {
  ar: new Set(['gust', 'twister', 'thunder', 'hurricane', 'sky_uppercut', 'smack_down']),
  chao: new Set(['earthquake', 'magnitude', 'fissure']),
  agua: new Set(['surf', 'whirlpool']),
  sombra: new Set(),
}

export function alcancaEscondido(abilityId: string, onde: Esconderijo): boolean {
  return ALCANCA[onde].has(abilityId)
}

/** Quantos turnos este uso custa de verdade a quem ataca. */
export function turnosDoGolpe(abilityId: string, clima: ClimaTipo | null = null): number {
  if (GOLPES_COM_RECARGA.has(abilityId)) return 2
  const preparo = GOLPES_COM_PREPARO[abilityId]
  if (!preparo || (preparo.diretoNoClima && preparo.diretoNoClima === clima)) return 1
  return 1 + preparo.turnos
}
