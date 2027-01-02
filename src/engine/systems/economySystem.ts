// Port de js/systems/EconomySystem.js.
import type { Rng } from '@/core/rng'
import { foraDoVenderTudo, getItem } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { stoneItemId } from '@/data/stones'
import { sortearTm } from '@/data/maquinas'
import { sortearSeguravel } from '@/data/dropDeSeguraveis'
import { SEGURAVEL_DO_PROFUNDO } from '@/data/pesadeloProfundo'
import { sortearEstrela } from '@/data/eventoDeNatal'
import { sortearMenta } from '@/data/mentaDaNatureza'
import { rollChance } from '@/core/random'
import { nextFloat } from '@/core/rng'
import { dropsComTrait, type TraitsDaEquipe, PICKUP_CHANCE, HONEY_GATHER_CHANCE, HONEY_GATHER_ITEM, PICKPOCKET_CHANCE } from '@/data/traitsDeHunt'
import { createFormulaEngine } from '@/core/formulaEngine'
import { FORMULAS } from '@/data/generated/formulas.generated'
import { RARITIES, type RarityKey } from '@/data/rarity'
import type { GameStateStore } from '@/stores/gameStateStore'
import type { MapDef } from '@/data/maps'
import type { ElementType, MapItemDrop } from '@/data/generated/types'
import { CHANCE_DA_PEDRA_TEMATICA } from '@/data/biomas'
import type { EnemyEntity } from '../types'

const formulaEngine = createFormulaEngine(FORMULAS)
const POKEMON_SELL_DIVISOR = formulaEngine.eval('POKEMON_SELL_DIVISOR')
const KILL_MONEY_DIVISOR = formulaEngine.eval('KILL_MONEY_DIVISOR')
// 0.05 = pedido explicito do usuario (revertido de 0.2): todo kill tem 5% de
// chance fixa de dropar uma Stone de um dos tipos da vitima, independente da
// tabela itemDrops da propria hunt.
//
// PH-246: o tipo da Stone era so o PRIMARIO. Como NENHUMA especie do catalogo
// tem FLYING como primario (FLYING so existe como type2), a Pedra FLYING nao
// caia de lugar nenhum — e a tela de Especialidades anunciava os 10 niveis de
// FLYING com preco que nunca podia ser pago. Agora especie de dois tipos solta
// a Stone de um dos dois, meio a meio. A chance TOTAL de sair alguma Stone nao
// muda: continua sendo este mesmo 5%, so o sorteio de QUAL mudou.
const STONE_DROP_CHANCE = formulaEngine.evalOrDefault('STONE_DROP_CHANCE', 0.05)
const KILL_GOLD_MULTIPLIER = formulaEngine.evalOrDefault('KILL_GOLD_MULTIPLIER', 5)
const GOLD_GLOBAL_MULTIPLIER = formulaEngine.evalOrDefault('GOLD_GLOBAL_MULTIPLIER', 1)

// Base do preco de venda de POKE. Editavel pela planilha como todo knob de
// economia (`evalOrDefault`), com o valor pedido como fallback.
const MIN_POKEMON_SELL_VALUE = formulaEngine.evalOrDefault('MIN_POKEMON_SELL_VALUE', 1000)

/**
 * Valor bruto de um POKE pela formula da planilha, SEM o piso de venda.
 *
 * Existe separado de `pokemonSellValue` porque o ouro por kill deriva do mesmo
 * numero (`MONEY_FOR_KILL = sellValue / killDivisor`). Aplicar o piso de 1000
 * aqui dentro nao subiria so o preco de venda: com o divisor atual (15) e os
 * multiplicadores de kill, o ouro por abate saltaria de ~5 para ~330 na hunt
 * inicial — 60x, sem ninguem ter pedido inflacao de farm. Piso e regra de
 * VENDA; deixar os dois na mesma funcao juntaria duas decisoes de
 * balanceamento que precisam poder andar separadas.
 */
function pokemonBaseValue(level: number, baseExp: number, rarityKey?: RarityKey): number {
  const base = formulaEngine.eval('POKEMON_SELL_VALUE', { level, baseExp, sellDivisor: POKEMON_SELL_DIVISOR })
  const multiplier = (rarityKey && RARITIES[rarityKey] || RARITIES.comum).sellMultiplier
  return Math.max(1, Math.floor(base * multiplier))
}

/**
 * Preco de venda: BASE + modificadores, nao `max(BASE, modificadores)`.
 *
 * A diferenca e o pedido explicito desta leva. Com `max`, os 1000 de piso
 * ENGOLIAM todo o resto ate a formula passar de 1000 sozinha — na pratica um
 * POKE comum de nivel 40 valia o mesmo que um de nivel 1, e nivel/raridade so
 * comecavam a valer bem depois. Somando, cada modificador continua rendendo
 * desde o primeiro nivel e o piso vira o que ele diz ser: o valor de um POKE
 * sem nenhum diferencial.
 */
export function pokemonSellValue(level: number, baseExp: number, rarityKey?: RarityKey): number {
  return MIN_POKEMON_SELL_VALUE + pokemonBaseValue(level, baseExp, rarityKey)
}

