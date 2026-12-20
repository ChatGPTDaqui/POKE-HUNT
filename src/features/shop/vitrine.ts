// Leitura da Loja como vitrine: em que prateleira cada item mora, o que ele faz
// numa frase curta e o quanto ele é forte perto dos vizinhos de prateleira.
// Só apresentação, derivada dos números reais do item (como data/itemInfo.ts):
// reequilibrar a planilha muda a vitrine junto. Preço e compra são do servidor.
import { SHOP_STOCK, foraDoVenderTudo, getItem, type GeneratedItem } from '@/data/items'
import type { StatusCondition } from '@/data/generated/types'

export type Prateleira = 'captura' | 'cura' | 'reanimar' | 'status'

export interface InfoDaPrateleira {
  id: Prateleira
  nome: string
  /** Uma linha do que a prateleira resolve. */
  para: string
  cor: string
}

export const PRATELEIRAS: readonly InfoDaPrateleira[] = [
  { id: 'captura', nome: 'Captura', para: 'Mais chance de capturar', cor: '#ef5350' },
  { id: 'cura', nome: 'Cura', para: 'HP de volta no POKE em campo', cor: '#66bb6a' },
  { id: 'reanimar', nome: 'Reanimar', para: 'Traz de volta um POKE desmaiado', cor: '#ffca28' },
  { id: 'status', nome: 'Status', para: 'Tira veneno, sono, queimadura...', cor: '#ab47bc' },
]

const DO_KIND: Record<string, Prateleira> = {
  ball: 'captura', potion: 'cura', revive: 'reanimar', status_heal: 'status',
}

export function prateleiraDe(item: GeneratedItem): Prateleira | null {
  return DO_KIND[item.kind] ?? null
}

const fmt = new Intl.NumberFormat('pt-BR')

/** O status como coisa que se tira ("cura veneno"), não como estado ("envenenado"). */
const MAL_DO_STATUS: Record<StatusCondition, string> = {
  poison: 'veneno', burn: 'queimadura', paralysis: 'paralisia',
  sleep: 'sono', freeze: 'congelamento', confusion: 'confusão',
}

/** O efeito numa frase de vitrine: "Captura ×1,5", "Cura 50 HP". */
export function beneficioCurto(item: GeneratedItem): string {
  switch (item.kind) {
    case 'ball':
      return `Captura ×${fmt.format(item.captureRate ?? 1)}`
    case 'potion':
      return item.healAmount == null || !Number.isFinite(item.healAmount)
        ? 'Cura todo o HP'
        : `Cura ${fmt.format(item.healAmount)} HP`
    case 'revive':
      return `Volta com ${Math.round((item.reviveHpPercent ?? 0) * 100)}% do HP`
    case 'status_heal': {
      const s = item.healsStatus ?? []
      if (s.length > 1) return 'Cura todos os status'
      return s[0] ? `Cura ${MAL_DO_STATUS[s[0]] ?? s[0]}` : 'Cura status'
    }
    default:
      return item.description
  }
}

/** Número que ordena a força dentro da prateleira (maior = mais forte). */
function forca(item: GeneratedItem): number {
  switch (item.kind) {
    case 'ball': return item.captureRate ?? 1
    case 'potion': return item.healAmount ?? 0
    case 'revive': return item.reviveHpPercent ?? 0
    case 'status_heal': return item.healsStatus?.length ?? 0
    default: return 0
  }
}

export interface ItemDaVitrine {
  item: GeneratedItem
  prateleira: Prateleira
  beneficio: string
  /** 0..1: a força perto do mais forte da mesma prateleira. */
  forcaRelativa: number
}

/** O estoque da Loja agrupado por prateleira, do mais fraco ao mais forte. */
export function vitrine(): { prateleira: InfoDaPrateleira; itens: ItemDaVitrine[] }[] {
  const itens: ItemDaVitrine[] = []
  for (const { itemId } of SHOP_STOCK) {
    const item = getItem(itemId)
    if (!item || !('buyPrice' in item)) continue
    const p = prateleiraDe(item as GeneratedItem)
    if (!p) continue
    itens.push({ item: item as GeneratedItem, prateleira: p, beneficio: beneficioCurto(item as GeneratedItem), forcaRelativa: 0 })
  }
  return PRATELEIRAS.map((prateleira) => {
    const daqui = itens.filter((i) => i.prateleira === prateleira.id)
    // Teto = o mais forte finito. Na cura a Max Potion (Infinity) cheia a barra
    // e o teto dobra, para a Hyper Potion não parecer igual a ela.
    const finitas = daqui.map((i) => forca(i.item)).filter(Number.isFinite)
    const temInfinito = finitas.length < daqui.length
    const teto = Math.max(1e-9, ...finitas) * (temInfinito ? 2 : 1)
    for (const i of daqui) {
      const f = forca(i.item)
      i.forcaRelativa = Number.isFinite(f) ? Math.min(1, f / teto) : 1
    }
    daqui.sort((a, b) => forca(a.item) - forca(b.item) || a.item.buyPrice - b.item.buyPrice)
    return { prateleira, itens: daqui }
  }).filter((g) => g.itens.length > 0)
}

/** Quantas unidades o ouro paga (0 se nem uma). */
export function quantasDaPara(ouro: number, preco: number): number {
  return preco > 0 ? Math.floor(ouro / preco) : 0
}

/** Ouro de "vender tudo": o que não está trancado, sem os seguráveis e o item de evento. */
export function valorDaMochila(
  items: Record<string, number>,
  trancados: Record<string, boolean>,
  precoDeVenda: (id: string) => number,
): number {
  let total = 0
  for (const [id, qtd] of Object.entries(items)) {
    if (qtd > 0 && !trancados[id] && !foraDoVenderTudo(id)) total += qtd * precoDeVenda(id)
  }
  return total
}
