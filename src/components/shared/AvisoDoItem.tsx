import { Warning } from '@phosphor-icons/react'

/** O motivo de um item seguravel atrapalhar o POKE (ver avisoDoItem). */
export function AvisoDoItem({ texto }: { texto: string | null }) {
  if (!texto) return null
  return (
    <span role="status" className="flex items-start gap-[.3em] text-[.85em] leading-tight text-warn">
      <Warning weight="fill" className="mt-[.1em] shrink-0" aria-hidden />
      <span>{texto}</span>
    </span>
  )
}
