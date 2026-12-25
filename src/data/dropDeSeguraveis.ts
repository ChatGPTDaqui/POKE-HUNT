// De onde cai cada item seguravel, e com que chance.
//
// A chance de um DEGRAU e por abate, em media no bioma inteiro. Item exclusivo
// de sub-bioma so pode cair quando a sala certa aparece, entao dentro dela a
// chance sobe na mesma medida em que a sala e rara — o tempo total pra achar
// continua o do degrau. `CHANCE_DE_SALA_ESPECIAL` entra na conta: quando ela
// cair, depois do beta, a chance dentro da sala sobe sozinha.
import { createRng, nextFloat } from '@/core/rng'
import { BIOMAS, BIOMA_POR_CHAVE, CHANCE_DE_SALA_ESPECIAL, SUB_BIOMA_POR_CHAVE, type BiomaDef } from './biomas'
import { ITENS_SEGURAVEIS, type DegrauDoSeguravel, type ItemSeguravel } from './itensSeguraveis'

export const CHANCE_POR_DEGRAU: Record<DegrauDoSeguravel, number> = {
  comum: 1 / 3_000,
  incomum: 1 / 8_000,
  raro: 1 / 25_000,
  epico: 1 / 80_000,
}

/** Guardian e Lord soltam mais. */
export const MULTIPLICADOR_DO_PROTETOR = 5

/** Fracao das salas do bioma que sao este sub-bioma. */
function exposicao(bioma: BiomaDef, chave: string): number {
  const soma = (l: readonly { peso: number }[]) => l.reduce((t, s) => t + s.peso, 0)
  const especiais = bioma.especiais ?? []
  const fatiaEspecial = especiais.length ? CHANCE_DE_SALA_ESPECIAL : 0
  const comum = bioma.subBiomas.find((s) => s.chave === chave)
  if (comum) return (1 - fatiaEspecial) * comum.peso / soma(bioma.subBiomas)
  const especial = especiais.find((s) => s.chave === chave)
  return especial ? fatiaEspecial * especial.peso / soma(especiais) : 0
}

const chavesDo = (b: BiomaDef) => [...b.subBiomas, ...(b.especiais ?? [])].map((s) => s.chave)

/** Salas do bioma em que o item cai (vazio = nao cai neste bioma). */
function salasDoItem(item: ItemSeguravel, bioma: BiomaDef): string[] {
  if (item.onde.biomas?.includes(bioma.chave)) return chavesDo(bioma)
  return chavesDo(bioma).filter((c) => item.onde.subBiomas?.includes(c))
}

export interface DropDeSeguravel { itemId: string; chance: number }

/** Tabela pronta por sala. Um sorteio so percorre a lista acumulando chance. */
export const SEGURAVEIS_POR_SALA: Record<string, DropDeSeguravel[]> = (() => {
  const tabela: Record<string, DropDeSeguravel[]> = {}
  for (const bioma of BIOMAS) {
    const daqui = Object.values(ITENS_SEGURAVEIS)
      .map((item) => ({ item, salas: salasDoItem(item, bioma) }))
      .filter((x) => x.salas.length > 0)
    for (const { item, salas } of daqui) {
      const concorrentes = daqui.filter((x) => x.item.degrau === item.degrau).length
      const exposta = salas.reduce((t, s) => t + exposicao(bioma, s), 0)
      const chance = CHANCE_POR_DEGRAU[item.degrau] / concorrentes / exposta
      for (const sala of salas) (tabela[sala] ??= []).push({ itemId: item.id, chance })
    }
  }
  return tabela
})()

/**
 * Sorteia o seguravel de um abate. Sequencia PROPRIA, derivada do estado do RNG
 * do mundo (como `sortearTm`): nao desloca captura, IV, shiny nem combate.
 */
export function sortearSeguravel(sala: string | null | undefined, protetor: boolean, estadoRng: number, multiplicador = 1): string | null {
  const drops = sala ? SEGURAVEIS_POR_SALA[sala] : undefined
  if (!drops) return null
  let resto = nextFloat(createRng(estadoRng ^ 0x5e6a7a11))
  for (const { itemId, chance } of drops) {
    resto -= chance * multiplicador * (protetor ? MULTIPLICADOR_DO_PROTETOR : 1)
    if (resto < 0) return itemId
  }
  return null
}

/** Nomes dos lugares, pra ficha do item e Wiki. */
export function lugaresDoSeguravel(item: ItemSeguravel): string[] {
  return [
    ...(item.onde.biomas ?? []).map((b) => BIOMA_POR_CHAVE[b].nome),
    ...(item.onde.subBiomas ?? []).map((s) => SUB_BIOMA_POR_CHAVE[s].sub.nome),
  ]
}
