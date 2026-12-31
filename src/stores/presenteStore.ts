// O presente de Ano Novo que ainda não foi aberto. Mora num store porque a tela
// abre sozinha na entrada e também pelo aviso no Social.
import { create } from 'zustand'

interface PresenteState {
  pendente: boolean
  aberto: boolean
  /** Ainda perguntando ao banco: o banner espera. */
  verificando: boolean
  definirPendente: (pendente: boolean) => void
  abrir: () => void
  fechar: () => void
  abriu: () => void
}

export const usePresenteStore = create<PresenteState>((set) => ({
  pendente: false,
  aberto: false,
  verificando: false,
  definirPendente: (pendente) => set({ pendente, aberto: pendente, verificando: false }),
  abrir: () => set((s) => ({ aberto: s.pendente })),
  fechar: () => set({ aberto: false }),
  abriu: () => set({ pendente: false, aberto: false }),
}))
