// A LINHA DO TEMPO DE UM GOLPE. Desde 22/12/2026 ela sai da PARTITURA
// (engine/partitura.ts), e nao mais da duracao da arte de cada especie:
//
//   intencao -> entrega -> CONTATO (dano, numero) -> consequencia -> retomada
//
// A arte de ataque e que se ajusta a frase (render/encenacao.ts prende o
// RushFrame, o HitFrame e o ReturnFrame do PMD nos tempos dela). Antes o golpe
// tipico batia em 0,4 s e o corpo voltava em 0,55 s, com o VFX ainda batendo.
//
// Puro e sem `render/`: roda no servidor (simulateWorldSeconds) igual ao
// cliente. Os impactos vem de data/generated/impactosDosGolpes.generated.ts.
import { isDamagingAbility, type Ability } from '@/data/abilities'
import { DURACAO_DOS_FEIXES, IMPACTOS_DOS_GOLPES } from '@/data/generated/impactosDosGolpes.generated'
import { golpeDeContato } from '@/data/poseDoGolpe'
import { corpoLivre, escreverPartitura, PAUSA_POR_PESO, type Arquetipo, type Partitura } from './partitura'

export interface TempoDoGolpe {
  /** Segundos desde o disparo ate o VFX nascer. */
  apice: number
  /** Segundos desde o disparo ate o primeiro impacto (dano). */
  impacto: number
  /** Quanto o corpo fica no golpe: nada o interrompe, e ele nao anda. */
  pose: number
  /** Desde o disparo, quando o POKE pode voltar a andar (golpe de dano). */
  soltura: number
  partitura: Partitura
}

/**
 * Dois acertos seguidos de um golpe de 2 a 5: as coreografias repetem o contato
 * a cada ~85-100 ms (render/vfx/coreografias/lutaCorpo.ts, perfurar.ts...).
 */
const INTERVALO_ENTRE_ACERTOS_MS = 100

type Golpe = Pick<Ability, 'id' | 'category' | 'target' | 'power' | 'maxHits'>

export function arquetipoDoGolpe(ability: Golpe): Arquetipo {
  if (ability.target === 'aoe' || !isDamagingAbility(ability as Ability)) return 'canal'
  if (golpeDeContato(ability)) return (ability.maxHits ?? 1) > 1 ? 'rajada' : 'contato'
  return DURACAO_DOS_FEIXES[ability.id] ? 'feixe' : 'projetil'
}

/** Os impactos que a cena mostra: um por acerto no golpe multiplo, os da coreografia no resto. */
function impactosDaCena(id: string, acertos: number): readonly number[] {
  const lista = IMPACTOS_DOS_GOLPES[id] ?? [0]
  if (acertos <= 1) return lista
  const vao = lista.length > 1 ? (lista[lista.length - 1] - lista[0]) / (lista.length - 1) : INTERVALO_ENTRE_ACERTOS_MS
  return Array.from({ length: acertos }, (_, k) => lista[0] + k * vao)
}

export function tempoDoGolpe(ability: Golpe, duelo: boolean, acertos = 1): TempoDoGolpe {
  const modo = duelo ? 'duelo' : 'campo'
  const partitura = escreverPartitura(modo, arquetipoDoGolpe(ability), {
    impactos: impactosDaCena(ability.id, acertos), duracao: DURACAO_DOS_FEIXES[ability.id] ?? 0,
  })
  // A pausa de contato so se sabe na resolucao e so existe na tela; a reserva
  // fixa deixa a trava igual no servidor e no cliente.
  const reserva = PAUSA_POR_PESO[modo].forte
  const pose = (corpoLivre(partitura) + reserva) / 1000
  return {
    apice: partitura.soltura / 1000,
    impacto: partitura.contato / 1000,
    pose,
    // No duelo o par espera a frase inteira antes de voltar a se mexer.
    soltura: duelo ? Math.max(pose, (partitura.fim + reserva) / 1000) : pose,
    partitura,
  }
}
