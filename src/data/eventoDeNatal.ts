// EVENTO DE NATAL 2026: todo POKE derrotado pode soltar a Estrela de Natal, que
// sorteia de novo os 6 IVs de um POKE. O jogador ve o resultado e escolhe entre
// os IVs novos e os antigos (decisoes do dono em 20/12/2026, chance inclusive).
//
// O item continua valendo depois do fim; so o drop e o banner param na data.
import { createRng, nextFloat } from '@/core/rng'

export interface ItemDeEvento {
  id: string
  name: string
  kind: 'evento'
  description: string
  sellPrice: number
}

export const PRECO_VENDA_EVENTO = 2_000
export const ESTRELA_DE_NATAL = 'estrela_de_natal'

export const ITENS_DE_EVENTO: Record<string, ItemDeEvento> = {
  [ESTRELA_DE_NATAL]: {
    id: ESTRELA_DE_NATAL,
    name: 'Estrela de Natal',
    kind: 'evento',
    description: 'Sorteia de novo os 6 IVs de um POKE. Você vê o resultado e escolhe com quais ficar.',
    sellPrice: PRECO_VENDA_EVENTO,
  },
}

/** Por POKE derrotado, em qualquer caçada. O bau offline nao sorteia. */
export const CHANCE_DA_ESTRELA = 1 / 9_500
/** Guardian e Lord, o mesmo multiplicador dos seguraveis. */
export const MULTIPLICADOR_DO_PROTETOR_NO_NATAL = 5

/** Fim de 31/12/2026 no horario de Brasilia. */
export const FIM_DO_NATAL_MS = Date.parse('2027-01-01T00:00:00-03:00')

export function natalAtivo(agoraMs: number = Date.now()): boolean {
  return agoraMs < FIM_DO_NATAL_MS
}

/**
 * Sorteia a Estrela de um abate. Sequencia PROPRIA derivada do estado do RNG do
 * mundo (como `sortearSeguravel`): nao desloca captura, IV, shiny nem combate.
 */
export function sortearEstrela(protetor: boolean, estadoRng: number, agoraMs?: number): string | null {
  if (!natalAtivo(agoraMs)) return null
  const chance = CHANCE_DA_ESTRELA * (protetor ? MULTIPLICADOR_DO_PROTETOR_NO_NATAL : 1)
  return nextFloat(createRng(estadoRng ^ 0x2512e57a)) < chance ? ESTRELA_DE_NATAL : null
}
