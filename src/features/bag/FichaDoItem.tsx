// Ficha do item escolhido na Mochila: o que ele faz, quanto você tem e quanto
// vale. Antes ela dizia só "Cura status." — a frase genérica da planilha, a
// mesma para os seis remédios — e o efeito real estava escondido num tooltip.
// Os números vêm de data/itemInfo.ts, como na Loja: as duas telas nunca
// discordam sobre quanto uma Hyper Potion cura.
import type { CSSProperties, ReactNode } from 'react'
import { Coin } from '@phosphor-icons/react'
import type { AnyItem } from '@/data/items'
import { infoDoItem } from '@/data/itemInfo'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { fmtCurto } from '@/features/shop/utils'
import { infoDaGaveta, resumoDoItem } from './categoriasDaMochila'
import { QuemAproveita } from './ListaDeQuemAproveita'
import './mochila.css'

const fmt = new Intl.NumberFormat('pt-BR')

export function FichaDoItem({
  item, quantidade, travado, acoes,
}: {
  item: AnyItem
  quantidade: number
  travado: boolean
  /** Cadeado, Usar, Comprar mais: quem monta é a aba, que conhece o servidor. */
  acoes: ReactNode
}) {
  const gaveta = infoDaGaveta(item)
  const info = infoDoItem(item)
  const valor = item.sellPrice * quantidade
  return (
    <div
      className="moc-ficha"
      data-travado={travado || undefined}
      style={{ '--gaveta': gaveta?.cor ?? 'var(--color-menu-brand)' } as CSSProperties}
    >
      <div className="moc-ficha-topo">
        <span className="moc-ficha-palco">
          <IconeDeItemNaGrade itemId={item.id} nome={item.name} tamanho="3.6em" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-[.4em]">
            <span className="moc-ficha-nome font-semibold">{item.name}</span>
            <span className="text-menu-muted">x{fmt.format(quantidade)}</span>
          </div>
          <div className="moc-ficha-efeito">{resumoDoItem(item)}</div>
          <div className="text-[.72em] text-menu-muted">
            {gaveta && <span className="moc-gaveta-selo">{gaveta.nome}</span>}
            {info.resumo !== resumoDoItem(item) && <> {info.resumo}</>}
          </div>
        </div>
      </div>
      {info.efeitos.length > 0 && (
        <ul className="moc-ficha-efeitos">
          {info.efeitos.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="moc-ficha-equipe"><QuemAproveita itemId={item.id} /></div>
      {item.sellPrice > 0 && (
        <div className="moc-ficha-valor">
          <Coin weight="fill" aria-hidden />
          <span>
            Vale <b>{fmtCurto(valor)}</b> de ouro na Loja
            {quantidade > 1 && <span className="text-menu-muted"> ({fmt.format(item.sellPrice)} cada)</span>}
            {travado && <span className="text-menu-muted"> · trancado, não é vendido</span>}
          </span>
        </div>
      )}
      <div className="detail-actions">{acoes}</div>
    </div>
  )
}
