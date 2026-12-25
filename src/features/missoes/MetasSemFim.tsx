// Metas de longo prazo: escadas que continuam depois da Jornada do Treinador.
import { useMemo } from 'react'
import { CheckCircle } from '@phosphor-icons/react'
import { Meter } from '@/components/game/controls'
import { metaCumprida, metaMaisPerto, metasSemFim, type MetaSemFim } from '@/data/objetivosSemFim'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePremiosStore } from '@/stores/premiosStore'
import { useUiStore } from '@/stores/uiStore'

function useMetas(): MetaSemFim[] {
  const progresso = useGameStateStore((s) => s.biomaProgress)
  const especialidades = useGameStateStore((s) => s.especialidades)
  const pesadeloAberto = useGameStateStore((s) => s.unlockedContinents.includes('nightmare'))
  const premios = usePremiosStore((s) => s.estado)
  return useMemo(() => metasSemFim({ progresso, especialidades: especialidades ?? {}, premios, pesadeloAberto }),
    [progresso, especialidades, premios, pesadeloAberto])
}

export const useMetaMaisPerto = () => metaMaisPerto(useMetas())

export function MetasSemFim() {
  const metas = useMetas()
  return (
    <section aria-label="Metas de longo prazo" className="flex flex-col gap-[.4em]">
      <h3 className="mt-[.3em] text-[.9em] font-medium text-menu-ink">Metas de longo prazo</h3>
      <ul className="grid gap-[.4em] [grid-template-columns:repeat(auto-fit,minmax(min(100%,14em),1fr))]">
        {metas.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => useUiStore.getState().openScreen(m.tela)}
              className="jogo-botao w-full rounded-[.5em] border border-menu-line bg-menu-card p-[.45em] text-left text-[.8em] hover:border-menu-brand">
              <span className="flex items-baseline gap-[.4em]">
                {metaCumprida(m) && <CheckCircle weight="fill" className="shrink-0 text-ok" aria-label="Concluído" />}
                <span className="font-medium text-menu-ink">{m.titulo}</span>
                <span className="ml-auto shrink-0 tabular-nums text-menu-muted">{m.atual}/{m.alvo}</span>
              </span>
              <Meter pct={(m.atual / m.alvo) * 100} height=".28em"
                color={metaCumprida(m) ? 'var(--color-ok)' : 'var(--color-primary)'} className="mt-[.3em]" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
