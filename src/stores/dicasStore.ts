// A aba "Dicas" do chat: dicas e curiosidades que antes passavam nas pausas, e
// quem acabou de se cadastrar e quem capturou shiny. Os dois últimos vêm ao vivo
// e, ao entrar, do histórico de 7 dias (`mural_das_dicas`).
import { create } from 'zustand'
import { DICAS, type Dica } from '@/data/dicas'
import { natalAtivo } from '@/data/eventoDeNatal'
import { assinarTopico, topico } from '@/data/remote/aoVivo'
import { supabase } from '@/lib/supabase'

export type ItemDaAbaDicas =
  | { tipo: 'dica'; id: string; dica: Dica }
  | { tipo: 'chegada'; id: string; nome: string }
  | { tipo: 'shiny'; id: string; nome: string; especie: string }

export interface ItemDoMural { tipo: 'chegada' | 'shiny'; nome: string; especie?: string }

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
  capturouShiny: (nome: string, especie: string) => void
  /** Histórico do servidor, do mais antigo para o mais novo. */
  carregarMural: (mural: ItemDoMural[]) => void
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

function juntar(s: DicasState, item: ItemDaAbaDicas) {
  return s.itens.some((i) => i.id === item.id) ? s : { itens: [...s.itens, item].slice(-MAXIMO), novas: true }
}

export const useDicasStore = create<DicasState>((set, get) => ({
  itens: [],
  novas: false,
  marcarVistas: () => { if (get().novas) set({ novas: false }) },
  proxima: () => set((s) => {
    const item = outraDica(s.itens)
    return item ? { itens: [...s.itens, item].slice(-MAXIMO), novas: true } : s
  }),
  chegou: (nome) => set((s) => juntar(s, { tipo: 'chegada', id: `chegada:${nome}`, nome })),
  capturouShiny: (nome, especie) => set((s) => juntar(s, { tipo: 'shiny', id: `shiny:${nome}:${especie}`, nome, especie })),
  carregarMural: (mural) => {
    for (const m of mural) {
      if (m.tipo === 'chegada') get().chegou(m.nome)
      else if (m.tipo === 'shiny' && m.especie) get().capturouShiny(m.nome, m.especie)
    }
  },
  iniciar: () => {
    for (let i = get().itens.length; i < INICIAIS; i++) get().proxima()
    const relogio = setInterval(() => get().proxima(), INTERVALO_DA_DICA_MS)
    const parar = assinarTopico(topico('chat'), ({ evento, payload }) => {
      if (typeof payload.trainer_name !== 'string') return
      if (evento === 'chegou') get().chegou(payload.trainer_name)
      if (evento === 'shiny' && typeof payload.species_id === 'string') get().capturouShiny(payload.trainer_name, payload.species_id)
    })
    // Falhou o histórico: a aba segue com as dicas e o que chegar ao vivo.
    void supabase.rpc('mural_das_dicas').then(({ data }) => {
      if (Array.isArray(data)) get().carregarMural(data as unknown as ItemDoMural[])
    })
    return () => { clearInterval(relogio); parar() }
  },
}))
