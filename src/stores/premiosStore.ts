// Premios de progresso: o que ja foi coletado, as vitorias do Dominio, as
// insignias por liga e quantas especies passaram do Lv 100/150/250.
//
// Store propria pelo mesmo motivo de `passosStore`: o estado do jogador viaja
// inteiro no flush, e uma lista que o servidor de sessao nao le voltaria vazia.
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { EstadoDosPremios } from '@/data/premiosDeProgresso'

const numeros = (o: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries((o ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Number(v) || 0]))

interface PremiosState {
  estado: EstadoDosPremios | null
  erro: string | null
  carregar: () => Promise<void>
  marcar: (chave: string) => void
  limpar: () => void
}

export const usePremiosStore = create<PremiosState>((set) => ({
  estado: null,
  erro: null,
  carregar: async () => {
    const { data, error } = await supabase.rpc('premios_de_progresso' as never)
    // Falha nao apaga o que ja estava na tela: oferecer de novo um premio pago
    // so renderia uma recusa do servidor.
    if (error) { set({ erro: (error as { message: string }).message }); return }
    const r = (data ?? {}) as Partial<Record<keyof EstadoDosPremios, unknown>>
    set({ erro: null, estado: {
      coletados: Array.isArray(r.coletados) ? r.coletados as string[] : [],
      dominio: numeros(r.dominio), insignias: numeros(r.insignias), niveis: numeros(r.niveis),
    } })
  },
  marcar: (chave) => set((s) => (s.estado ? { estado: { ...s.estado, coletados: [...s.estado.coletados, chave] } } : s)),
  limpar: () => set({ estado: null, erro: null }),
}))
