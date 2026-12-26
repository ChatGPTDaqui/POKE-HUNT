import type { MouseEvent, ReactNode } from 'react'
import { textoDoRequisito } from '@/data/desbloqueios'
import { LockSimple } from '@phosphor-icons/react'
import { avisarTrancado } from './useDesbloqueio'

/**
 * Menu trancado ABERTO para olhar (12/12/2026): o jogador entra e vê tudo, mas
 * nada que AGE funciona até cumprir o passo. Navegar (abas, seleção, expandir)
 * continua livre; o resto do clique é engolido e explica o que falta.
 */
const NAVEGACAO = '[role="tab"],[role="option"],[role="radio"],[aria-pressed],[aria-expanded],[aria-selected],[data-vitrine-livre],summary'

export function bloqueiaNaVitrine(alvo: Element | null): boolean {
  const acionavel = alvo?.closest('button,a,input,select,textarea,[role="button"]')
  if (!acionavel) return false
  return !acionavel.closest(NAVEGACAO)
}

export function VitrineTrancada({ passoId, children }: { passoId: string; children: ReactNode }) {
  const engolir = (e: MouseEvent) => {
    if (!bloqueiaNaVitrine(e.target as Element)) return
    e.preventDefault()
    e.stopPropagation()
    avisarTrancado(passoId)
  }
  return (
    <div className="flex flex-col gap-[.6em]">
      <div role="status" className="flex items-center gap-[.5em] rounded-[.5em] border border-menu-line bg-menu-brand/10 p-[.6em] text-[.9em] text-menu-muted">
        <LockSimple weight="fill" aria-hidden className="shrink-0" />
        <span>{textoDoRequisito(passoId, false, true)}</span>
      </div>
      <div onClickCapture={engolir} onSubmitCapture={(e) => { e.preventDefault(); e.stopPropagation(); avisarTrancado(passoId) }}>
        {children}
      </div>
    </div>
  )
}
