import { useGameStateStore } from '@/stores/gameStateStore'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { ITEMS } from '@/data/items'
import { quemAproveita } from './quemAproveita'

/** Lista curta: rosto, nome e o motivo. Na bolha do slot e na ficha do item. */
export function QuemAproveita({ itemId, comNome = false }: { itemId: string; comNome?: boolean }) {
  const equipe = useGameStateStore((s) => s.team)
  const dica = quemAproveita(itemId, equipe)
  if (!dica) return comNome ? <b>{ITEMS[itemId]?.name}</b> : null
  return (
    <div className="flex flex-col gap-[.35em] text-left">
      {comNome && <b>{ITEMS[itemId]?.name}</b>}
      <span className="text-[.9em] opacity-80">{dica.lista.length ? dica.titulo : dica.vazio}</span>
      {dica.lista.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-[.25em] p-0">
          {dica.lista.map(({ poke, motivo }) => (
            <li key={poke.uid} className="flex items-center gap-[.45em]">
              <img src={faceIconUrl(poke.speciesId, poke.isShiny) ?? undefined} alt="" className="h-[1.8em] w-[1.8em] shrink-0 object-contain" />
              <span className="min-w-0">
                <span className="font-medium">{SPECIES[poke.speciesId]?.name}</span>{' '}
                <span className="opacity-70">{`Nv. ${poke.level}`}</span>
              </span>
              <span className="ml-auto pl-[.8em] text-right opacity-80">{motivo}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
