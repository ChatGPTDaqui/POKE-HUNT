// O item que o POKE segura, visto pelo motor. O que cada item faz e dado
// (data/itensSeguraveis.ts); aqui mora so a pergunta "ele esta valendo agora?"
// e as contas que mais de um ponto do combate precisa fazer igual.
import { nextFloat, type Rng } from '@/core/rng'
import { getAbility, isDamagingAbility, type Ability } from '@/data/abilities'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { itemSeguravel, PROLONGAMENTO, type EfeitoSeguravel } from '@/data/itensSeguraveis'
import { SPECIES, opcoesDeEvolucao, type PokeInstance } from '@/data/pokes'
import type { ClimaTipo, WorldEntity } from '../types'
import { campoAtivo } from './efeitosTemporarios'

/** O efeito do item deste POKE, se a especie dele aproveita. */
export function efeitoDoItemDoPoke(poke: PokeInstance): EfeitoSeguravel | null {
  const efeito = itemSeguravel(poke.itemSegurado)?.efeito
  if (!efeito) return null
  if (efeito.especies && !efeito.especies.includes(poke.speciesId)) return null
  if (efeito.soQuemEvolui) {
    const especie = SPECIES[poke.speciesId]
    if (!especie || opcoesDeEvolucao(especie).length === 0) return null
  }
  return efeito
}

/** O efeito valendo em combate: Embargo desliga o item enquanto dura. */
export function efeitoDoItem(entity: WorldEntity): EfeitoSeguravel | null {
  // Trick/Switcheroo/Bestow trocam o item SO nesta luta (combatSystem#itemNaLuta).
  const item = entity.itemDaLuta !== undefined ? entity.itemDaLuta : entity.poke.itemSegurado
  if (!item || (entity.embargoRestante ?? 0) > 0) return null
  // MAGIC ROOM (campo): nenhum item segurado funciona enquanto dura.
  if (campoAtivo('magic_room')) return null
  return efeitoDoItemDoPoke(item === entity.poke.itemSegurado ? entity.poke : { ...entity.poke, itemSegurado: item })
}

export function poderDoItem(efeito: EfeitoSeguravel | null, ability: Ability, fisico: boolean): number {
  if (!efeito) return 1
  const porTipo = efeito.poderPorTipo?.tipos.includes(ability.type) ? efeito.poderPorTipo.mult : 1
  return porTipo * ((fisico ? efeito.poderFisico : efeito.poderEspecial) ?? 1)
}

/** Dano final: Life Orb, Expert Belt e Metronome. */
export function danoDoItem(efeito: EfeitoSeguravel | null, entity: WorldEntity, ability: Ability, efetividade: number): number {
  if (!efeito) return 1
  let mult = efeito.dano ?? 1
  if (efeito.danoSuperEfetivo && efetividade > 1) mult *= efeito.danoSuperEfetivo
  // O uso atual ja foi contado no disparo, entao o primeiro vale zero.
  const repetido = efeito.repeticao && entity.repeticaoDoItem?.uid === entity.poke.uid
    ? (entity.repeticaoDoItem.usos[ability.id] ?? 0) - 1 : 0
  if (efeito.repeticao && repetido > 0) mult *= 1 + Math.min(efeito.repeticao.teto, efeito.repeticao.passo * repetido)
  return mult
}

/** Assault Vest e os Choice: o POKE so escolhe golpe de dano. */
export function itemVetaStatus(entity: WorldEntity): boolean {
  return Boolean(efeitoDoItem(entity)?.semGolpeDeStatus)
}

/**
 * Choice Band/Specs: so os golpes de dano da categoria do item. Sem nenhum, o
 * arsenal fica como esta — o POKE perde o bonus, mas nunca para de lutar.
 */
export function golpesQueOItemDeixa(entity: WorldEntity, ids: string[]): string[] {
  const categoria = efeitoDoItem(entity)?.soCategoria
  if (!categoria) return ids
  const permitidos = ids.filter((id) => {
    const a = getAbility(id)
    return a != null && isDamagingAbility(a) && resolveAbilityCategory(a, entity.poke) === categoria
  })
  return permitidos.length > 0 ? permitidos : ids
}

/**
 * Uma vez por uso de golpe que saiu (nao por alvo: area gera varios hits).
 * So sorteia com Quick Claw na mao, entao quem nao tem item segue com a mesma
 * sequencia de RNG de antes.
 */
export function registrarUsoDoItem(rng: Rng, entity: WorldEntity, ability: Ability, alvoId: string): void {
  const efeito = efeitoDoItem(entity)
  entity.usosDeGolpe = (entity.usosDeGolpe ?? 0) + 1
  entity.garraNesteUso = efeito?.chanceDeAgirPrimeiro
    ? nextFloat(rng) * 100 < efeito.chanceDeAgirPrimeiro
    : undefined
  if (!efeito?.repeticao) { entity.repeticaoDoItem = undefined; return }
  if (entity.repeticaoDoItem?.alvoId !== alvoId || entity.repeticaoDoItem.uid !== entity.poke.uid) {
    entity.repeticaoDoItem = { alvoId, uid: entity.poke.uid, usos: {} }
  }
  const { usos } = entity.repeticaoDoItem
  usos[ability.id] = (usos[ability.id] ?? 0) + 1
}

export function turnosDoClima(entity: WorldEntity, clima: ClimaTipo, turnos: number): number {
  return efeitoDoItem(entity)?.prolongaClima?.includes(clima) ? turnos * PROLONGAMENTO : turnos
}

export function duracaoDoEscudo(entity: WorldEntity, segundos: number): number {
  return efeitoDoItem(entity)?.prolongaEscudos ? segundos * PROLONGAMENTO : segundos
}
