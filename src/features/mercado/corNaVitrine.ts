// Cor de destaque do que está à venda no Mercado (fundo do cartão, aro do
// retrato, barra de progresso).
import { itemIconBorderColor } from '@/data/sprites'
import { getItem, type GeneratedItem } from '@/data/items'
import { PRATELEIRAS, prateleiraDe } from '@/features/shop/vitrine'

/**
 * Cor do item na vitrine: a da prateleira da Loja (captura, cura...), a do
 * tipo para pedras, e a cor da marca para o resto (TMs, varas).
 */
export function corDoItem(itemId: string): string {
  const borda = itemIconBorderColor(itemId)
  if (borda) return borda
  const item = getItem(itemId) as GeneratedItem | undefined
  if (getItem(itemId)?.kind === 'held') return '#ec407a' // a da gaveta Seguráveis
  if (getItem(itemId)?.kind === 'evento') return '#e53935' // a da gaveta Evento
  const p = item ? prateleiraDe(item) : null
  return PRATELEIRAS.find((x) => x.id === p)?.cor ?? 'var(--color-menu-brand)'
}
