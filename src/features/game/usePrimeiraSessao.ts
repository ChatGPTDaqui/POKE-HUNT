// Primeira sessao por conta: ultima tela, tempo de jogo visivel e marcos, so nas
// primeiras 24 h da conta. E o que diz ONDE o novato estava quando parou
// (scripts/primeira-sessao.sql). O servidor revalida o prazo e a lista.
import { useEffect } from 'react'
import { ITEMS } from '@/data/items'
import { demoAtiva } from '@/lib/modoDemo'
import { lerAcesso } from '@/features/metricas/origem'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'

const UM_DIA_MS = 24 * 60 * 60 * 1000
const ENVIO_A_CADA_S = 60

const MARCO_DA_TELA: Partial<Record<string, string>> = {
  hunts: 'abriu_hunts', equipe: 'abriu_equipe', mochila: 'abriu_mochila', loja: 'abriu_loja', missoes: 'abriu_diario',
}

function lerAgora(): { tela: string; marcos: string[] } {
  const jogo = useGameStateStore.getState()
  const mundo = useWorldStore.getState()
  const janela = useUiStore.getState().currentScreen
  const marcos = ['entrou']
  if (janela && MARCO_DA_TELA[janela]) marcos.push(MARCO_DA_TELA[janela])
  if (!jogo.team.length) return { tela: janela ?? 'inicial', marcos }
  if (mundo.mapDef) {
    marcos.push('abriu_hunt')
    if (mundo.player?.fainted) marcos.push('desmaiou')
    const temBola = Object.entries(jogo.items).some(([id, n]) => {
      const item = ITEMS[id as keyof typeof ITEMS]
      return n > 0 && item && 'kind' in item && item.kind === 'ball'
    })
    if (!temBola) marcos.push('sem_pokebola')
  }
  return { tela: janela ?? (mundo.mapDef ? 'hunt' : 'hospital'), marcos }
}

export function usePrimeiraSessao(): void {
  const userId = useAuthStore((s) => s.user?.id)
  const criadaEm = useAuthStore((s) => s.user?.created_at)

  useEffect(() => {
    if (demoAtiva() || !userId || !criadaEm) return
    const fim = Date.parse(criadaEm) + UM_DIA_MS
    if (!(Date.now() < fim)) return

    const enviados = new Set<string>()
    let segundos = 0
    let comOrigem = false
    // A RPC e mais nova que alguns clientes de teste; falha aqui nunca chega ao jogo.
    const enviar = () => {
      const { tela, marcos } = lerAgora()
      const novos = marcos.filter((m) => !enviados.has(m))
      novos.forEach((m) => enviados.add(m))
      const delta = segundos
      segundos = 0
      void Promise.resolve(supabase.rpc('registrar_primeira_sessao', { p_tela: tela, p_segundos: delta, p_marcos: novos }))
        .then(() => {
          // Uma vez, e só depois de a linha existir.
          if (comOrigem) return undefined
          comOrigem = true
          const a = lerAcesso()
          return supabase.rpc('registrar_origem_da_sessao', { p_origem: a.origem, p_aparelho: a.aparelho, p_modo: a.modo })
        })
        .catch(() => {})
    }
    const passo = () => {
      if (document.visibilityState === 'hidden' || Date.now() >= fim) return
      segundos += 1
      const { marcos } = lerAgora()
      // Trocar de tela sozinho nao envia: a ultima tela vai no proximo envio ou ao sair.
      if (segundos >= ENVIO_A_CADA_S || marcos.some((m) => !enviados.has(m))) enviar()
    }
    const aoSair = () => { if (document.visibilityState === 'hidden' && segundos > 0 && Date.now() < fim) enviar() }

    enviar()
    const relogio = setInterval(passo, 1000)
    document.addEventListener('visibilitychange', aoSair)
    return () => {
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', aoSair)
    }
  }, [userId, criadaEm])
}
