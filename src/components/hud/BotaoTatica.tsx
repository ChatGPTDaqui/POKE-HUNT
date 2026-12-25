// Liga/desliga a Tatica ao lado dos golpes. So aparece quando o POKE em campo
// tem golpe de apoio ligado: sem nenhum, o botao nao mudaria nada. A opcao em
// si continua sempre no painel de Automacoes. No duelo ele some: ali vale a
// escolha feita por POKE na montagem da equipe.
import { Strategy } from '@phosphor-icons/react'
import { Explicacao } from '@/components/shared/Explicacao'
import { isDamagingAbility, type Ability } from '@/data/abilities'
import { cn } from '@/lib/utils'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'

export const EXPLICA_TATICA = 'Usa e renova buffs, debuffs e status quando compensa, e aproveita a espera dos golpes de dano. Contra alvo quase derrotado, só ataca.'

export function BotaoTatica({ golpes, emPe = false }: { golpes: Ability[]; emPe?: boolean }) {
  const ligada = useGameStateStore((s) => s.autoToggles.tatica)
  const setAutoToggle = useGameStateStore((s) => s.setAutoToggle)
  const noDuelo = useWorldStore((s) => s.arena != null)
  if (noDuelo || !golpes.some((a) => !isDamagingAbility(a))) return null
  return (
    <Explicacao conteudo={EXPLICA_TATICA} envolve="bloco" apenasHover>
      <button
        type="button"
        data-keep-open
        aria-label="Tática"
        aria-pressed={ligada}
        onClick={() => setAutoToggle('tatica', !ligada)}
        className={cn(
          emPe ? 'celular-comando celular-tatica' : 'journey-tatica vidro alvo-estendido relative flex shrink-0 cursor-pointer flex-col items-center justify-center rounded-[.6em] font-[inherit]',
          'transition-colors',
          !emPe && !ligada && 'text-n300',
        )}
      >
        <Strategy className={emPe ? undefined : 'text-[1.15em]'} weight={ligada ? 'fill' : 'regular'} aria-hidden />
        <span className={emPe ? undefined : 'text-[.62em] leading-none'}>Tática</span>
      </button>
    </Explicacao>
  )
}
