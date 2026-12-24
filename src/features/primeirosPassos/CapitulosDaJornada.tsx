// A Jornada do Novato por capítulos, na aba Objetivos: o que já foi coletado, o
// que está pronto (um toque), o que falta e os próximos capítulos como meta.
//
// O capítulo do objetivo atual abre sozinho, e os que têm prêmio pronto também: a
// coleta é fora de ordem, e um prêmio escondido num capítulo fechado ninguém acha.
import { CheckCircle, Gift, LockSimpleOpen } from '@phosphor-icons/react'
import { telasQueOCapituloAbre, telasQueOPassoAbre } from '@/data/desbloqueios'
import { dicaDoPasso, PRIMEIROS_PASSOS, precisaIr, type CapituloAndando, type ObjetivoAndando } from '@/data/primeirosPassos'
import { Meter } from '@/components/game/controls'
import { cn } from '@/lib/utils'
import { BotaoColetar, BotaoIr, textoDaRecompensa, useCapitulos, useMapaAtual } from './CartaoDoPasso'

/** "Abre: Contratos" em fichas: cada nome é um texto só, e a tradução acha cada um. */
export function MenusQueAbre({ telas, className }: { telas: readonly string[]; className?: string }) {
  if (telas.length === 0) return null
  return (
    <span className={cn('flex flex-wrap items-center gap-[.3em]', className)}>
      <LockSimpleOpen weight="fill" className="shrink-0 text-menu-brand" aria-hidden />
      <span>Libera:</span>
      {telas.map(t => <span key={t} className="rounded-full border border-menu-line bg-menu-brand/10 px-[.5em] font-medium text-menu-ink">{t}</span>)}
    </span>
  )
}

function LinhaDoObjetivo({ o, mapa }: { o: ObjetivoAndando; mapa: string | null }) {
  const { passo } = o
  return (
    <li className={cn('flex items-center gap-[.5em] rounded-[.5em] border p-[.45em] text-[.8em]', o.pronto ? 'border-ok/60' : 'border-menu-line')}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-[.4em]">
          {o.coletado && <CheckCircle weight="fill" className="shrink-0 self-center text-ok" aria-label="Concluído" />}
          <span className={cn('font-medium', o.coletado ? 'text-menu-muted' : 'text-menu-ink')}>{passo.titulo}</span>
          {!o.coletado && <span className="ml-auto shrink-0 tabular-nums text-menu-ink">{o.progresso}/{passo.alvo}</span>}
        </div>
        {!o.coletado && (
          <>
            <Meter pct={o.progresso / passo.alvo * 100} height=".28em" color={o.pronto ? 'var(--color-ok)' : 'var(--color-primary)'} className="my-[.25em]" />
            <div className="flex items-center gap-[.3em] text-[.9em] text-menu-muted">
              <Gift weight="fill" className="shrink-0 text-warn" aria-hidden /><span>{textoDaRecompensa(passo.recompensa)}</span>
            </div>
            <MenusQueAbre telas={telasQueOPassoAbre(passo.id)} className="mt-[.2em] text-[.85em] text-menu-muted" />
            {!o.pronto && <p className="mt-[.15em] text-[.9em] text-menu-muted">{dicaDoPasso(passo, mapa)}</p>}
          </>
        )}
      </div>
      {o.pronto
        ? <BotaoColetar passos={[passo]} />
        : !o.coletado && precisaIr(passo, mapa) && <BotaoIr passo={passo} />}
    </li>
  )
}

function Capitulo({ c, atual, mapa }: { c: CapituloAndando; atual: boolean; mapa: string | null }) {
  const { capitulo, objetivos, coletados, completo } = c
  const temPronto = objetivos.some(o => o.pronto)
  const telas = telasQueOCapituloAbre(capitulo.numero)
  return (
    <details open={atual || temPronto} className={cn('rounded-[.6em] border bg-menu-card p-[.5em]', atual ? 'border-menu-brand/60' : 'border-menu-line')}>
      <summary className="cursor-pointer font-medium text-menu-ink">
        <span>{`Capítulo ${capitulo.numero}`}</span>{' · '}<span>{capitulo.titulo}</span>
        <span className="ml-[.5em] text-[.85em] text-menu-muted tabular-nums">{coletados}/{objetivos.length}</span>
        {completo && <CheckCircle weight="fill" className="ml-[.35em] inline text-ok" aria-label="Capítulo completo" />}
        {!completo && !atual && telas.length > 0 && <MenusQueAbre telas={telas} className="mt-[.2em] text-[.75em] font-normal text-menu-muted" />}
      </summary>
      <p className="my-[.35em] text-[.75em] text-menu-muted"><span className="font-medium">Professor Carvalho</span>{': '}<span>{capitulo.fala}</span></p>
      <ul className="flex flex-col gap-[.4em]">
        {objetivos.map(o => <LinhaDoObjetivo key={o.passo.id} o={o} mapa={mapa} />)}
      </ul>
    </details>
  )
}

export function CapitulosDaJornada() {
  const capitulos = useCapitulos()
  const mapa = useMapaAtual()
  const atual = capitulos.find(c => !c.completo)?.capitulo.numero ?? null
  const feitos = capitulos.reduce((n, c) => n + c.coletados, 0)
  return (
    <section className="flex flex-col gap-[.5em]" aria-label="Jornada do Novato">
      <h3 className="mt-[.3em] flex items-baseline gap-[.5em] text-[.9em] font-medium text-menu-ink">
        <span>Jornada do Novato</span>
        <span className="text-[.85em] text-menu-muted tabular-nums">{feitos}/{PRIMEIROS_PASSOS.length}</span>
      </h3>
      {capitulos.map(c => <Capitulo key={c.capitulo.numero} c={c} atual={c.capitulo.numero === atual} mapa={mapa} />)}
    </section>
  )
}
