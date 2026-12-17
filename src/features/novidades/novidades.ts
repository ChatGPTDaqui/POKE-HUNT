// Bolinha de novidade (17/12/2026, pedido do dono): titulo, skin ou patente de
// Especialidade recem-liberados acendem um ponto vermelho no perfil (titulo e
// skin) ou em Missoes > Especialidades, ate o jogador abrir a tela.
//
// O que ja foi VISTO fica no aparelho (localStorage, por usuario). Na primeira
// vez, sem registro, tudo o que ja esta liberado conta como visto: so acende o
// que for liberado dali em diante, e ninguem abre o jogo com bolinha velha.
import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { titulosDisponiveis } from '@/data/titulos'
import { SKINS_DO_TREINADOR, skinDesbloqueada } from '@/data/skinsDoTreinador'
import { ESPECIALIDADE_TYPES, type EspecialidadeNiveis } from '@/data/especialidades'
import { patenteDe, totalDoElemento } from '@/features/especialidades/maestria'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAuthStore } from '@/stores/authStore'

export type GrupoDeNovidade = 'perfil' | 'especialidades'

export interface Liberados { perfil: string[]; especialidades: string[] }

/** Tudo o que o jogador tem liberado hoje, como chaves estaveis. */
export function liberadosAgora(
  conquistas: Record<string, unknown>, especialidades: EspecialidadeNiveis | undefined,
): Liberados {
  const titulos = titulosDisponiveis(conquistas, especialidades).map((t) => `titulo:${t.id}`)
  const skins = SKINS_DO_TREINADOR
    .filter((s) => s.desbloqueio.t !== 'gratis' && skinDesbloqueada(s, conquistas))
    .map((s) => `skin:${s.id}`)
  const patentes = especialidades
    ? ESPECIALIDADE_TYPES.flatMap((tipo) => {
      const p = patenteDe(totalDoElemento(especialidades, tipo))
      return p.id === 'nenhuma' ? [] : [`patente:${tipo}:${p.id}`]
    })
    : []
  return { perfil: [...titulos, ...skins], especialidades: patentes }
}

/** O que esta liberado e ainda nao foi visto. */
export function novidades(liberados: string[], vistos: readonly string[]): string[] {
  const v = new Set(vistos)
  return liberados.filter((k) => !v.has(k))
}

type Vistos = Record<GrupoDeNovidade, string[]>

const chave = (uid: string) => `novidades-vistas:${uid}`

function ler(uid: string): Vistos | null {
  try {
    const bruto = localStorage.getItem(chave(uid))
    if (!bruto) return null
    const v = JSON.parse(bruto) as Partial<Vistos>
    return { perfil: v.perfil ?? [], especialidades: v.especialidades ?? [] }
  } catch { return null }
}

function gravar(uid: string, v: Vistos) {
  try { localStorage.setItem(chave(uid), JSON.stringify(v)) } catch { /* aba anonima cheia: so perde a bolinha */ }
}

interface Estado {
  uid: string | null
  vistos: Vistos | null
  iniciar: (uid: string, liberados: Liberados) => void
  marcarVistos: (grupo: GrupoDeNovidade, chaves: string[]) => void
}

export const useNovidadesStore = create<Estado>((set, get) => ({
  uid: null,
  vistos: null,
  iniciar: (uid, liberados) => {
    if (get().uid === uid && get().vistos) return
    const salvos = ler(uid)
    const vistos = salvos ?? { perfil: liberados.perfil, especialidades: liberados.especialidades }
    if (!salvos) gravar(uid, vistos)
    set({ uid, vistos })
  },
  marcarVistos: (grupo, chaves) => {
    const { uid, vistos } = get()
    if (!uid || !vistos || chaves.length === 0) return
    const faltam = novidades(chaves, vistos[grupo])
    if (faltam.length === 0) return
    const novo = { ...vistos, [grupo]: [...vistos[grupo], ...faltam] }
    gravar(uid, novo)
    set({ vistos: novo })
  },
}))

/** Novidades por grupo. Vazio enquanto conquistas e save nao carregaram. */
export function useNovidades(): Liberados & { liberados: Liberados | null } {
  const uid = useAuthStore((s) => s.user?.id ?? null)
  const carregado = useConquistasStore((s) => s.carregado)
  const conquistas = useConquistasStore((s) => s.desbloqueadas)
  const especialidades = useGameStateStore((s) => s.especialidades)
  const vistos = useNovidadesStore((s) => (s.uid === uid ? s.vistos : null))
  const liberados = useMemo(
    () => (carregado ? liberadosAgora(conquistas, especialidades) : null),
    [carregado, conquistas, especialidades],
  )
  useEffect(() => {
    if (uid && liberados) useNovidadesStore.getState().iniciar(uid, liberados)
  }, [uid, liberados])
  if (!liberados || !vistos) return { perfil: [], especialidades: [], liberados }
  return {
    perfil: novidades(liberados.perfil, vistos.perfil),
    especialidades: novidades(liberados.especialidades, vistos.especialidades),
    liberados,
  }
}

/** Ao abrir a tela do grupo, o que esta liberado passa a contar como visto. */
export function useMarcarNovidadesVistas(grupo: GrupoDeNovidade, ativo = true): void {
  const n = useNovidades()
  const pendentes = n[grupo]
  useEffect(() => {
    if (ativo && pendentes.length > 0) useNovidadesStore.getState().marcarVistos(grupo, pendentes)
  }, [ativo, grupo, pendentes])
}
