import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Coin, Diamond, Gavel, HandCoins, PawPrint, Tag } from '@phosphor-icons/react'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { SPECIES, averageIvPercent } from '@/data/pokes'
import { rarityOf } from '@/data/rarity'
import { useGameStateStore } from '@/stores/gameStateStore'
import { EstadoVazio, GameButton } from '@/components/game/controls'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { RevelacaoIncremental, useRevelacaoIncremental } from '@/components/game/Paginacao'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { useAcaoMercado } from '../hooks/useAcaoMercado'
import { useTaxaDoMercado, taxaDeVenda } from '../useTaxaDoMercado'
import { fmt } from '../utils'
import { useMochila } from '@/features/bag/useMochila'
import { FiltroDePokes } from './FiltroDaVenda'
import { filtrarPokes, FILTRO_DE_POKE_VAZIO, type FiltroDePoke } from '../filtrosDaVenda'
import { EstadoDaMochila } from '@/features/bag/EstadoDaMochila'
import { chaveDePoke, faixaDeIv, ivPercentDoPoke } from '../faixaDeIv'
import { useMercadoStore } from '../mercadoStore'
import { AvisoDaReferencia } from './ReferenciaDePreco'
import { CampoComPasso } from './shared'
import { useReferenciaNaVenda } from '../precoDeReferencia'
import { HabilidadeDoPoke } from '@/components/shared/HabilidadeDoPoke'
import { ComBolhaDePoke } from './BolhasDoMercado'

/** Os tres jeitos de anunciar um POKE. Excludentes por construcao — ver a nota
 *  no `GameSelect` de "Como vender". */
type Modo = 'preco_fixo' | 'lance' | 'leilao'
/** Duracoes fechadas, iguais as que `criar_leilao` aceita. A RPC recusa
 *  qualquer outro valor com frase, entao a lista aqui nao e a unica defesa. */
type Horas = 6 | 12 | 24

const MODOS: { id: Modo; nome: string; texto: string; icone: ReactNode }[] = [
  { id: 'preco_fixo', nome: 'Preço fixo', texto: 'Compra direta, no preço que você der', icone: <Tag weight="duotone" aria-hidden /> },
  { id: 'lance', nome: 'Somente lance', texto: 'Você aceita ou recusa cada oferta', icone: <HandCoins weight="duotone" aria-hidden /> },
  { id: 'leilao', nome: 'Leilão', texto: 'Maior lance no fim do prazo leva', icone: <Gavel weight="duotone" aria-hidden /> },
]

