// Recados dos devs (aba do chat). Todos leem; só quem está em `admins` escreve
// (a RLS é quem garante). Não expiram.
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { useUiStore } from './uiStore'

export interface Recado { id: string; texto: string; criado_em: string }

export const LIMITE_DO_RECADO = 600
const CHAVE_DO_VISTO = 'recado-visto'

const db = supabase as unknown as { from: (tabela: string) => any }

function lerVisto(): string {
  try { return localStorage.getItem(CHAVE_DO_VISTO) ?? '' } catch { return '' }
}

interface RecadosState {
  recados: Recado[]
  novos: boolean
  souAdmin: boolean
  erro: string | null
  carregar: () => Promise<void>
  /** So pergunta a data do ultimo; baixa a lista quando ha recado novo. */
  conferir: () => Promise<void>
  marcarVistos: () => void
  publicar: (texto: string) => Promise<boolean>
  apagar: (id: string) => Promise<void>
}

/** O botao que abre o chat leva direto ao recado por ler. */
export function irAoRecadoNovo(): void {
  if (useRecadosStore.getState().novos) useUiStore.getState().setChatTab('recados')
}

export const useRecadosStore = create<RecadosState>((set, get) => ({
  recados: [],
  novos: false,
  souAdmin: false,
  erro: null,
  carregar: async () => {
    const [lista, admin] = await Promise.all([
      db.from('recados').select('id, texto, criado_em').order('criado_em', { ascending: false }).limit(100),
      db.from('admins').select('user_id').maybeSingle(),
    ])
    if (lista.error) { set({ erro: 'Recados indisponíveis agora.' }); return }
    const recados = (lista.data ?? []) as Recado[]
    set({ recados, erro: null, souAdmin: Boolean(admin.data), novos: (recados[0]?.criado_em ?? '') > lerVisto() })
  },
  conferir: async () => {
    const { data, error } = await db.from('recados').select('criado_em').order('criado_em', { ascending: false }).limit(1)
    const ultimo = (data as { criado_em: string }[] | null)?.[0]?.criado_em
    // Vazio tambem conta: o ultimo recado pode ter sido apagado.
    if (!error && ultimo !== get().recados[0]?.criado_em) await get().carregar()
  },
  marcarVistos: () => {
    const ultimo = get().recados[0]?.criado_em
    if (!ultimo) return
    try { localStorage.setItem(CHAVE_DO_VISTO, ultimo) } catch { /* navegação privada */ }
    if (get().novos) set({ novos: false })
  },
  publicar: async (texto) => {
    const { error } = await db.from('recados').insert({ texto: texto.trim() })
    if (error) { set({ erro: 'Não foi possível publicar o recado.' }); return false }
    await get().carregar()
    return true
  },
  apagar: async (id) => {
    const { error } = await db.from('recados').delete().eq('id', id)
    if (error) set({ erro: 'Não foi possível apagar o recado.' })
    else await get().carregar()
  },
}))
