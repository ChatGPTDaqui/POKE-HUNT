// Divisões do ranqueado: a ORDEM é a do servidor (supabase/functions/jogo:
// 100 PDL sobe uma divisão, abaixo de 0 desce), aqui só o que a tela precisa
// para desenhar emblema, moldura e barra de progresso.

import { molduraDeMerito } from '@/data/molduras'

export const DIVISOES = [
  'bronze_1', 'bronze_2', 'bronze_3',
  'prata_1', 'prata_2', 'prata_3',
  'ouro_1', 'ouro_2', 'ouro_3',
  'platina_1', 'platina_2', 'platina_3',
  'diamante_1', 'diamante_2', 'diamante_3',
  'mestre',
] as const

export const PDL_POR_DIVISAO = 100

export type Liga = 'bronze' | 'prata' | 'ouro' | 'platina' | 'diamante' | 'mestre'

export interface LigaDef {
  id: Liga | (string & {})
  nome: string
  /** Tom do metal (sombra do emblema, moldura). */
  cor: string
  /** Brilho do metal (luz do emblema, moldura). */
  brilho: string
}

export const LIGAS: readonly LigaDef[] = [
  { id: 'bronze', nome: 'Bronze', cor: '#a8653a', brilho: '#e9b088' },
  { id: 'prata', nome: 'Prata', cor: '#7d91a3', brilho: '#e6eef5' },
  { id: 'ouro', nome: 'Ouro', cor: '#c98d0c', brilho: '#ffe28c' },
  { id: 'platina', nome: 'Platina', cor: '#23a08f', brilho: '#a9f3e6' },
  { id: 'diamante', nome: 'Diamante', cor: '#4d6ef0', brilho: '#c7d3ff' },
  { id: 'mestre', nome: 'Mestre', cor: '#9b3fe0', brilho: '#f5b8ff' },
]

const ROMANO = ['', 'I', 'II', 'III'] as const

function indice(divisao: string): number {
  const i = (DIVISOES as readonly string[]).indexOf(divisao)
  return i < 0 ? 0 : i
}

export function ligaDa(divisao: string): LigaDef {
  const id = (divisao === 'mestre' ? 'mestre' : divisao.split('_')[0]) as Liga
  return LIGAS.find((l) => l.id === id) ?? LIGAS[0]
}

/** 1 a 3 dentro da liga; 0 no Mestre, que não tem subdivisão. */
export function nivelDa(divisao: string): number {
  if (divisao === 'mestre') return 0
  const n = Number(divisao.split('_')[1])
  return n >= 1 && n <= 3 ? n : 1
}

export function nomeDaDivisao(divisao: string): string {
  const liga = ligaDa(divisao)
  const n = nivelDa(divisao)
  return n ? `${liga.nome} ${ROMANO[n]}` : liga.nome
}

export function proximaDivisao(divisao: string): string | null {
  const i = indice(divisao)
  return i < DIVISOES.length - 1 ? DIVISOES[i + 1] : null
}

export interface Progresso {
  /** 0 a 100, para a largura da barra. */
  pct: number
  /** PDL que faltam para subir; null no Mestre. */
  faltam: number | null
  proxima: string | null
}

export function progressoNaDivisao(divisao: string, pdl: number): Progresso {
  const proxima = proximaDivisao(divisao)
  if (!proxima) return { pct: 100, faltam: null, proxima: null }
  const dentro = Math.max(0, Math.min(PDL_POR_DIVISAO - 1, pdl))
  return { pct: Math.round((dentro / PDL_POR_DIVISAO) * 100), faltam: PDL_POR_DIVISAO - dentro, proxima }
}

/** Porcentagem de vitórias, arredondada; null sem partidas. */
export function aproveitamento(vitorias: number, derrotas: number): number | null {
  const total = vitorias + derrotas
  return total ? Math.round((vitorias / total) * 100) : null
}

// --- temporada e molduras ---------------------------------------------------

/** Molduras liberadas ao alcançar a liga (igual à migration de temporadas). */
export const MOLDURAS: readonly Liga[] = ['prata', 'ouro', 'platina', 'diamante', 'mestre']

export function ligaPorId(id: string | null | undefined): LigaDef | null {
  return LIGAS.find((l) => l.id === id) ?? molduraDeMerito(id)
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

/** '2026-12' → 'Dezembro'. */
export function nomeDaTemporada(temporada: string): string {
  return MESES[Number(temporada.slice(5, 7)) - 1] ?? temporada
}

/** Dias inteiros que faltam (arredondando para cima), nunca negativo. */
export function diasAte(iso: string, agora: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - agora.getTime()) / 86_400_000))
}
