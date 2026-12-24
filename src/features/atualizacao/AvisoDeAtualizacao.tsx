// Aviso de versao nova com o botao Recarregar (pedido de 11/12/2026).
//
// Confere ao voltar para a aba e a cada 2 minutos. O botao grava o progresso
// antes de recarregar, para nada do que o jogador fez se perder, e recarrega
// pedindo o index.html de novo (que aponta para a entrada nova).
import { useEffect, useState } from 'react'
import { ArrowClockwise } from '@phosphor-icons/react'
import { demoAtiva } from '@/lib/modoDemo'
import { entradaCarregada, entradaPublicada, haVersaoNova } from './versaoPublicada'

const INTERVALO_MS = 2 * 60 * 1000

export function AvisoDeAtualizacao() {
  const [nova, setNova] = useState(false)
  const [recarregando, setRecarregando] = useState(false)

  useEffect(() => {
    const carregada = entradaCarregada()
    if (!carregada) return
    let vivo = true
    const conferir = async () => {
      if (document.visibilityState !== 'visible') return
      const publicada = await entradaPublicada()
      if (vivo && haVersaoNova(carregada, publicada)) setNova(true)
    }
    const id = window.setInterval(() => { void conferir() }, INTERVALO_MS)
    document.addEventListener('visibilitychange', conferir)
    return () => { vivo = false; window.clearInterval(id); document.removeEventListener('visibilitychange', conferir) }
  }, [])

  // Recarregar no meio da demo interromperia o visitante por nada.
  if (!nova || demoAtiva()) return null

  const recarregar = async () => {
    setRecarregando(true)
    try {
      // Sob demanda: importados no topo, traziam o motor inteiro para a Home e o
      // Login, que nao precisam dele (24/12/2026).
      const [{ sincronizarAuto }, { flushAgora }] = await Promise.all([
        import('@/data/remote/autoridade'), import('@/data/remote/gameStatePersistence'),
      ])
      sincronizarAuto()
      await Promise.race([flushAgora(), new Promise((r) => setTimeout(r, 4000))])
    } finally {
      window.location.reload()
    }
  }

  return (
    <div
      role="status"
      className="pointer-events-auto fixed left-1/2 top-[.6em] z-[1000] flex max-w-[calc(100vw-1em)] -translate-x-1/2 items-center gap-[.6em] rounded-[.6em] border border-menu-brand bg-menu-card px-[.8em] py-[.45em] text-[.85em] text-menu-ink shadow-lg"
    >
      <span>Há uma atualização nova do jogo. Recarregue para aplicar as mudanças.</span>
      <button
        type="button"
        disabled={recarregando}
        onClick={() => { void recarregar() }}
        className="jogo-botao flex shrink-0 items-center gap-[.3em] rounded-[.5em] bg-menu-brand px-[.7em] py-[.3em] font-bold text-white disabled:opacity-60"
      >
        <ArrowClockwise weight="bold" />
        {recarregando ? 'Recarregando...' : 'Recarregar'}
      </button>
    </div>
  )
}
