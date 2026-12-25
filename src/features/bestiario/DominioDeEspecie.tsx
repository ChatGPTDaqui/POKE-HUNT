// Dominio de Especie: vitorias com uma familia evolutiva EM CAMPO. Mostra a
// barra da conta, a familia que esta lutando e as tres mais perto de um grau.
import { SPECIES } from '@/data/pokes'
import { FAMILIAS, familiaDaEspecie } from '@/data/familias'
import { faceIconUrl } from '@/data/sprites'
import { stoneName } from '@/data/stones'
import {
  GRAUS_DO_DOMINIO, PEDRAS_DO_PREMIO, TOTAL_DE_GRAUS_DO_DOMINIO, ULTRA_BALLS_DO_DOMINIO,
  familiasMaisPerto, grauDoDominio, grausDaConta,
} from '@/data/premiosDeProgresso'
import { Meter } from '@/components/game/controls'
import { useAtualizarPremios } from '@/features/missoes/PremiosDeProgresso'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePremiosStore } from '@/stores/premiosStore'

const fmt = new Intl.NumberFormat('pt-BR')

function Familia({ base, vitorias, rotulo }: { base: string; vitorias: number; rotulo?: string }) {
  const grau = grauDoDominio(vitorias)
  const alvo = GRAUS_DO_DOMINIO[grau]
  const url = faceIconUrl(base)
  return (
    <li className="flex items-center gap-[.5em] rounded-[.5em] border border-menu-line bg-menu-paper p-[.4em] text-[.8em]">
      {url && <img src={url} alt="" className="h-[2.2em] w-[2.2em] shrink-0 object-contain" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-[.4em]">
          <span className="truncate font-medium text-menu-ink">{SPECIES[base].name}</span>
          {rotulo && <span className="text-[.85em] text-ok">{rotulo}</span>}
          <span className="ml-auto shrink-0 tabular-nums text-menu-muted">
            {alvo ? `${fmt.format(vitorias)}/${fmt.format(alvo)}` : 'Dominada'}
          </span>
        </div>
        <Meter pct={alvo ? Math.min(100, (vitorias / alvo) * 100) : 100} height=".28em"
          color={alvo ? 'var(--color-primary)' : 'var(--color-gold)'} className="my-[.25em]" />
        <div className="text-[.9em] text-menu-muted">{`Grau ${grau} de ${GRAUS_DO_DOMINIO.length}`}</div>
      </div>
    </li>
  )
}

export function DominioDeEspecie() {
  useAtualizarPremios()
  const estado = usePremiosStore((s) => s.estado)
  const especie = useGameStateStore((s) => s.team[s.activeIndex]?.speciesId)
  if (!estado) return null
  const emCampo = especie ? familiaDaEspecie(especie) : null
  const conta = grausDaConta(estado.dominio)
  const perto = familiasMaisPerto(estado.dominio, 4).filter((f) => f.base !== emCampo).slice(0, 3)
  return (
    <section aria-label="Domínio de Espécie" className="flex flex-col gap-[.45em] rounded-[.7em] border border-menu-line bg-menu-card p-[.6em]">
      <div className="flex items-baseline justify-between gap-[.5em]">
        <h3 className="font-medium text-menu-ink">Domínio de Espécie</h3>
        <span className="text-[.78em] tabular-nums text-menu-muted">{`${fmt.format(conta)}/${fmt.format(TOTAL_DE_GRAUS_DO_DOMINIO)} graus`}</span>
      </div>
      <Meter pct={(conta / TOTAL_DE_GRAUS_DO_DOMINIO) * 100} height=".35em" color="var(--color-gold)" />
      <p className="text-[.78em] text-menu-muted">
        Vença com um POKE da família em campo contra inimigos com pelo menos metade do nível dele. O baú offline não conta.
      </p>
      <ul className="grid gap-[.4em] [grid-template-columns:repeat(auto-fit,minmax(min(100%,14em),1fr))]">
        {emCampo && FAMILIAS[emCampo] && <Familia base={emCampo} vitorias={estado.dominio[emCampo] ?? 0} rotulo="em campo" />}
        {perto.map((f) => <Familia key={f.base} base={f.base} vitorias={f.vitorias} />)}
      </ul>
    </section>
  )
}

/** O selo e os graus da familia no detalhe de uma especie. */
export function DominioDaEspecie({ speciesId }: { speciesId: string }) {
  const estado = usePremiosStore((s) => s.estado)
  const base = familiaDaEspecie(speciesId)
  if (!estado || !FAMILIAS[base]) return null
  const vitorias = estado.dominio[base] ?? 0
  const premios = [
    `${ULTRA_BALLS_DO_DOMINIO}x Ultra Ball`,
    `${PEDRAS_DO_PREMIO}x ${stoneName(SPECIES[base].type)}`,
    `1 ovo Raro de ${SPECIES[base].name}`,
    'Selo de família dominada',
  ]
  return (
    <div className="flex flex-col gap-[.35em]">
      <ul><Familia base={base} vitorias={vitorias} /></ul>
      <ol className="flex flex-col gap-[.15em] text-[.75em] text-menu-muted">
        {GRAUS_DO_DOMINIO.map((g, i) => (
          <li key={g} className={vitorias >= g ? 'text-ok' : undefined}>
            {`Grau ${i + 1} · ${fmt.format(g)} vitórias: ${premios[i]}`}
          </li>
        ))}
      </ol>
    </div>
  )
}
