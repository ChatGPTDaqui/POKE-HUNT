// O que pôr na mesa: a mesma grade da Mochila, com os filtros do Mercado.
// Trancado aparece apagado em vez de sumir, para ninguém procurar o que não perdeu.
import { useMemo, useState } from 'react'
import { LockSimple, Plus } from '@phosphor-icons/react'
import { GameButton, SegmentedTabs } from '@/components/game/controls'
import { CampoNumerico } from '@/components/game/CampoNumerico'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { RevelacaoIncremental, useRevelacaoIncremental } from '@/components/game/Paginacao'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { PokeNameTag } from '@/components/shared/PokeNameTag'
import { HabilidadeDoPoke } from '@/components/shared/HabilidadeDoPoke'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { RaridadeDoItem } from '@/components/shared/RaridadeDoItem'
import { ITEMS } from '@/data/items'
import { SPECIES, averageIvPercent } from '@/data/pokes'
import { rarityOf } from '@/data/rarity'
import { TROCA_MAX_LINHAS_POR_LADO } from '@/data/troca'
import { EstadoDaMochila } from '@/features/bag/EstadoDaMochila'
import { LegendaDoPoke } from '@/features/bag/LegendaDoPoke'
import { useMochila } from '@/features/bag/useMochila'
import { FiltroDeItens, FiltroDePokes } from '@/features/mercado/components/FiltroDaVenda'
import { ComBolhaDeItem } from '@/features/mercado/components/BolhasDoMercado'
import {
  FILTRO_DE_ITEM_VAZIO, FILTRO_DE_POKE_VAZIO, categoriasPresentes, filtrarItens, filtrarPokes,
  type FiltroDeItem, type FiltroDePoke,
} from '@/features/mercado/filtrosDaVenda'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useDeviceMode } from '@/stores/uiStore'
import type { EstadoDaTroca } from './useTroca'

type Aba = 'pokes' | 'itens'

function EscolherPoke({ troca, cheia }: { troca: EstadoDaTroca; cheia: boolean }) {
  const { carregada } = useMochila()
  const bagPokes = useGameStateStore((s) => s.bagPokes)
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const emPe = useDeviceMode().mode === 'compacto'
  const [filtro, setFiltro] = useState<FiltroDePoke>({ ...FILTRO_DE_POKE_VAZIO, ordem: 'raridade' })
  const [uid, setUid] = useState<string | null>(null)
  const visiveis = useMemo(() => filtrarPokes(bagPokes.filter((p) => p.ivs), filtro), [bagPokes, filtro])
  const revelacao = useRevelacaoIncremental(visiveis, filtro, 48)
  const escolhido = visiveis.find((p) => p.uid === uid && !p.locked) ?? null

  if (!carregada) return <EstadoDaMochila />
  if (bagPokes.length === 0) return <p className="troca-vazio">Nenhum POKE na mochila. Os da equipe precisam ir para a mochila antes da troca.</p>
  return (
    <>
      <FiltroDePokes filtro={filtro} onFiltro={setFiltro} total={bagPokes.length} mostrando={visiveis.length} />
      {visiveis.length === 0 ? <p className="troca-vazio">Nenhum POKE casa com o filtro.</p> : (
        <>
          <GradeDeInventario
            ref={revelacao.containerRef}
            onScroll={revelacao.aoRolar}
            rotuloDoGrupo="POKEs da mochila"
            alturaMaxEm={13}
            selecionado={escolhido?.uid ?? null}
            onSelecionar={setUid}
            slots={revelacao.mostrados.map((p) => ({
              id: p.uid,
              rotulo: `${p.isShiny ? '✨ ' : ''}${SPECIES[p.speciesId].name} Lv${p.level} · ${rarityOf(p).label} · IV ${averageIvPercent(p.ivs).toFixed(0)}%${p.locked ? ' · trancado' : ''}`,
              marca: p.locked ? <LockSimple weight="fill" className="text-gold" /> : undefined,
              desabilitado: !!p.locked,
              legenda: emPe ? <LegendaDoPoke poke={p} /> : undefined,
              conteudo: <PokeSwatch species={SPECIES[p.speciesId]} isShiny={p.isShiny} poke={p} size={2.4} semDica={emPe} />,
            }))}
          />
          <RevelacaoIncremental estado={revelacao} rotulo="POKEs" />
        </>
      )}
      {escolhido ? (
        <div className="troca-escolhido">
          <PokeSwatch species={SPECIES[escolhido.speciesId]} isShiny={escolhido.isShiny} poke={escolhido} size={2.6} semDica />
          <span className="troca-escolhido-texto">
            <PokeNameTag poke={escolhido} species={SPECIES[escolhido.speciesId]} />
            <span className="troca-carta-sub"><span>Lv {escolhido.level}</span><span>IV {averageIvPercent(escolhido.ivs).toFixed(0)}%</span></span>
            <HabilidadeDoPoke poke={escolhido} className="text-[.8em]" />
          </span>
          <GameButton variant="ghost" onClick={() => showProfile(escolhido, SPECIES[escolhido.speciesId], undefined, visiveis)}>Ver ficha</GameButton>
          <GameButton variant="primary" disabled={cheia} carregando={troca.ocupado} onClick={() => { void troca.porPoke(escolhido.uid) }}>
            <Plus aria-hidden /> Pôr na mesa
          </GameButton>
        </div>
      ) : <p className="troca-nota">Toque num POKE para escolher. Os trancados e os da equipe não podem ser trocados.</p>}
    </>
  )
}

