// Efeitos com PRAZO que golpes deixam numa entidade ou no campo inteiro.
//
// Por que um modulo so: a leva de 12/2026 (habilidades e golpes que estavam
// sem efeito) trouxe ~20 efeitos de "dura N turnos". Cada um como campo proprio
// em WorldEntity seria mais 20 linhas em types.ts, 20 decaimentos em
// statusSystem e 20 limpezas em limparEstadoVolatil — e esquecer qualquer uma
// das tres vira efeito eterno. Aqui os tres pontos sao um so.
//
// O CAMPO (Gravity, Wonder Room, terrenos...) vive em `world.campo`. Quem le e
// o calculo de dano, que nao recebe `world`; por isso `definirCampoAtual`
// guarda a referencia do mundo que esta sendo simulado. O motor e
// single-thread e cada tick de combate chama `definirCampoAtual` antes de
// resolver qualquer golpe — cliente e resim da autoridade fazem a mesma coisa.
import type { StatBlock } from '@/data/pokes'
import type { ElementType } from '@/data/generated/types'
import type { WorldEntity, WorldState } from '../types'

export type StatDeAtributo = 'atkFis' | 'atkEsp' | 'def' | 'defEsp' | 'speed'

// ---------------------------------------------------------------------------
// POR ENTIDADE
// ---------------------------------------------------------------------------
export function temEfeito(entity: WorldEntity, chave: string): boolean {
  return (entity.efeitosTemporarios?.[chave] ?? 0) > 0
}

export function darEfeito(entity: WorldEntity, chave: string, segundos: number): void {
  (entity.efeitosTemporarios ??= {})[chave] = segundos
}

export function tirarEfeito(entity: WorldEntity, chave: string): void {
  if (entity.efeitosTemporarios) delete entity.efeitosTemporarios[chave]
}

/** Decai todos os prazos. Chamado por statusSystem#tickStatus. */
export function decairEfeitos(entity: WorldEntity, dt: number): void {
  const efeitos = entity.efeitosTemporarios
  if (!efeitos) return
  for (const chave of Object.keys(efeitos)) {
    const resto = (efeitos[chave] ?? 0) - dt
    if (resto <= 0) delete efeitos[chave]
    else efeitos[chave] = resto
  }
}

/** Fim de luta: some tudo, inclusive a copia do Transform. */
export function limparEfeitosTemporarios(entity: WorldEntity): void {
  entity.efeitosTemporarios = undefined
  entity.golpesCopiados = undefined
  entity.razaoDeAtributos = undefined
  entity.tiposEmBatalha = undefined
  entity.itemDaLuta = undefined
}

// ---------------------------------------------------------------------------
// CAMPO
// ---------------------------------------------------------------------------
let campoAtual: WorldState['campo'] = undefined
let bancoAtual: WorldState['banco'] = undefined

// COPIAS, nunca o objeto do mundo: no cliente o mundo passa por `produce` do
// immer, e guardar a referencia de um rascunho deixa aqui um proxy revogado
// que derruba qualquer leitura fora do combate (a tela travou na 9.44).
function copiarCampo(campo: WorldState['campo']): WorldState['campo'] {
  return campo ? { ...campo } : undefined
}

export function definirCampoAtual(world: WorldState): void {
  campoAtual = copiarCampo(world.campo)
  bancoAtual = world.banco ? { traits: [...world.banco.traits], vivos: world.banco.vivos } : undefined
}

/**
 * Alguma RESERVA viva da equipe do jogador tem esta habilidade? (Friend
 * Guard, Healer, Telepathy, Plus/Minus agem do banco.) So o lado do jogador
 * tem banco: selvagem luta sozinho.
 */
export function bancoTem(trait: string): boolean {
  return bancoAtual?.traits.includes(trait) ?? false
}

/** Quantos POKE vivos a equipe do jogador tem, o ativo incluido (Beat Up). */
export function vivosNaEquipe(): number {
  return bancoAtual?.vivos ?? 1
}

export function campoAtivo(chave: string): boolean {
  return (campoAtual?.[chave] ?? 0) > 0
}

export function darCampo(world: WorldState, chave: string, segundos: number): void {
  (world.campo ??= {})[chave] = segundos
  campoAtual = copiarCampo(world.campo)
}

export function decairCampo(world: WorldState, dt: number): void {
  const campo = world.campo
  if (!campo) return
  for (const chave of Object.keys(campo)) {
    const resto = (campo[chave] ?? 0) - dt
    if (resto <= 0) delete campo[chave]
    else campo[chave] = resto
  }
}

// ---------------------------------------------------------------------------
// ATRIBUTOS E TIPOS EM BATALHA
// ---------------------------------------------------------------------------
/**
 * Multiplicador do ATRIBUTO cru vindo destes efeitos: Transform/Imposter e
 * Power/Guard Split (razao gravada), Power Trick (Atk Fis <-> Def), Wonder Room
 * (Def <-> Def Esp, campo) e Tailwind (Velocidade x2).
 *
 * Multiplicador e nao atributo substituto: o motor inteiro multiplica a stat
 * crua (estagio, habilidade, item), entao este entra na mesma conta sem tocar
 * em `poke.stats` — que e o objeto que vai pro save.
 */
export function multiplicadorDeAtributoTemporario(entity: WorldEntity, stat: StatDeAtributo): number {
  const stats = entity.poke.stats as StatBlock
  let fonte: StatDeAtributo = stat
  if (temEfeito(entity, 'power_trick')) {
    if (fonte === 'atkFis') fonte = 'def'
    else if (fonte === 'def') fonte = 'atkFis'
  }
  if (campoAtivo('wonder_room')) {
    if (fonte === 'def') fonte = 'defEsp'
    else if (fonte === 'defEsp') fonte = 'def'
  }
  let mult = fonte === stat ? 1 : (stats[fonte] || 1) / Math.max(1, stats[stat] || 1)
  mult *= entity.razaoDeAtributos?.[fonte] ?? 1
  if (stat === 'speed' && temEfeito(entity, 'tailwind')) mult *= 2
  // UNBURDEN: comeu a Berry, ficou leve (statusSystem#comerBerrySePrecisar).
  if (stat === 'speed' && temEfeito(entity, 'unburden')) mult *= 2
  return mult
}

/** Os tipos que valem em batalha (Transform, Protean, Conversion...). */
export function tiposEmBatalha(entity: WorldEntity, especie: { type: ElementType; type2: ElementType | null }): [ElementType, ElementType | null] {
  return entity.tiposEmBatalha ?? [especie.type, especie.type2]
}