export interface KillLoot {
  gold: number
  droppedItems: string[]
}

// Drops de item vem do lugar, nao da especie — a planilha nao tem "item
// segurado" por especie, entao todo abate rola contra a tabela de drop do
// lugar onde ele aconteceu.
//
// `drops` e o da SALA quando a hunt tem salas (cada sub-bioma tem perfil
// proprio, ver data/biomas.ts#LOOT) e cai no `mapDef.itemDrops` quando nao
// tem. Parametro explicito, e nao leitura de `world`: esta funcao nao conhece
// WorldState e nao deveria passar a conhecer so pra achar a sala.
export function awardKillLoot(
  rng: Rng,
  gameState: GameStateStore,
  enemy: EnemyEntity,
  mapDef: MapDef,
  drops: MapItemDrop[] = mapDef.itemDrops,
  // Onda 2: a sala especial solta, alem da Pedra comum, um sorteio EXTRA da
  // Pedra do tipo dela. `null` (fora de sala especial) nao gasta numero da
  // sequencia, entao o resto do jogo segue com o mesmo RNG de antes.
  pedraTematica: ElementType | null = null,
  // Sob autoridade o cliente NAO credita drop nenhum (incidentes de 12/12/2026):
  // sem a semente da sessao o sorteio dele e predicao, e um TM/Pedra "dropado"
  // so na tela sumia da Mochila no flush seguinte. Os sorteios continuam
  // acontecendo (a sequencia do RNG fica igual); so o credito e o anuncio
  // saem. O item real chega pelo estado do servidor e e anunciado por
  // `anunciarItensConfirmados` (data/remote/autoridade.ts).
  soPredicao = false,
  // Seguraveis: a sala decide o que pode cair (`null` = nao cai nada, caso do
  // bau offline) e o Amulet Coin de quem lutou multiplica o ouro.
  // `evento`: falso no bau offline, que nao sorteia a Estrela nem a Menta.
  seguraveis: { sala?: string | null; ouro?: number; evento?: boolean; traits?: TraitsDaEquipe; profundo?: boolean; itens?: number } = {},
): KillLoot {
  const species = SPECIES[enemy.poke.speciesId]
  // Valor BRUTO de proposito (ver pokemonBaseValue): o piso de venda nao vale
  // aqui, senao o ouro por kill subiria junto por efeito colateral.
  const sellValue = pokemonBaseValue(enemy.poke.level, species.baseExp, enemy.poke.rarity)
  const baseGold = Math.max(1, Math.floor(formulaEngine.eval('MONEY_FOR_KILL', { sellValue, killDivisor: KILL_MONEY_DIVISOR })))
  const gold = Math.max(1, Math.round(baseGold * KILL_GOLD_MULTIPLIER * GOLD_GLOBAL_MULTIPLIER * (seguraveis.ouro ?? 1)))
  gameState.addGold(gold)

  const droppedItems: string[] = []
  const creditar = (itemId: string) => {
    if (soPredicao) return
    gameState.addItem(itemId, 1)
    droppedItems.push(itemId)
  }
  const traits = seguraveis.traits ?? []
  const tabela = dropsComTrait(drops, traits)
  for (const drop of tabela) {
    if (rollChance(rng, drop.chance * (seguraveis.itens ?? 1))) creditar(drop.itemId)
  }
  // Habilidades de hunt (data/traitsDeHunt.ts). Sorteio SO com a habilidade,
  // pra quem nao a tem a sequencia do RNG ficar identica a de antes. O
  // primeiro item ja caido e lido ANTES do credito do Pickup.
  if (traits.includes('pickup') && tabela.length > 0 && rollChance(rng, PICKUP_CHANCE)) {
    creditar(tabela[Math.floor(nextFloat(rng) * tabela.length)].itemId)
  }
  if (traits.includes('honey_gather') && rollChance(rng, HONEY_GATHER_CHANCE)) creditar(HONEY_GATHER_ITEM)
  if (traits.includes('pickpocket') && rollChance(rng, PICKPOCKET_CHANCE)) {
    const roubado = droppedItems[0] ?? tabela[0]?.itemId
    if (roubado) creditar(roubado)
  }

  if (rollChance(rng, STONE_DROP_CHANCE * (seguraveis.itens ?? 1))) {
    // O segundo sorteio so acontece quando a especie TEM segundo tipo. Sortear
    // sempre e descartar em mono-tipo manteria a sequencia do RNG mais
    // uniforme, mas gastaria um numero por abate no jogo inteiro pra nada —
    // cliente e servidor rodam este mesmo bundle, entao os dois consomem a
    // sequencia identica de qualquer jeito.
    const tipoDaStone = species.type2 && rollChance(rng, 0.5) ? species.type2 : species.type
    creditar(stoneItemId(tipoDaStone))
  }

  if (pedraTematica && rollChance(rng, CHANCE_DA_PEDRA_TEMATICA)) {
    creditar(stoneItemId(pedraTematica))
  }

  const tm = sortearTm(enemy.poke.speciesId, rng.state)
  if (tm) creditar(tm.id)

  const seguravel = sortearSeguravel(seguraveis.sala, Boolean(enemy.isProtetor), rng.state, seguraveis.profundo ? SEGURAVEL_DO_PROFUNDO : 1)
  if (seguravel) creditar(seguravel)

  const estrela = seguraveis.evento ? sortearEstrela(Boolean(enemy.isProtetor), rng.state) : null
  if (estrela) creditar(estrela)
  const menta = seguraveis.evento ? sortearMenta(Boolean(enemy.isProtetor), rng.state) : null
  if (menta) creditar(menta)
  return { gold, droppedItems }
}

