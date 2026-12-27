// Pagina de um GRUPO de POKE no Mercado, estilo Steam (28/10/2026).
// Spec: docs/planos/2026-10-27-mercado-preco-medio-design.md
//
// O assunto da pagina e o PRECO: numero grande no topo, com o "a partir de" e
// o botao de comprar o mais barato logo ao lado. Embaixo, o grafico de 30 dias
// do grupo e os anuncios do mais barato pro mais caro — os mesmos cartoes da
// vitrine antiga, com os mesmos fluxos de compra, lance e oferta.
import { RARITIES, type RarityKey, textoDaCor } from '@/data/rarity'
import type { CSSProperties } from 'react'
import { ArrowLeft, ShoppingCart, Sparkle, Tag } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { useGameStateStore } from '@/stores/gameStateStore'
import { GameButton } from '@/components/game/controls'
import { useAcaoMercado } from '../hooks/useAcaoMercado'
import { chaveDePoke, faixaDeIv, ivPercentDoPoke, ROTULO_DA_FAIXA } from '../faixaDeIv'
import { precoNaMoeda, simbolo, usePrecoDeReferencia } from '../precoDeReferencia'
import { useMercadoStore, type GrupoAberto } from '../mercadoStore'
import { fmt, STALE_MS } from '../utils'
import { Carregando } from './shared'
import { CartaoDeAnuncio } from './CartaoDeAnuncio'
import { HistoricoDePreco } from './HistoricoDePreco'

/** Chave de preco do grupo — a faixa vira um IV representativo dela. */
function chaveDoGrupo(g: GrupoAberto): string {
  const ivDaFaixa = { f0: 0, f60: 60, f80: 80, f95: 95 }[g.ivFaixa]
  return chaveDePoke(g.speciesId, g.isShiny, ivDaFaixa)
}

export function SelosDoGrupo({ isShiny, ivFaixa, raridades }: { isShiny: boolean; ivFaixa: GrupoAberto['ivFaixa']; raridades?: string[] }) {
  // A raridade e o que o comprador procura primeiro: vem antes da faixa de IV.
  // Mais de duas no grupo viram "+N" pra o cartao nao quebrar linha.
  const mostradas = (raridades ?? []).slice(0, 2)
  return (
    <span className="mc-selos">
      {mostradas.map((r) => {
        const def = RARITIES[r as RarityKey]
        return def && <span key={r} className="mc-selo" style={textoDaCor(def.color)}>{def.label}</span>
      })}
      {(raridades?.length ?? 0) > 2 && <span className="mc-selo">+{raridades!.length - 2}</span>}
      {isShiny && <span className="mc-selo" data-shiny><Sparkle weight="fill" aria-hidden /> shiny</span>}
      <span className="mc-selo" data-ouro={ivFaixa === 'f95' || undefined}>{ROTULO_DA_FAIXA[ivFaixa]}</span>
    </span>
  )
}

export function PaginaDoGrupo({ grupo }: { grupo: GrupoAberto }) {
  const fechar = useMercadoStore((s) => s.fecharGrupo)
  const bagPokes = useGameStateStore((s) => s.bagPokes)
  const species = SPECIES[grupo.speciesId]
  const chave = chaveDoGrupo(grupo)
  const { data: precos } = usePrecoDeReferencia(chave)
  const preco = precoNaMoeda(precos, grupo.currency)
  const comprar = useAcaoMercado((anuncioId: string) => mercadoRpc.comprarAnuncio(anuncioId))

  const { data: anuncios, isLoading } = useQuery({
    queryKey: ['mercado', 'grupo', grupo.speciesId, grupo.isShiny, grupo.ivFaixa],
    queryFn: () => mercadoRpc.anunciosDoGrupo(grupo),
    staleTime: STALE_MS,
  })
  const daMoeda = (anuncios ?? []).filter((a) => a.currency === grupo.currency)
  // "Comprar o mais barato" so vale pra PRECO FIXO: leilao e "somente lance"
  // exigem decidir um valor, e um botao que comprasse por um lance seria outra
  // coisa com o mesmo nome.
  const maisBarato = daMoeda.find((a) => a.modo !== 'leilao' && !a.apenas_oferta && a.price != null) ?? null
  // "Tenho um desses?" — mesmo grupo, destravado (o travado nem pode ser anunciado).
  const tenho = bagPokes.some((p) => !p.locked && p.speciesId === grupo.speciesId
    && !!p.isShiny === grupo.isShiny && faixaDeIv(ivPercentDoPoke(p.ivs)) === grupo.ivFaixa)
  const s = simbolo(grupo.currency)

  return (
    <div className="flex flex-col gap-[.6em]" style={{ '--mc-cor': species?.color } as CSSProperties}>
      <button type="button" onClick={fechar} className="mc-voltar">
        <ArrowLeft aria-hidden /> Voltar à vitrine
      </button>

      <div className="mc-heroi">
        <span className="mc-heroi-arte"><img src={faceIconUrl(grupo.speciesId, grupo.isShiny) ?? undefined} alt="" /></span>
        <div className="mc-heroi-texto">
          <h3 className="mc-heroi-nome" data-shiny={grupo.isShiny || undefined}>{species?.name ?? grupo.speciesId}</h3>
          <SelosDoGrupo isShiny={grupo.isShiny} ivFaixa={grupo.ivFaixa} />
        </div>
        <div className="mc-heroi-preco">
          <small>PREÇO MÉDIO (7 DIAS)</small>
          {preco?.medianaDe7Dias != null ? (
            <>
              <b data-moeda={grupo.currency}>{s} {fmt.format(preco.medianaDe7Dias)}</b>
              <span>
                {preco.vendasDe7Dias === 1 ? '1 venda' : `${fmt.format(preco.vendasDe7Dias)} vendas`} em 7 dias
              </span>
            </>
          ) : (
            <span className="text-[1em] text-menu-muted">Sem vendas recentes</span>
          )}
        </div>
      </div>

      <section className="mc-bloco" data-linha>
        <div className="flex min-w-[10em] flex-1 flex-col text-[.85em]">
          <span className="text-menu-muted">
            {daMoeda.length === 0 ? 'Nenhum à venda agora' : `${fmt.format(daMoeda.length)} à venda`}
          </span>
          {preco?.aPartirDe != null && (
            <span className="tabular-nums">a partir de <b className={grupo.currency === 'gold' ? 'text-gold' : 'text-diamond'}>{s} {fmt.format(preco.aPartirDe)}</b></span>
          )}
        </div>
        {maisBarato && (
          <GameButton
            variant="primary"
            carregando={comprar.isPending}
            onClick={() => comprar.mutate(maisBarato.id)}
          >
            <ShoppingCart weight="fill" aria-hidden /> Comprar o mais barato · {s} {fmt.format(maisBarato.price ?? 0)}
          </GameButton>
        )}
        {tenho && (
          <GameButton variant="ghost" onClick={() => useMercadoStore.getState().pedirVenda(grupo)}>
            <Tag aria-hidden /> Anunciar o meu
          </GameButton>
        )}
      </section>

      <section className="mc-bloco">
        <HistoricoDePreco grupo={grupo} currency={grupo.currency} />
      </section>

      <div className="mc-secao">
        <div className="mc-secao-titulo">À VENDA</div>
        {isLoading && <Carregando />}
        {!isLoading && daMoeda.length === 0 && (
          <p className="text-[.85em] text-menu-muted">Ninguém está vendendo este grupo agora.</p>
        )}
        {daMoeda.map((a) => <CartaoDeAnuncio key={a.id} anuncio={a} lista={daMoeda} />)}
      </div>
    </div>
  )
}
