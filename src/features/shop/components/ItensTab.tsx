import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { pedirAcao, pedirAcaoComLocal } from '@/data/remote/autoridade'
import { getItem, ITEMS } from '@/data/items'
import { buyItem, sellItem, sellAllItems } from '@/engine/systems/economySystem'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useDeviceMode } from '@/stores/uiStore'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { LockSimple } from '@phosphor-icons/react'
import { GameButton, GameCard, SectionLabel } from '@/components/game/controls'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { Sheet } from '@/components/game/Sheet'
import { Paginacao, usePaginacao } from '@/components/game/Paginacao'
import { ItemTooltip } from '@/components/shared/ItemTooltip'
import { fmt, fmtCurto, toast } from '../utils'
import { vitrine, valorDaMochila } from '../vitrine'
import { ItemCompraCard, FichaCompra, type AcoesCompra } from './ItemCompraCard'
import { FichaVenda, type AcoesVenda } from './ItemVendaCard'

/** `lado`: no celular em pé comprar e vender são abas; na tela larga aparecem juntos. */
export function ItensTab({ lado = 'ambos' }: { lado?: 'ambos' | 'comprar' | 'vender' } = {}) {
  const gold = useGameStateStore((s) => s.wallet.gold)
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const toggleItemLock = useGameStateStore((s) => s.toggleItemLock)
  // Ver a nota em `ItemCompraCard`: quem decide a forma e a largura da coluna.
  const estreito = useDeviceMode().mode === 'compacto'
  const acao = useAcaoPendente()
  const askConfirm = useConfirmDialogStore((s) => s.confirm)
  const prateleiras = useRef<Partial<Record<string, HTMLElement | null>>>({})

  const [buyQty, setBuyQty] = useState<Record<string, number>>({})
  const [sellQty, setSellQty] = useState<Record<string, number>>({})
  // Qual ficha esta aberta. O estado mora AQUI, e nao dentro da linha, porque a
  // linha nao sobrevive as proprias acoes dela: trancar um item o manda pro fim
  // da ordenacao (e possivelmente pra outra pagina), e vender o ultimo o tira da
  // lista. Com o sheet montado pela linha, trancar de dentro dele desmontava o
  // sheet no meio da interacao — reproduzido antes de mudar.
  const [compraAberta, setCompraAberta] = useState<string | null>(null)
  const [vendaAberta, setVendaAberta] = useState<string | null>(null)

  // Item TRAVADO vai pro fim (mesma regra da Mochila): ele nao pode ser vendido,
  // entao ficar no topo da lista de VENDA e ruido puro.
  const ownedItemIds = useMemo(
    () => Object.keys(items)
      .filter((id) => items[id] > 0 && ITEMS[id])
      .sort((a, b) => {
        const travaA = lockedItems[a] ? 1 : 0
        const travaB = lockedItems[b] ? 1 : 0
        if (travaA !== travaB) return travaA - travaB
        return ITEMS[a].name.localeCompare(ITEMS[b].name)
      }),
    [items, lockedItems],
  )
  const paginadoVenda = usePaginacao(ownedItemIds)

  // Vendeu ate zerar: a ficha perde o assunto. Fechar aqui e nao no `onVender`
  // porque o estoque tambem pode zerar por outro caminho (o "Tudo" do topo, uma
  // acao vinda do servidor).
  const semEstoque = vendaAberta != null && !(items[vendaAberta] > 0)
  useEffect(() => {
    if (semEstoque) setVendaAberta(null)
  }, [semEstoque])

  async function comprar(itemId: string, qty: number, nome: string) {
    const { ok, local } = await pedirAcaoComLocal(
      { tipo: 'comprarItem', itemId, qtd: qty },
      () => buyItem(useGameStateStore.getState(), itemId, qty),
    )
    if (!ok) return // pedirAcao ja avisou o erro do servidor
    if (!local) return // caminho remoto: a mensagem certa vem do servidor
    if (local.success) toast(`Comprou ${nome} x${qty}.`)
    else toast(local.reason === 'insufficient_gold' ? 'Ouro insuficiente.' : 'Não foi possível comprar.', 'error')
  }

  async function vender(itemId: string, qty: number, nome: string) {
    const { ok, local } = await pedirAcaoComLocal(
      { tipo: 'venderItem', itemId, qtd: qty },
      () => sellItem(useGameStateStore.getState(), itemId, qty),
    )
    if (!ok || !local) return
    if (local.success) toast(`Vendeu ${nome} x${qty}.`)
    else toast(local.reason === 'locked' ? 'Item trancado.' : 'Não foi possível vender.', 'error')
  }

  function venderTudo() {
    void acao.run('sell-all-items', async () => {
      const { ok, local } = await pedirAcaoComLocal(
        { tipo: 'venderTodosItens' },
        () => sellAllItems(useGameStateStore.getState()),
      )
      if (!ok || !local) return
      if (local.itemCount > 0) toast(`Vendeu ${local.itemCount} itens por ${fmt.format(local.gold)} ouro.`)
      else toast('Nada para vender (itens trancados são poupados).', 'info')
    })
  }

  function acoesCompra(itemId: string): AcoesCompra | null {
    const item = getItem(itemId)
    if (!item || !('buyPrice' in item)) return null
    const maxAffordable = Math.max(1, Math.floor(gold / item.buyPrice))
    const qty = Math.min(buyQty[item.id] ?? 1, maxAffordable)
    const key = `buy:${item.id}`
    return {
      item,
      owned: items[item.id] || 0,
      gold,
      qty,
      ocupado: acao.pendingKey != null,
      isPending: acao.isPending(key),
      onQtyChange: (v) => setBuyQty((m) => ({ ...m, [item.id]: v })),
      onExecutarAtalho: (n) => void acao.run(`${key}:${n}`, () => comprar(item.id, n, item.name)),
      onComprar: () => void acao.run(key, () => comprar(item.id, qty, item.name)),
    }
  }

  function acoesVenda(itemId: string): AcoesVenda | null {
    const item = ITEMS[itemId]
    const owned = items[itemId]
    if (!item || !(owned > 0)) return null
    const qty = Math.min(sellQty[itemId] ?? 1, owned)
    return {
      itemId,
      item,
      owned,
      locked: Boolean(lockedItems[itemId]),
      qty,
      ocupado: acao.pendingKey != null,
      onQtyChange: (v) => setSellQty((m) => ({ ...m, [itemId]: v })),
      onToggleLock: () => void acao.run(`lock:${itemId}`, () =>
        pedirAcao({ tipo: 'alternarTravaItem', itemId }, () => toggleItemLock(itemId)),
      ),
      onExecutarAtalho: (n) => void acao.run(`sell:${itemId}:${n}`, () => vender(itemId, n, item.name)),
      onVender: () => void acao.run(`sell:${itemId}`, () => vender(itemId, qty, item.name)),
      onVenderTudo: () => void acao.run(`sell-all:${itemId}`, () => vender(itemId, owned, item.name)),
    }
  }

  // No amplo sempre há um produto na ficha (o primeiro, até o jogador escolher
  // outro): comprar Poké Ball continua sendo um clique. No celular, null = sheet
  // fechado.
  const grupos = useMemo(() => vitrine(), [])
  const compraNaFicha = estreito ? compraAberta : (compraAberta ?? grupos[0]?.itens[0]?.item.id ?? null)
  const fichaCompra = compraNaFicha ? acoesCompra(compraNaFicha) : null
  const valorVendavel = useMemo(
    () => valorDaMochila(items, lockedItems, (id) => ITEMS[id]?.sellPrice ?? 0),
    [items, lockedItems],
  )
  const fichaVenda = vendaAberta ? acoesVenda(vendaAberta) : null

  return (
    <>
      {/* Duas colunas na tela larga, para comparar comprar e vender. No celular em
          pé cada lado tem a tela toda (`lado`), escolhido nas abas do ShopMenu.

          `min-w-0` nas duas colunas: sem isso um nome longo estica a coluna e o
          grid de 1fr 1fr vira duas colunas de larguras diferentes. */}
      <div className={lado === 'ambos' ? 'grid grid-cols-2 items-start gap-[.4em]' : 'loja-lado'}>
        {lado !== 'vender' && <div className="shop-counter flex min-w-0 flex-col gap-[.4em]">
          {/* `min-h` igual nas duas colunas: o botao "Tudo" da venda e mais alto
              que um rotulo de texto, e sem o piso a primeira linha de uma coluna
              comecava abaixo da outra. */}
          {lado === 'ambos' ? (
            <div className="flex min-h-[2em] items-center">
              <SectionLabel>COMPRAR</SectionLabel>
            </div>
          ) : (
            <div className="loja-atalhos">
              {grupos.map(({ prateleira }) => (
                <button key={prateleira.id} type="button" style={{ '--prateleira': prateleira.cor } as CSSProperties}
                  aria-label={`Ir para: ${prateleira.nome}`}
                  onClick={() => prateleiras.current[prateleira.id]?.scrollIntoView({ block: 'start' })}>
                  {prateleira.nome}
                </button>
              ))}
            </div>
          )}
          {!estreito && fichaCompra && (
            <GameCard className="loja-ficha-fixa p-[.55em]">
              <FichaCompra {...fichaCompra} />
            </GameCard>
          )}

          {grupos.map(({ prateleira, itens }) => (
            <section
              key={prateleira.id}
              ref={(el) => { prateleiras.current[prateleira.id] = el }}
              className="loja-prateleira"
              aria-label={prateleira.nome}
              style={{ '--prateleira': prateleira.cor } as CSSProperties}
            >
              <div className="loja-prateleira-titulo">
                {prateleira.nome}
                <span className="loja-prateleira-para">{prateleira.para}</span>
              </div>
              <div className={estreito ? 'loja-lista' : 'loja-vitrine'}>
                {itens.map(({ item, beneficio, forcaRelativa }) => (
                  <ItemCompraCard
                    key={item.id}
                    item={item}
                    owned={items[item.id] || 0}
                    gold={gold}
                    beneficio={beneficio}
                    forcaRelativa={forcaRelativa}
                    selecionado={compraNaFicha === item.id}
                    onAbrir={() => setCompraAberta(item.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>}

        {lado !== 'comprar' && <div className="shop-counter flex min-w-0 flex-col gap-[.4em]">
          {lado === 'vender' && valorVendavel > 0 && (
            <div className="loja-vender-tudo">
              <span>Vender tudo rende <b>{fmtCurto(valorVendavel)}</b> de ouro{Object.values(lockedItems).some(Boolean) ? ' (trancados ficam)' : ''}.</span>
              <GameButton disabled={acao.pendingKey != null}
                onClick={() => askConfirm({
                  title: 'Vender tudo?',
                  message: `Os itens da mochila serão vendidos por ${fmt.format(valorVendavel)} de ouro. Trancados e seguráveis ficam. Essa ação não pode ser desfeita.`,
                  confirmLabel: 'Vender tudo',
                  onConfirm: venderTudo,
                })}>
                Vender tudo
              </GameButton>
            </div>
          )}
          {lado === 'ambos' && <div className="flex min-h-[2em] items-center justify-between gap-[.3em]">
            <SectionLabel className="truncate">VENDER</SectionLabel>
            <GameButton
              variant="ghost"
              disabled={acao.pendingKey != null}
              title="Vender TODOS os itens da mochila (os trancados são poupados)"
              onClick={venderTudo}
              className="shrink-0 px-[.4em] text-[.8em]"
            >
              Tudo
            </GameButton>
          </div>}

          {ownedItemIds.length === 0 && <p className="text-menu-muted">Nenhum item para vender.</p>}
          {lado === 'ambos' && valorVendavel > 0 && (
            <div className="loja-valor">
              Vender tudo rende <b>{fmtCurto(valorVendavel)}</b> de ouro{Object.values(lockedItems).some(Boolean) ? ' (trancados ficam)' : ''}.
            </div>
          )}

          {/* No amplo a ficha fica ACIMA da grade; no compacto ela e o sheet no fim
              do arquivo. Mesma ficha nos dois — a diferenca e so onde ela cabe.

              Acima e nao abaixo (PH-123): embaixo, dentro de uma coluna de
              altura limitada, o botao "Vender N · X" saia truncado e o "Tudo"
              ficava fora da area visivel — o botao principal da tela exigia
              rolagem. */}
          {!estreito && fichaVenda && (
            <GameCard className="flex flex-col gap-[.4em] p-[.45em]">
              <div className="flex items-center gap-[.4em]">
                <ItemTooltip item={fichaVenda.item}>
                  <span className="cursor-help">
                    <IconeDeItemNaGrade itemId={fichaVenda.itemId} nome={fichaVenda.item.name} tamanho="2.2em" />
                  </span>
                </ItemTooltip>
                <span className="min-w-0 flex-1 truncate font-medium">{fichaVenda.item.name}</span>
              </div>
              <FichaVenda {...fichaVenda} />
            </GameCard>
          )}

          {/* Grade, e nao uma linha por item (PH-118). Ela e a identidade nos
              DOIS regimes: no compacto troca uma linha de ~170px por um slot de
              sprite, e no amplo troca a transacao inline de TODOS os itens pela
              transacao de um — o escolhido. O caminho de abrir continua sendo
              o mesmo estado do sheet, que ja se fecha sozinho quando o estoque
              zera. */}
          {ownedItemIds.length > 0 && (
            <GradeDeInventario
              rotuloDoGrupo="Item para vender"
              alturaMaxEm={11}
              className="grade-da-venda"
              selecionado={vendaAberta}
              onSelecionar={setVendaAberta}
              slots={paginadoVenda.pagina.map((itemId) => {
                const item = ITEMS[itemId]
                const travado = Boolean(lockedItems[itemId])
                return {
                  id: itemId,
                  rotulo: `${item.name} (x${items[itemId]})${travado ? ' — trancado' : ''}`,
                  contador: items[itemId],
                  legenda: estreito ? item.name : undefined,
                  aro: travado ? 'border-gold/50' : undefined,
                  marca: travado ? <LockSimple weight="fill" className="text-gold" /> : undefined,
                  conteudo: <IconeDeItemNaGrade itemId={itemId} nome={item.name} />,
                }
              })}
            />
          )}

          <Paginacao estado={paginadoVenda} rotulo="itens" />
        </div>}
      </div>

      {/* As fichas ficam FORA do grid: sao irmas das colunas, nao filhas de uma
          linha que a propria acao pode desmontar. */}
      {estreito && fichaCompra && (
        <Sheet
          winKey={`compra:${compraAberta}`}
          snap="conteudo"
          zIndex={34}
          backdrop={false}
          bodyClassName="folha-detalhe"
          title={`Comprar ${fichaCompra.item.name}`}
          onClose={() => setCompraAberta(null)}
        >
          <FichaCompra {...fichaCompra} comNome={false} />
        </Sheet>
      )}

      {estreito && fichaVenda && (
        <Sheet
          winKey={`venda:${vendaAberta}`}
          snap="conteudo"
          zIndex={34}
          backdrop={false}
          bodyClassName="folha-detalhe"
          title={`Vender ${fichaVenda.item.name}`}
          onClose={() => setVendaAberta(null)}
        >
          <FichaVenda {...fichaVenda} />
        </Sheet>
      )}
    </>
  )
}
