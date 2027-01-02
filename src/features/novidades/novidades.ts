// Bolinha de novidade (17/12/2026, pedido do dono): titulo, skin ou patente de
// Especialidade recem-liberados acendem um ponto vermelho no perfil (titulo e
// skin) ou em Missoes > Especialidades, ate o jogador abrir a tela.
//
// No perfil a bolinha segue o caminho todo (23/12/2026): foto > aba Aparencia >
// secao > o proprio item, com o selo "Novo". So apaga quando o item aparece na
// tela (`SeloDeNovo`), nao quando a aba abre.
//
// O que ja foi VISTO fica no aparelho (localStorage, por usuario). Na primeira
// vez, sem registro, tudo o que ja esta liberado conta como visto: so acende o
// que for liberado dali em diante, e ninguem abre o jogo com bolinha velha.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { titulosDisponiveis } from '@/data/titulos'
import { SKINS_DO_TREINADOR, skinDesbloqueada } from '@/data/skinsDoTreinador'
import type { EstadoDasProfissoes } from '@/data/profissoes'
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
  profissoes?: EstadoDasProfissoes,
): Liberados {
  const titulos = titulosDisponiveis(conquistas, especialidades, profissoes).map((t) => `titulo:${t.id}`)
  const skins = SKINS_DO_TREINADOR
    .filter((s) => s.desbloqueio.t !== 'gratis' && skinDesbloqueada(s, conquistas, profissoes?.talentos))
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
  const profissoes = useGameStateStore((s) => s.profissoes)
  const vistos = useNovidadesStore((s) => (s.uid === uid ? s.vistos : null))
  const liberados = useMemo(
    () => (carregado ? liberadosAgora(conquistas, especialidades, profissoes) : null),
    [carregado, conquistas, especialidades, profissoes],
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

export type ItemDoPerfil = 'titulo' | 'skin'

/**
 * Os titulos ou skins novos nesta visita a tela. `novos` guarda o que era novo
 * quando ela abriu (o selo nao some debaixo do dedo); `porVer` encolhe conforme
 * cada item aparece, e e ele que acende a bolinha da secao.
 */
export function useItensNovos(tipo: ItemDoPerfil): { novos: ReadonlySet<string>; porVer: number; aoVer: (id: string) => void } {
  const perfil = useNovidades().perfil
  const [novos, setNovos] = useState<ReadonlySet<string>>(() => new Set())
  const pendentes = useMemo(
    () => perfil.filter((k) => k.startsWith(`${tipo}:`)).map((k) => k.slice(tipo.length + 1)),
    [perfil, tipo],
  )
  useEffect(() => {
    setNovos((antes) => (pendentes.every((id) => antes.has(id)) ? antes : new Set([...antes, ...pendentes])))
  }, [pendentes])
  const aoVer = useCallback((id: string) => useNovidadesStore.getState().marcarVistos('perfil', [`${tipo}:${id}`]), [tipo])
  return { novos, porVer: pendentes.length, aoVer }
}
