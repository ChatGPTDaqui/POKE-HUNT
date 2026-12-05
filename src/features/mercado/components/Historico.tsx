import { useQuery } from '@tanstack/react-query'
import { ClockCounterClockwise } from '@phosphor-icons/react'
import * as mercadoRpc from '@/data/remote/mercadoRpc'
import { type NegocioMercado } from '@/data/remote/servidor'
import { ITEMS } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl, itemIconUrl } from '@/data/sprites'
import { EstadoVazio } from '@/components/game/controls'
import { fmt, STALE_MS } from '../utils'
import { Carregando, IconeMoeda } from './shared'

type Moeda = 'gold' | 'diamond'

/** "Hoje", "Ontem" ou a data, para o título de cada dia. */
function rotuloDoDia(data: Date, agora = new Date()): string {
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const dias = Math.round((dia(agora) - dia(data)) / 86_400_000)
  if (dias === 0) return 'Hoje'
  if (dias === 1) return 'Ontem'
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

/** O que entrou (vendas, já sem a taxa) e o que saiu (compras), por moeda. */
function saldo(negocios: NegocioMercado[]) {
  const total = { entrou: { gold: 0, diamond: 0 }, saiu: { gold: 0, diamond: 0 } }
  for (const n of negocios) {
    const valor = n.unit_price * n.quantity
    if (n.souComprador) total.saiu[n.currency] += valor
    else total.entrou[n.currency] += valor - (n.taxa ?? 0)
  }
  return total
}

function Valores({ porMoeda }: { porMoeda: Record<Moeda, number> }) {
  const moedas = (['gold', 'diamond'] as const).filter((m) => porMoeda[m] > 0)
  if (moedas.length === 0) return <b>0</b>
  return (
    <span className="flex flex-wrap gap-x-[.6em]">
      {moedas.map((m) => (
        <b key={m} className="inline-flex items-center gap-[.25em]">
          <span className={m === 'gold' ? 'text-gold' : 'text-diamond'}><IconeMoeda tipo={m} /></span>
          {fmt.format(porMoeda[m])}
        </b>
      ))}
    </span>
  )
}

export function Historico() {
  const { data, isLoading } = useQuery({
    queryKey: ['mercado', 'historico'],
    queryFn: () => mercadoRpc.mercadoHistorico(),
    staleTime: STALE_MS,
  })
  if (isLoading) return <Carregando />
  const negocios: NegocioMercado[] = data?.negocios ?? []
  if (negocios.length === 0) {
    return (
      <EstadoVazio icone={<ClockCounterClockwise weight="duotone" />} titulo="Você ainda não negociou nada.">
        Suas compras e vendas no Mercado aparecem aqui.
      </EstadoVazio>
    )
  }

  const total = saldo(negocios)
  // A lista já vem da mais recente pra mais antiga: basta cortar onde o dia muda.
  const dias: { rotulo: string; itens: NegocioMercado[] }[] = []
  for (const n of negocios) {
    const rotulo = rotuloDoDia(new Date(n.created_at))
    const ultimo = dias[dias.length - 1]
    if (ultimo?.rotulo === rotulo) ultimo.itens.push(n)
    else dias.push({ rotulo, itens: [n] })
  }

  return (
    <div className="flex flex-col gap-[.35em]">
      <div className="mc-saldo">
        <div className="mc-saldo-caixa" data-sinal="+">
          <small>Recebido em vendas</small>
          <Valores porMoeda={total.entrou} />
        </div>
        <div className="mc-saldo-caixa" data-sinal="-">
          <small>Gasto em compras</small>
          <Valores porMoeda={total.saiu} />
        </div>
      </div>
      <p className="mc-nota">Seus últimos {fmt.format(negocios.length)} negócios. Vendas já sem a taxa do Mercado.</p>

      {dias.map((d) => (
        <section key={d.rotulo} className="flex flex-col gap-[.3em]">
          <div className="mc-dia">{d.rotulo}</div>
          {d.itens.map((n) => {
            const icone = n.kind === 'item' ? itemIconUrl(n.item_id ?? '') : faceIconUrl(n.species_id ?? '', false)
            return (
              <article key={n.id} className="mc-lote">
                <span className="mc-lote-icone">{icone && <img src={icone} alt="" />}</span>
                <div className="mc-lote-meio">
                  <span>
                    {n.souComprador ? 'Comprou' : 'Vendeu'}{' '}
                    <b>
                      {n.kind === 'item'
                        ? `${ITEMS[n.item_id ?? '']?.name ?? n.item_id} x${n.quantity}`
                        : SPECIES[n.species_id ?? '']?.name ?? n.species_id}
                    </b>
                  </span>
                  <span className="mc-lote-sub">
                    {n.souComprador ? `de ${n.vendedor}` : `para ${n.comprador}`}
                    {' · '}{new Date(n.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="mc-lote-acao flex-col items-end!">
                  <span className="mc-valor inline-flex items-center gap-[.25em]" data-sinal={n.souComprador ? '-' : '+'}>
                    {n.souComprador ? '−' : '+'}
                    <span className={n.currency === 'gold' ? 'text-gold' : 'text-diamond'}><IconeMoeda tipo={n.currency} /></span>
                    {fmt.format(n.unit_price * n.quantity)}
                  </span>
                  {/* A taxa (PH-98) aparece SO pra quem pagou por ela, o vendedor: o
                      comprador desembolsou o valor cheio e ver "− taxa" na linha dele
                      sugeriria um desconto que nao existiu.

                      `!n.taxa` cobre ausente e zero de uma vez — linha de antes do
                      PH-98 e venda em diamante (isenta) leem igual, "não houve taxa". */}
                  {!n.souComprador && !!n.taxa && (
                    <span className="text-[.72em] text-menu-muted" title="Taxa de venda do Mercado">
                      taxa − {fmt.format(n.taxa)}
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </section>
      ))}
    </div>
  )
}
