// O que a seta (ou o toque) aponta no campo de batalha. O GameCanvas escreve, a
// bolha InfoDoCampo le. Null = nada apontado.
import { create } from 'zustand'

export interface Apontado {
  donoId: string
  /** Null = o POKE inteiro. */
  efeitoId: string | null
  /** O corpo do POKE, em px de CSS dentro do canvas: a bolha encosta nele e nao tapa a luta. */
  caixa: { x: number; y: number; w: number; h: number }
}

export const useCampoApontadoStore = create<{ apontado: Apontado | null; apontar: (a: Apontado | null) => void }>((set, get) => ({
  apontado: null,
  apontar: (a) => {
    const v = get().apontado
    if (v === a) return
    // Mesmo alvo quase parado: nao re-renderiza.
    if (v && a && v.donoId === a.donoId && v.efeitoId === a.efeitoId && Math.abs(v.caixa.x - a.caixa.x) < 2 && Math.abs(v.caixa.y - a.caixa.y) < 2) return
    set({ apontado: a })
  },
}))
