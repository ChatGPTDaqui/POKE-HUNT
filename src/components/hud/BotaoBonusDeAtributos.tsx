// Botao de bonus de atributos: ao passar o mouse (ou tocar) mostra os bonus que
// valem AGORA — principalmente os da Especialidade do treinador, que nao
// aparecem em lugar nenhum durante a hunt, e os estagios do POKE em campo.
import { useState } from 'react'
import { ChartLineUp } from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { ESPECIALIDADE_TYPES, ESPECIALIDADE_BONUS_POR_NIVEL } from '@/data/especialidades'
import { NOME_DO_TIPO } from '@/data/nomesDosTipos'
import { TYPE_COLORS } from '@/data/typeColors'
import { ROTULO_ESTAGIO } from '@/data/statLabels'
import type { StatDeEstagio } from '@/data/statusEffects'

const pct = (nivel: number) => Math.round(nivel * ESPECIALIDADE_BONUS_POR_NIVEL * 100)

export function BotaoBonusDeAtributos({ centralizado = false, comoAtalho = false }: { centralizado?: boolean; comoAtalho?: boolean } = {}) {
  const [aberto, setAberto] = useState(false)
  // Na coluna de atalhos (celular) o balão sai pela ESQUERDA, em `fixed`: a
  // coluna rola (overflow) e cortaria um balão absoluto.
  const [ancora, setAncora] = useState<{ top: number; right: number } | null>(null)
  const especialidades = useGameStateStore((s) => s.especialidades)
  const estagios = useWorldStore((s) => s.player?.estagios ?? null)

  const tipos = ESPECIALIDADE_TYPES
    .map((tipo) => ({ tipo, dano: especialidades?.[tipo]?.dano ?? 0, defesa: especialidades?.[tipo]?.defesa ?? 0 }))
    .filter((t) => t.dano > 0 || t.defesa > 0)
  const estagiosAtivos = Object.entries(estagios ?? {})
    .filter(([, v]) => typeof v === 'number' && v !== 0) as [StatDeEstagio, number][]

  return (
    <div className="relative self-start" onMouseEnter={comoAtalho ? undefined : () => setAberto(true)} onMouseLeave={comoAtalho ? undefined : () => setAberto(false)}>
      <button
        type="button"
        aria-label="Bônus de atributos"
        aria-expanded={aberto}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setAncora({ top: r.top, right: window.innerWidth - r.left + 6 })
          setAberto((v) => !v)
        }}
        data-keep-open={comoAtalho ? '' : undefined}
        className={comoAtalho
          ? 'journey-shortcut vidro pointer-events-auto relative text-n300'
          : 'vidro-flutua alvo-toque flex cursor-pointer items-center gap-[.4em] rounded-[.7em] border border-n600 px-[.7em] py-[.35em] text-[.8em] text-n200'}
      >
        <ChartLineUp weight="bold" className={comoAtalho ? 'shrink-0 text-[1.15em]' : undefined} />
        {!comoAtalho && 'Bônus'}
      </button>
      {aberto && (
        <div role="tooltip" style={comoAtalho && ancora ? { position: 'fixed', top: ancora.top, right: ancora.right } : undefined}
          className={`vidro-flutua ${comoAtalho ? 'z-[60]' : `absolute ${centralizado ? 'left-1/2 -translate-x-1/2' : 'left-0'} top-full z-30 mt-[.3em]`} w-[17em] rounded-[.7em] border border-n600 p-[.7em] text-[.78em]`}>
          <p className="mb-[.3em] font-medium text-gold">Especialidade do treinador</p>
          {tipos.length === 0 ? (
            <p className="text-n400">Nenhum bônus ainda. Evolua a Especialidade para ganhar dano e defesa por tipo.</p>
          ) : (
            <ul className="flex flex-col gap-[.2em]">
              {tipos.map((t) => (
                <li key={t.tipo} className="flex items-center justify-between gap-[.6em]">
                  <span className="font-medium" style={{ color: TYPE_COLORS[t.tipo] }}>{NOME_DO_TIPO[t.tipo]}</span>
                  <span className="text-n200">
                    {t.dano > 0 && `+${pct(t.dano)}% dano`}
                    {t.dano > 0 && t.defesa > 0 && ' · '}
                    {t.defesa > 0 && `−${pct(t.defesa)}% dano recebido`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {estagiosAtivos.length > 0 && (
            <>
              <p className="mb-[.3em] mt-[.6em] font-medium text-gold">POKE em campo</p>
              <ul className="flex flex-col gap-[.2em]">
                {estagiosAtivos.map(([stat, v]) => (
                  <li key={stat} className="flex justify-between">
                    <span className="text-n200">{ROTULO_ESTAGIO[stat]}</span>
                    <span className={v > 0 ? 'text-emerald-400' : 'text-red-400'}>{`${v > 0 ? '+' : ''}${v} ${Math.abs(v) > 1 ? 'estágios' : 'estágio'}`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}
