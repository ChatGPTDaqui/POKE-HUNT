// Card central, chamativo, quando QUALQUER jogador captura um shiny
// (12/12/2026, pedido do dono). 10 s na tela, na FRENTE de menus e janelas
// (27/12/2026, pedido do dono: exceção à camada dos avisos); clicar fecha antes.
import { useEffect } from 'react'
import { SPECIES } from '@/data/pokes'
import { spriteUrl } from '@/data/sprites'
import { useAnuncioShinyStore } from '@/stores/anuncioShinyStore'

export const DURACAO_DO_ANUNCIO_MS = 10_000

export function AnuncioDeShiny() {
  const atual = useAnuncioShinyStore((s) => s.atual)
  const proximo = useAnuncioShinyStore((s) => s.proximo)
  useEffect(() => {
    if (!atual) return
    const t = window.setTimeout(proximo, DURACAO_DO_ANUNCIO_MS)
    return () => clearTimeout(t)
  }, [atual, proximo])
  if (!atual) return null
  const nome = SPECIES[atual.especieId]?.name ?? atual.especieId
  const url = spriteUrl(atual.especieId, true)
  return (
    <div className={`pointer-events-none fixed inset-0 z-[1001] flex items-center justify-center p-[1em]`}>
      <button
        key={atual.id}
        type="button"
        onClick={proximo}
        aria-label="Fechar anúncio de shiny"
        className="anuncio-shiny pointer-events-auto relative flex flex-col items-center gap-[.3em] rounded-[1em] border-2 border-amber-300 bg-gradient-to-b from-violet-900/95 to-black/95 px-[2em] py-[1em] text-center shadow-[0_0_2.5em_rgba(251,191,36,.6)]"
      >
        <div className="text-[.8em] font-semibold tracking-[.25em] text-amber-200 uppercase">✦ Shiny capturado! ✦</div>
        {url && <img src={url} alt="" className="anuncio-shiny-poke h-[6em] w-[6em] [image-rendering:pixelated]" />}
        <div className="text-[1.3em] font-bold text-gold">{nome}</div>
        <div className="text-[.9em] text-n100">por <b>{atual.treinador}</b></div>
        <div style={{ animationDuration: `${DURACAO_DO_ANUNCIO_MS}ms` }} className="anuncio-shiny-tempo absolute bottom-0 left-0 h-[.2em] rounded-b-[1em] bg-amber-300" />
      </button>
    </div>
  )
}
