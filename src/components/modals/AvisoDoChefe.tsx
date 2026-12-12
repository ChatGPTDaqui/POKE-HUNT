// Aviso na tela quando o CHEFE da sala aparece no mapa (12/12/2026, pedido do
// dono). Nao bloqueia nada: o clique atravessa e o aviso sai sozinho.
import { useEffect, useRef, useState } from 'react'
import { SPECIES } from '@/data/pokes'
import { useWorldStore } from '@/stores/worldStore'
import { useJanelaSobreOCampo } from '@/stores/janelaSobreOCampo'

export const DURACAO_DO_AVISO_DO_CHEFE_MS = 2600

const CSS = `
@keyframes aviso-chefe {
  0%   { opacity: 0; transform: scale(1.25) }
  12%  { opacity: 1; transform: scale(1) }
  80%  { opacity: 1 }
  100% { opacity: 0 }
}
@keyframes aviso-chefe-pulso {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, .55) }
  50%      { box-shadow: 0 0 0 .5em rgba(239, 68, 68, 0) }
}
@media (prefers-reduced-motion: reduce) {
  .aviso-chefe { animation: none !important }
}
`

export function AvisoDoChefe() {
  const uid = useWorldStore((s) => s.protetorPendente?.uid ?? null)
  const especie = useWorldStore((s) => s.protetorPendente?.speciesId ?? null)
  const janelaAberta = useJanelaSobreOCampo()
  const [visivel, setVisivel] = useState<string | null>(null)
  const anterior = useRef<string | null>(uid)

  useEffect(() => {
    // So o SURGIMENTO conta: entrar numa sala com o chefe ja em campo (reload)
    // tambem e surgimento pra quem esta vendo, mas o mesmo uid nao repete.
    if (uid && uid !== anterior.current) setVisivel(uid)
    anterior.current = uid
  }, [uid])

  useEffect(() => {
    if (!visivel) return
    const t = setTimeout(() => setVisivel(null), DURACAO_DO_AVISO_DO_CHEFE_MS)
    return () => clearTimeout(t)
  }, [visivel])

  if (!visivel || janelaAberta) return null
  const nome = especie ? SPECIES[especie]?.name ?? null : null

  return (
    <div className="pointer-events-none fixed inset-x-0 z-[46] flex justify-center" style={{ top: '38%' }} role="alert">
      <style>{CSS}</style>
      <div
        className="aviso-chefe flex flex-col items-center gap-[.2em] rounded-[.6em] border-2 border-red-500 bg-black/80 px-[1.6em] py-[.6em] text-center"
        style={{ animation: `aviso-chefe ${DURACAO_DO_AVISO_DO_CHEFE_MS}ms ease-out both, aviso-chefe-pulso 900ms ease-in-out infinite` }}
      >
        <span className="text-[2em] font-black uppercase leading-none tracking-[.06em] text-red-400" style={{ textShadow: '0 .08em 0 #000' }}>
          ⚠ O chefe apareceu!
        </span>
        {nome && <span className="text-[.95em] font-bold text-white">{nome}</span>}
      </div>
    </div>
  )
}
