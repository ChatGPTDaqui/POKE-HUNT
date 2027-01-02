// Botao "Bônus": o que esta rendendo agora na cacada e de onde vem cada bonus
// (habilidade da equipe, item, Profissao, Impulso, Especialidade, estagios).
// A pilula mostra so quantos ha; a lista abre ao passar o mouse ou tocar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Backpack, Crosshair, Egg, Lightning, Sword, TrendUp, type Icon } from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import {
  bonusAtivos, bonusDeEspecialidade, ROTULO_DO_GRUPO, type Bonus, type BonusDeEspecialidade, type GrupoDeBonus, type PokeDoBonus,
} from '@/data/bonusAtivos'
import { efeitoDoItemDoPoke } from '@/engine/systems/itemSegurado'
import { traitDoPoke } from '@/data/traits'
import { TYPE_COLORS } from '@/data/typeColors'
import { ROTULO_ESTAGIO } from '@/data/statLabels'
import type { StatDeEstagio } from '@/data/statusEffects'
import { cn } from '@/lib/utils'
import './bonus.css'

const ICONE: Record<GrupoDeBonus, Icon> = { captura: Crosshair, itens: Backpack, experiencia: Lightning, combate: Sword, ovos: Egg }
const ORDEM: readonly GrupoDeBonus[] = ['experiencia', 'captura', 'itens', 'ovos', 'combate']

function useBonus(): { bonus: Bonus[]; especialidade: BonusDeEspecialidade[] } {
  // Texto, e nao a equipe: o HP muda a cada golpe e refaria a lista sem nada novo.
  const equipe = useGameStateStore((s) => JSON.stringify(s.team.map((p): PokeDoBonus => ({
    uid: p.uid, speciesId: p.speciesId, trait: traitDoPoke(p), item: efeitoDoItemDoPoke(p) ? p.itemSegurado ?? null : null, vivo: p.hp > 0,
  }))))
  const especialidades = useGameStateStore((s) => s.especialidades)
  const profissoes = useGameStateStore((s) => s.profissoes)
  const nivelDoTreinador = useGameStateStore((s) => s.trainer.level)
  const mapId = useGameStateStore((s) => s.currentMapId)
  const bonusExpAte = useGameStateStore((s) => s.bonusExpAte)
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!bonusExpAte) return
    setAgora(Date.now())
    const id = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [bonusExpAte])
  return useMemo(() => ({
    bonus: bonusAtivos({ equipe: JSON.parse(equipe) as PokeDoBonus[], profissoes, nivelDoTreinador, bonusExpAte, agora, mapId }),
    especialidade: bonusDeEspecialidade(especialidades),
  }), [equipe, especialidades, profissoes, nivelDoTreinador, bonusExpAte, agora, mapId])
}

export function BotaoBonusDeAtributos({ centralizado = false }: { centralizado?: boolean } = {}) {
  const [aberto, setAberto] = useState(false)
  const ponteiro = useRef('')
  const { bonus, especialidade } = useBonus()
  const total = bonus.length + especialidade.length
  return (
    <div className="relative self-start" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAberto(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAberto(false) }}>
      <button type="button" aria-label={`Bônus: ${total} valendo agora`} aria-expanded={aberto}
        // Com o mouse em cima ja esta aberta: o clique so a mantem. No toque e no
        // teclado ele alterna.
        onPointerDown={(e) => { ponteiro.current = e.pointerType }} onKeyDown={() => { ponteiro.current = '' }}
        onClick={() => setAberto((v) => ponteiro.current === 'mouse' || !v)} className="hb-botao alvo-toque" data-vazio={total === 0 || undefined}>
        <TrendUp weight="bold" aria-hidden />
        <span>Bônus</span>
        {total > 0 && <b>{total}</b>}
      </button>
      {aberto && (
        // O respiro entre a pilula e a lista e `padding`: com margem o mouse saia
        // do conjunto no caminho e a lista fechava.
        <div className={cn('absolute top-full z-30 pt-[.35em]', centralizado ? 'left-1/2 -translate-x-1/2' : 'left-0')}>
          <div className="hb-lista vidro-flutua"><Lista bonus={bonus} especialidade={especialidade} /></div>
        </div>
      )}
    </div>
  )
}

/** A lista em si; no celular em pé ela abre numa folha, a partir do Mais. */
export function BonusAtivos() {
  return <Lista {...useBonus()} />
}

function Lista({ bonus, especialidade }: { bonus: Bonus[]; especialidade: BonusDeEspecialidade[] }) {
  const estagios = useWorldStore((s) => s.player?.estagios ?? null)
  const estagiosAtivos = Object.entries(estagios ?? {})
    .filter(([, v]) => typeof v === 'number' && v !== 0) as [StatDeEstagio, number][]

  return (
    <div className="hb-grupos">
      {bonus.length + especialidade.length + estagiosAtivos.length === 0 && (
        <p className="hb-origem">Nenhum bônus agora. Habilidades da equipe, Profissões e Especialidades aparecem aqui.</p>
      )}
      {ORDEM.map((grupo) => {
        const linhas = bonus.filter((b) => b.grupo === grupo)
        if (linhas.length === 0) return null
        const Icone = ICONE[grupo]
        return (
          <section key={grupo}>
            <h4><Icone weight="fill" aria-hidden /> <span>{ROTULO_DO_GRUPO[grupo]}</span></h4>
            <ul>
              {linhas.map((b) => (
                <li key={b.id}>
                  <span className="min-w-0">
                    <span className="block">{b.rotulo}</span>
                    <span className="hb-origem">{b.origem.map((o) => <span key={o}>{o}</span>)}</span>
                  </span>
                  {b.valor && <b>{b.valor}</b>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {especialidade.length > 0 && (
        <section>
          <h4><Sword weight="fill" aria-hidden /> <span>Especialidade do treinador</span></h4>
          <ul>
            {especialidade.map((t) => (
              <li key={t.tipo}>
                <span className="hb-tipo"><i style={{ background: TYPE_COLORS[t.tipo] }} aria-hidden /><span>{t.nome}</span></span>
                <span className="hb-par">
                  {t.dano > 0 && <span>{`+${t.dano}% dano`}</span>}
                  {t.defesa > 0 && <span>{`−${t.defesa}% dano recebido`}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {estagiosAtivos.length > 0 && (
        <section>
          <h4><TrendUp weight="bold" aria-hidden /> <span>POKE em campo</span></h4>
          <ul>
            {estagiosAtivos.map(([stat, v]) => (
              <li key={stat}>
                <span>{ROTULO_ESTAGIO[stat]}</span>
                <b data-ruim={v < 0 || undefined}>{`${v > 0 ? '+' : ''}${v} ${Math.abs(v) > 1 ? 'estágios' : 'estágio'}`}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
