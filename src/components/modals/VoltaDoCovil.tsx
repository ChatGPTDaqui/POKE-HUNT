// Lendario derrotado: 20 segundos e o jogador volta sozinho ao Hospital
// (23/12/2026, pedido do dono). O covil nao tem mais nada a fazer depois da
// vitoria — sem respawn e sem captura — e ficar parado ali so confundia.
import { useEffect, useState } from 'react'
import { controller } from '@/engine/controller'
import { covilVencido } from '@/engine/systems/vitoriaDoDuelo'
import { useWorldStore } from '@/stores/worldStore'
import { GameButton } from '@/components/game/controls'
import { CAMADA_DOS_AVISOS } from '@/components/camadaDosAvisos'

export const SEGUNDOS_NO_COVIL_VENCIDO = 20

const voltar = () => controller.returnToHospital({ x: 0, y: 0 })

export function VoltaDoCovil() {
  const venceu = useWorldStore((s) => covilVencido(s))
  return venceu ? <Contagem /> : null
}

function Contagem() {
  const [restante, setRestante] = useState(SEGUNDOS_NO_COVIL_VENCIDO)
  useEffect(() => {
    // Pelo relogio, e nao somando passos: aba em segundo plano atrasa o timer.
    const fim = Date.now() + SEGUNDOS_NO_COVIL_VENCIDO * 1000
    const id = setInterval(() => {
      const falta = Math.ceil((fim - Date.now()) / 1000)
      if (falta > 0) { setRestante(falta); return }
      clearInterval(id)
      voltar()
    }, 250)
    return () => clearInterval(id)
  }, [])

  return (
    <div
      className={`pointer-events-auto fixed inset-x-0 ${CAMADA_DOS_AVISOS} flex flex-col items-center px-[1em]`}
      style={{ top: 'calc(4.6em + var(--sa-top, 0px))' }}
    >
      <div role="status" data-appearance="journey" className="journey-surface flex flex-col items-center gap-[.4em] rounded-lg border border-amber-500 bg-menu-paper/95 px-[1em] py-[.7em] text-center shadow-xl">
        <b>Lendário derrotado!</b>
        <span className="text-[.85em] text-menu-muted">Voltando ao Hospital em {restante} s</span>
        <GameButton onClick={voltar}>Voltar agora</GameButton>
      </div>
    </div>
  )
}