export type EconomyResult = { success: true } | { success: false; reason: string }

export function buyItem(gameState: GameStateStore, itemId: string, qty = 1): EconomyResult {
  const item = getItem(itemId)
  if (!item || !('buyPrice' in item)) return { success: false, reason: 'unknown_item' }
  if (!gameState.spendGold(item.buyPrice * qty)) return { success: false, reason: 'insufficient_gold' }
  gameState.addItem(itemId, qty)
  return { success: true }
}

export function sellItem(gameState: GameStateStore, itemId: string, qty = 1): EconomyResult {
  const item = getItem(itemId)
  if (!item) return { success: false, reason: 'unknown_item' }
  if (gameState.isItemLocked(itemId)) return { success: false, reason: 'locked' }
  if (!gameState.removeItem(itemId, qty)) return { success: false, reason: 'insufficient_quantity' }
  gameState.addGold(item.sellPrice * qty)
  return { success: true }
}

// Vende todo item empilhavel possuido agora (todas as quantidades) de uma
// vez — itemIds trancados (ver gameStateStore#lockedItems) sao pulados.
export function sellAllItems(gameState: GameStateStore): { gold: number; itemCount: number } {
  const ownedItemIds = Object.keys(gameState.items)
    .filter((id) => gameState.items[id] > 0 && getItem(id) && !gameState.isItemLocked(id)
      && !foraDoVenderTudo(id))
  let totalGold = 0
  let itemCount = 0
  for (const itemId of ownedItemIds) {
    const item = getItem(itemId)
    if (!item) continue
    const qty = gameState.items[itemId]
    gameState.removeItem(itemId, qty)
    totalGold += item.sellPrice * qty
    itemCount += qty
  }
  gameState.addGold(totalGold)
  return { gold: totalGold, itemCount }
}

// Vende um POKE extra capturado que esta na mochila, por ouro.
export function sellBagPoke(gameState: GameStateStore, pokeUid: string): { success: true; value: number } | { success: false; reason: string } {
  const poke = gameState.bagPokes.find((p) => p.uid === pokeUid)
  if (!poke) return { success: false, reason: 'not_found' }
  if (poke.locked) return { success: false, reason: 'locked' }
  gameState.removeBagPoke(pokeUid)
  const species = SPECIES[poke.speciesId]
  const value = pokemonSellValue(poke.level, species.baseExp, poke.rarity)
  gameState.addGold(value)
  return { success: true, value }
}

// Vende todo POKE da mochila cujo uid esteja em `pokeUids` — trancados e
// shiny sao sempre pulados, mesmo se o uid foi passado (defesa em
// profundidade de verdade: a UI ja exclui os dois da selecao em lote, mas
// uma request forjada direto pra `venderPokes` bypassa a UI — PH-24).
export function sellAllBagPokes(gameState: GameStateStore, pokeUids: string[]): { gold: number; pokeCount: number } {
  const uidSet = new Set(pokeUids)
  const toSell = gameState.bagPokes.filter((p) => uidSet.has(p.uid) && !p.locked && !p.isShiny)
  let totalGold = 0
  for (const poke of toSell) {
    const species = SPECIES[poke.speciesId]
    totalGold += pokemonSellValue(poke.level, species.baseExp, poke.rarity)
  }
  gameState.removeBagPokes(toSell.map((p) => p.uid))
  gameState.addGold(totalGold)
  return { gold: totalGold, pokeCount: toSell.length }
}

// `mapDef.unlockCost` (ver data/generated/types.ts) e `number | null` — todo
// mapa real de hoje tem `null` (a antiga "Camara dos Lendarios" paga em
// ouro foi removida, ver nightmareMaps.js/CLAUDE.md "Removed: LEGENDARY_BAND";
// legendarios sao BOSS-hunt-only agora). Interpretado como custo em ouro
// quando presente — codigo efetivamente inerte hoje (nenhum mapa real usa),
// mas mantido pro dia que um mapa pago volte a existir.
export function unlockMap(gameState: GameStateStore, mapDef: MapDef): EconomyResult {
  if (gameState.isMapUnlocked(mapDef.id)) return { success: true }
  if (!mapDef.unlockCost) {
    gameState.unlockMap(mapDef.id)
    return { success: true }
  }
  if (!gameState.spendGold(mapDef.unlockCost)) {
    return { success: false, reason: 'insufficient_gold' }
  }
  gameState.unlockMap(mapDef.id)
  return { success: true }
}
