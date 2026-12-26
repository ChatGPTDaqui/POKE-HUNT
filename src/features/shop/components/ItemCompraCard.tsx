// Um produto da coluna COMPRAR e a ficha de compra dele.
//
// A coluna era uma pilha de 16 cards, cada um com campo, três atalhos e botão
// — a transação inteira repetida 16 vezes, e nenhuma linha dizendo o que o
// item FAZ ("Item de captura." para as quatro bolas). Agora ela é vitrine:
// prateleiras (Captura, Cura, Reanimar, Status), cada produto com o efeito
// numa frase, uma barra de força perto dos vizinhos e o preço. A transação
// mora numa ficha só, a do produto escolhido: no amplo acima da vitrine, no
// celular num sheet (montado pelo `ItensTab`, ver a nota lá sobre por que ele
// NÃO mora dentro da linha).
//
// Inline, `+10` tinha 27px de largura; na ficha ele passa dos 44px.
import type { CSSProperties } from 'react'
import { Coin } from '@phosphor-icons/react'
import type { GeneratedItem } from '@/data/items'
import { infoDoItem } from '@/data/itemInfo'
import { GameButton } from '@/components/game/controls'
import { useDeviceMode } from '@/stores/uiStore'
import { fmt, fmtCurto } from '../utils'
import { PRATELEIRAS, beneficioCurto, prateleiraDe, quantasDaPara } from '../vitrine'
import { ItemIcon, QtyInput, AtalhosDeTransacao } from './shared'
import '../loja.css'

export interface AcoesCompra {
  item: GeneratedItem
  owned: number
  gold: number
  qty: number
  ocupado: boolean
  isPending: boolean
  onQtyChange: (v: number) => void
  onExecutarAtalho: (qtd: number) => void
  onComprar: () => void
}

function corDaPrateleira(item: GeneratedItem): string {
  const p = prateleiraDe(item)
  return PRATELEIRAS.find((x) => x.id === p)?.cor ?? 'var(--color-gold)'
}

/** Campo, atalhos e confirmar. Usada inline no amplo e dentro do sheet no dedo. */
export function TransacaoCompra({
  item, gold, qty, ocupado, isPending, onQtyChange, onExecutarAtalho, onComprar,
}: AcoesCompra) {
  const maxAffordable = Math.max(1, Math.floor(gold / item.buyPrice))
  const custo = item.buyPrice * qty
  const semOuro = custo > gold
  return (
    // `flex-wrap`: no sheet a largura sobra e tudo fica numa linha, mas numa
    // janela estreita do desktop os atalhos descem em vez de vazar.
    <div className="loja-transacao flex flex-wrap items-center gap-[.35em]">
      <QtyInput value={qty} max={maxAffordable} onChange={onQtyChange} />
      <AtalhosDeTransacao
        max={Math.floor(gold / item.buyPrice)}
        verbo="Comprar"
        alvo={item.id}
        ocupado={ocupado}
        onExecutar={onExecutarAtalho}
      />
      {/* O total vai DENTRO do rotulo: o jogador le o quanto vai pagar no mesmo
          lugar em que confirma. Nao e `block` (`w-full`) — numa fileira com os
          atalhos, `w-full` empurraria o botao pra fora do card. Com x1000 o
          rotulo passa de 6 digitos e o `truncate` corta o texto em vez de
          esticar a fileira.

          PH-294: `basis-[7em] grow` no lugar de `flex-1`. `flex-1` inclui
          `basis-0`, entao o botao aceitava QUALQUER largura que sobrasse e
          nunca disparava o `flex-wrap` do pai — na coluna COMPRAR sobravam
          85px depois do campo de quantidade e dos tres atalhos, e o rotulo mais
          CURTO ("Comprar 1 · 60") pede 96px. Como o texto e centralizado, era
          comido dos DOIS lados: sumia o "C" na esquerda e, com preco maior,
          digito na direita — justamente o numero que o botao existe pra
          mostrar. Medido no DOM: os quatro primeiros itens da loja cortavam.

          Com base de 7em ele fica na mesma linha quando cabe e QUEBRA pra linha
          propria quando nao cabe, que e o que o `flex-wrap` do pai ja prometia.
          O `truncate` continua ali pro caso que ele foi escrito pra cobrir. */}
      <GameButton
        data-alvo={`confirmar-${item.id}`}
        variant={semOuro ? 'secondary' : 'primary'}
        carregando={isPending}
        disabled={ocupado || semOuro}
        onClick={onComprar}
        className="min-w-0 grow basis-[7em] justify-center overflow-hidden px-[.4em]"
      >
        <span className="min-w-0 truncate">
          {semOuro ? 'Sem ouro' : `Comprar ${fmt.format(qty)} · ${fmt.format(custo)}`}
        </span>
      </GameButton>
    </div>
  )
}

