// Selo do elemento: disco na cor do tipo com um símbolo próprio (desenhado
// aqui, não copiado de jogo nenhum) e um anel de 20 marcas em volta. A metade
// direita é a trilha de dano, a esquerda a de defesa, as duas subindo a partir
// do topo. A patente acende o brilho; o Grão-Mestre ganha o anel dourado.
import type { CSSProperties } from 'react'
import { ESPECIALIDADE_NIVEL_MAX } from '@/data/especialidades'
import type { ElementType } from '@/data/generated/types'
import { colorForType } from '@/data/typeColors'
import { patenteDe } from './maestria'
import './especialidades.css'

/** Símbolo em viewBox 24x24. `traco`: desenhado com linha em vez de preenchimento. */
const SIMBOLOS: Record<ElementType, { d: string; traco?: boolean }> = {
  NORMAL: { d: 'M12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14zm0 3.2a3.8 3.8 0 1 1 0 7.6a3.8 3.8 0 1 1 0-7.6z' },
  FIRE: { d: 'M12 2c1 3.5 5.2 5.6 5.2 10.6a5.2 5.2 0 0 1-10.4 0c0-2.6 1.2-4.2 2.6-5.2 0 2 .8 3.1 1.8 3.6C11 8 11 5 12 2z' },
  WATER: { d: 'M12 3c3 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 3-6.5 6-11z' },
  ELECTRIC: { d: 'M13.5 2L5 14h6l-1.5 8L18 10h-6l1.5-8z' },
  GRASS: { d: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zm2.2-1.6L14 11.6l-.9-.9-6.8 6.8z' },
  ICE: { d: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M12 6.5l-2-2m2 2l2-2M12 17.5l-2 2m2-2l2 2', traco: true },
  FIGHTING: { d: 'M12 2l2.2 6.3L21 7l-4.3 5 4.3 5-6.8-1.3L12 22l-2.2-6.3L3 17l4.3-5L3 7l6.8 1.3z' },
  POISON: { d: 'M14 14a5 5 0 1 1-10 0a5 5 0 1 1 10 0zM20.5 8a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 1 1 6.4 0zM20 17.5a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 1 1 4.4 0z' },
  GROUND: { d: 'M2 19l6.2-9.5 4 5.2 3-4.2L22 19zM2 20.5h20V22H2z' },
  FLYING: { d: 'M3 15c4-8 11-11 18-11-2 3-4 4.5-7 5.5 2 0 4 0 5-1-2 4-6 6-10 6.2 1 .8 3 1 4 .9-3 3-7.2 3.2-10-.6z' },
  PSYCHIC: { d: 'M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7zm10-3.6a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2z' },
  BUG: { d: 'M17.5 14.5c0 4-2.5 6.8-5.5 6.8s-5.5-2.8-5.5-6.8 2.5-6 5.5-6 5.5 2 5.5 6zM14.8 5.6a2.8 2.8 0 1 1-5.6 0a2.8 2.8 0 1 1 5.6 0z' },
  ROCK: { d: 'M7.5 3.5h8l5 6.5-3 10.5H7l-4-7.5z' },
  GHOST: { d: 'M5 21V11a7 7 0 0 1 14 0v10l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2zm5.3-10a1.4 1.4 0 1 0-2.8 0a1.4 1.4 0 1 0 2.8 0zm6.2 0a1.4 1.4 0 1 0-2.8 0a1.4 1.4 0 1 0 2.8 0z' },
  DRAGON: { d: 'M4 21C8 15 9 9 8 3c4 3 6 7 6 11 1-2 1.2-4 .2-6.2C18.5 11 20.5 15 20 21z' },
  DARK: { d: 'M15 3a9 9 0 1 0 6 15.2A8 8 0 0 1 15 3z' },
  STEEL: { d: 'M12 2l8.7 5v10L12 22l-8.7-5V7zm0 6a4 4 0 1 0 0 8a4 4 0 1 0 0-8z' },
  FAIRY: { d: 'M12 2c.8 5 2.2 7.2 10 10-7.8 2.8-9.2 5-10 10-.8-5-2.2-7.2-10-10 7.8-2.8 9.2-5 10-10z' },
}

/** Arco de anel entre dois ângulos (graus, 0 = topo, sentido horário). */
function arco(raio: number, de: number, ate: number): string {
  const p = (a: number) => {
    const r = ((a - 90) * Math.PI) / 180
    return `${(50 + raio * Math.cos(r)).toFixed(2)} ${(50 + raio * Math.sin(r)).toFixed(2)}`
  }
  return `M${p(de)}A${raio} ${raio} 0 0 1 ${p(ate)}`
}

const PASSO = 180 / ESPECIALIDADE_NIVEL_MAX
const FOLGA = 2.4

export function SimboloDoElemento({ tipo, className }: { tipo: ElementType; className?: string }) {
  const s = SIMBOLOS[tipo]
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={s.d} fillRule="evenodd"
        fill={s.traco ? 'none' : 'currentColor'} stroke={s.traco ? 'currentColor' : 'none'}
        strokeWidth={s.traco ? 2.2 : 0} strokeLinecap="round" />
    </svg>
  )
}

interface Props {
  tipo: ElementType
  dano: number
  defesa: number
  /** Em em. */
  tamanho?: number
}

export function SeloDoElemento({ tipo, dano, defesa, tamanho = 3 }: Props) {
  const patente = patenteDe(dano + defesa)
  const estilo = { '--elemento': colorForType(tipo), width: `${tamanho}em`, height: `${tamanho}em` } as CSSProperties
  const marcas = Array.from({ length: ESPECIALIDADE_NIVEL_MAX }, (_, i) => i)
  return (
    <span className="esp-selo" data-patente={patente.id} style={estilo} aria-hidden>
      <svg viewBox="0 0 100 100" className="esp-selo-anel">
        {marcas.map((i) => (
          <path key={`d${i}`} d={arco(45, i * PASSO + FOLGA / 2, (i + 1) * PASSO - FOLGA / 2)}
            data-aceso={i < dano || undefined} />
        ))}
        {marcas.map((i) => (
          <path key={`f${i}`} d={arco(45, 360 - (i + 1) * PASSO + FOLGA / 2, 360 - i * PASSO - FOLGA / 2)}
            data-aceso={i < defesa || undefined} />
        ))}
      </svg>
      <span className="esp-selo-disco">
        <SimboloDoElemento tipo={tipo} className="esp-selo-simbolo" />
      </span>
    </span>
  )
}
