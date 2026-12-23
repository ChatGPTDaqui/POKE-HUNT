// MENTA DA NATUREZA (23/12/2026, pedido do dono): item raro que a Melissa, a
// herbalista do Hospital, troca por um sorteio novo da Natureza de um POKE.
// Custa a Menta E ouro: e o gasto de ouro que se repete no jogo.
//
// O sorteio e do servidor (`trocar_natureza`); os numeros daqui sao os que a
// tela mostra, e `mentaDaNatureza.test.ts` tranca os dois lados.
import { createRng, nextFloat } from '@/core/rng'
import { PRECO_VENDA_EVENTO, type ItemDeEvento } from './eventoDeNatal'

export const MENTA_DA_NATUREZA = 'menta_da_natureza'

/** `kind: 'evento'` no banco: item raro que nao vai no "vender tudo". */
export const ITENS_DA_HERBALISTA: Record<string, ItemDeEvento> = {
  [MENTA_DA_NATUREZA]: {
    id: MENTA_DA_NATUREZA,
    name: 'Menta da Natureza',
    kind: 'evento',
    description: 'Leve à herbalista Melissa, no Hospital, para sortear outra Natureza para um POKE.',
    sellPrice: PRECO_VENDA_EVENTO,
  },
}

/** Por POKE derrotado, em qualquer caçada: o degrau "raro" dos seguraveis. O bau offline nao sorteia. */
export const CHANCE_DA_MENTA = 1 / 25_000
/** Guardian e Lord, o mesmo multiplicador dos seguraveis. */
export const MULTIPLICADOR_DO_PROTETOR_NA_MENTA = 5

export const OURO_POR_NIVEL_NA_TROCA = 20_000
export const OURO_MINIMO_NA_TROCA = 1_000_000

/** Ouro cobrado pela troca: cresce com o nivel do POKE, com piso. */
export function custoDaTrocaDeNatureza(nivel: number): number {
  return Math.max(OURO_MINIMO_NA_TROCA, OURO_POR_NIVEL_NA_TROCA * nivel)
}

/** Sequencia PROPRIA derivada do RNG do mundo, como `sortearEstrela`. */
export function sortearMenta(protetor: boolean, estadoRng: number): string | null {
  const chance = CHANCE_DA_MENTA * (protetor ? MULTIPLICADOR_DO_PROTETOR_NA_MENTA : 1)
  return nextFloat(createRng(estadoRng ^ 0x3e27a11d)) < chance ? MENTA_DA_NATUREZA : null
}
