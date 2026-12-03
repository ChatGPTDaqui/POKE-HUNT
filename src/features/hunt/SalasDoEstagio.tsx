// As salas do estágio e quem aparece nelas, com a face de cada POKE.
//
// O painel listava o elenco do estágio inteiro numa lista de ~40 linhas, e a
// pergunta "o que tem em CADA sala" não tinha resposta: a janela de nível muda
// de sala pra sala (elencoDoEstagio.ts, armadilha 2), e a última pede o Lord.
// Aqui as salas viram um corredor de cartões (os três mais prováveis de cada
// uma, e o protetor que ela pede) e a lista vira uma grade de faces. Tocar numa
// sala recorta a grade para ela. POKE nunca derrotado aparece em cinza: diz
// "tem coisa nova aqui" sem esconder o nome. (Silhueta preta não serve: a arte
// de face tem fundo próprio e viraria um quadrado.)
import type { CSSProperties } from 'react'
import { Crown, ShieldStar } from '@phosphor-icons/react'
import { faceIconUrl } from '@/data/sprites'
import { bestOffensiveMultiplier } from '@/data/typeMatchups'
import type { Species } from '@/data/pokes'
import { colorForType } from '@/data/typeColors'
import { useGameStateStore } from '@/stores/gameStateStore'
import { cn } from '@/lib/utils'
import { badgeEfetividade, TagDeProtetor } from './LinhaDeEspecie'
import type { EspecieDoEstagio, ResumoDaSala } from './elencoDoEstagio'
import './trilha.css'

export function FaceDoPoke({
  species, conhecido = true, tamanho = 2,
}: { species: Species; conhecido?: boolean; tamanho?: number }) {
  const url = faceIconUrl(species.id)
  const estilo = { width: `${tamanho}em`, height: `${tamanho}em` }
  return url ? (
    <img src={url} alt="" loading="lazy" className="hunt-face" data-conhecido={conhecido || undefined} style={estilo} />
  ) : (
    <span className="hunt-face rounded-[.3em]" data-conhecido={conhecido || undefined}
      style={{ ...estilo, background: species.color }} />
  )
}

/** O jogador já derrotou esta espécie alguma vez (normal ou shiny)? */
function useConhecidos(): (id: string) => boolean {
  const kills = useGameStateStore((s) => s.pokedexKills)
  return (id) => {
    const k = kills?.[id]
    return !!k && (k.normal ?? 0) + (k.shiny ?? 0) > 0
  }
}

export function CorredorDeSalas({
  salas, cor, sala, onSala,
}: {
  salas: ResumoDaSala[]
  cor: string
  /** Sala selecionada (índice) ou null = todas. */
  sala: number | null
  onSala: (indice: number | null) => void
}) {
  const conhecido = useConhecidos()
  return (
    <div className="hunt-corredor" style={{ '--bioma': cor } as CSSProperties} role="group" aria-label="Salas do estágio">
      <button type="button" className="hunt-sala hunt-sala-todas" aria-pressed={sala == null} onClick={() => onSala(null)}>
        <span className="hunt-sala-nome">Todas</span>
        <span className="hunt-sala-sub">{salas.length} salas</span>
      </button>
      {salas.map((s) => {
        const lord = s.protetor === 'lord'
        return (
          <button
            key={s.indice}
            type="button"
            className="hunt-sala"
            data-lord={lord || undefined}
            aria-pressed={sala === s.indice}
            aria-label={`Sala ${s.indice + 1}${lord ? ', sala do Lord' : ''}: ${s.total} POKEs`}
            onClick={() => onSala(sala === s.indice ? null : s.indice)}
          >
            <span className="hunt-sala-nome">
              {lord ? <Crown weight="fill" aria-hidden /> : s.protetor === 'guardian' ? <ShieldStar weight="fill" aria-hidden /> : null}
              Sala {s.indice + 1}
            </span>
            <span className="hunt-sala-faces" aria-hidden>
              {s.destaques.map((e) => (
                <FaceDoPoke key={e.encounterId} species={e.species} conhecido={conhecido(e.species.id)} tamanho={1.7} />
              ))}
            </span>
            <span className="hunt-sala-sub">{lord ? 'Lord' : s.total + ' POKEs'}</span>
          </button>
        )
      })}
    </div>
  )
}

export function GradeDeEspecies({
  elenco, ativo,
}: { elenco: EspecieDoEstagio[]; ativo: Species | null }) {
  const conhecido = useConhecidos()
  const novos = elenco.filter((e) => !conhecido(e.species.id)).length
  return (
    <>
    {novos > 0 && (
      <div className="-mt-[.2em] text-[.7em] text-menu-muted">
        Em cinza: {novos} {novos === 1 ? 'POKE que você ainda não derrotou' : 'POKEs que você ainda não derrotou'}.
      </div>
    )}
    <ul className="hunt-grade" aria-label="POKEs que aparecem">
      {elenco.map((e, i) => {
        const visto = conhecido(e.species.id)
        const badge = ativo ? badgeEfetividade(bestOffensiveMultiplier(ativo, e.species)) : null
        const raro = e.pct < 1
        return (
          <li
            key={e.encounterId}
            className="hunt-especie"
            data-raro={raro || undefined}
            style={{ '--tipo': colorForType(e.species.type), '--i': Math.min(i, 20) } as CSSProperties}
            aria-label={`${e.species.name}${visto ? '' : ', ainda não derrotado'}`}
          >
            <span className="hunt-especie-face">
              <FaceDoPoke species={e.species} conhecido={visto} tamanho={2} />
            </span>
            <span className="hunt-especie-nome">{e.species.name}</span>
            <span className="hunt-especie-linha">
              <span className={cn('tabular-nums', raro ? 'text-[#c084fc]' : 'text-menu-muted')}>
                {e.pct < 0.1 ? '<0.1' : e.pct.toFixed(1)}%
              </span>
              {badge && <b className="tabular-nums" style={{ color: badge.cor }}>{badge.rotulo}</b>}
            </span>
            {(e.guardian || e.lord) && (
              <span className="hunt-especie-tag"><TagDeProtetor guardian={e.guardian} lord={e.lord} /></span>
            )}
          </li>
        )
      })}
    </ul>
    </>
  )
}
