// Aba Seguráveis (16/12/2026): os itens que os POKEs levam na mão, quem está
// segurando o quê, e o botão de entregar. Mesmo desenho da aba de TMs.
import { useMemo, useState } from 'react'
import { HandGrabbing, LockSimple } from '@phosphor-icons/react'
import { ITEMS } from '@/data/items'
import { corDoDegrau, ITENS_SEGURAVEIS, NOME_DO_DEGRAU, ORDEM_DOS_DEGRAUS } from '@/data/itensSeguraveis'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { pedirAcao } from '@/data/remote/autoridade'
import { avisoDoItem } from '@/engine/systems/avisoDoItem'
import { efeitoDoItemDoPoke } from '@/engine/systems/itemSegurado'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { GameButton, GameCard, GameInput, GameSelect } from '@/components/game/controls'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { AvisoDoItem } from '@/components/shared/AvisoDoItem'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { useDeviceMode } from '@/stores/uiStore'
import { itemCombina, palavrasDaBusca } from '@/data/buscaDeEspecies'
import { FichaDoItem } from './FichaDoItem'
import { mudarItemDoPoke } from './segurarItem'
import { QuemAproveita } from './ListaDeQuemAproveita'
import { useMochila } from './useMochila'

const rotulo = (p: PokeInstance) => `${SPECIES[p.speciesId]?.name ?? p.speciesId} · Nv. ${p.level}`
  + (p.itemSegurado ? ` · ${ITEMS[p.itemSegurado]?.name ?? ''}` : '')

