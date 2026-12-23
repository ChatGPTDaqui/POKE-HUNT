// Itens que caem, cada um com a bolha de chance e lugar: seta no computador,
// toque no celular (components/shared/Explicacao).
import type { ReactNode } from 'react'
import { getItem } from '@/data/items'
import { lugaresDoItem, textoDaChance, type DropDoLugar } from '@/data/fichaDeDrops'
import { Explicacao } from '@/components/shared/Explicacao'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'

const LUGARES_NA_BOLHA = 6

/** Nome do item, chance neste lugar (se houver um) e os lugares em que ele cai mais. */
export function BolhaDeDrop({ itemId, chance, children }: { itemId: string; chance?: number; children: ReactNode }) {
  const nome = getItem(itemId)?.name ?? itemId
  const lugares = lugaresDoItem(itemId)
  return (
    <Explicacao
      classeDoConteudo="max-w-[22em]"
      tabIndex={0}
      conteudo={(
        <div className="flex flex-col gap-[.25em] text-left">
          <b>{nome}</b>
          {chance != null && <span>{`Aqui: ${textoDaChance(chance)} por vitória`}</span>}
          <span className="opacity-80">Onde cai mais:</span>
          {lugares.slice(0, LUGARES_NA_BOLHA).map((l) => (
            <span key={l.chave} className="flex justify-between gap-[.8em]">
              <span><span>{l.lugar}</span>{l.bioma && <span className="opacity-70"> (<span>{l.bioma}</span>)</span>}</span>
              <b className="shrink-0">{textoDaChance(l.chance)}</b>
            </span>
          ))}
          {lugares.length > LUGARES_NA_BOLHA && (
            <span className="opacity-70">{`e mais ${lugares.length - LUGARES_NA_BOLHA} lugares`}</span>
          )}
        </div>
      )}
    >
      {children}
    </Explicacao>
  )
}

export function DropsDoLugar({ drops }: { drops: DropDoLugar[] }) {
  return (
    <span className="inline-flex flex-wrap gap-[.3em] align-middle">
      {drops.map(({ itemId, chance }, i) => (
        <BolhaDeDrop key={`${itemId}-${i}`} itemId={itemId} chance={chance}>
          <span className="inline-flex cursor-help items-center gap-[.25em] rounded bg-muted/40 px-[.35em] py-[.1em]">
            <IconeDeItemNaGrade itemId={itemId} nome="" tamanho="1.3em" />
            <span>{getItem(itemId)?.name ?? itemId}</span>
          </span>
        </BolhaDeDrop>
      ))}
    </span>
  )
}
