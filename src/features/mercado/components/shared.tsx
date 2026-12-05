import type { ReactNode } from 'react'
import { Coin, Diamond, Minus, Plus } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { fmt } from '../utils'

// Reexportado do controle compartilhado — a copia que vivia aqui era a unica
// do jogo, e telas fora do mercado (perfil, social) acabavam escrevendo a
// sua propria string solta.
export { Carregando } from '@/components/game/controls'

export function Moeda({ valor, tipo }: { valor: number; tipo: 'gold' | 'diamond' }) {
  return (
    <span className={cn('inline-flex items-center gap-[.25em]', tipo === 'gold' ? 'text-gold' : 'text-diamond')}>
      {tipo === 'gold' ? <Coin weight="fill" /> : <Diamond weight="fill" />}
      {fmt.format(valor)}
    </span>
  )
}

/** Ícone da moeda, sem número (para pôr ao lado de um valor já formatado). */
export function IconeMoeda({ tipo }: { tipo: 'gold' | 'diamond' }) {
  return tipo === 'gold' ? <Coin weight="fill" aria-label="ouro" /> : <Diamond weight="fill" aria-label="diamante" />
}

/**
 * Campo de número com − e +. O passo cresce com o valor (1, 10, 100...) pra
 * que ajustar um preço de 50.000 não exija 500 cliques.
 */
export function CampoComPasso({
  rotulo, valor, onValor, min = 1, max, placeholder, largura, disabled,
}: {
  rotulo: ReactNode
  valor: number | undefined
  onValor: (v: number) => void
  min?: number
  max?: number
  placeholder?: string
  largura?: string
  disabled?: boolean
}) {
  const atual = valor ?? 0
  const passo = Math.max(1, 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, atual))) - 1))
  const limitar = (v: number) => Math.max(min, max != null ? Math.min(max, v) : v)
  return (
    <label className="mc-campo">
      {rotulo}
      <span className="mc-passo">
        <button
          type="button" aria-label="Diminuir" disabled={disabled || atual <= min}
          onClick={() => onValor(limitar(atual - passo))}
        >
          <Minus weight="bold" />
        </button>
        <input
          type="number" inputMode="numeric" min={min} max={max}
          style={largura ? { width: largura } : undefined}
          disabled={disabled}
          placeholder={placeholder}
          value={valor ?? ''}
          onChange={(e) => onValor(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          onBlur={() => { if (valor != null && valor < min) onValor(min) }}
        />
        <button
          type="button" aria-label="Aumentar" disabled={disabled || (max != null && atual >= max)}
          onClick={() => onValor(limitar(atual + passo))}
        >
          <Plus weight="bold" />
        </button>
      </span>
    </label>
  )
}
