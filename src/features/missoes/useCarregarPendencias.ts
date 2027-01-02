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
import { usePassosStore } from '@/stores/passosStore'
import { usePremiosStore } from '@/stores/premiosStore'
import { useRecadosStore } from '@/stores/recadosStore'

const DO_MURAL_MS = 3 * 60_000
const DO_RESTO_MS = 10 * 60_000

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
    const id = setInterval(() => void usePassosStore.getState().carregar(), 60_000)
    return () => clearInterval(id)
  }, [passosCarregados])

  // Saiu da conta: o mural nao pode acender a bolinha de quem entrar depois.
  useEffect(() => () => { useMuralStore.setState({ mural: null, erro: null }) }, [])

  useEffect(() => {
    if (!servidorAtivo()) return
    void usePremiosStore.getState().carregar()
    void useRecadosStore.getState().carregar()
    const id = setInterval(() => {
      if (document.hidden) return
      void usePremiosStore.getState().carregar()
      void useRecadosStore.getState().conferir()
    }, DO_RESTO_MS)
    return () => clearInterval(id)
  }, [])

  // Espera os passos: antes deles nada aparece trancado, e o novato criaria um
  // mural que ainda nao pode usar.
  useEffect(() => {
    if (!servidorAtivo() || !passosCarregados || !contratosAbertos) return
    void useMuralStore.getState().carregar()
    const id = setInterval(() => {
      if (!document.hidden && precisaRelerOMural(useMuralStore.getState().mural)) void useMuralStore.getState().carregar()
    }, DO_MURAL_MS)
    return () => clearInterval(id)
  }, [passosCarregados, contratosAbertos])
}
