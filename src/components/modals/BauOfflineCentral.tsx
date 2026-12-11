// Volta do AFK: o bau do farm offline aparece no centro da tela, em primeiro
// plano, com o tempo fora. Ao abrir, ele treme, solta luz e moedas, e os
// ganhos entram um a um. "Depois" fecha e deixa o chip do HUD (ChipBauOffline)
// para coletar mais tarde.
import { useEffect, useState } from 'react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { coletarFarmOffline } from '@/data/remote/autoridade'
import type { OfflineSimSummary } from '@/engine/systems/offlineSimSystem'
import { CorpoResumoOffline } from '@/components/modals/OfflineFarmModal'
import { GameButton } from '@/components/game/controls'

const fmt = new Intl.NumberFormat('pt-BR')

function duracao(segundos: number): string {
  const min = Math.max(1, Math.round(segundos / 60))
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h <= 0) return `${m}min`
  return m > 0 ? `${h}h ${m}min` : `${h}h`
}

/** Conta de 0 ate `alvo` em ~1s (sem animar com movimento reduzido). */
function useContador(alvo: number, ativo: boolean): number {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!ativo) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(alvo); return }
    const t0 = performance.now()
    let raf = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100)
      setV(Math.round(alvo * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [alvo, ativo])
  return v
}

/** Bau em pixel art (SVG), tampa separada para abrir. */
function DesenhoDoBau({ aberto }: { aberto: boolean }) {
  return (
    <svg viewBox="0 0 32 28" className="bau-svg h-full w-full" shapeRendering="crispEdges" aria-hidden="true">
      <g className={aberto ? 'bau-tampa bau-tampa-aberta' : 'bau-tampa'}>
        <rect x="3" y="4" width="26" height="9" fill="#7a3f12" />
        <rect x="4" y="3" width="24" height="2" fill="#9c5419" />
        <rect x="3" y="11" width="26" height="2" fill="#e8b23a" />
        <rect x="6" y="4" width="2" height="9" fill="#e8b23a" />
        <rect x="24" y="4" width="2" height="9" fill="#e8b23a" />
      </g>
      <rect x="3" y="13" width="26" height="13" fill="#8a4a16" />
      <rect x="3" y="24" width="26" height="2" fill="#5c2f0c" />
      <rect x="6" y="13" width="2" height="13" fill="#e8b23a" />
      <rect x="24" y="13" width="2" height="13" fill="#e8b23a" />
      <rect x="13" y="12" width="6" height="7" fill="#f7d774" />
      <rect x="15" y="15" width="2" height="2" fill="#5c2f0c" />
    </svg>
  )
}

function Moedas() {
  return (
    <div className="bau-moedas" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} style={{ ['--i' as string]: i } as React.CSSProperties} />
      ))}
    </div>
  )
}

function Destaque({ rotulo, valor, cor, atraso }: { rotulo: string; valor: string; cor: string; atraso: number }) {
  return (
    <div className="bau-entra flex flex-col items-center rounded-[.6em] border border-menu-line bg-menu-wash px-[.8em] py-[.4em]" style={{ animationDelay: `${atraso}ms` }}>
      <span className="text-[1.35em] font-semibold tabular-nums" style={{ color: cor }}>{valor}</span>
      <span className="text-[.72em] text-menu-muted">{rotulo}</span>
    </div>
  )
}

export function BauOfflineCentral() {
  const bau = useGameStateStore((s) => s.perfStats.bauPendente)
  const [dispensado, setDispensado] = useState(false)
  const [fase, setFase] = useState<'fechado' | 'abrindo' | 'aberto'>('fechado')
  const [resumo, setResumo] = useState<OfflineSimSummary | null>(null)
  const [erro, setErro] = useState(false)
  const ouro = useContador(resumo?.gold ?? 0, fase === 'aberto')
  const xp = useContador(resumo?.xp ?? 0, fase === 'aberto')

  const visivel = !dispensado && (resumo != null || (bau != null && bau.creditadoSegundos > 0))
  if (!visivel) return null

  const abrir = async () => {
    setErro(false)
    setFase('abrindo')
    const [r] = await Promise.all([coletarFarmOffline(), new Promise((ok) => setTimeout(ok, 900))])
    if (!r) { setFase('fechado'); setErro(true); return }
    setResumo(r)
    setFase('aberto')
  }

  const tempoFora = resumo ? resumo.requestedSeconds : bau?.ausenciaSegundos ?? 0
  const creditado = resumo ? resumo.simulatedSeconds : bau?.creditadoSegundos ?? 0

  return (
    <div className="bau-fundo pointer-events-auto fixed inset-0 z-[52] flex items-center justify-center overflow-y-auto p-[1em]" role="dialog" aria-modal="true" aria-label="Baú do farm offline">
      <div className="flex w-full max-w-[24em] flex-col items-center gap-[.7em] text-center">
        <div className="bau-entra text-[1.25em] font-semibold text-gold">Bem-vindo de volta!</div>
        <div className="bau-entra text-[.9em] text-n200" style={{ animationDelay: '120ms' }}>
          Você ficou fora por <b className="text-n100">{duracao(tempoFora)}</b>
          {creditado > 0 && creditado < tempoFora - 60 && <> · farm de <b className="text-n100">{duracao(creditado)}</b></>}
        </div>

        <div className={`bau-palco relative h-[9em] w-[10em] ${fase === 'fechado' ? 'bau-flutua' : ''} ${fase === 'abrindo' ? 'bau-treme' : ''}`}>
          <div className={`bau-luz ${fase === 'aberto' ? 'bau-luz-acesa' : ''}`} aria-hidden="true" />
          {fase === 'aberto' && <Moedas />}
          <DesenhoDoBau aberto={fase === 'aberto'} />
        </div>

        {fase !== 'aberto' && (
          <>
            {erro && <div className="text-[.8em] text-bad">Não deu para abrir agora. Tente de novo.</div>}
            <div className="flex gap-[.5em]">
              <GameButton variant="primary" disabled={fase === 'abrindo'} onClick={() => void abrir()}>
                {fase === 'abrindo' ? 'Abrindo…' : 'Abrir baú'}
              </GameButton>
              <GameButton disabled={fase === 'abrindo'} onClick={() => setDispensado(true)}>Depois</GameButton>
            </div>
          </>
        )}

        {fase === 'aberto' && resumo && (
          <>
            <div className="flex flex-wrap justify-center gap-[.5em]">
              {resumo.gold > 0 && <Destaque rotulo="ouro" valor={`+${fmt.format(ouro)}`} cor="var(--color-gold)" atraso={150} />}
              {resumo.xp > 0 && <Destaque rotulo="EXP" valor={`+${fmt.format(xp)}`} cor="#7dd3fc" atraso={300} />}
              {resumo.captures.length > 0 && <Destaque rotulo="capturas" valor={String(resumo.captures.length)} cor="var(--color-ok)" atraso={450} />}
            </div>
            <div className="bau-entra vidro-flutua max-h-[45vh] w-full overflow-y-auto rounded-[.7em] p-[.7em] text-left text-[.85em]" style={{ animationDelay: '600ms' }}>
              <CorpoResumoOffline summary={resumo} />
            </div>
            <div className="bau-entra" style={{ animationDelay: '750ms' }}>
              <GameButton variant="primary" onClick={() => { setResumo(null); setDispensado(true) }}>Coletar</GameButton>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
