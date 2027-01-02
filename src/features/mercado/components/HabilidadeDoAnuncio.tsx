// A habilidade do POKE escrita na linha do anuncio: no toque nao ha bolha de
// hover, e tocar no nome explica o que ela faz.
import { Palavra } from '@/components/shared/Explicacao'
import { verbeteDaTrait } from '@/data/glossario'
import { nomeDaTrait, traitDoPoke, traitEhOculta } from '@/data/traits'
import type { AnuncioMercado } from '@/data/remote/servidor'

export function HabilidadeDoAnuncio({ anuncio: a }: { anuncio: AnuncioMercado }) {
  const trait = a.poke ? traitDoPoke({ speciesId: a.species_id, trait: a.poke.trait }) : null
  if (!trait) return null
  return <>
    <span aria-hidden> · </span>
    <Palavra verbete={verbeteDaTrait(trait, traitEhOculta(a.species_id, trait))}>{nomeDaTrait(trait)}</Palavra>
  </>
}
