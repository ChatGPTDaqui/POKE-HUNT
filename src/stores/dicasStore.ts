// A aba "Dicas" do chat: dicas e curiosidades que antes passavam nas pausas, e
// quem acabou de se cadastrar. Vale só para a visita (nada vai pro banco).
import { create } from 'zustand'
import { DICAS, type Dica } from '@/data/dicas'
import { natalAtivo } from '@/data/eventoDeNatal'
import { assinarTopico, topico } from '@/data/remote/aoVivo'

export type ItemDaAbaDicas =
  | { tipo: 'dica'; id: string; dica: Dica }
  | { tipo: 'chegada'; id: string; nome: string }

export const INTERVALO_DA_DICA_MS = 3 * 60_000
const INICIAIS = 3
const MAXIMO = 60

interface DicasState {
  itens: ItemDaAbaDicas[]
  /** Há item que o jogador ainda não viu. */
  novas: boolean
  marcarVistas: () => void
  proxima: () => void
  chegou: (nome: string) => void
  /** Liga o relógio das dicas e o aviso de chegada. Devolve a função de parar. */
  iniciar: () => () => void
}

/** Sorteia entre as que ainda não estão na lista. */
function outraDica(itens: ItemDaAbaDicas[]): ItemDaAbaDicas | null {
  const usadas = new Set(itens.map((i) => i.id))
  const cabem = DICAS.filter((d) => (d.tipo === 'dica' || d.tipo === 'curiosidade') && !usadas.has(d.id) && (d.id !== 'natal' || natalAtivo()))
  const dica = cabem[Math.floor(Math.random() * cabem.length)]
  return dica ? { tipo: 'dica', id: dica.id, dica } : null
}

export const useDicasStore = create<DicasState>((set, get) => ({
  itens: [],
  novas: false,
  marcarVistas: () => { if (get().novas) set({ novas: false }) },
  proxima: () => set((s) => {
    const item = outraDica(s.itens)
    return item ? { itens: [...s.itens, item].slice(-MAXIMO), novas: true } : s
  }),
  chegou: (nome) => set((s) => (
    s.itens.some((i) => i.id === `chegada:${nome}`) ? s
      : { itens: [...s.itens, { tipo: 'chegada' as const, id: `chegada:${nome}`, nome }].slice(-MAXIMO), novas: true }
  )),
  iniciar: () => {
    for (let i = get().itens.length; i < INICIAIS; i++) get().proxima()
    const relogio = setInterval(() => get().proxima(), INTERVALO_DA_DICA_MS)
    const parar = assinarTopico(topico('chat'), ({ evento, payload }) => {
      if (evento === 'chegou' && typeof payload.trainer_name === 'string') get().chegou(payload.trainer_name)
    })
    return () => { clearInterval(relogio); parar() }
  },
}))
