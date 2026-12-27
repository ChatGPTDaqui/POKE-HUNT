// Uma dica nas pausas do jogo (abrir, viajar, perder). O que dizer e a ordem moram
// em data/dicas.ts; aqui so se le a situacao, mostra e anota o que ja foi visto.
import { useEffect, useState } from 'react'
import { proximaDica, ROTULO_DA_DICA, type Dica, type OndeMostrar } from '@/data/dicas'
import { ITEMS } from '@/data/items'
import { natalAtivo } from '@/data/eventoDeNatal'
import { demoAtiva } from '@/lib/modoDemo'
import { useGameStateStore } from '@/stores/gameStateStore'
import './dica-da-vez.css'

const CHAVE = 'novo-poke-idle:dicas-vistas'
/** Espera longa: troca a dica depois que deu tempo de ler. */
const TROCA_MS = 9000
const nestaVisita = new Set<string>()

function lerVistas(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, number> : {}
  } catch { return {} }
}

function sortear(onde: OndeMostrar): Dica | undefined {
  const g = useGameStateStore.getState()
  const quantos = (kind: string) => Object.entries(g.items).reduce((t, [id, n]) => {
    const item = ITEMS[id as keyof typeof ITEMS]
    return item && 'kind' in item && item.kind === kind ? t + n : t
  }, 0)
  return proximaDica({
    nivel: g.trainer.level, equipe: g.team.length, mochila: g.bagPokes.length, bolas: quantos('ball'), revives: quantos('revive'),
    autoCatch: g.autoToggles.autoCatch, autoRevive: g.autoToggles.autoRevive, natal: natalAtivo(),
  }, onde, lerVistas(), nestaVisita, Math.random())
}

export function DicaDaVez({ onde = 'pausa' }: { onde?: OndeMostrar }) {
  const [dica, setDica] = useState(() => sortear(onde))
  useEffect(() => {
    const id = setInterval(() => setDica(sortear(onde)), TROCA_MS)
    return () => clearInterval(id)
  }, [onde])
  useEffect(() => {
    if (!dica || demoAtiva()) return
    nestaVisita.add(dica.id)
    const vistas = lerVistas()
    try { localStorage.setItem(CHAVE, JSON.stringify({ ...vistas, [dica.id]: (vistas[dica.id] ?? 0) + 1 })) } catch { /* privado: repete */ }
  }, [dica])
  // Na demo quem ensina e o roteiro.
  if (!dica || demoAtiva()) return null
  return (
    <p key={dica.id} className="dica-da-vez" data-tipo={dica.tipo} data-testid="dica-da-vez">
      <b>{ROTULO_DA_DICA[dica.tipo]}</b>
      <span>{dica.texto}</span>
    </p>
  )
}
