// A ESQUIVA de um golpe que errou. O resto da reacao de quem leva (recuo,
// arremesso, tremida) mora na encenacao (encenacao.ts), junto da frase do golpe.
import { DURACAO_DA_ESQUIVA } from '@/engine/systems/animationSystem'

export interface Deslocamento { dx: number; dy: number }
type Esquiva = { espera: number; idade: number; angulo: number; lado: number }
const PARADO: Deslocamento = Object.freeze({ dx: 0, dy: 0 })

/** Quanto o POKE sai pro lado (e sobe) na esquiva de um golpe que errou. */
export const PASSO_DA_ESQUIVA = 34
export const PULO_DA_ESQUIVA = 4
/** O dash sai em 1/5 do tempo, segura fora da linha do golpe e volta andando. */
const FIM_DA_SAIDA = 0.2
const COMECO_DA_VOLTA = 0.55

/** 0 = no lugar, 1 = fora da linha do golpe. `u` e a fracao da esquiva ja passada. */
function afastamento(u: number): number {
  if (u <= 0 || u >= 1) return 0
  if (u < FIM_DA_SAIDA) return 1 - (1 - u / FIM_DA_SAIDA) ** 3
  if (u < COMECO_DA_VOLTA) return 1
  const t = (u - COMECO_DA_VOLTA) / (1 - COMECO_DA_VOLTA)
  return 1 - t * t * (3 - 2 * t)
}

/** Lado da esquiva: perpendicular ao golpe, achatado pela perspectiva do chao. */
const rumo = (v: Esquiva) => ({ x: -Math.sin(v.angulo) * v.lado, y: Math.cos(v.angulo) * v.lado * 0.6 })

/** Dash pro lado no instante do impacto (23/12/2026, pedido do dono; era um pulinho de 12 px). */
export function deslocamentoDaEsquiva(v: Esquiva | undefined, reduzido: boolean): Deslocamento {
  if (!v || reduzido || v.idade < v.espera) return PARADO
  const u = (v.idade - v.espera) / DURACAO_DA_ESQUIVA
  const a = afastamento(u)
  if (!a) return PARADO
  const r = rumo(v)
  const pulo = u < COMECO_DA_VOLTA ? Math.sin(Math.PI * Math.min(1, u / COMECO_DA_VOLTA)) * PULO_DA_ESQUIVA : 0
  return { dx: r.x * PASSO_DA_ESQUIVA * a, dy: r.y * PASSO_DA_ESQUIVA * a - pulo }
}

export interface RastroDaEsquiva {
  /** Copias da sprite entre o lugar antigo e o atual, relativas ao `x/y`, da mais velha a mais nova. */
  copias: { dx: number; dy: number; alfa: number }[]
  /** Forca das linhas de velocidade e da poeira: 1 na saida, some logo depois. */
  forca: number
  rumo: { x: number; y: number }
}

/** O que mostra velocidade na saida do dash; `null` fora dela. */
export function rastroDaEsquiva(v: Esquiva | undefined, reduzido: boolean): RastroDaEsquiva | null {
  if (!v || reduzido || v.idade < v.espera) return null
  const u = (v.idade - v.espera) / DURACAO_DA_ESQUIVA
  const forca = 1 - u / COMECO_DA_VOLTA
  if (forca <= 0) return null
  const atual = deslocamentoDaEsquiva(v, false)
  const copias = [0, 0.25, 0.5, 0.75].map((f) => ({ dx: atual.dx * f, dy: atual.dy * f, alfa: (0.22 + 0.4 * f) * forca }))
  return { copias, forca, rumo: rumo(v) }
}
