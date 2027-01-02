// O que as bolinhas contam precisa estar na memoria ANTES de o jogador abrir a
// tela (01/01/2027): o mural e os premios de progresso so eram lidos ao abrir
// Contratos e Missoes, entao o selo ficava apagado com premio pronto. Montado
// pela HUD, uma vez, e leve: o banco fica no plano gratuito.
import { useEffect } from 'react'
import { diaDeBrasilia } from '@/data/diario'
import { ehContratoDeUso, type Mural } from '@/data/ovos'
import { useMuralStore } from '@/data/remote/muralRpc'
import { servidorAtivo } from '@/data/remote/servidor'
import { useTrancas } from '@/features/primeirosPassos/useDesbloqueio'
import { useAuthStore } from '@/stores/authStore'
import { celebracaoStore } from '@/stores/celebracaoStoreVanilla'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useDiarioStore } from '@/stores/diarioStore'
import { usePassosStore } from '@/stores/passosStore'
import { usePremiosStore } from '@/stores/premiosStore'
import { useRecadosStore } from '@/stores/recadosStore'

/** Contrato de uso em andamento: o servidor e quem conta. */
const DO_MURAL_MS = 10 * 60_000
const DOS_PREMIOS_MS = 30 * 60_000
const DOS_RECADOS_MS = 10 * 60_000
/** O passo do relogio; a maioria das voltas nao le nada. */
const PASSO_MS = 60_000

/** Roda `ler` quando venceu, e na hora em que a aba volta a aparecer. */
function aCada(ms: number, ler: () => void, agoraMesmo: () => boolean = () => false): () => void {
  let ultima = Date.now()
  const conferir = () => {
    if (document.hidden || (Date.now() - ultima < ms && !agoraMesmo())) return
    ultima = Date.now()
    ler()
  }
  const id = setInterval(conferir, PASSO_MS)
  document.addEventListener('visibilitychange', conferir)
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', conferir) }
}

/** Contrato de abates anda aqui mesmo; so o de uso e a virada do dia pedem releitura. */
export function precisaRelerOMural(mural: Mural | null, hoje = diaDeBrasilia()): boolean {
  if (!mural || mural.dia !== hoje) return true
  return mural.contratos.some((c) => ehContratoDeUso(c) && !c.reivindicado && (c.feito ?? 0) < c.alvo)
}

export function useCarregarPendencias(): void {
  const passosCarregados = usePassosStore((s) => s.carregado)
  const contratosAbertos = useTrancas()('tasks') == null

  useEffect(() => {
    // Quem le primeiro e a faixa do Objetivo; aqui so a nova tentativa se falhou.
    if (passosCarregados || !servidorAtivo()) return
    return aCada(PASSO_MS, () => void usePassosStore.getState().carregar())
  }, [passosCarregados])

  // Saiu da conta por qualquer caminho (o botao Sair, ou a sessao revogada): nada
  // dela pode acender bolinha nem virar banner para quem entrar depois.
  const uid = useAuthStore((s) => s.user?.id ?? null)
  useEffect(() => () => {
    if (uid == null || useAuthStore.getState().user?.id === uid) return
    useMuralStore.setState({ mural: null, erro: null })
    usePassosStore.getState().limpar()
    useDiarioStore.getState().limpar()
    usePremiosStore.getState().limpar()
    useConquistasStore.getState().limpar()
    celebracaoStore.getState().limpar()
  }, [uid])

  useEffect(() => {
    if (!servidorAtivo()) return
    void usePremiosStore.getState().carregar()
    void useRecadosStore.getState().carregar()
    const pararPremios = aCada(DOS_PREMIOS_MS, () => void usePremiosStore.getState().carregar())
    const pararRecados = aCada(DOS_RECADOS_MS, () => void useRecadosStore.getState().conferir())
    return () => { pararPremios(); pararRecados() }
  }, [])

  // Espera os passos: antes deles nada aparece trancado, e o novato criaria um
  // mural que ainda nao pode usar.
  useEffect(() => {
    if (!servidorAtivo() || !passosCarregados || !contratosAbertos) return
    void useMuralStore.getState().carregar()
    const mural = () => useMuralStore.getState().mural
    // A virada do dia troca os contratos: essa nao espera os 10 minutos.
    return aCada(DO_MURAL_MS, () => { if (precisaRelerOMural(mural())) void useMuralStore.getState().carregar() },
      () => { const m = mural(); return m != null && m.dia !== diaDeBrasilia() })
  }, [passosCarregados, contratosAbertos])
}
