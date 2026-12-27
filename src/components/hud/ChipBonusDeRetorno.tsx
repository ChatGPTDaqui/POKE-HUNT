// Quanto falta do bonus de EXP de quem voltou. Some sozinho no fim.
import { useEffect, useState } from 'react'
import { Lightning } from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { multiplicadorDoRetorno } from '@/data/bonusDeRetorno'

export function ChipBonusDeRetorno() {
  const ate = useGameStateStore((s) => s.bonusExpAte)
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ate) return
    setAgora(Date.now())
    const id = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [ate])

  if (!ate || multiplicadorDoRetorno(ate, agora) <= 1) return null
  const min = Math.max(1, Math.ceil((Date.parse(ate) - agora) / 60_000))
  const h = Math.floor(min / 60)
  return (
    <span className="vidro-flutua inline-flex items-center gap-[.3em] self-start whitespace-nowrap rounded-full border border-warn/60 px-[.7em] py-[.2em] text-[.8em] font-bold text-menu-ink">
      <Lightning weight="fill" className="text-warn" aria-hidden />
      <span>EXP ×1,5</span>
      <span className="font-normal text-n300">{h > 0 ? `${h}h ${min % 60}min` : `${min}min`}</span>
    </span>
  )
}