/** A ficha do produto escolhido: o que ele faz, quanto o ouro paga e a compra. */
export function FichaCompra({ comNome = true, ...props }: AcoesCompra & { comNome?: boolean }) {
  const { item, owned, gold } = props
  const prateleira = PRATELEIRAS.find((x) => x.id === prateleiraDe(item))
  const efeitos = infoDoItem(item).efeitos
  const daPara = quantasDaPara(gold, item.buyPrice)
  return (
    <div className="loja-ficha" style={{ '--prateleira': corDaPrateleira(item) } as CSSProperties}>
      <div className="loja-ficha-topo">
        <span className="loja-ficha-icone"><ItemIcon itemId={item.id} name={item.name} tamanho="2.8em" /></span>
        <div className="min-w-0 flex-1">
          {comNome && <div className="truncate font-semibold">{item.name}</div>}
          <div className="loja-ficha-beneficio">{beneficioCurto(item)}</div>
          {prateleira && <div className="text-[.72em] text-menu-muted">{prateleira.nome} · {prateleira.para}</div>}
        </div>
      </div>
      {efeitos.length > 0 && (
        <ul className="loja-ficha-efeitos">
          {efeitos.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <dl className="loja-ficha-numeros">
        <div><dt>Cada</dt><dd className="text-gold"><Coin weight="fill" aria-hidden /> {fmt.format(item.buyPrice)}</dd></div>
        <div><dt>Na mochila</dt><dd key={owned} className="loja-pulo">{fmt.format(owned)}</dd></div>
        <div><dt>Seu ouro paga</dt><dd>{daPara > 0 ? fmt.format(daPara) : <span className="text-menu-muted">nenhum</span>}</dd></div>
      </dl>
      <TransacaoCompra {...props} />
    </div>
  )
}

function PrecoDoProduto({ preco }: { preco: number }) {
  return <span className="loja-produto-preco"><Coin weight="fill" aria-hidden /> {fmt.format(preco)}</span>
}

/**
 * O produto na vitrine. É um botão só: tocar escolhe (no amplo, troca a ficha;
 * no celular, abre o sheet). Nunca compra direto.
 */
export function ItemCompraCard({
  item, owned, gold, beneficio, forcaRelativa, selecionado = false, onAbrir,
}: {
  item: GeneratedItem
  owned: number
  gold: number
  beneficio: string
  forcaRelativa: number
  selecionado?: boolean
  onAbrir: () => void
}) {
  // Celular em pé: linha de lado a lado da tela, com efeito e preço à vista.
  const estreito = useDeviceMode().mode === 'compacto'
  const caro = item.buyPrice > gold
  return (
    <button
      type="button"
      className="loja-produto"
      data-alvo={`produto-${item.id}`}
      data-estreito={estreito || undefined}
      data-caro={caro || undefined}
      aria-pressed={estreito ? undefined : selecionado}
      aria-label={`Comprar ${item.name}`}
      onClick={onAbrir}
      style={{ '--prateleira': corDaPrateleira(item) } as CSSProperties}
    >
      <span className="loja-produto-icone">
        <ItemIcon itemId={item.id} name="" tamanho={estreito ? '2.2em' : '2.6em'} />
        {!estreito && owned > 0 && (
          <span key={owned} className="loja-produto-qtd loja-pulo">
            <span className="sr-only">Na mochila: </span>×{fmtCurto(owned)}
          </span>
        )}
      </span>
      <span className="loja-produto-texto">
        <span className="loja-produto-nome">{item.name}</span>
        <span className="loja-produto-beneficio">{beneficio}</span>
        {!estreito && (
          <span className="loja-forca" aria-hidden>
            <i style={{ width: `${Math.round(forcaRelativa * 100)}%` }} />
          </span>
        )}
        {!estreito && <PrecoDoProduto preco={item.buyPrice} />}
      </span>
      {estreito && (
        <span className="loja-produto-lado">
          <PrecoDoProduto preco={item.buyPrice} />
          {owned > 0 && <span key={owned} className="loja-produto-tem"><span className="sr-only">Na mochila: </span>×{fmtCurto(owned)}</span>}
        </span>
      )}
    </button>
  )
}
