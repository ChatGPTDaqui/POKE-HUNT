// Menu do celular em pé: a tela inteira, do topo até a barra de abas.
//
// Substitui a folha de 282 px (em 390) que dividia a largura com a coluna da
// equipe e a dos atalhos. A barra de abas continua viva embaixo, então trocar de
// menu é um toque; a vida do POKE em campo vai para o cabeçalho.
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft } from '@phosphor-icons/react'
import { Carteira } from '@/components/hud/Carteira'
import { useCamadaHud } from '@/components/game/Sheet'
import { fecharCamadaDoTopo, useFecharComEsc } from '@/hooks/useFecharComEsc'
import { faceIconUrl } from '@/data/sprites'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { cn } from '@/lib/utils'

export interface TelaMovelProps {
  winKey: string
  zIndex: number
  onClose: () => void
  title?: ReactNode
  header?: ReactNode
  subheader?: ReactNode
  footer?: ReactNode
  children: ReactNode
  bodyClassName?: string
  appearance?: 'legacy' | 'journey'
}

export function TelaMovel({
  winKey, zIndex, onClose, title, header, subheader, footer, children, bodyClassName, appearance = 'journey',
}: TelaMovelProps) {
  const navHeight = useUiStore((s) => s.navHeight)
  const alvo = useCamadaHud()
  useFecharComEsc(onClose, zIndex)
  if (!alvo) return null
  return createPortal(
    <section
      data-window={winKey}
      data-fecha-fora=""
      data-appearance={appearance}
      data-tela-movel=""
      className="celular-tela sheet-entrada pointer-events-auto"
      style={{ zIndex, bottom: navHeight }}
    >
      <div data-panel-header className="celular-tela-topo">
        {/* Volta um passo, igual ao Voltar do aparelho: da trilha para o mapa, da ficha para a grade. */}
        <button type="button" aria-label="Voltar" onClick={fecharCamadaDoTopo} className="celular-voltar"><ArrowLeft weight="bold" aria-hidden /></button>
        <div className="celular-tela-titulo">{title}</div>
        {(winKey === 'panel' || winKey === 'mais') && <CantoDoTitulo />}
      </div>
      {header && <div className="shrink-0">{header}</div>}
      {subheader && <div className="shrink-0">{subheader}</div>}
      <div data-panel-body className={cn('min-h-0 flex-1 overflow-auto overscroll-contain', bodyClassName)}>{children}</div>
      {footer && <div data-panel-footer className="shrink-0">{footer}</div>}
    </section>,
    alvo,
  )
}

const ONDE_SE_COMPRA: ReadonlySet<string> = new Set(['loja', 'mercado', 'herbalista'])

/** A tela cobre o topo da HUD: aqui fica o saldo, onde se compra, ou a vida de quem luta. */
function CantoDoTitulo() {
  const compra = useUiStore((s) => s.currentScreen != null && ONDE_SE_COMPRA.has(s.currentScreen))
  return compra ? <div className="celular-saldo"><Carteira abreviada semAncora /></div> : <VidaEmCampo />
}

/** A luta segue atrás do menu: a vida do POKE em campo fica à vista. */
function VidaEmCampo() {
  const doMundo = useWorldStore((s) => s.player?.poke ?? null)
  const daEquipe = useGameStateStore((s) => s.team[s.activeIndex] ?? null)
  const poke = doMundo ?? daEquipe
  if (!poke) return null
  const pct = Math.max(0, Math.min(100, (poke.hp / poke.stats.hp) * 100))
  const rosto = faceIconUrl(poke.speciesId, poke.isShiny)
  return (
    <span className="celular-minivida" role="img" aria-label="Vida do POKE em campo">
      {rosto && <img src={rosto} alt="" />}
      <span><i data-baixa={pct < 30 || undefined} style={{ width: `${pct}%` }} /></span>
    </span>
  )
}
