// O que está na mesa, desenhado como na Mochila: moldura da raridade, shiny, nível,
// IV e, num toque, a ficha inteira — do meu lado e do lado do outro.
import { Check, Clock, MagnifyingGlass, X } from '@phosphor-icons/react'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { PokeNameTag } from '@/components/shared/PokeNameTag'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { RaridadeDoItem } from '@/components/shared/RaridadeDoItem'
import { ITEMS } from '@/data/items'
import { NATURES, type NatureKey } from '@/data/natures'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { nomeDaTrait, traitDoPoke } from '@/data/traits'
import { rarityOf } from '@/data/rarity'
import type { LinhaDaMesa } from '@/data/remote/trocaRpc'
import { corDoIv } from '@/features/bag/corDoIv'
import { ComBolhaDeItem } from '@/features/mercado/components/BolhasDoMercado'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'

const pokesDe = (linhas: LinhaDaMesa[]) => linhas.map((l) => l.poke).filter((p): p is PokeInstance => p != null)

function CartaDoPoke({ linha, vizinhos }: { linha: LinhaDaMesa; vizinhos: PokeInstance[] }) {
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const especie = SPECIES[linha.speciesId ?? '']
  if (!especie) return <span className="troca-carta-abrir">{linha.speciesId ?? 'POKE'}</span>
  const poke = linha.poke
  const raridade = rarityOf({ rarity: linha.raridade }).key
  const segurado = poke?.itemSegurado ? ITEMS[poke.itemSegurado] : null
  const conteudo = (
    <>
      <PokeSwatch species={especie} isShiny={linha.shiny} poke={poke ?? ({ rarity: raridade } as PokeInstance)} size={3} semDica />
      <span className="troca-carta-meio">
        <PokeNameTag poke={{ isShiny: linha.shiny, rarity: raridade }} species={especie} />
        <span className="troca-carta-sub">
          {linha.nivel != null ? <span>Lv {linha.nivel}</span> : null}
          {linha.ivPercent != null ? <span style={{ color: corDoIv(linha.ivPercent), fontWeight: 700 }}>IV {linha.ivPercent}%</span> : null}
          {poke?.nature ? <span>{NATURES[poke.nature as NatureKey]?.nome}</span> : null}
          {poke ? <b>{nomeDaTrait(traitDoPoke(poke))}</b> : null}
          {segurado ? <span className="inline-flex items-center gap-[.25em]"><IconeDeItemNaGrade itemId={poke!.itemSegurado!} nome={segurado.name} tamanho="1.3em" />{segurado.name}</span> : null}
        </span>
      </span>
      {poke ? <MagnifyingGlass aria-hidden className="ml-auto shrink-0 text-menu-muted" /> : null}
    </>
  )
  return poke
    ? <button type="button" className="troca-carta-abrir" title="Ver ficha" onClick={() => showProfile(poke, especie, undefined, vizinhos)}>{conteudo}</button>
    : <span className="troca-carta-abrir">{conteudo}</span>
}

function CartaDoItem({ linha }: { linha: LinhaDaMesa }) {
  const id = linha.itemId ?? ''
  const nome = ITEMS[id]?.name ?? id
  return (
    <span className="troca-carta-abrir">
      <ComBolhaDeItem itemId={id}><IconeDeItemNaGrade itemId={id} nome={nome} tamanho="3em" /></ComBolhaDeItem>
      <span className="troca-carta-meio">
        <b>{nome}</b>
        <span className="troca-carta-sub"><span>x{linha.quantidade}</span><RaridadeDoItem itemId={id} /></span>
      </span>
    </span>
  )
}

export function LadoDaMesa({ titulo, linhas, confirmado, vazio, ocupado, aoTirar }: {
  titulo: string
  linhas: LinhaDaMesa[]
  confirmado: boolean
  vazio: string
  ocupado?: boolean
  aoTirar?: (linha: LinhaDaMesa) => void
}) {
  const vizinhos = pokesDe(linhas)
  return (
    <section className="troca-lado" data-confirmou={confirmado || undefined} aria-label={titulo}>
      <div className="troca-lado-topo">
        <b>{titulo}</b>
        {/* O selo só vale na versão ATUAL da oferta: some sozinho quando alguém mexe. */}
        <span className="troca-selo">
          {confirmado ? <><Check weight="bold" aria-hidden /><span>confirmou</span></> : <><Clock aria-hidden /><span>escolhendo</span></>}
        </span>
      </div>
      <div className="troca-lado-lista">
        {linhas.length === 0 ? <p className="troca-vazio">{vazio}</p> : linhas.map((l) => (
          <div key={l.id} className="troca-carta">
            {l.tipo === 'poke' ? <CartaDoPoke linha={l} vizinhos={vizinhos} /> : <CartaDoItem linha={l} />}
            {aoTirar ? (
              <button type="button" className="troca-tirar" disabled={ocupado} onClick={() => aoTirar(l)} aria-label="Tirar da mesa" title="Tirar da mesa">
                <X weight="bold" />
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
