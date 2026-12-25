// Escolha da moldura: Automática (acompanha a liga) ou uma das liberadas ao
// alcançar Prata, Ouro, Platina, Diamante e Mestre. Bloqueadas mostram o que falta.
import { useState, type CSSProperties } from 'react'
import { Lock } from '@phosphor-icons/react'
import { SectionLabel } from '@/components/game/controls'
import type { TemporadaPvp } from '@/data/remote/pvpRpc'
import { MOLDURAS_DE_MERITO } from '@/data/molduras'
import { MOLDURAS, ligaDa, ligaPorId } from './divisoes'
import './pvp.css'

interface Props {
  temporada: TemporadaPvp
  divisaoAtual: string
  equipar: (moldura: string | null) => Promise<void>
}

export function MoldurasPvp({ temporada, divisaoAtual, equipar }: Props) {
  const [trocando, setTrocando] = useState(false)
  const atual = ligaDa(divisaoAtual)
  const liberadas = new Set(temporada.molduras)
  const opcoes = [
    { id: null, liga: atual, nome: 'Automática', curto: 'Automática', livre: true, falta: '' },
    ...MOLDURAS.map((id) => {
      const liga = ligaPorId(id)!
      return { id, liga, nome: liga.nome, curto: liga.nome, livre: liberadas.has(id), falta: `alcance ${liga.nome}` }
    }),
    ...MOLDURAS_DE_MERITO.map((m) => ({
      id: m.id, liga: m, nome: m.nome, curto: m.nome, livre: liberadas.has(m.id),
      falta: m.comoLiberar.charAt(0).toLowerCase() + m.comoLiberar.slice(1),
    })),
  ]

  async function escolher(id: string | null) {
    if (trocando || id === temporada.equipada) return
    setTrocando(true)
    try { await equipar(id) } finally { setTrocando(false) }
  }

  return (
    <section className="arena-surface" aria-label="Molduras">
      <div className="mb-[.5em] flex items-baseline justify-between gap-[.5em]">
        <SectionLabel>MOLDURAS</SectionLabel>
        <span className="text-[.72em] text-menu-muted">{opcoes.filter((o) => o.livre).length - 1} de {opcoes.length - 1} liberadas</span>
      </div>
      <div className="pvp-molduras">
        {opcoes.map((o) => {
          const escolhida = (temporada.equipada ?? null) === o.id
          const estilo = { '--moldura': o.liga.cor, '--moldura-brilho': o.liga.brilho } as CSSProperties
          return (
            <button
              key={o.id ?? 'auto'}
              type="button"
              className="pvp-moldura-opcao"
              style={estilo}
              disabled={!o.livre || trocando}
              aria-pressed={escolhida}
              aria-label={o.livre ? `Moldura ${o.nome}` : `Moldura ${o.nome}, bloqueada: ${o.falta}`}
              title={o.livre ? o.nome : `Para liberar: ${o.falta}`}
              onClick={() => { void escolher(o.id) }}
            >
              <span className="pvp-moldura-amostra" data-moldura={o.id ?? o.liga.id}>
                {!o.livre && <Lock weight="bold" />}
              </span>
              <span className="max-w-full truncate">{o.curto}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
