// Mercado entre jogadores — abas Comprar, Vender, Anuncios Ativos e Historico.
//
// Dois modelos coexistem aqui, e a tela deixa isso explicito em vez de fingir
// que sao a mesma coisa (ver o cabecalho de server/src/mercado.ts):
//   ITEM  -> livro de ofertas: o jogador escolhe preco e quantidade, e a ordem
//            casa sozinha com o lado oposto.
//   POKE  -> anuncio de preco fixo em Ouro ou Diamante, com filtros de busca.
//
// Nada aqui calcula preco, taxa ou quem recebe o que: o cliente manda
// intencao, o servidor responde com o estado novo. Mesmo contrato do resto do
// jogo sob autoridade.
import { useEffect, type ReactNode } from 'react'
import { ClockCounterClockwise, Coin, Diamond, ListChecks, Package, PawPrint, Storefront, Tag } from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useDeviceMode } from '@/stores/uiStore'
import { SegmentedTabs, StickyHeader } from '@/components/game/controls'
import { ComprarItens } from './components/ComprarItens'
import { ComprarPokes } from './components/ComprarPokes'
import { VenderItens } from './components/VenderItens'
import { VenderPokes } from './components/VenderPokes'
import { Ativos } from './components/Ativos'
import { Historico } from './components/Historico'
import { ABAS, ABAS_CURTAS, fmt, type Aba } from './utils'
import { useMercadoStore } from './mercadoStore'
import { useVitrineSalva } from './vitrineSalva'
import './mercado.css'

const setAba = (aba: Aba) => useVitrineSalva.setState({ aba })
const setTipo = (tipo: 'itens' | 'pokes') => useVitrineSalva.setState({ tipo })

const ICONE_DA_ABA: Record<Aba, ReactNode> = {
  comprar: <Storefront weight="duotone" />,
  vender: <Tag weight="duotone" />,
  ativos: <ListChecks weight="duotone" />,
  historico: <ClockCounterClockwise weight="duotone" />,
}

export function MercadoMenu() {
  const aba = useVitrineSalva((s) => s.aba)
  const tipo = useVitrineSalva((s) => s.tipo)
  const gold = useGameStateStore((s) => s.wallet.gold)
  const diamonds = useGameStateStore((s) => s.wallet.diamonds)
  const { compacto } = useDeviceMode()
  // "Ver no mercado" (Mochila) e "Anunciar o meu" (pagina do grupo) mandam o
  // menu pra aba certa. O contador e o gatilho: pedir de novo o mesmo grupo
  // precisa funcionar. O pedido e CONSUMIDO (volta a 0): reabrir o Mercado
  // depois nao arrasta o jogador de novo pra aba do pedido antigo.
  const pedido = useMercadoStore((s) => s.pedido)
  const pedidoDeVenda = useMercadoStore((s) => s.pedidoDeVenda)
  useEffect(() => {
    if (pedido === 0) return
    setAba('comprar')
    setTipo('pokes')
    useMercadoStore.setState({ pedido: 0 })
  }, [pedido])
  useEffect(() => {
    if (pedidoDeVenda === 0) return
    setAba('vender')
    setTipo('pokes')
    useMercadoStore.setState({ pedidoDeVenda: 0 })
  }, [pedidoDeVenda])

  // Ícone só onde cabe: no celular as quatro abas com ícone passavam da largura
  // e "Histórico" sumia atrás do degradê.
  const abas = compacto ? ABAS_CURTAS : ABAS.map((o) => ({ ...o, icone: ICONE_DA_ABA[o.value] }))

  return (
    <div className="flex flex-col gap-[.55em]">
      <StickyHeader>
        <div className="mc-topo">
          <SegmentedTabs value={aba} onChange={setAba} options={abas} />
          {/* A carteira sai no celular: ela ja esta no trilho de status, dois
              centimetros acima, e repeti-la aqui empurrava as abas pra uma
              segunda fileira. */}
          {!compacto && (
            <span className="mc-carteira">
              <span className="mc-moeda-chip" data-moeda="gold" title="Ouro"><Coin weight="fill" aria-label="ouro" />{fmt.format(gold)}</span>
              <span className="mc-moeda-chip" data-moeda="diamond" title="Diamantes"><Diamond weight="fill" aria-label="diamantes" />{fmt.format(diamonds)}</span>
            </span>
          )}
        </div>

        {(aba === 'comprar' || aba === 'vender') && (
          // Recorte da lista, nao outra tela: pilulas, para nao empilhar dois
          // trilhos de abas iguais (auditoria dos menus, 26/11/2026).
          <div role="group" aria-label="Tipo de anúncio" className="mc-tipos">
            <button type="button" className="mc-tipo" aria-pressed={tipo === 'itens'} onClick={() => setTipo('itens')}>
              <Package weight="duotone" aria-hidden /> Itens
            </button>
            <button type="button" className="mc-tipo" aria-pressed={tipo === 'pokes'} onClick={() => setTipo('pokes')}>
              <PawPrint weight="duotone" aria-hidden /> Pokémon
            </button>
          </div>
        )}
      </StickyHeader>

      {aba === 'comprar' && (tipo === 'itens' ? <ComprarItens /> : <ComprarPokes />)}
      {aba === 'vender' && (tipo === 'itens' ? <VenderItens /> : <VenderPokes />)}
      {aba === 'ativos' && <Ativos />}
      {aba === 'historico' && <Historico />}
    </div>
  )
}
