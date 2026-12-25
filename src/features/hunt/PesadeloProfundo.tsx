// Os cinco graus do Pesadelo Profundo embaixo do mapa do bioma, e a regra de
// equipe que o Lord do grau aberto exige (data/pesadeloProfundo.ts).
import { CheckCircle, LockSimple, XCircle } from '@phosphor-icons/react'
import type { BiomaDef } from '@/data/biomas'
import { ESTAGIOS_POR_BIOMA, GRAUS_DO_PROFUNDO, NIVEIS_DO_PROFUNDO } from '@/data/estagios'
import { conferirRegra, profundoDoMapa, RARIDADE_DO_PROFUNDO, SEGURAVEL_DO_PROFUNDO, type ItemDaRegra } from '@/data/pesadeloProfundo'
import { NOME_DO_TIPO } from '@/data/nomesDosTipos'
import { useGameStateStore } from '@/stores/gameStateStore'
import { cn } from '@/lib/utils'

export function GrausDoProfundo({ bioma, limpo, selecionado, mapaAtivoId, onSelecionar }: {
  bioma: BiomaDef
  /** Maior estagio limpo na trilha do Pesadelo (11 a 15 = graus vencidos). */
  limpo: number
  selecionado: number
  mapaAtivoId: string | null
  onSelecionar: (estagio: number) => void
}) {
  return (
    <section aria-label="Pesadelo Profundo" className="rounded-[.6em] border border-menu-line bg-menu-card p-[.55em]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-[.6em]">
        <h3 className="font-semibold text-menu-ink">Pesadelo Profundo</h3>
        <span className="text-[.75em] text-menu-muted">
          {limpo < ESTAGIOS_POR_BIOMA
            ? `Abre ao vencer o Lord do estágio ${ESTAGIOS_POR_BIOMA}`
            : `${limpo - ESTAGIOS_POR_BIOMA} de ${GRAUS_DO_PROFUNDO} graus vencidos`}
        </span>
      </div>
      <div className="mt-[.4em] grid grid-cols-5 gap-[.35em]">
        {NIVEIS_DO_PROFUNDO.map((nivel, i) => {
          const estagio = ESTAGIOS_POR_BIOMA + i + 1
          const vencido = limpo >= estagio
          const aberto = limpo >= estagio - 1
          const ativo = mapaAtivoId === `nightmare_${bioma.chave}_e${estagio}`
          return (
            <button
              key={nivel}
              type="button"
              aria-pressed={selecionado === estagio}
              onClick={() => onSelecionar(estagio)}
              className={cn(
                'jogo-botao flex min-h-[2.75rem] flex-col items-center justify-center rounded-[.5em] border bg-menu-paper px-[.2em] py-[.3em] text-[.8em]',
                selecionado === estagio ? 'border-menu-brand' : 'border-menu-line hover:border-menu-brand',
                aberto ? 'text-menu-ink' : 'text-menu-muted',
              )}
            >
              <span className="flex items-center gap-[.25em] font-medium">
                {vencido ? <CheckCircle weight="fill" className="text-ok" aria-label="Vencido" />
                  : !aberto && <LockSimple aria-label="Bloqueado" />}
                {`Grau ${i + 1}`}
              </span>
              <span className={cn('text-[.85em]', ativo ? 'font-bold text-ok' : 'text-menu-muted')}>
                {ativo ? 'Em caçada' : `Lv ${nivel}`}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function textoDaExigencia(i: ItemDaRegra, tipo: string): string {
  if (i.chave === 'especies') return `${i.alvo} espécies diferentes na equipe (${Math.min(i.tem, i.alvo)}/${i.alvo})`
  if (i.chave === 'doTipo') return `${i.alvo} POKEs do tipo ${tipo} na equipe (${Math.min(i.tem, i.alvo)}/${i.alvo})`
  return 'Vencer o Lord com um POKE que não seja o de maior nível da equipe'
}

export function ExigenciasDoGrau({ mapId }: { mapId: string }) {
  const equipe = useGameStateStore((s) => s.team)
  const ativo = useGameStateStore((s) => s.activeIndex)
  const p = profundoDoMapa(mapId)
  if (!p) return null
  return (
    <div className="flex flex-col gap-[.3em] rounded-[.5em] border border-menu-line bg-menu-paper p-[.5em] text-[.8em]">
      <div className="font-medium text-menu-ink">Para vencer este grau, derrote o Lord com:</div>
      <ul className="flex flex-col gap-[.2em]">
        {conferirRegra(p, equipe, ativo).map((i) => (
          <li key={i.chave} className="flex items-center gap-[.35em]">
            {i.ok ? <CheckCircle weight="fill" className="shrink-0 text-ok" aria-label="Cumprido" />
              : <XCircle weight="fill" className="shrink-0 text-warn" aria-label="Falta" />}
            <span>{textoDaExigencia(i, NOME_DO_TIPO[p.tipo])}</span>
          </li>
        ))}
      </ul>
      <p className="text-menu-muted">
        {`Inimigos com ${Math.round((p.forca - 1) * 100)}% a mais de atributos e ${p.exp.toLocaleString('pt-BR')}x de EXP.`}{' '}
        {`Raridades altas aparecem ${RARIDADE_DO_PROFUNDO}x mais e itens seguráveis caem ${SEGURAVEL_DO_PROFUNDO}x mais. O baú offline não vale aqui.`}
      </p>
    </div>
  )
}
