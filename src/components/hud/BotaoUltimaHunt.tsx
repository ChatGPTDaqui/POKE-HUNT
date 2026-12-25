// Volta rapida pra ultima hunt (30/11/2026, pedido do dono). Mora na fileira de
// acao da doca e so aparece FORA da hunt (no Hospital): dentro dela a ultima
// hunt e a que esta na tela. Um toque entra direto, sem abrir o menu Hunt.
//
// As recusas (POKE caido, hunt trancada, servidor) ja tem aviso proprio em
// `controller.enterMap`, entao o botao nao repete regra nenhuma.
import { useState } from 'react'
import { ArrowUUpLeft } from '@phosphor-icons/react'
import { MAPS } from '@/data/maps'
import { controller } from '@/engine/controller'
import { useUltimaHuntStore } from '@/stores/ultimaHuntStore'
import { useUiStore } from '@/stores/uiStore'
import { cn } from '@/lib/utils'

export function BotaoUltimaHunt() {
  const mapId = useUltimaHuntStore((s) => s.mapId)
  const [entrando, setEntrando] = useState(false)
  const mapa = mapId ? MAPS[mapId] : undefined
  if (!mapa) return null

  async function voltar() {
    if (entrando || !mapa) return
    setEntrando(true)
    try {
      if (await controller.enterMap(mapa.id)) useUiStore.getState().closeScreen()
    } finally {
      setEntrando(false)
    }
  }

  return (
    <button
      type="button"
      data-keep-open
      aria-label={`Voltar à última hunt: ${mapa.name}`}
      disabled={entrando}
      onClick={() => { void voltar() }}
      className={cn(
        'pointer-events-auto vidro alvo-toque flex min-w-0 max-w-[11em] shrink cursor-pointer items-center gap-[.3em] rounded-[.7em] px-[.55em]',
        'font-[inherit] text-[.8em] text-n100 transition-colors hover:border-primary',
        entrando && 'opacity-60',
      )}
    >
      <ArrowUUpLeft className="shrink-0 text-[1.2em]" weight="bold" />
      <span className="flex min-w-0 flex-col items-start leading-tight">
        <span className="text-[.75em] text-n400">{entrando ? 'Entrando...' : 'Última hunt'}</span>
        <span className="w-full truncate font-semibold">{mapa.name}</span>
      </span>
    </button>
  )
}
