// Farm offline — o bau pendente no HUD (authority/src/bauOffline.ts).
//
// A ausencia vira bau no boot; o jogador ve quanto tempo entrou (barra ate o
// teto de 12h) e decide quando coletar. A coleta roda no servidor e devolve o
// mesmo resumo do relatorio "Bem-vindo de volta".
import { useState } from 'react'
import { TreasureChest } from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { coletarFarmOffline } from '@/data/remote/autoridade'
import { celebrarNiveisDoBau, xpGanhoNoBau } from '@/components/modals/BauOfflineCentral'
import { XpDoBau, type XpAntesDepois } from '@/components/modals/XpDoBau'
import { OfflineFarmModal } from '@/components/modals/OfflineFarmModal'
import type { OfflineSimSummary } from '@/engine/systems/offlineSimSystem'

/** Mesmo teto do servidor (BAU_TETO_SEGUNDOS) — so pra desenhar a barra. */
const TETO_SEGUNDOS = 12 * 3600

function duracao(segundos: number): string {
  const min = Math.max(1, Math.round(segundos / 60))
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h <= 0) return `${m}min`
  return m > 0 ? `${h}h ${m}min` : `${h}h`
}

export function ChipBauOffline() {
  const bau = useGameStateStore((s) => s.perfStats.bauPendente)
  const [coletando, setColetando] = useState(false)
  const [resumo, setResumo] = useState<OfflineSimSummary | null>(null)
  const [xp, setXp] = useState<XpAntesDepois | null>(null)

  if (resumo) return (
    <OfflineFarmModal summary={resumo} onClose={() => { celebrarNiveisDoBau(xp); setResumo(null) }}>
      {xp && <XpDoBau x={xp} />}
    </OfflineFarmModal>
  )
  if (!bau || bau.creditadoSegundos <= 0) return null

  const pct = Math.min(100, (bau.creditadoSegundos / TETO_SEGUNDOS) * 100)
  const coletar = async () => {
    setColetando(true)
    const antes = useGameStateStore.getState().team.map((p) => ({ uid: p.uid, level: p.level, exp: p.exp }))
    const r = await coletarFarmOffline()
    setColetando(false)
    if (r) setXp(xpGanhoNoBau(antes, useGameStateStore.getState().team))
    if (r) setResumo(r)
  }

  return (
    <button
      type="button"
      data-keep-open
      disabled={coletando}
      onClick={() => void coletar()}
      className="vidro-flutua alvo-toque flex cursor-pointer flex-col gap-[.3em] self-start rounded-[.7em] border border-gold px-[.8em] py-[.4em] text-left text-[.8em] disabled:opacity-50"
    >
      <span className="flex items-center gap-[.4em] font-medium text-gold">
        <TreasureChest weight="fill" />
        {coletando ? 'Coletando…' : 'Coletar farm offline'}
      </span>
      <span className="text-n300">{`${duracao(bau.creditadoSegundos)} de 12h`}</span>
      <span className="block h-[.3em] w-[10em] overflow-hidden rounded-full bg-menu-wash">
        <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--color-gold)' }} />
      </span>
    </button>
  )
}