/** Escolher um POKE e entregar o item. Trocar devolve o anterior à Mochila. */
export function DarItemAoPoke({ itemId }: { itemId: string }) {
  const { carregada } = useMochila()
  const team = useGameStateStore((s) => s.team)
  const bag = useGameStateStore((s) => s.bagPokes)
  const [uid, setUid] = useState('')
  const acao = useAcaoPendente()
  // Só quem aproveita: Light Ball num Rattata não faria nada.
  const serve = (p: PokeInstance) => p.itemSegurado !== itemId && efeitoDoItemDoPoke({ ...p, itemSegurado: itemId }) != null
  const daEquipe = team.filter(serve)
  const daMochila = bag.filter(serve)
  const escolhido = [...daEquipe, ...daMochila].find((p) => p.uid === uid)
  const aviso = carregada && !daEquipe.length && !daMochila.length ? 'Nenhum POKE seu aproveita este item.' : null
  return (
    <div className="flex flex-col gap-[.4em]">
      {aviso && <p role="status" className="text-[.8em] text-warn">{aviso}</p>}
      <label className="flex flex-col gap-[.2em] text-[.78em] text-menu-ink">
        Quem vai segurar?
        <GameSelect aria-label="POKE que vai segurar o item" value={uid} disabled={!daEquipe.length && !daMochila.length}
          onChange={(e) => setUid(e.target.value)}>
          <option value="">Escolha um POKE</option>
          {daEquipe.length > 0 && <optgroup label="Equipe">{daEquipe.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
          {daMochila.length > 0 && <optgroup label="Mochila">{daMochila.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
        </GameSelect>
      </label>
      {escolhido && <AvisoDoItem texto={avisoDoItem(escolhido, itemId)} />}
      {escolhido?.itemSegurado && <p className="text-[.75em] text-menu-muted">O item que ele segura volta para a Mochila.</p>}
      <GameButton block variant="primary" disabled={!escolhido || acao.pendingKey != null}
        carregando={acao.isPending('segurar')}
        onClick={() => void acao.run('segurar', () => mudarItemDoPoke(uid, itemId))}>
        Dar ao POKE
      </GameButton>
    </div>
  )
}

export function SeguraveisTab() {
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const toggleItemLock = useGameStateStore((s) => s.toggleItemLock)
  const team = useGameStateStore((s) => s.team)
  const bag = useGameStateStore((s) => s.bagPokes)
  useMochila()
  const acao = useAcaoPendente()
  const emPe = useDeviceMode().mode === 'compacto'
  const [foco, setFoco] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const ids = useMemo(() => Object.keys(items)
    .filter((id) => items[id] > 0 && ITENS_SEGURAVEIS[id] && itemCombina(id, palavrasDaBusca(busca)))
    .sort((a, b) => ORDEM_DOS_DEGRAUS.indexOf(ITENS_SEGURAVEIS[b].degrau) - ORDEM_DOS_DEGRAUS.indexOf(ITENS_SEGURAVEIS[a].degrau)
      || ITENS_SEGURAVEIS[a].name.localeCompare(ITENS_SEGURAVEIS[b].name)), [items, busca])
  const segurando = useMemo(() => [...team, ...bag].filter((p) => p.itemSegurado && ITENS_SEGURAVEIS[p.itemSegurado]), [team, bag])
  const item = foco && ids.includes(foco) ? ITENS_SEGURAVEIS[foco] : null

  return (
    <div className="flex flex-col gap-[.4em]">
      {segurando.length > 0 && (
        <section aria-label="Em uso" className="flex flex-col gap-[.25em]">
          <b className="text-[.8em] text-menu-muted">Em uso</b>
          {segurando.map((p) => {
            const it = ITENS_SEGURAVEIS[p.itemSegurado!]
            return (
              <div key={p.uid} className="flex items-center gap-[.5em] rounded-[.4em] border border-menu-line bg-menu-card px-[.5em] py-[.3em] text-[.85em]">
                <IconeDeItemNaGrade itemId={it.id} nome={it.name} tamanho="1.8em" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{it.name}</span>
                  <span className="block truncate text-menu-muted">{SPECIES[p.speciesId]?.name} · Nv. {p.level}</span>
                  <AvisoDoItem texto={avisoDoItem(p, it.id)} />
                </span>
                <GameButton variant="ghost" disabled={acao.pendingKey != null}
                  carregando={acao.isPending(`tirar:${p.uid}`)}
                  onClick={() => void acao.run(`tirar:${p.uid}`, () => mudarItemDoPoke(p.uid, null))}>Tirar</GameButton>
              </div>
            )
          })}
        </section>
      )}

      {ids.length === 0 && !busca ? (
        <div className="flex flex-col items-center gap-[.3em] py-[1.2em] text-center text-menu-muted">
          <HandGrabbing weight="duotone" className="text-[2em]" aria-hidden />
          <b className="text-menu-ink">Nenhum item segurável na mochila</b>
          <p className="text-[.85em]">Eles caem raramente de POKEs derrotados nos biomas. Os melhores só caem em lugares específicos.</p>
        </div>
      ) : (
        <>
          <GameInput placeholder="Buscar…" aria-label="Buscar item segurável" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div className="inventory-workspace">
            <GradeDeInventario
              rotuloDoGrupo="Itens seguráveis da mochila"
              dica={(id) => <QuemAproveita itemId={id} comNome />}
              alturaMaxEm={20}
              selecionado={foco}
              onSelecionar={(id) => setFoco(id)}
              slots={ids.map((id) => ({
                id,
                rotulo: `${ITENS_SEGURAVEIS[id].name} (x${items[id]}) · ${NOME_DO_DEGRAU[ITENS_SEGURAVEIS[id].degrau]}${lockedItems[id] ? ' · trancado' : ''}`,
                contador: items[id],
                legenda: emPe ? ITENS_SEGURAVEIS[id].name : undefined,
                marca: lockedItems[id] ? <LockSimple weight="fill" className="text-gold" /> : undefined,
                conteudo: (
                  <span className="flex h-full w-full items-center justify-center rounded-[.35em]"
                    style={{ boxShadow: `inset 0 -.18em 0 ${corDoDegrau(ITENS_SEGURAVEIS[id].degrau)}` }}>
                    <IconeDeItemNaGrade itemId={id} nome={ITENS_SEGURAVEIS[id].name} />
                  </span>
                ),
              }))}
            />
            <FolhaDeDetalhe winKey="mochila:seguravel" titulo={item?.name ?? ''} aberta={item != null} onFechar={() => setFoco(null)}
              vazio={<p className="text-[.85em] text-menu-muted">Selecione um item para ver o efeito e entregar a um POKE.</p>}>
            {item && (
              <div className="flex flex-col gap-[.5em]">
                <GameCard className="inventory-detail">
                  <FichaDoItem item={item} quantidade={items[item.id]} travado={Boolean(lockedItems[item.id])}
                    acoes={(
                      <GameButton variant="ghost" carregando={acao.isPending('lock')}
                        onClick={() => void acao.run('lock', () => pedirAcao({ tipo: 'alternarTravaItem', itemId: item.id }, () => toggleItemLock(item.id)))}>
                        {lockedItems[item.id] ? 'Destrancar' : 'Trancar'}
                      </GameButton>
                    )} />
                </GameCard>
                <DarItemAoPoke key={item.id} itemId={item.id} />
              </div>
            )}
            </FolhaDeDetalhe>
          </div>
        </>
      )}
    </div>
  )
}
