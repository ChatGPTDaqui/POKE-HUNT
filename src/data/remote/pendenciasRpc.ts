// Contadores do sino do HUD: uma RPC no lugar das listas completas de Social e
// Mercado. As regras de contagem moram em `minhas_pendencias` (migration
// 20261224200100) e sao conferidas em supabase/testes/onda5.sql.
import { supabase } from '@/lib/supabase'
import { ErroServidor } from './servidor'

export interface ContagemDePendencias {
  /** Mensagens, avisos e pedidos que o jogador ainda nao abriu. */
  porLer: number
  /** Itens e POKEs presos em carta, esperando coleta. */
  anexos: number
  /** Lances recebidos esperando resposta. */
  lances: number
}

export async function minhasPendencias(): Promise<ContagemDePendencias> {
  const { data, error } = await supabase.rpc('minhas_pendencias')
  if (error) throw new ErroServidor(409, error.message)
  const r = (data ?? {}) as Partial<Record<keyof ContagemDePendencias, number>>
  return { porLer: Number(r.porLer ?? 0), anexos: Number(r.anexos ?? 0), lances: Number(r.lances ?? 0) }
}
