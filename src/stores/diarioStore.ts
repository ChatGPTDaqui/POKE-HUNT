// Estado do Diário (metas do dia e login do mês), lido de `abrir_dia()`.
//
// Store próprio, fora do `GameStateData`, pelo mesmo motivo do `passosStore`:
// o estado do jogador viaja inteiro no flush da caçada e apagaria uma lista que
// o servidor de sessão não conhece.
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { useUiStore } from '@/stores/uiStore'

interface RespostaDoDia {
  dia: string
  abatesBase: number
  coletados: string[]
  loginsNoMes: number
  /** Dias seguidos com login coletado (só exibição; v2, 01/12/2026). */
  sequencia?: number
}

interface DiarioState {
  carregado: boolean
  dia: string | null
  abatesBase: number
  coletados: ReadonlySet<string>
  loginsNoMes: number
  sequencia: number
  /** O painel do Diário (calendário e metas) está aberto. */
  painelAberto: boolean
  abrirPainel: () => void
  fecharPainel: () => void
  abrir: () => Promise<void>
  limpar: () => void
}

export const useDiarioStore = create<DiarioState>((set) => ({
  carregado: false,
  dia: null,
  abatesBase: 0,
  coletados: new Set(),
  loginsNoMes: 0,
  sequencia: 0,
  painelAberto: false,
  // O Diario virou aba da janela Missoes (18/10/2026): abrir o "painel" e
  // abrir a janela na aba Diario. O nome ficou pros chamadores antigos.
  abrirPainel: () => useUiStore.getState().abrirMissoes('diario'),
  fecharPainel: () => set({ painelAberto: false }),

  abrir: async () => {
    const { data, error } = await supabase.rpc('abrir_dia')
    // Falha não marca carregado: sem a base do servidor, a HUD não mostra meta.
    if (error || !data) return console.error('diario: abrir_dia falhou', error)
    const r = data as unknown as RespostaDoDia
    set({ carregado: true, dia: r.dia, abatesBase: Number(r.abatesBase), coletados: new Set(r.coletados), loginsNoMes: r.loginsNoMes, sequencia: Number(r.sequencia ?? 0) })
  },

  limpar: () => set({ carregado: false, dia: null, abatesBase: 0, coletados: new Set(), loginsNoMes: 0, sequencia: 0, painelAberto: false }),
}))
