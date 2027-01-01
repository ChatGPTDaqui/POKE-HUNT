import { useMemo, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowsLeftRight, Coin, MagnifyingGlass, ShoppingCart, Tag } from '@phosphor-icons/react'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { type ResumoItemMercado } from '@/data/remote/servidor'
import { ITEMS, getItem, type GeneratedItem } from '@/data/items'
import { itemIconUrl } from '@/data/sprites'
import { beneficioCurto } from '@/features/shop/vitrine'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { EstadoVazio, GameButton, GameInput } from '@/components/game/controls'
import { RaridadeDoItem } from '@/components/shared/RaridadeDoItem'
import { itemCombina, palavrasDaBusca } from '@/data/buscaDeEspecies'
import { useAcaoMercado } from '../hooks/useAcaoMercado'
import { fmt, STALE_MS } from '../utils'
import { CampoComPasso, Carregando } from './shared'
import { corDoItem } from '../corNaVitrine'
import { chaveDeItem } from '../faixaDeIv'
import { usePrecoDeReferencia, precoNaMoeda } from '../precoDeReferencia'
import { HistoricoDePreco } from './HistoricoDePreco'
import { ComBolhaDeItem } from './BolhasDoMercado'

/** Um lado do livro: cada preço com uma barra do tamanho da quantidade. */
function LadoDoLivro({ titulo, lado, niveis, vazio }: {
  titulo: string
  lado: 'venda' | 'compra'
  niveis: { unitPrice: number; quantity: number }[]
  vazio: string
}) {
  const maior = Math.max(1, ...niveis.map((n) => n.quantity))
  return (
    <div className="mc-livro-lado">
      <div className="mc-livro-cab"><span>{titulo}</span><span>qtd.</span></div>
      {niveis.length === 0 && <p className="mc-livro-vazio">{vazio}</p>}
      {niveis.map((n) => (
        <div key={`${lado}${n.unitPrice}`} className="mc-livro-linha" data-lado={lado}>
          <i style={{ width: `${Math.max(6, (n.quantity / maior) * 100)}%` }} aria-hidden />
          <span>{fmt.format(n.unitPrice)}</span>
          <span>x{fmt.format(n.quantity)}</span>
        </div>
      ))}
    </div>
  )
}

