// Ranqueado assincrono (PH-565): "Atacar" pareia NA HORA com a defesa salva
// de um jogador de MMR proximo (online ou nao) — ou com um bot —, dispara a
// resolucao server-side (`/pvp/resolver`) e entra na ARENA (PH-540) com a
// semente devolvida. Sem fila, sem polling. Nunca reporta o proprio vencedor.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as pvpRpc from '@/data/remote/pvpRpc'
import { servidor, servidorAtivo } from '@/data/remote/servidor'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import { entrarNaArena } from '@/features/arena/arena'
import { arenaDaSessao } from './arenaDaSessao'
import type { Confronto } from './TelaDeConfronto'

export interface EstadoRankeado {
  rank: pvpRpc.RankPvp | null
  defesa: pvpRpc.PresetPvp | null
  /** Time de ataque ativo: defende quem nao tem defesa (mesma regra do servidor). */
  ataque: pvpRpc.PresetPvp | null
  defesasRecentes: pvpRpc.HistoricoPvp[]
  /** null enquanto carrega ou se o servidor ainda não tem temporadas. */
  temporada: pvpRpc.TemporadaPvp | null
  equiparMoldura: (moldura: string | null) => Promise<void>
  carregando: boolean
  atacando: boolean
  atacar: () => Promise<void>
  /** Os dois cartões frente a frente enquanto o duelo resolve; null fora do ataque. */
  confronto: Confronto | null
  servidorConfigurado: boolean
}

const DEFESAS_NO_CARTAO = 5
/** Tempo mínimo da tela de confronto, para dar para ver quem é o rival. */
export const MS_DO_CONFRONTO = 2000

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function usePvpRanked({ msDoConfronto = MS_DO_CONFRONTO }: { msDoConfronto?: number } = {}): EstadoRankeado {
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const [rank, setRank] = useState<pvpRpc.RankPvp | null>(null)
  const [defesa, setDefesa] = useState<pvpRpc.PresetPvp | null>(null)
  const [ataque, setAtaque] = useState<pvpRpc.PresetPvp | null>(null)
  const [defesasRecentes, setDefesasRecentes] = useState<pvpRpc.HistoricoPvp[]>([])
  const [temporada, setTemporada] = useState<pvpRpc.TemporadaPvp | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [atacando, setAtacando] = useState(false)
  const [confronto, setConfronto] = useState<Confronto | null>(null)
  const vivo = useRef(true)

  const recarregar = useCallback(async () => {
    try {
      // A temporada vem antes do rank: se o mês virou, ela rebaixa e o rank já chega certo.
      const t = await pvpRpc.minhaTemporadaPvp().catch(() => null)
      const [r, presets, hist] = await Promise.all([
        pvpRpc.meuRankPvp(),
        pvpRpc.meusPresetsPvp(),
        pvpRpc.historicoPvp(50),
      ])
      if (!vivo.current) return
      setTemporada(t)
      setRank(r)
      setDefesa(presets.find((p) => p.tipo === 'defesa' && p.ativo) ?? null)
      setAtaque(presets.find((p) => p.tipo === 'ataque' && p.ativo) ?? null)
      setDefesasRecentes(hist
        .filter((h) => h.modo === 'ranqueado' && h.convidadoId === meuId)
        .slice(0, DEFESAS_NO_CARTAO))
    } catch (e) {
      useToastStore.getState().pushToast(
        e instanceof Error ? e.message : 'Não foi possível carregar seu rank.', 'error', 'world',
      )
    }
  }, [meuId])

  useEffect(() => {
    vivo.current = true
    void recarregar().finally(() => { if (vivo.current) setCarregando(false) })
    return () => { vivo.current = false }
  }, [recarregar])

  useEffect(() => {
    if (!meuId) return
    return pvpRpc.assinarMeuPvp(meuId, () => { void recarregar() })
  }, [meuId, recarregar])

  const atacar = useCallback(async () => {
    if (atacando || !meuId) return
    setAtacando(true)
    try {
      const sessao = await pvpRpc.atacarRanqueado()
      const rivalId = sessao.anfitriaoId === meuId ? sessao.convidadoId : sessao.anfitriaoId
      const inicio = Date.now()
      setConfronto({ eu: null, rival: null })
      // Os cartões chegam enquanto o servidor resolve; falha neles não para o duelo.
      void pvpRpc.cartaoPvp(meuId).then((eu) => { if (vivo.current) setConfronto((c) => (c ? { ...c, eu } : c)) }).catch(() => {})
      void pvpRpc.cartaoPvp(rivalId).then((rival) => { if (vivo.current) setConfronto((c) => (c ? { ...c, rival } : c)) }).catch(() => {})
      const res = await servidor.resolverPvp(sessao.id)
      const entrada = await arenaDaSessao(sessao, meuId, res, 'oponente ranqueado')
      await esperar(Math.max(0, msDoConfronto - (Date.now() - inicio)))
      if (vivo.current) setConfronto(null)
      if (entrada) entrarNaArena({ ...entrada, aoSair: () => { void recarregar() } })
      await recarregar()
    } catch (e) {
      useToastStore.getState().pushToast(
        e instanceof Error ? e.message : 'Não foi possível atacar agora.', 'error', 'world',
      )
    } finally {
      if (vivo.current) { setAtacando(false); setConfronto(null) }
    }
  }, [atacando, meuId, recarregar, msDoConfronto])

  const equiparMoldura = useCallback(async (moldura: string | null) => {
    try {
      await pvpRpc.equiparMolduraPvp(moldura)
      if (vivo.current) setTemporada((t) => (t ? { ...t, equipada: moldura } : t))
    } catch (e) {
      useToastStore.getState().pushToast(
        e instanceof Error ? e.message : 'Não foi possível trocar a moldura.', 'error', 'world',
      )
    }
  }, [])

  return {
    rank,
    temporada,
    equiparMoldura,
    defesa,
    ataque,
    defesasRecentes,
    carregando,
    atacando,
    atacar,
    confronto,
    servidorConfigurado: servidorAtivo(),
  }
}
