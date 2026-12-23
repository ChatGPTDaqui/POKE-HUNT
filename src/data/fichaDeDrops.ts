// Chance e lugar de cada item, para a Wiki. Nenhum numero e digitado: sai das
// mesmas tabelas que o motor sorteia (LOOT do sub-bioma e SEGURAVEIS_POR_SALA).
// Pedra comum e TM dependem da ESPECIE, nao do lugar: ficam fora daqui.
import { BIOMAS, CHANCE_DA_PEDRA_TEMATICA, LOOT, type SalaEspecialDef, type SubBiomaDef } from './biomas'
import { SEGURAVEIS_POR_SALA } from './dropDeSeguraveis'
import { stoneItemId } from './stones'

export interface DropDoLugar { itemId: string; chance: number }
/** `bioma` nulo = cai igual no bioma inteiro, e `lugar` ja e o nome dele. */
export interface LugarDoItem { chave: string; lugar: string; bioma: string | null; chance: number }

/** Tudo que o lugar solta por vitoria, do mais comum pro mais raro. */
export function dropsDoLugar(sub: SubBiomaDef | SalaEspecialDef): DropDoLugar[] {
  const pedra = 'pedra' in sub && sub.pedra
    ? [{ itemId: stoneItemId(sub.pedra), chance: CHANCE_DA_PEDRA_TEMATICA }]
    : []
  return [
    ...LOOT[sub.loot].map(({ itemId, chance }) => ({ itemId, chance })),
    ...pedra,
    ...(SEGURAVEIS_POR_SALA[sub.chave] ?? []),
  ].sort((a, b) => b.chance - a.chance)
}

const LUGARES_POR_ITEM = (() => {
  const mapa = new Map<string, LugarDoItem[]>()
  for (const b of BIOMAS) {
    const subs = [...b.subBiomas, ...(b.especiais ?? [])]
    const daqui = new Map<string, LugarDoItem[]>()
    for (const sub of subs) {
      for (const { itemId, chance } of dropsDoLugar(sub)) {
        daqui.set(itemId, [...(daqui.get(itemId) ?? []), { chave: sub.chave, lugar: sub.nome, bioma: b.nome, chance }])
      }
    }
    for (const [itemId, lista] of daqui) {
      const biomaInteiro = subs.every((s) => lista.some((l) => l.chave === s.chave)) && lista.every((l) => l.chance === lista[0].chance)
      mapa.set(itemId, [
        ...(mapa.get(itemId) ?? []),
        ...(biomaInteiro ? [{ chave: b.chave, lugar: b.nome, bioma: null, chance: lista[0].chance }] : lista),
      ])
    }
  }
  for (const lista of mapa.values()) lista.sort((a, b) => b.chance - a.chance)
  return mapa
})()

/** Onde o item cai, do lugar com mais chance pro com menos. */
export const lugaresDoItem = (itemId: string): LugarDoItem[] => LUGARES_POR_ITEM.get(itemId) ?? []

const num = (x: number, casas: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: casas })

/** "15%"; abaixo de 1%, tambem "1 em N", que e como se le chance pequena. */
export function textoDaChance(chance: number): string {
  if (chance >= 0.01) return `${num(chance * 100, 1)}%`
  return `${(chance * 100).toLocaleString('pt-BR', { maximumSignificantDigits: 2 })}% (1 em ${num(Math.round(1 / chance), 0)})`
}
