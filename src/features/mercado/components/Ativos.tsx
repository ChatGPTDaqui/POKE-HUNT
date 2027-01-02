import { ivsDoAnuncio } from '@/data/remote/servidor'
import type { CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookmarkSimple, ChatCircleDots, Check, Gavel, HandCoins, Package, PawPrint, X } from '@phosphor-icons/react'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { type AnuncioMercado, type OrdemMercado } from '@/data/remote/servidor'
import { ITEMS } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl, itemIconUrl } from '@/data/sprites'
import { GameButton, EstadoVazio } from '@/components/game/controls'
import { useUiStore } from '@/stores/uiStore'
import { RaridadeDoItem } from '@/components/shared/RaridadeDoItem'
import { INTERVALO_PENDENCIAS_MS } from '@/hooks/usePendencias'
import { useAcaoMercado } from '../hooks/useAcaoMercado'
import { useTaxaDoMercado, taxaDeVenda } from '../useTaxaDoMercado'
import { anuncioParaConversa, fmt, STALE_MS } from '../utils'
import { HabilidadeDoAnuncio } from './HabilidadeDoAnuncio'
import { Carregando, Moeda } from './shared'
import { TempoRestante } from './TempoRestante'
import { ComBolhaDeItem, ComBolhaDePoke } from './BolhasDoMercado'