export function VenderPokes() {
  // Mochila sob demanda: anunciar exige a lista, entao esta tela a pede.
  const { carregada } = useMochila()
  const bagPokes = useGameStateStore((s) => s.bagPokes)
  const [uid, setUid] = useState('')
  const [preco, setPreco] = useState(5000)
  const [moeda, setMoeda] = useState<'gold' | 'diamond'>('gold')
  const [modo, setModo] = useState<Modo>('preco_fixo')
  const [horas, setHoras] = useState<Horas>(24)
  const [lanceMinimo, setLanceMinimo] = useState(1000)
  // Incremento default de 100, e nao 1: com incremento de 1 o leilao vira uma
  // guerra de +1 que ninguem quer disputar, e o vendedor que nao pensou no
  // numero cai justamente nesse caso.
  const [incremento, setIncremento] = useState(100)
  const [filtro, setFiltro] = useState<FiltroDePoke>(FILTRO_DE_POKE_VAZIO)
  const anunciar = useAcaoMercado(mercadoRpc.anunciarPoke)
  const leiloar = useAcaoMercado(mercadoRpc.criarLeilao)
  const { regra } = useTaxaDoMercado()
  const taxa = taxaDeVenda(preco, moeda, regra)

  // POKE travado nao aparece: a trava existe justamente pra ele nao sair da
  // mochila por engano, e anunciar e sair da mochila.
  const elegiveis = useMemo(() => bagPokes.filter((p) => !p.locked && SPECIES[p.speciesId]), [bagPokes])
  const visiveis = useMemo(() => filtrarPokes(elegiveis, filtro), [elegiveis, filtro])
  // Com 500 POKEs, desenhar a grade inteira custava ~100 ms por toque no PC.
  const revelacao = useRevelacaoIncremental(visiveis, filtro, 48)
  // O selecionado sai dos VISÍVEIS: manter escolhido um POKE que o filtro
  // escondeu deixaria a tela anunciando um e mostrando outro.
  const escolhido = visiveis.find((p) => p.uid === uid) ?? visiveis[0]
  // "Anunciar o meu" na pagina do grupo: escolhe o primeiro desse grupo.
  // Consumido assim que a mochila chega (ela carrega sob demanda), pra nao
  // re-escolher toda vez que a lista mudar.
  const vendaPedida = useMercadoStore((s) => s.vendaPedida)
  const temElegiveis = elegiveis.length > 0
  useEffect(() => {
    if (!vendaPedida || !temElegiveis) return
    const doGrupo = elegiveis.find((p) => p.speciesId === vendaPedida.speciesId && !!p.isShiny === vendaPedida.isShiny
      && faixaDeIv(ivPercentDoPoke(p.ivs)) === vendaPedida.ivFaixa)
    if (doGrupo) { setUid(doGrupo.uid); setMoeda(vendaPedida.currency); setFiltro(FILTRO_DE_POKE_VAZIO) }
    useMercadoStore.setState({ vendaPedida: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendaPedida, temElegiveis])
  // Preco medio do GRUPO do escolhido (espécie + shiny + faixa de IV). Em
  // leilao a sugestao vai pro lance minimo; em 'somente lance' nao ha campo.
  const chave = escolhido ? chaveDePoke(escolhido.speciesId, !!escolhido.isShiny, ivPercentDoPoke(escolhido.ivs)) : null
  const valorComparado = modo === 'leilao' ? lanceMinimo : modo === 'preco_fixo' ? preco : null
  const ref = useReferenciaNaVenda(chave, moeda, valorComparado, modo === 'leilao' ? setLanceMinimo : setPreco, modo)

  if (!carregada) return <EstadoDaMochila />

  if (elegiveis.length === 0) {
    return (
      <EstadoVazio icone={<PawPrint weight="duotone" />} titulo="Nenhum POKE destravado na mochila para anunciar.">
        POKEs travados ficam fora do Mercado. Destrave na Mochila para anunciar.
      </EstadoVazio>
    )
  }

  const nomeDaMoeda = moeda === 'gold' ? 'ouro' : 'diamante'
  return (
    <div className="mc-passos">
      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>1</i> Escolha o POKE</div>
        {/* Grade, e nao dropdown (PH-114): o que se escolhe aqui sai da mochila,
            e o texto do `<select>` não mostrava sprite, borda de raridade nem
            shiny. O dado que estava no rotulo da opcao nao se perdeu — ele passou
            pro `title`/`aria-label` do slot e pra linha de resumo abaixo, que
            descreve o SELECIONADO em vez de todos ao mesmo tempo. */}
        <FiltroDePokes
          filtro={filtro}
          onFiltro={setFiltro}
          total={elegiveis.length}
          mostrando={visiveis.length}
        />
        {visiveis.length === 0 ? (
          // "Nada casa com o filtro" e "não tenho nada" são coisas diferentes, e
          // a lista vazia sozinha não distingue as duas.
          <p className="py-[.4em] text-[.8em] text-menu-muted">Nenhum POKE casa com o filtro.</p>
        ) : (
        <>
        <GradeDeInventario
          ref={revelacao.containerRef}
          onScroll={revelacao.aoRolar}
          rotuloDoGrupo="POKE para anunciar"
          selecionado={escolhido?.uid ?? null}
          onSelecionar={setUid}
          slots={revelacao.mostrados.map((p) => ({
            id: p.uid,
            rotulo: `${p.isShiny ? '✨ ' : ''}${SPECIES[p.speciesId].name} Lv${p.level} · ${rarityOf(p).label} · IV ${averageIvPercent(p.ivs).toFixed(0)}%`,
            conteudo: (
              <ComBolhaDePoke speciesId={p.speciesId} isShiny={p.isShiny} level={p.level} rarity={p.rarity ?? undefined} ivPercent={ivPercentDoPoke(p.ivs)} ivs={p.ivs} nature={p.nature} poke={p}>
                <span title={rarityOf(p).label}>
                  <PokeSwatch species={SPECIES[p.speciesId]} isShiny={p.isShiny} poke={p} size={2.5} semDica />
                </span>
              </ComBolhaDePoke>
            ),
          }))}
        />
        <RevelacaoIncremental estado={revelacao} rotulo="POKEs" />
        </>
        )}
        {escolhido && (
          <span className="mc-escolhido">
            {escolhido.isShiny ? '✨ ' : ''}
            <b>{SPECIES[escolhido.speciesId].name}</b> Lv{escolhido.level} · {rarityOf(escolhido).label}
            {' · '}IV {averageIvPercent(escolhido.ivs).toFixed(0)}%
            <HabilidadeDoPoke poke={escolhido} className="mt-[.2em] text-[.9em]" />
          </span>
        )}
      </section>

      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>2</i> Como vender</div>
        {/* Os tres modos sao MUTUAMENTE EXCLUSIVOS, entao sao uma escolha unica
            e nao dois checkboxes (PH-101). Com dois booleanos haveria quatro
            estados, dois deles sem significado — "leilao e preco fixo ao mesmo
            tempo" e uma combinacao que a check do banco recusa, e a tela nao
            deveria nem ser capaz de montar. */}
        <div role="radiogroup" aria-label="Como vender" className="mc-modos">
          {MODOS.map((m) => (
            <button
              key={m.id} type="button" role="radio" aria-checked={modo === m.id}
              className="mc-modo-opcao" onClick={() => setModo(m.id)}
            >
              {m.icone}
              <b>{m.nome}</b>
              <span>{m.texto}</span>
            </button>
          ))}
        </div>

        <div className="mc-campos">
          <div className="mc-campo">
            Moeda
            <span role="radiogroup" aria-label="Moeda" className="mc-escolhas">
              <button type="button" role="radio" aria-checked={moeda === 'gold'} onClick={() => setMoeda('gold')}>
                <span className="text-gold"><Coin weight="fill" aria-hidden /></span> Ouro
              </button>
              <button type="button" role="radio" aria-checked={moeda === 'diamond'} onClick={() => setMoeda('diamond')}>
                <span className="text-diamond"><Diamond weight="fill" aria-hidden /></span> Diamante
              </button>
            </span>
          </div>
          {/* Sem compra direta nao existe preco — o campo sai da tela em vez de
              ficar desabilitado com um numero que nao vale nada. */}
          {modo === 'preco_fixo' && (
            <CampoComPasso
              rotulo="Preço" valor={preco}
              onValor={(v) => { ref.marcarEditado(); setPreco(Math.max(1, v)) }}
            />
          )}
          {modo === 'leilao' && (
            <>
              <div className="mc-campo">
                Duração
                <span role="radiogroup" aria-label="Duração" className="mc-escolhas">
                  {([6, 12, 24] as const).map((h) => (
                    <button key={h} type="button" role="radio" aria-checked={horas === h} onClick={() => setHoras(h)}>{h}h</button>
                  ))}
                </span>
              </div>
              <CampoComPasso
                rotulo="Lance mínimo" valor={lanceMinimo}
                onValor={(v) => { ref.marcarEditado(); setLanceMinimo(Math.max(1, v)) }}
              />
              <CampoComPasso rotulo="Incremento" valor={incremento} largura="4.5em" onValor={(v) => setIncremento(Math.max(1, v))} />
            </>
          )}
        </div>

        {escolhido && (
          <AvisoDaReferencia referencia={ref.referencia} aviso={modo === 'lance' ? null : ref.aviso} moeda={moeda} confirmandoBaixo={ref.confirmandoBaixo} />
        )}
      </section>

      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>3</i> Confirmar</div>
        {/* So em preco fixo. Nos outros dois modos nao ha preco pra descontar
            ainda: em "somente lance" o valor sai do lance aceito (a taxa
            aparece na hora de aceitar, em Ativos) e em leilao sai do maior
            lance no fim do prazo. Descontar `preco` neles mostraria um
            liquido calculado sobre um campo que aquele modo nem usa. */}
        {modo === 'preco_fixo' && (
          <div className="mc-recibo">
            <div className="mc-recibo-linha"><span>Preço</span><span>{fmt.format(preco)}</span></div>
            <div className="mc-recibo-linha">
              <span>{taxa > 0 ? `Taxa do Mercado (${regra.percentual}%)` : `Sem taxa em ${nomeDaMoeda}`}</span>
              <span>{taxa > 0 ? `− ${fmt.format(taxa)}` : '0'}</span>
            </div>
            <div className="mc-recibo-linha" data-total>
              <span>Você recebe</span>
              <span className={moeda === 'gold' ? 'text-gold' : 'text-diamond'}>{fmt.format(preco - taxa)}</span>
            </div>
          </div>
        )}
        {modo === 'lance' && (
          <p className="mc-nota">
            O anúncio sai sem preço: outros jogadores enviam ofertas em {nomeDaMoeda} e
            você aceita ou recusa em <b>Anúncios Ativos</b>. O valor de quem oferta fica retido até você responder.
          </p>
        )}
        {modo === 'leilao' && (
          <p className="mc-nota">
            Encerra sozinho no fim do prazo e o maior lance leva —{' '}
            <b>você não decide, e não dá para retirar depois do primeiro lance</b>. Cada lance novo tem que superar o
            anterior pelo incremento. Lance nos últimos 30 segundos estende o leilão em 30 segundos, então quem quer
            ganhar precisa cobrir de verdade em vez de esperar o último instante.
          </p>
        )}
        <p className="mc-nota">O POKE sai da sua mochila enquanto o anúncio estiver de pé.</p>

        <GameButton
          variant="primary"
          block
          carregando={anunciar.isPending || leiloar.isPending}
          disabled={!escolhido}
          onClick={() => {
            if (!escolhido) return
            if (modo !== 'lance' && !ref.podeConfirmar()) return
            if (modo === 'leilao') {
              leiloar.mutate({
                pokeUid: escolhido.uid,
                currency: moeda,
                horas,
                lanceMinimo,
                incrementoMinimo: incremento,
              })
              return
            }
            anunciar.mutate({
              pokeUid: escolhido.uid,
              price: modo === 'lance' ? null : preco,
              currency: moeda,
              apenasOferta: modo === 'lance',
            })
          }}
        >
          <Tag weight="fill" aria-hidden />
          {modo === 'leilao' ? 'Abrir leilão' : modo === 'lance' ? 'Abrir para lances' : 'Colocar a venda'}
        </GameButton>
      </section>
    </div>
  )
}
