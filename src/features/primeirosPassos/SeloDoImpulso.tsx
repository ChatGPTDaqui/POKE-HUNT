// "Impulso de Novato · EXP ×8": o multiplicador de EXP do treinador novo, dito em
// voz alta. A regra mora em data/impulsoDoNovato.ts; sem o selo o jogador via os
// níveis subirem depressa e, dias depois, estranhava o ritmo cair.
//
// Some sozinho quando o impulso acaba.
import { Lightning } from '@phosphor-icons/react'
import { FIM_DO_IMPULSO, impulsoDoNovato } from '@/data/impulsoDoNovato'
import { Explicacao } from '@/components/shared/Explicacao'
import { useGameStateStore } from '@/stores/gameStateStore'
import { cn } from '@/lib/utils'

/** Até que nível de treinador vale o multiplicador deste nível. */
export function ateQualNivel(nivel: number): number {
  let n = nivel
  while (n < FIM_DO_IMPULSO && impulsoDoNovato(n + 1) === impulsoDoNovato(nivel)) n++
  return n
}

export function explicacaoDoImpulso(nivel: number): string {
  const ate = ateQualNivel(nivel)
  const comeco = `Você e seus POKEs ganham EXP ×${impulsoDoNovato(nivel)} até o Lv ${ate} de Treinador.`
  return ate >= FIM_DO_IMPULSO
    ? `${comeco} Depois disso a EXP volta ao normal. Não vale no farm offline.`
    : `${comeco} Depois o impulso diminui aos poucos e acaba no Lv ${FIM_DO_IMPULSO}. Não vale no farm offline.`
}

/** `curto`: só "EXP ×8", para a faixa do campo. `comTexto`: a explicação escrita embaixo. */
export function SeloDoImpulso({ curto = false, comTexto = false, className }: { curto?: boolean; comTexto?: boolean; className?: string }) {
  const nivel = useGameStateStore(s => s.trainer.level)
  const vezes = impulsoDoNovato(nivel)
  if (vezes <= 1) return null
  const selo = (
    <span className={cn('inline-flex items-center gap-[.2em] whitespace-nowrap rounded-full border border-warn/60 bg-warn/15 px-[.5em] py-[.05em] font-bold text-menu-ink', !comTexto && className)}>
      <Lightning weight="fill" className="shrink-0 text-warn" aria-hidden />
      <span>{curto ? `EXP ×${vezes}` : `Impulso de Novato · EXP ×${vezes}`}</span>
    </span>
  )
  if (!comTexto) return <Explicacao conteudo={explicacaoDoImpulso(nivel)} classeDoConteudo="max-w-[18em]">{selo}</Explicacao>
  return (
    <div className={cn('flex flex-col items-start gap-[.25em] text-[.8em]', className)}>
      {selo}
      <p className="text-[.9em] text-menu-muted">{explicacaoDoImpulso(nivel)}</p>
    </div>
  )
}
