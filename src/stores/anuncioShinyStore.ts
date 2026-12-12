// Card central de SHINY capturado por qualquer jogador (12/12/2026).
import { create } from 'zustand'

export interface AnuncioShiny { id: number; treinador: string; especieId: string }

interface Estado {
  atual: AnuncioShiny | null
  fila: AnuncioShiny[]
  anunciar: (treinador: string, especieId: string) => void
  proximo: () => void
}

let seq = 0
export const useAnuncioShinyStore = create<Estado>((set) => ({
  atual: null,
  fila: [],
  anunciar: (treinador, especieId) => set((s) => {
    const novo = { id: ++seq, treinador, especieId }
    return s.atual ? { fila: [...s.fila, novo].slice(-5) } : { atual: novo }
  }),
  proximo: () => set((s) => ({ atual: s.fila[0] ?? null, fila: s.fila.slice(1) })),
}))
