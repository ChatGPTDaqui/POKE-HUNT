// O que o jogador escolheu no Mercado vale ate ele fechar o jogo (23/12/2026,
// pedido do dono): aba, Itens/Pokemon, filtros, ordem e pagina da vitrine.
// `sessionStorage` e exatamente esse prazo: sobrevive a recarregar a pagina (o
// jogo recarrega sozinho quando atualiza) e some ao fechar a aba.
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { RARITIES, type RarityKey } from '@/data/rarity'
import type { OrdemDaVitrine } from '@/data/remote/mercadoRpc'
import type { Aba } from './utils'

export interface FiltrosDaVitrine {
  busca: string
  verGold: boolean
  verDiamante: boolean
  somenteOferta: boolean
  shinyOnly: boolean
  nivelMin: number
  ivMin: number
  raridades: RarityKey[]
}

/**
 * Moeda comeca com as duas ligadas e "Somente Oferta" desligado: filtro que
 * restringe ligado de saida esconderia anuncios sem o jogador ter pedido.
 */
export const FILTROS_LIMPOS: FiltrosDaVitrine = {
  busca: '', verGold: true, verDiamante: true, somenteOferta: false, shinyOnly: false, nivelMin: 0, ivMin: 0,
  raridades: Object.keys(RARITIES) as RarityKey[],
}

interface VitrineSalva extends FiltrosDaVitrine {
  ordem: OrdemDaVitrine
  pagina: number
  aba: Aba
  tipo: 'itens' | 'pokes'
}

export const useVitrineSalva = create<VitrineSalva>()(persist(
  (): VitrineSalva => ({ ...FILTROS_LIMPOS, ordem: 'raridade', pagina: 0, aba: 'comprar', tipo: 'itens' }),
  { name: 'mercado-vitrine', storage: createJSONStorage(() => sessionStorage) },
))

/** Todo filtro volta pra primeira pagina: na 5, uma busca de 3 resultados mostraria uma vitrine vazia. */
export const filtrarVitrine = (mudanca: Partial<FiltrosDaVitrine & Pick<VitrineSalva, 'ordem'>>) =>
  useVitrineSalva.setState({ ...mudanca, pagina: 0 })
export const irParaPagina = (pagina: number) => useVitrineSalva.setState({ pagina })
