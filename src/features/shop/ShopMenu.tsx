// Loja: aba Itens (colunas comprar/vender) e aba Pokemons (venda em lote com
// filtros).
//
// Todo botao daqui faz round-trip ao servidor de autoridade, entao todos passam
// por `useAcaoPendente` (fica desabilitado enquanto a intencao esta no ar) e por
// `pedirAcaoComLocal` (o toast reporta o resultado REAL, nao um literal fixo —
// ver a nota naquele helper).
import { useState } from 'react'
import { Coin, Diamond } from '@phosphor-icons/react'
import { MenuScene } from '@/components/game/MenuScene'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useDeviceMode } from '@/stores/uiStore'
import { SegmentedTabs, StickyHeader } from '@/components/game/controls'
import { ItensTab } from './components/ItensTab'
import { PokemonsTab } from './components/PokemonsTab'
import { fmt } from './utils'

export function ShopMenu() {
  const [tab, setTab] = useState<'itens' | 'vender' | 'pokemons'>('itens')
  const gold = useGameStateStore((s) => s.wallet.gold)
  const diamonds = useGameStateStore((s) => s.wallet.diamonds)
  const { compacto, mode } = useDeviceMode()
  // Celular em pé: comprar e vender não cabem lado a lado; cada um tem a sua aba.
  const emPe = mode === 'compacto'
  const aba = !emPe && tab === 'vender' ? 'itens' : tab

  return (
    <MenuScene tone="shop" encaixe={aba !== 'itens'}>
      <StickyHeader className="flex-row flex-wrap items-center">
        {/* Uma fileira so. Ela chegou
            a ter as duas colunas em todo regime; em pe cada uma ficava com ~170px
            e so mostrava nome e preco, entao la comprar e vender sao abas. */}
        <SegmentedTabs
          value={aba}
          className={emPe ? 'abas-cheias' : undefined}
          onChange={setTab}
          options={emPe
            ? [{ value: 'itens', label: 'Comprar' }, { value: 'vender', label: 'Vender' }, { value: 'pokemons', label: 'Pokémon' }]
            : [{ value: 'itens', label: 'Itens' }, { value: 'pokemons', label: 'Pokémon' }]}
        />
        {/* No celular a carteira ja esta no trilho de status, logo acima — aqui
            ela so empurrava as abas. */}
        {!compacto && (
          <span className="flex items-center gap-[.45em] text-[.85em] text-menu-ink">
            <span className="flex items-center gap-[.25em] text-gold">
              <Coin weight="fill" /> {fmt.format(gold)}
            </span>
            <span className="flex items-center gap-[.25em] text-diamond">
              <Diamond weight="fill" /> {fmt.format(diamonds)}
            </span>
          </span>
        )}
      </StickyHeader>
      {aba === 'pokemons' ? <PokemonsTab /> : <ItensTab key={emPe ? aba : 'ambos'} lado={emPe ? (aba === 'vender' ? 'vender' : 'comprar') : 'ambos'} />}
    </MenuScene>
  )
}