function PaginaDoItem({ itemId, onVoltar }: { itemId: string; onVoltar: () => void }) {
  const item = getItem(itemId)
  const gold = useGameStateStore((s) => s.wallet.gold)
  const tenho = useGameStateStore((s) => s.items[itemId] ?? 0)
  const [preco, setPreco] = useState(0)
  const [qtd, setQtd] = useState(1)
  const { data, isLoading } = useQuery({
    queryKey: ['mercado', 'livro', itemId],
    queryFn: () => mercadoRpc.mercadoLivro(itemId),
    staleTime: STALE_MS,
  })
  const criar = useAcaoMercado(mercadoRpc.criarOrdem)
  const acao = useAcaoPendente()

  const melhorVenda = data?.vendas[0]?.unitPrice ?? 0
  // O campo nasce no melhor preco disponivel: e o que o jogador quer em 90% dos
  // casos, e ele ainda pode baixar pra deixar a ordem descansando no livro.
  const precoEfetivo = preco > 0 ? preco : melhorVenda
  const custo = precoEfetivo * qtd

  const voltar = (
    <button type="button" onClick={onVoltar} className="mc-voltar">
      <ArrowLeft aria-hidden /> Voltar à vitrine
    </button>
  )

  // Sai antes de desenhar qualquer coisa porque TUDO aqui depende do livro, e
  // sem essa guarda o painel mentia em quatro lugares ao mesmo tempo enquanto
  // a query estava no ar: "Ninguem vendendo", "Ninguem procurando", "Nenhum
  // negocio ainda" — e, pior que os tres textos, o campo de preco nascia em 0
  // (`melhorVenda` sem dado e 0), que e um numero em que da pra clicar.
  if (isLoading) return <div className="flex flex-col gap-[.6em]">{voltar}<Carregando /></div>

  return (
    <div className="flex flex-col gap-[.6em]" style={{ '--mc-cor': corDoItem(itemId) } as CSSProperties}>
      {voltar}

      <div className="mc-heroi">
        <span className="mc-heroi-arte" data-item>
          <img src={itemIconUrl(itemId) ?? undefined} alt="" />
        </span>
        <div className="mc-heroi-texto">
          <h3 className="mc-heroi-nome">{item?.name ?? itemId}</h3>
          <RaridadeDoItem itemId={itemId} />
          {item && <p className="mc-heroi-desc">{beneficioCurto(item as GeneratedItem)}</p>}
          <p className="mc-heroi-desc">Você tem {fmt.format(tenho)}</p>
        </div>
        <div className="mc-heroi-preco">
          <small>MELHOR OFERTA DE VENDA</small>
          {melhorVenda > 0
            ? <b data-moeda="gold">{fmt.format(melhorVenda)}</b>
            : <b className="text-menu-muted">—</b>}
          <span>{melhorVenda > 0 ? 'ouro por unidade' : 'ninguém vendendo agora'}</span>
        </div>
      </div>

      <section className="mc-bloco" aria-label="Livro de ofertas">
        <div className="mc-livro">
          <LadoDoLivro titulo="À venda" lado="venda" niveis={data?.vendas ?? []} vazio="Ninguém vendendo." />
          <LadoDoLivro titulo="Procuras" lado="compra" niveis={data?.compras ?? []} vazio="Ninguém procurando." />
        </div>
      </section>

      {/* ANTES do formulario de propósito (PH-97): o campo de preco nasce no
          melhor preco do livro, que diz o que esta a venda AGORA e nao o que a
          coisa vale. Quem digita um preco antes de ver a mediana de 7 dias
          ancora no primeiro numero que apareceu na tela. */}
      <section className="mc-bloco">
        <HistoricoDePreco itemId={itemId} />
      </section>

      <section className="mc-bloco" aria-label="Comprar">
        <div className="mc-bloco-titulo"><ShoppingCart weight="duotone" aria-hidden /> Comprar</div>
        <div className="mc-ordem">
          <CampoComPasso
            rotulo="Preço por unidade" valor={precoEfetivo || undefined} placeholder={String(melhorVenda || 1)}
            onValor={(v) => setPreco(Math.max(0, v))}
          />
          <CampoComPasso rotulo="Quantidade" valor={qtd} largura="4.5em" onValor={(v) => setQtd(Math.max(1, v))} />
          <div className="mc-total">
            Total
            <b className={custo > gold ? 'text-bad' : 'text-gold'}>{fmt.format(custo)}</b>
            <span>
              {melhorVenda > 0
                ? `Melhor venda agora: ${fmt.format(melhorVenda)}`
                : 'Sem oferta — sua ordem fica no livro esperando.'}
            </span>
          </div>
          <GameButton
            variant="primary"
            carregando={acao.isPending('criar-ordem')}
            disabled={precoEfetivo <= 0 || custo > gold}
            // `useAcaoPendente.run` cobre o round-trip inteiro pra fechar a janela de
            // duplo clique (PH-8, mesmo defeito do PH-13) — `mutateAsync` rejeita no
            // erro (diferente de `mutate`), e o `.catch` aqui e so pra `run` nao
            // propagar unhandled rejection; o toast de erro ja vem do onError de
            // useAcaoMercado.
            onClick={() => void acao.run('criar-ordem', () => criar.mutateAsync({ itemId, side: 'compra', unitPrice: precoEfetivo, quantity: qtd }).catch(() => {}))}
          >
            <ShoppingCart weight="fill" aria-hidden /> Comprar
          </GameButton>
        </div>
        <p className="mc-nota flex items-start gap-[.4em]">
          <Tag className="mt-[.2em] shrink-0" aria-hidden />
          Itens usam livro de ofertas: sua ordem casa com a melhor do outro lado e você paga o preço de
          quem já estava lá — o troco volta na hora. O que não casar fica esperando.
        </p>
      </section>

      <section className="mc-bloco">
        <div className="mc-bloco-titulo"><ArrowsLeftRight aria-hidden /> Últimos negócios</div>
        {(data?.negocios.length ?? 0) === 0 && <p className="mc-livro-vazio">Nenhum negócio ainda.</p>}
        <div className="mc-negocios">
          {data?.negocios.map((n) => (
            <div key={n.id} className="mc-negocio">
              <span>x{fmt.format(n.quantity)} · {new Date(n.created_at).toLocaleDateString('pt-BR')}</span>
              <span className="text-gold">{fmt.format(n.unit_price)} / un.</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export function ComprarItens() {
  const [aberto, setAberto] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const { data, isLoading } = useQuery({
    queryKey: ['mercado', 'itens'],
    queryFn: () => mercadoRpc.mercadoItens(),
    staleTime: STALE_MS,
  })

  // SO item com proposta ativa (pedido explicito). Antes a lista trazia os ~30
  // itens do jogo com "sem oferta" na maioria das linhas, e achar o que
  // realmente estava a venda virava garimpo.
  //
  // Nao se perde nada: quem quer ser o PRIMEIRO a anunciar um item usa a aba
  // "Vender", que lista o inventario inteiro. O livro daquele item passa a
  // existir na hora.
  // BUSCA NO CLIENTE, e isso e o certo AQUI — o oposto do que o PH-99 fez com a
  // vitrine de POKE.
  //
  // A diferenca e o teto: `mercado_resumo_itens` agrupa por `item_id`, entao ela
  // tem no maximo UMA linha por item que existe no jogo — 19 gerados mais as
  // pedras de evolucao, uns 30 no total. Essa lista nao cresce com o Mercado, e
  // por isso nao pode cair na armadilha das 1000 linhas do PostgREST nem
  // justifica um round-trip por tecla digitada.
  //
  // A vitrine de POKE e o contrario: uma linha por ANUNCIO ativo, sem teto
  // nenhum. La a busca teve que ir pro servidor.
  const linhas = useMemo(() => {
    const palavras = palavrasDaBusca(busca)
    const porId = new Map<string, ResumoItemMercado>((data?.itens ?? []).map((i) => [i.itemId, i]))
    return Object.values(ITEMS)
      .filter((item) => porId.has(item.id))
      .filter((item) => itemCombina(item.id, palavras))
      .map((item) => ({ item, resumo: porId.get(item.id) ?? null }))
  }, [data, busca])

  if (aberto) return <PaginaDoItem itemId={aberto} onVoltar={() => setAberto(null)} />
  if (isLoading) return <Carregando />

  const campoDeBusca = (
    <span className="mc-busca">
      <MagnifyingGlass aria-hidden />
      <GameInput placeholder="Buscar item..." value={busca} onChange={(e) => setBusca(e.target.value)} />
    </span>
  )

  // Dois vazios diferentes, e confundi-los mandaria o jogador pro lugar errado:
  // "ninguem esta anunciando" pede pra ele ir VENDER; "sua busca nao achou nada"
  // pede pra ele limpar a busca. A distincao e ter termo digitado.
  if (linhas.length === 0 && busca.trim()) {
    return (
      <div className="flex flex-col gap-[.45em]">
        {campoDeBusca}
        <p className="text-menu-muted">Nenhum item encontrado.</p>
      </div>
    )
  }

  if (linhas.length === 0) {
    return (
      <EstadoVazio icone={<Tag weight="duotone" />} titulo="Nenhuma proposta existente no momento.">
        Ninguém está anunciando itens agora. Use a aba <b>Vender</b> para ser o primeiro.
      </EstadoVazio>
    )
  }

  return (
    <div className="flex flex-col gap-[.5em]">
      {campoDeBusca}
      <div className="mc-vitrine">
        {linhas.map(({ item, resumo }) => (
          <CartaoDoItem key={item.id} itemId={item.id} nome={item.name} resumo={resumo} onAbrir={() => setAberto(item.id)} />
        ))}
      </div>
    </div>
  )
}

function CartaoDoItem({ itemId, nome, resumo, onAbrir }: {
  itemId: string; nome: string; resumo: ResumoItemMercado | null; onAbrir: () => void
}) {
  const { data } = usePrecoDeReferencia(chaveDeItem(itemId))
  const media = precoNaMoeda(data, 'gold')?.medianaDe7Dias
  return (
    <ComBolhaDeItem itemId={itemId}>
    <button type="button" className="mc-cartao" style={{ '--mc-cor': corDoItem(itemId) } as CSSProperties} onClick={onAbrir}>
      <span className="mc-cartao-arte" data-item><img src={itemIconUrl(itemId) ?? undefined} alt="" /></span>
      <span className="mc-cartao-nome">{nome}</span>
      <RaridadeDoItem itemId={itemId} />
      {/* A lista so traz item com ordem ativa, mas a ordem pode ser de
          COMPRA — e ai nao ha nada a venda. Dizer "sem oferta" seria
          confuso ao lado de uma linha que so aparece porque tem gente
          querendo comprar: mostra a procura em vez de um vazio. */}
      {resumo?.melhorVenda != null ? (
        <>
          <span className="mc-cartao-de">a partir de</span>
          <span className="mc-cartao-preco" data-moeda="gold"><Coin weight="fill" aria-hidden />{fmt.format(resumo.melhorVenda)}</span>
          <span className="mc-cartao-info">{fmt.format(resumo.emVenda)} un. à venda</span>
        </>
      ) : resumo?.melhorCompra != null ? (
        <>
          <span className="mc-cartao-de">procura-se a</span>
          <span className="mc-cartao-preco" data-procura><Coin weight="fill" aria-hidden />{fmt.format(resumo.melhorCompra)}</span>
          <span className="mc-cartao-info">{fmt.format(resumo.emCompra)} un. procuradas</span>
        </>
      ) : (
        <span className="mc-cartao-info">sem oferta</span>
      )}
      {media != null && <span className="mc-cartao-info" data-media>preço médio {fmt.format(media)}</span>}
    </button>
    </ComBolhaDeItem>
  )
}
