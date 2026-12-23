import { useState } from 'react'
import { Package, Tag } from '@phosphor-icons/react'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { ITEMS } from '@/data/items'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { EstadoVazio, GameButton } from '@/components/game/controls'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { RaridadeDoItem } from '@/components/shared/RaridadeDoItem'
import { useAcaoMercado } from '../hooks/useAcaoMercado'
import { useTaxaDoMercado, taxaDeVenda } from '../useTaxaDoMercado'
import { fmt } from '../utils'
import { FiltroDeItens } from './FiltroDaVenda'
import {
  filtrarItens, categoriasPresentes, FILTRO_DE_ITEM_VAZIO, type FiltroDeItem,
} from '../filtrosDaVenda'
import { chaveDeItem } from '../faixaDeIv'
import { AvisoDaReferencia } from './ReferenciaDePreco'
import { CampoComPasso } from './shared'
import { useReferenciaNaVenda } from '../precoDeReferencia'
import { ComBolhaDeItem } from './BolhasDoMercado'

export function VenderItens() {
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const { regra } = useTaxaDoMercado()
  const [itemId, setItemId] = useState('')
  const [preco, setPreco] = useState(100)
  const [qtd, setQtd] = useState(1)
  const [filtro, setFiltro] = useState<FiltroDeItem>(FILTRO_DE_ITEM_VAZIO)
  const criar = useAcaoMercado(mercadoRpc.criarOrdem)
  const acao = useAcaoPendente()

  const disponiveis = Object.keys(items).filter((id) => items[id] > 0 && ITEMS[id] && !lockedItems[id])
  const visiveis = filtrarItens(disponiveis, filtro)
  // O selecionado sai dos VISÍVEIS, pelo mesmo motivo da tela de POKE.
  const escolhido = visiveis.includes(itemId) ? itemId : visiveis[0] || ''
  const maximo = items[escolhido] ?? 0
  // Livro de item e sempre em ouro.
  const ref = useReferenciaNaVenda(escolhido ? chaveDeItem(escolhido) : null, 'gold', preco, setPreco)

  // Livro de item e sempre em ouro, entao a taxa sempre incide aqui.
  const bruto = preco * Math.min(qtd, maximo)
  const taxa = taxaDeVenda(bruto, 'gold', regra)

  if (disponiveis.length === 0) {
    return (
      <EstadoVazio icone={<Package weight="duotone" />} titulo="Nenhum item destravado na mochila para anunciar.">
        Itens travados ficam fora do Mercado. Destrave na Mochila para anunciar.
      </EstadoVazio>
    )
  }

  const quantidade = Math.min(qtd, maximo)
  return (
    <div className="mc-passos">
      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>1</i> Escolha o item</div>
        {/* Grade, e nao dropdown (PH-114). O contador do slot substitui o
            "(x30)" que estava no texto da opcao — ele fica visivel em TODOS os
            itens de uma vez, e nao so no que esta selecionado. */}
        <FiltroDeItens
          filtro={filtro}
          onFiltro={setFiltro}
          categorias={categoriasPresentes(disponiveis)}
          total={disponiveis.length}
          mostrando={visiveis.length}
        />
        {visiveis.length === 0 ? (
          <p className="py-[.4em] text-[.8em] text-menu-muted">Nenhum item casa com o filtro.</p>
        ) : (
        <GradeDeInventario
          rotuloDoGrupo="Item para anunciar"
          selecionado={escolhido || null}
          onSelecionar={setItemId}
          slots={visiveis.map((id) => ({
            id,
            rotulo: `${ITEMS[id].name} (x${items[id]})`,
            contador: items[id],
            conteudo: <ComBolhaDeItem itemId={id}><IconeDeItemNaGrade itemId={id} nome={ITEMS[id].name} /></ComBolhaDeItem>,
          }))}
        />
        )}
        {escolhido && <span className="mc-escolhido"><b>{ITEMS[escolhido].name}</b> · você tem {fmt.format(maximo)} <RaridadeDoItem itemId={escolhido} /></span>}
      </section>

      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>2</i> Preço e quantidade <span>· sempre em ouro</span></div>
        <div className="mc-campos">
          <CampoComPasso
            rotulo="Preço por unidade" valor={preco}
            onValor={(v) => { ref.marcarEditado(); setPreco(Math.max(1, v)) }}
          />
          <CampoComPasso
            rotulo="Quantidade" valor={quantidade} max={maximo} largura="4.5em"
            onValor={(v) => setQtd(Math.max(1, Math.min(maximo, v)))}
          />
          {maximo > 1 && (
            <GameButton variant="ghost" onClick={() => setQtd(maximo)}>Tudo ({fmt.format(maximo)})</GameButton>
          )}
        </div>
        {escolhido && (
          <AvisoDaReferencia referencia={ref.referencia} aviso={ref.aviso} moeda="gold" confirmandoBaixo={ref.confirmandoBaixo} />
        )}
      </section>

      <section className="mc-etapa">
        <div className="mc-etapa-titulo"><i>3</i> Confirmar</div>
        {/* A taxa aparece ANTES de confirmar (PH-98). Descobrir depois de vender
            e indistinguivel de bug de ouro faltando. */}
        <div className="mc-recibo">
          <div className="mc-recibo-linha"><span>{fmt.format(quantidade)} × {fmt.format(preco)}</span><span>{fmt.format(bruto)}</span></div>
          {taxa > 0 && (
            <div className="mc-recibo-linha"><span>Taxa do Mercado ({regra.percentual}%)</span><span>− {fmt.format(taxa)}</span></div>
          )}
          <div className="mc-recibo-linha" data-total>
            <span>Você recebe até</span><span className="text-gold">{fmt.format(bruto - taxa)}</span>
          </div>
        </div>
        <p className="mc-nota">Os itens saem da mochila assim que a ordem é criada e voltam se você cancelar.</p>
        <GameButton
          variant="primary"
          block
          carregando={acao.isPending('criar-ordem')}
          disabled={maximo === 0}
          onClick={() => ref.podeConfirmar() && void acao.run('criar-ordem', () => criar.mutateAsync({ itemId: escolhido, side: 'venda', unitPrice: preco, quantity: quantidade }).catch(() => {}))}
        >
          <Tag weight="fill" aria-hidden /> Colocar a venda
        </GameButton>
      </section>
    </div>
  )
}
