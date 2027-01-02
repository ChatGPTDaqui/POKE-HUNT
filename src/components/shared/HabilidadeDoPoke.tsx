// A habilidade de um POKE em uma ou duas linhas: nome e o que faz aqui. Vai nas
// bolhas e nas fichas curtas (Mochila, Mercado, Loja, Troca), que so mostravam
// atributos. O texto e o mesmo da ficha completa (data/traitInfo.ts).
import { nomeDaTrait, traitDoPoke, traitEhOculta } from '@/data/traits'
import { descricaoDaTrait } from '@/data/traitInfo'
import { cn } from '@/lib/utils'

export function HabilidadeDoPoke({ poke, className }: { poke: { speciesId: string; trait?: string | null }; className?: string }) {
  const trait = traitDoPoke(poke)
  if (!trait) return null
  return (
    <div className={cn('max-w-[24em] text-left leading-tight', className)}>
      <div>
        <span className="opacity-70">Habilidade</span>{' '}
        <b>{nomeDaTrait(trait)}</b>
        {traitEhOculta(poke.speciesId, trait) && <span className="ml-[.35em] text-[.85em] text-warn">oculta</span>}
      </div>
      <div className="text-[.92em] opacity-80">{descricaoDaTrait(trait)}</div>
    </div>
  )
}
