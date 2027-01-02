// Icone pequeno de POKE (rosto real quando a especie tem arte, senao um
// quadrado na cor do tipo) com borda na cor da RARIDADE e marca de shiny.
// Passar `poke` liga o hover com o resumo de stats. So no mouse: quase todo
// swatch mora dentro de um botao ou cartao, e a bolha engolia o primeiro toque.
//
// Dimensionado em `em` pra acompanhar a escala fluida da HUD — ver a nota de
// topo em components/game/controls.tsx.
import { faceIconUrl } from '@/data/sprites'
import { molduraDaRaridade } from '@/data/rarity'
import type { PokeInstance, Species } from '@/data/pokes'
import { Explicacao } from './Explicacao'
import { PokeTooltipContent } from './PokeTooltipContent'
import { cn } from '@/lib/utils'

export interface PokeSwatchProps {
  species: Species
  isShiny?: boolean
  poke?: PokeInstance | null
  /** Lado do quadrado, em `em`. */
  size?: number
  className?: string
  /** Mantém a moldura da raridade sem a bolha (quem envolve já tem a sua). */
  semDica?: boolean
}

export function PokeSwatch({ species, isShiny = false, poke = null, size = 2.8, className, semDica = false }: PokeSwatchProps) {
  const url = faceIconUrl(species.id, isShiny)
  const box = { width: `${size}em`, height: `${size}em` }

  const moldura = poke ? molduraDaRaridade(poke, url ? undefined : species.color) : null

  const icon = (
    <span className={cn('relative inline-block shrink-0', className)} style={box}>
      {moldura ? (
        <span {...moldura} className="moldura-raridade block h-full w-full rounded-[.5em]">
          {url && <img src={url} alt={species.name} className="object-contain" />}
        </span>
      ) : url ? (
        <img
          src={url}
          alt={species.name}
          className="h-full w-full rounded-[.5em] border-2 object-contain"
          style={{ borderColor: 'var(--color-n700)' }}
        />
      ) : (
        <span
          className="block h-full w-full rounded-[.5em] border-2"
          style={{ background: species.color, borderColor: 'var(--color-n700)' }}
        />
      )}
      {isShiny && (
        <span className="absolute -top-[.35em] -left-[.35em] text-[.7em] leading-none" aria-hidden>
          ✨
        </span>
      )}
    </span>
  )

  if (!poke || semDica) return icon

  return (
    <Explicacao
      tabIndex={0}
      apenasHover
      className="inline-block cursor-[inherit]"
      classeDoConteudo="max-w-none border px-3 py-2 text-xs"
      conteudo={<PokeTooltipContent poke={poke} species={species} />}
    >
      {icon}
    </Explicacao>
  )
}