function EscolherItem({ troca, cheia }: { troca: EstadoDaTroca; cheia: boolean }) {
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const [filtro, setFiltro] = useState<FiltroDeItem>(FILTRO_DE_ITEM_VAZIO)
  const [itemId, setItemId] = useState<string | null>(null)
  const [quantidade, setQuantidade] = useState(1)
  const tenho = useMemo(() => Object.keys(items)
    .filter((id) => items[id] > 0 && ITEMS[id])
    .sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name)), [items])
  const visiveis = filtrarItens(tenho, filtro)
  const escolhido = itemId && visiveis.includes(itemId) && !lockedItems[itemId] ? itemId : null
  const maximo = escolhido ? items[escolhido] : 0
  const pedido = Math.max(1, Math.min(maximo, quantidade))
  // Pilha que já está na mesa não gasta linha nova.
  const semLugar = cheia && !troca.minhaOferta.some((l) => l.itemId === escolhido)

  if (tenho.length === 0) return <p className="troca-vazio">Nenhum item na mochila.</p>
  return (
    <>
      <FiltroDeItens filtro={filtro} onFiltro={setFiltro} categorias={categoriasPresentes(tenho)} total={tenho.length} mostrando={visiveis.length} />
      {visiveis.length === 0 ? <p className="troca-vazio">Nenhum item casa com o filtro.</p> : (
        <GradeDeInventario
          rotuloDoGrupo="Itens da mochila"
          alturaMaxEm={13}
          selecionado={escolhido}
          onSelecionar={(id) => { setItemId(id); setQuantidade(1) }}
          slots={visiveis.map((id) => ({
            id,
            rotulo: `${ITEMS[id].name} (x${items[id]})`,
            contador: items[id],
            marca: lockedItems[id] ? <LockSimple weight="fill" className="text-gold" /> : undefined,
            desabilitado: !!lockedItems[id],
            conteudo: <ComBolhaDeItem itemId={id}><IconeDeItemNaGrade itemId={id} nome={ITEMS[id].name} /></ComBolhaDeItem>,
          }))}
        />
      )}
      {escolhido ? (
        <div className="troca-escolhido">
          <IconeDeItemNaGrade itemId={escolhido} nome={ITEMS[escolhido].name} tamanho="2.6em" />
          <span className="troca-escolhido-texto"><b>{ITEMS[escolhido].name}</b> <RaridadeDoItem itemId={escolhido} /></span>
          <CampoNumerico className="w-[5em] text-center" aria-label="Quantidade" valor={pedido} aoMudar={setQuantidade} min={1} max={maximo} />
          {maximo > 1 ? <GameButton variant="ghost" onClick={() => setQuantidade(maximo)}>Tudo</GameButton> : null}
          <GameButton variant="primary" disabled={semLugar} carregando={troca.ocupado} onClick={() => { void troca.porItem(escolhido, pedido) }}>
            <Plus aria-hidden /> Pôr na mesa
          </GameButton>
        </div>
      ) : <p className="troca-nota">Toque num item para escolher. Os trancados não podem ser trocados.</p>}
    </>
  )
}

export function EscolherNaMochila({ troca }: { troca: EstadoDaTroca }) {
  const [aba, setAba] = useState<Aba>('pokes')
  const cheia = troca.minhaOferta.length >= TROCA_MAX_LINHAS_POR_LADO
  return (
    <div className="troca-escolha">
      <SegmentedTabs<Aba> value={aba} onChange={setAba} options={[{ value: 'pokes', label: 'POKEs' }, { value: 'itens', label: 'Itens' }]} />
      {cheia ? <p className="troca-nota">Seu lado da mesa está cheio. Tire algo para pôr outra coisa.</p> : null}
      {aba === 'pokes' ? <EscolherPoke troca={troca} cheia={cheia} /> : <EscolherItem troca={troca} cheia={cheia} />}
    </div>
  )
}
