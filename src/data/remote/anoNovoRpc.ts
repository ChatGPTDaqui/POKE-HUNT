// Presente de Ano Novo: o banco concede (carta no Social) e abre (POKE shiny,
// Estrela de Natal e Menta). Aqui só chama e sincroniza o que mudou.
import { supabase } from '@/lib/supabase'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { ErroServidor } from './servidor'
import { refetchEquipeInteira } from './acoesRpc'
import type { Nascimento } from './muralRpc'

const db = supabase as unknown as {
  rpc: (nome: string) => Promise<{ data: unknown; error: { message: string } | null }>
}

const ITENS = ['estrela_de_natal', 'menta_da_natureza']

/** Concede (dentro da janela) e diz se há presente esperando para abrir. */
export async function temPresenteDeAnoNovo(): Promise<boolean> {
  const { data, error } = await db.rpc('receber_presente_de_ano_novo')
  if (error) throw new ErroServidor(409, error.message)
  return Boolean((data as { pendente?: boolean } | null)?.pendente)
}

export async function abrirPresenteDeAnoNovo(): Promise<Nascimento> {
  const { data, error } = await db.rpc('abrir_presente_de_ano_novo')
  if (error) throw new ErroServidor(409, error.message)
  const r = data as Nascimento
  const { data: sessao } = await supabase.auth.getSession()
  const uid = sessao.session?.user.id
  if (uid) {
    const { data: linhas } = await supabase.from('player_items').select('item_id, quantity').eq('user_id', uid).in('item_id', ITENS)
    if (linhas) {
      useGameStateStore.setState((s) => ({
        items: { ...s.items, ...Object.fromEntries(linhas.map((l) => [l.item_id, l.quantity])) },
      }))
    }
  }
  if (r.local === 'team') await refetchEquipeInteira()
  else useMochilaStore.getState().invalidar()
  return r
}
