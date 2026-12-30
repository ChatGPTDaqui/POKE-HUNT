// Profissoes no servidor (migration 20261229120000). Toda escrita devolve o
// jsonb novo, que vira o estado do jogador e os efeitos da caçada aberta.
import { supabase } from '@/lib/supabase'
import { ErroServidor } from './servidor'
import { ARVORES, efeitosDasProfissoes, lerProfissoes, type ArvoreId } from '@/data/profissoes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'

const db = supabase as unknown as {
  rpc: (nome: string, params?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>
}

async function chamar<T>(nome: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(nome, params)
  if (error) throw new ErroServidor(409, error.message)
  return data as T
}

function aplicar(bruto: unknown): void {
  const profissoes = lerProfissoes(bruto)
  useGameStateStore.setState({ profissoes })
  // A previsao da caçada aberta passa a valer ja; o servidor usa o novo no
  // proximo flush. Duelo nao le profissao.
  const mundo = useWorldStore.getState()
  if (mundo.mapDef && !mundo.arena) mundo.update((d) => { d.profissao = efeitosDasProfissoes(profissoes) })
}

async function lerOuro(): Promise<void> {
  const { data: sessao } = await supabase.auth.getSession()
  const uid = sessao.session?.user.id
  if (!uid) return
  const { data } = await supabase.from('players').select('gold').eq('user_id', uid).maybeSingle()
  if (data) useGameStateStore.setState((s) => ({ wallet: { ...s.wallet, gold: Number(data.gold) } }))
}

export interface ProgressoDasProvas {
  /** Progresso das tres provas de cada arvore. */
  provas: Record<ArvoreId, number[]>
  /** Quanto a prova diaria ja andou hoje. */
  hoje: Record<ArvoreId, number>
}

export async function lerProgressoDasProvas(): Promise<ProgressoDasProvas> {
  const r = await chamar<{ profissoes: unknown; provas?: Record<string, unknown[]>; hoje?: Record<string, unknown> }>('minhas_profissoes')
  aplicar(r.profissoes)
  const porArvore = <T,>(f: (id: ArvoreId) => T) => Object.fromEntries(ARVORES.map((a) => [a.id, f(a.id)])) as Record<ArvoreId, T>
  return {
    provas: porArvore((id) => [0, 1, 2].map((i) => Number(r.provas?.[id]?.[i] ?? 0))),
    hoje: porArvore((id) => Number(r.hoje?.[id] ?? 0)),
  }
}

export async function aprenderTalento(id: string): Promise<void> {
  const r = await chamar<{ profissoes: unknown }>('aprender_talento', { p_talento: id })
  aplicar(r.profissoes)
  await lerOuro()
}

export async function resetarProfissao(arvore: ArvoreId): Promise<number> {
  const r = await chamar<{ profissoes: unknown; devolvido: number }>('resetar_profissao', { p_arvore: arvore })
  aplicar(r.profissoes)
  await lerOuro()
  return Number(r.devolvido) || 0
}

export async function configurarProfissao(chave: 'aprendizes' | 'natureza' | 'iv' | 'isca', valor: string[] | string | null): Promise<void> {
  aplicar((await chamar<{ profissoes: unknown }>('configurar_profissao', { p_chave: chave, p_valor: valor })).profissoes)
}
