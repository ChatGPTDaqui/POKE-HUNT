// Selo "Novo" piscando no ícone de um destino recém-lançado. Some quando o
// jogador abre a tela, e não volta neste navegador.
import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { useSecureStorage } from '@/hooks/useSecureStorage'
import { useUiStore } from '@/stores/uiStore'

const CHAVE = 'poke:selo-novo:profissoes'
const useVisto = create<{ visto: boolean }>(() => ({ visto: false }))

export function useSeloNovoDeProfissoes() {
  const { getItem, setItem } = useSecureStorage()
  const vistoAgora = useVisto((s) => s.visto)
  const novo = !vistoAgora && !getItem<boolean>(CHAVE, false)
  const marcarVisto = useCallback(() => {
    setItem(CHAVE, true)
    useVisto.setState({ visto: true })
  }, [setItem])
  const aberta = useUiStore((s) => s.currentScreen === 'profissoes')
  useEffect(() => { if (aberta && novo) marcarVisto() }, [aberta, novo, marcarVisto])
  return { novo, marcarVisto }
}

export function SeloNovo() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-0 top-0 rounded-full bg-amber-400 px-[.45em] py-[.1em] text-[.6em] font-extrabold uppercase leading-tight text-black shadow motion-safe:animate-pulse">
      Novo
    </span>
  )
}
