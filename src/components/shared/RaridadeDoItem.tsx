// Raridade do item segurável, escrita e na cor do degrau. Só ele tem raridade:
// para qualquer outro item não desenha nada.
import { corDoDegrau, itemSeguravel, NOME_DO_DEGRAU } from '@/data/itensSeguraveis'
import { cn } from '@/lib/utils'

export function RaridadeDoItem({ itemId, className }: { itemId: string; className?: string }) {
  const item = itemSeguravel(itemId)
  if (!item) return null
  return (
    <span
      className={cn('inline-flex items-center gap-[.35em] text-[.72em] font-bold text-menu-ink', className)}
      aria-label={`Raridade: ${NOME_DO_DEGRAU[item.degrau]}`}
    >
      <i aria-hidden className="h-[.7em] w-[.7em] rounded-full" style={{ background: corDoDegrau(item.degrau) }} />
      {NOME_DO_DEGRAU[item.degrau]}
    </span>
  )
}