export function Ativos() {
  const abrirSocialCom = useUiStore((s) => s.abrirSocialCom)
  const { data, isLoading } = useQuery({
    queryKey: ['mercado', 'meus'],
    queryFn: () => mercadoRpc.mercadoMeus(),
    staleTime: STALE_MS,
    // Lance recebido nao tem Realtime.
    refetchInterval: INTERVALO_PENDENCIAS_MS,
  })
  const cancelarOrdem = useAcaoMercado((id: string) => mercadoRpc.cancelarOrdem(id))
  const cancelarAnuncio = useAcaoMercado((id: string) => mercadoRpc.cancelarAnuncio(id))
  const responder = useAcaoMercado(({ id, aceitar }: { id: string; aceitar: boolean }) =>
    mercadoRpc.responderOferta(id, aceitar))
  const cancelarOferta = useAcaoMercado((id: string) => mercadoRpc.cancelarOferta(id))
  // Aqui a reserva so e LIBERADA (`paraId` nulo). Reservar exige um
  // destinatario, e o lugar onde ele e inequivoco e a conversa — ver
  // `features/social/AcaoDeReserva.tsx`.
  const reservar = useAcaoMercado((c: { anuncioId: string; paraId: string | null }) => mercadoRpc.reservarAnuncio(c))
  const { regra } = useTaxaDoMercado()

  if (isLoading) return <Carregando />
  const ordens: OrdemMercado[] = data?.ordens ?? []
  const anuncios: AnuncioMercado[] = data?.anuncios ?? []
  const recebidas = data?.ofertasRecebidas ?? []
  const minhas = data?.minhasOfertas ?? []

  return (
    <div className="flex flex-col gap-[.3em]">
      {/* Ofertas recebidas ficam no TOPO: sao a unica linha desta aba que exige
          uma decisao do jogador — o resto e so "cancelar se quiser". */}
      {recebidas.length > 0 && (
        <section className="mc-secao" data-destaque>
          <div className="mc-secao-titulo"><HandCoins weight="duotone" aria-hidden /> LANCES RECEBIDOS <b>{recebidas.length}</b></div>
          {recebidas.map((o) => {
            // A oferta traz so especie e nivel; a linha inteira esta nos meus anuncios.
            const anuncio = anuncios.find((a) => a.id === o.listing_id) ?? o.anuncio
            return (
            <article key={o.id} className="mc-lote" data-destaque>
              {anuncio && (
                <ComBolhaDePoke speciesId={anuncio.species_id} isShiny={anuncio.is_shiny} level={anuncio.level} rarity={anuncio.rarity} ivPercent={anuncio.iv_percent} ivs={ivsDoAnuncio(anuncio)} nature={anuncio.nature} poke={anuncio.poke}>
                  <span className="mc-lote-icone">
                    <img src={faceIconUrl(anuncio.species_id, anuncio.is_shiny) ?? undefined} alt="" />
                  </span>
                </ComBolhaDePoke>
              )}
              <div className="mc-lote-meio">
                <b className="font-semibold">
                  {anuncio ? SPECIES[anuncio.species_id]?.name ?? anuncio.species_id : 'POKE'}
                  {anuncio ? ` Lv${anuncio.level}` : ''}
                </b>
                <span className="mc-lote-sub">
                  lance de <b className="text-menu-ink">{o.comprador}</b>
                  {anuncio && <HabilidadeDoAnuncio anuncio={anuncio} />}
                  {/* Aceitar E vender, entao o liquido tem que estar na tela
                      antes do clique (PH-98) — nao depois, no extrato. */}
                  {taxaDeVenda(o.valor, o.currency, regra) > 0 && (
                    <> · você fica com {fmt.format(o.valor - taxaDeVenda(o.valor, o.currency, regra))}
                      {' '}(taxa de {regra.percentual}%: {fmt.format(taxaDeVenda(o.valor, o.currency, regra))})</>
                  )}
                </span>
              </div>
              <b className="mc-valor text-[1.1em]"><Moeda valor={o.valor} tipo={o.currency} /></b>
              <div className="mc-lote-acao">
                <GameButton
                  variant="primary"
                  carregando={responder.isPending}
                  onClick={() => responder.mutate({ id: o.id, aceitar: true })}
                >
                  <Check weight="bold" aria-hidden /> Aceitar
                </GameButton>
                <GameButton
                  variant="ghost"
                  carregando={responder.isPending}
                  onClick={() => responder.mutate({ id: o.id, aceitar: false })}
                >
                  Recusar
                </GameButton>
                {/* PH-435: o vendedor via "lance de Fulano" e nao tinha caminho
                    nenhum pra falar com o Fulano — a decisao era aceitar ou
                    recusar um valor, sem discutir. O anuncio vai junto pelo
                    `listing_id`: `anuncios` ja tem a linha inteira dos meus
                    anuncios ativos, e lance pendente so existe em anuncio
                    ativo, entao a busca acha. Se nao achar, a conversa abre sem
                    card em vez de nao abrir. */}
                <GameButton
                  variant="ghost"
                  aria-label={`Falar com ${o.comprador}`}
                  onClick={() => {
                    const anuncio = anuncios.find((a) => a.id === o.listing_id)
                    abrirSocialCom({
                      userId: o.buyer_id,
                      nick: o.comprador,
                      anuncio: anuncio ? anuncioParaConversa(anuncio) : undefined,
                    })
                  }}
                >
                  <ChatCircleDots /> Falar
                </GameButton>
              </div>
            </article>
            )
          })}
        </section>
      )}

      {minhas.length > 0 && (
        <section className="mc-secao">
          <div className="mc-secao-titulo"><Gavel weight="duotone" aria-hidden /> MEUS LANCES <b>{minhas.length}</b></div>
          {minhas.map((o) => (
            <article key={o.id} className="mc-lote">
              <span className="mc-lote-icone text-warn"><Gavel weight="fill" /></span>
              <div className="mc-lote-meio mc-lote-sub">
                {o.modo === 'leilao'
                  ? <>Lance em leilão · encerra em <TempoRestante expiraEm={o.expira_em} /> · valor retido enquanto você estiver na frente</>
                  : <>Lance enviado · valor retido até o vendedor responder</>}
              </div>
              <b className="mc-valor"><Moeda valor={o.valor} tipo={o.currency} /></b>
              {/* Lance de LEILAO nao se retira (PH-101): se desse, o padrao
                  otimo seria dar um lance altissimo pra afastar todos e retirar
                  perto do fim. O servidor recusa; a tela nao oferece um botao
                  que so serve pra dar erro. */}
              <div className="mc-lote-acao">
                {o.modo === 'leilao' ? (
                  <span className="text-[.78em] text-menu-muted">vale até alguém cobrir</span>
                ) : (
                  <GameButton variant="danger" carregando={cancelarOferta.isPending} onClick={() => cancelarOferta.mutate(o.id)}>
                    <X /> Cancelar
                  </GameButton>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="mc-secao">
        <div className="mc-secao-titulo"><Package weight="duotone" aria-hidden /> MINHAS ORDENS DE ITEM {ordens.length > 0 && <b>{ordens.length}</b>}</div>
        {ordens.length === 0 && <EstadoVazio icone={<Gavel weight="duotone" />} titulo="Nenhuma ordem ativa">Suas ofertas de compra e venda de itens aparecem aqui.</EstadoVazio>}
        {ordens.map((o) => {
          const feito = o.quantity - o.remaining
          return (
            <article key={o.id} className="mc-lote" style={{ '--mc-cor': o.side === 'venda' ? 'var(--color-gold)' : 'var(--color-ok)' } as CSSProperties}>
              <ComBolhaDeItem itemId={o.item_id}>
                <span className="mc-lote-icone"><img src={itemIconUrl(o.item_id) ?? undefined} alt="" /></span>
              </ComBolhaDeItem>
              <div className="mc-lote-meio">
                <span className="flex flex-wrap items-center gap-[.35em]">
                  <b className="font-semibold">{ITEMS[o.item_id]?.name ?? o.item_id}</b>
                  <RaridadeDoItem itemId={o.item_id} />
                  <span className="mc-lado" data-lado={o.side}>{o.side === 'venda' ? 'Vendendo' : 'Comprando'}</span>
                </span>
                <span className="mc-lote-sub">
                  {fmt.format(o.remaining)} de {fmt.format(o.quantity)}
                  {' · '}<span className="text-gold">{fmt.format(o.unit_price)}/un.</span>
                  {o.side === 'compra' && o.gold_retido > 0 && ` · ${fmt.format(o.gold_retido)} de ouro retido`}
                </span>
                {/* Quanto da ordem ja casou: a barra enche conforme o livro anda. */}
                <span className="mc-progresso" title={`${fmt.format(feito)} de ${fmt.format(o.quantity)} já negociados`}>
                  <i style={{ width: `${o.quantity > 0 ? (feito / o.quantity) * 100 : 0}%` }} />
                </span>
              </div>
              <div className="mc-lote-acao">
                <GameButton variant="danger" carregando={cancelarOrdem.isPending} onClick={() => cancelarOrdem.mutate(o.id)}>
                  <X /> Cancelar
                </GameButton>
              </div>
            </article>
          )
        })}
      </section>

      <section className="mc-secao">
        <div className="mc-secao-titulo"><PawPrint weight="duotone" aria-hidden /> MEUS POKES ANUNCIADOS {anuncios.length > 0 && <b>{anuncios.length}</b>}</div>
        {anuncios.length === 0 && <EstadoVazio icone={<BookmarkSimple weight="duotone" />} titulo="Nenhum POKE anunciado">Anuncie pela aba Vender.</EstadoVazio>}
        {anuncios.map((a) => (
          <article key={a.id} className="mc-lote">
            <ComBolhaDePoke speciesId={a.species_id} isShiny={a.is_shiny} level={a.level} rarity={a.rarity} ivPercent={a.iv_percent} ivs={ivsDoAnuncio(a)} nature={a.nature} poke={a.poke}>
              <span className="mc-lote-icone"><img src={faceIconUrl(a.species_id, a.is_shiny) ?? undefined} alt="" /></span>
            </ComBolhaDePoke>
            <div className="mc-lote-meio">
              <b className={a.is_shiny ? 'font-semibold text-shiny' : 'font-semibold'}>{SPECIES[a.species_id]?.name ?? a.species_id} Lv{a.level}</b>
              <span className="mc-lote-sub">
                IV {a.iv_percent}%<HabilidadeDoAnuncio anuncio={a} />{a.apenas_oferta && ` · ${a.ofertas ?? 0} lance(s)`}
                {a.modo === 'leilao' && <> · encerra em <TempoRestante expiraEm={a.expira_em} /></>}
              </span>
              {/* PH-437: anuncio reservado esta FORA da vitrine publica, e o
                  vendedor precisa ver isso na lista dele — senao ele fica
                  esperando uma venda que ninguem mais pode fazer. */}
              {a.reservado_para && (
                <div className="mt-[.15em] flex flex-wrap items-center gap-[.3em] text-[.75em]">
                  <span className="flex items-center gap-[.2em] rounded-full bg-menu-brand/15 px-[.4em] text-menu-brand">
                    <BookmarkSimple aria-hidden weight="fill" />
                    reservado para {a.reservado_nome ?? 'outro jogador'}
                  </span>
                  <button
                    type="button"
                    className="text-menu-muted underline decoration-dotted underline-offset-2 hover:text-menu-ink"
                    onClick={() => reservar.mutate({ anuncioId: a.id, paraId: null })}
                  >
                    liberar
                  </button>
                </div>
              )}
            </div>
            {a.modo === 'leilao'
              ? <span className="mc-modo"><Gavel weight="fill" /> leilão{a.melhorOferta != null && <> · <Moeda valor={a.melhorOferta} tipo={a.currency} /></>}</span>
              : a.apenas_oferta
                ? <span className="mc-modo"><Gavel weight="fill" /> lances{a.melhorOferta != null && <> · <Moeda valor={a.melhorOferta} tipo={a.currency} /></>}</span>
                : <b className="mc-valor"><Moeda valor={a.price ?? 0} tipo={a.currency} /></b>}
            {/* Leilao com lance nao pode ser retirado (PH-101), e o botao diz isso
                em vez de existir pra levar um erro: o vendedor que ve um lance
                alto e cancela esta retratando uma venda ja comprometida. O
                servidor recusa de qualquer forma — aqui a tela so nao mente sobre
                o que da pra fazer. */}
            <div className="mc-lote-acao">
              {a.modo === 'leilao' && (a.ofertas ?? 0) > 0 ? (
                <span className="text-[.78em] text-menu-muted">
                  travado até encerrar
                </span>
              ) : (
                <GameButton variant="danger" carregando={cancelarAnuncio.isPending} onClick={() => cancelarAnuncio.mutate(a.id)}>
                  <X /> Retirar
                </GameButton>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}
