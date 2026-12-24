import { bolaPendente, esquecerBola } from '../bolasPendentes'
import { multiplicadorDeAtributoTemporario, tiposEmBatalha, temEfeito, darEfeito, tirarEfeito, campoAtivo, darCampo, definirCampoAtual, bancoTem, vivosNaEquipe } from './efeitosTemporarios'
import { QUADROS_SEM_RESULTADO, captureAnimFrameDuration, duracaoDoFinal } from '@/data/captureAnim'
// Port de js/systems/CombatSystem.js. Opera sobre um draft imer do
// WorldState inteiro (mesma forma que o `world` original), mutando direto.
//
// Nota (ver engine/types.ts): `entity.target`/`effect.owner`/
// `pendingHit.attacker`/`pendingHit.target` eram referencia direta no
// original — aqui viram id + lookup via findEntityById, unica mudanca de
// forma permitida no port (risco de referencia obsoleta sob Immer).
import { deriveRng, nextFloat, type Rng } from '@/core/rng'
import {
  getAbility, ABILITIES, STRUGGLE, RECUO_DO_STRUGGLE, isDamagingAbility, TURNO_SEGUNDOS, CLIMA_DO_GOLPE,
  GOLPE_NUNCA_ERRA_NO_CLIMA, PRECISAO_DO_GOLPE_NO_CLIMA, WEATHER_BALL_POR_CLIMA,
  CURA_SENSIVEL_AO_CLIMA, CURA_NO_SOL, CURA_EM_CLIMA_RUIM, GROWTH_NO_SOL,
  type Ability,
} from '@/data/abilities'
import { golpesUtilizaveis, semGolpeDeDano as semGolpeDeDanoNoArsenal } from '@/data/activeAbilities'
import {
  multiplicadorDeVelocidade, multiplicadorDeDanoFisico, multiplicadorDeStat,
  multiplicadorDeAccuracyOuEvasion, nomeDoStatus, ESTAGIO_MAXIMO,
  FOLGA_DE_RENOVACAO_SEGUNDOS,
  DURACAO_DE_ESTAGIO_SEGUNDOS, totalDeEstagio,
  type StatusCondition, type StatDeEstagio,
  ehGolpeDePo,
} from '@/data/statusEffects'
import { corDoStatus } from '@/data/statusColors'
import { formatarVariacao, multiplicadorDoStat } from '@/data/textoDeEstagioEPrazo'
import type { StatChange, ElementType } from '@/data/generated/types'
import { setasDeEstagio } from '@/data/statLabels'
import {
  tickStatus, tentarAgir, aplicarEfeitosDoGolpe, statusVaiPegar, aplicarMudancasDeStat,
  imobilizadoPorStatus, limparEstadoVolatil, aplicarStatus, aplicarEstagioUnico, curarStatus, comPrazoPadrao,
  registrarFonteDeEstagio, fonteDeTrait, apagarTodosOsEstagios,
  prazoDaFonteDoGolpe, temFontePropriaViva, consumirGolpeDosBuffs,
} from './statusSystem'
import { traitDoPoke, nomeDaTrait, TRAIT_ANULADA, type TraitId } from '@/data/traits'
import {
  multiplicadorDeVelocidadePorTrait, multiplicadorDePoderPorTrait, stabPorTrait,
  multiplicadorDeDanoRecebidoPorTrait, multiplicadorDeDanoCausadoPorTrait,
  multiplicadorDePrecisaoPorTrait, estagiosDeCriticoPorTrait, temEfeitoSecundario, TRAIT_SO_DANO_DIRETO,
  ehGolpeDeSom, TRAIT_SEM_CRITICO_RECEBIDO, SNIPER_MULTIPLICADOR, TRAIT_NO_GUARD,
  TRAIT_IGNORA_EVASAO, WONDER_SKIN_PRECISAO, TRAIT_QUEBRA_HABILIDADE,
  TRAIT_NEUTRALIZA_TUDO, TRAIT_DAMP, TRAIT_INFILTRATOR, TRAIT_LIQUID_OOZE,
  TRAIT_SCRAPPY, TRAIT_ROCK_HEAD, TRAIT_OBLIVIOUS, TRAIT_SHIELD_DUST,
  TRAIT_SERENE_GRACE, TRAIT_UNAWARE, TRAIT_ANULA_CLIMA, EVASAO_POR_CLIMA,
  REACAO_A_HIT, STENCH_FLINCH_CHANCE, POISON_TOUCH_CHANCE, CURSED_BODY_CHANCE,
  SOLAR_POWER_BONUS, TRAIT_MOXIE, TRAIT_STEADFAST, TRAIT_TANGLED_FEET,
  TRAIT_TRACE, TRACE_NAO_COPIA, TRAIT_MAGIC_BOUNCE,
} from '@/data/traitEffects'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { SPECIES } from '@/data/pokes'
import type { PokeInstance } from '@/data/pokes'
import { colorForType } from '@/data/typeColors'
import { bonusDeAtaque, reducaoDeDefesa } from '@/data/especialidades'
import { ehDirecional } from '@/data/moveVfx'
import { estagioDoGolpe } from '@/data/estagioVfx'
import { contarFeito, contarParaOsTipos } from '../feitos'

import { createFormulaEngine } from '@/core/formulaEngine'
import { FORMULAS } from '@/data/generated/formulas.generated'
import { getEffectiveness } from '@/data/generated/typeChart.generated'
import { rollChance, randRange } from '@/core/random'
import { recuarAteParede } from './corpoNoMapa'
import {
  esticarHurtPelaFrase, grauDoImpacto, registrarDanoParaHurt, registrarImpactoVisual, triggerAttackAnim,
  type GrauDoImpacto,
} from './animationSystem'
import { poseDoGolpe } from '@/data/poseDoGolpe'
import { GOLPES_COM_ATRASO, GOLPES_COM_PREPARO, GOLPES_COM_RECARGA, alcancaEscondido, turnosDoGolpe } from '@/data/golpesDeDoisTurnos'
import { FOLGA_DE_LUTA } from '../distanciaDeLuta'
import { FATOR_DO_DUELO, forcaDaCura } from '../cansacoDaLuta'
import { gastarPpDeCura, sincronizarAlvoDaCura, temPpDeCura } from '../ppDeCura'
import { tempoDoGolpe, type TempoDoGolpe } from '../tempoDoGolpe'
import { comPeso, escreverPartitura, FAISCA_ABRE, PAUSA_DO_MEIO, type Partitura, type Peso } from '../partitura'
import { TEXTO_DO_ERRO } from '@/data/textoDoErro'
// Clima ligado por GOLPE (Rain Dance/Sunny Day/Hail/Sandstorm). Nos jogos sao 5
// turnos; aqui sao 10, por decisao do usuario em 2026-08-24 (PH-140) — uma sala
// dura 30 abates, entao 5 turnos de clima passavam antes de qualquer coisa
// acontecer. O numero (e o prazo em segundos que sai dele) mora em
// `climaAmbiente.ts` desde a PH-329, junto do tick que o gasta.
import { CLIMA_DE_GOLPE_TURNOS } from './climaAmbiente'
import {
  danoDoItem, duracaoDoEscudo, efeitoDoItem, golpesQueOItemDeixa, itemVetaStatus, poderDoItem,
  registrarUsoDoItem, turnosDoClima,
} from './itemSegurado'
import { reunindoParaLure } from './lureSystem'
import { ABATES_POR_SALA } from '@/data/biomas'
import { golpeDaTatica } from './tatica'
import { executarRodadaDeDuelo, tickRodadaDeDuelo } from './rodadaDeDuelo'
import { ehAlvoPrioritario } from './movementSystem'
import { createWorldEffect, type CreateWorldEffectParams, effectDone, reapontarParaAtacante, seguirDono, tickEffect } from '../effect'
import {
  isDead, getGroundOffset, tickCooldowns, isAbilityReady,
  startCooldown, canAct, startGlobalCooldown, takeDamage, curarNaLuta, getMaxHp, releaseEffectLane, findEntityById,
  distanceTo,
} from '../entity'
import type {
  Clima, ClimaTipo, EnemyEntity, Escudos, PendingHit, PlayerEntity, WorldEntity, WorldState,
} from '../types'

// Quanto tempo depois do golpe disparar a resolucao pousa: arte do golpe,
// numero de dano, status, tratamento de derrota.
//
// 11/10: o pouso NAO e mais um atraso fixo. O dano cai no primeiro impacto do
// VFX, no CONTATO da partitura do golpe — ver engine/tempoDoGolpe.ts. A
// sequencia "pose inteira, depois arte" da PH-175 virou "arte no apice da pose".

// Tempo de tela de um efeito de golpe.
//
// Eram 0,35s (impacto) e 0,55s (area) — herdados de quando TODO golpe era o
// burst procedural de 3 particulas, que nao tinha o que mostrar por mais
// tempo. A arte nova por tipo (data/vfxTiras.ts) tem de 14 a 40 quadros; em
// 0,35s um lote de 30 quadros roda a 11ms cada, ou seja, ninguem ve a
// animacao — ve um borrao. Pedido explicito: pelo menos 1 segundo na tela.
//
// Nestes valores as tiras rodam entre 25 e 40 quadros por segundo, que e a
// faixa em que a animacao le como movimento e nao como sequencia de imagens.
// Continua bem abaixo do MIN_ACTION_GAP (o turno, 3s), entao dois golpes seguidos do
// mesmo POKE nao empilham efeito.
// TETO de vida do efeito, e nao mais o tempo em que a arte tem que caber.
//
// Ate a PH-374 estes numeros DEFINIAM a velocidade: `faseDaTira` esticava a
// tira pra caber neles, entao arte de 39 quadros tocava a 39 fps e arte de 5
// tocava a 4,2. Agora a arte toca na velocidade autorada (10 fps) e estes dois
// so dizem ate quando o efeito pode viver.
//
// 3,0s porque e o tempo da arte MAIS LONGA do acervo depois de aparar os
// quadros vazios (tipo NORMAL e tipo ICE, 30 quadros cada) — e tambem o turno
// (PH-376). Efeito mais curto que isso some antes: quem controla o
// desaparecimento e o fade da propria arte (`opacidadeDoEfeito`), nao este
// teto. O que ele evita e a arte longa ser CEITADA no meio.
//
// O motor nao sabe quantos quadros a arte tem, e isso e de proposito:
// `combatSystem` roda no servidor, que nao desenha. Por isso um teto unico em
// vez de duracao derivada da tira.
const IMPACT_EFFECT_DURATION = 3.0
const AOE_EFFECT_DURATION = 3.0
// Golpe de status usa GIF real (statusVfx.ts), nao os quadros PNG do burst
// procedural: um GIF de servico Tibia costuma ter 8-20 quadros a
// ~100-150ms cada (0,8-3s por ciclo). Nos 0,35/0,55s dos outros dois, o
// efeito era destruido bem antes do GIF terminar de tocar uma volta —
// pedido explicito do usuario ("sprites com maior duracao... pra ficarem
// mais tempo na tela"). So o TEMPO DE VIDA do efeito muda; o GIF em si
// continua tocando/repetindo sozinho via `<img>` nativo (ver
// drawStatusEffect em render/sprites.ts).
const STATUS_VFX_DURATION = 1.1

const formulaEngine = createFormulaEngine(FORMULAS)
const STAB_MULTIPLIER = formulaEngine.eval('STAB_MULTIPLIER')
const CRIT_CHANCE = formulaEngine.eval('CRIT_CHANCE')
const CRIT_MULTIPLIER = formulaEngine.eval('CRIT_MULTIPLIER')

// Habilidades passivas condicionadas a fracao de HP (Gen VI+): abaixo de 1/3
// do HP maximo, o atacante ganha +50% de dano nos golpes do seu tipo
// correspondente. Mapa trait -> tipo porque cada trait so amplifica o
// proprio elemento (blaze/FIRE, torrent/WATER, overgrow/GRASS, swarm/BUG).
const LOW_HP_TRAIT_TYPE_MULTIPLIER: Record<string, string> = {
  blaze: 'FIRE',
  torrent: 'WATER',
  overgrow: 'GRASS',
  swarm: 'BUG',
}
const LOW_HP_TRAIT_HP_FRACTION = 1 / 3
const LOW_HP_TRAIT_MULTIPLIER = 1.5

// Multiscale: dano recebido pela metade enquanto o HP esta CHEIO (nao so
// alto) — perde o efeito no primeiro hit que tirar HP.
const MULTISCALE_MULTIPLIER = 0.5

// --- Imunidade de tipo por Trait (permanente) + por golpe (temporaria) ----
//
// Trait -> tipo do qual ela e imune. Cobre as 8 Traits pedidas: Levitate (sem
// efeito colateral), Volt Absorb/Water Absorb (curam 1/4 do HP maximo em vez
// de zerar so o dano), Flash Fire (liga `flashFireAtivo`, +50% nos PROPRIOS
// golpes FIRE dali em diante — ver o multiplicador logo abaixo de
// LOW_HP_TRAIT em computeDamage/estimateDamage), Sap Sipper/Lightning
// Rod/Storm Drain/Motor Drive (+1 estagio no defensor). Redirecionamento de
// golpe em dupla (o que Lightning Rod/Storm Drain tambem fazem nos jogos) NAO
// e modelado — este motor nao tem multiplos aliados em campo, so
// atacante-vs-alvo — por isso as duas so dao o +1 de estagio, sem redirect.
const IMUNIDADE_POR_TRAIT: Partial<Record<TraitId, ElementType>> = {
  levitate: 'GROUND',
  volt_absorb: 'ELECTRIC',
  water_absorb: 'WATER',
  // Dry Skin absorve AGUA exatamente como Water Absorb (1/4 do HP). Os OUTROS
  // tres pedacos dela — +25% de dano de FOGO, cura na chuva, custo no sol —
  // ficam em traitEffects.ts, cada um no ponto do pipeline que lhe cabe.
  dry_skin: 'WATER',
  flash_fire: 'FIRE',
  sap_sipper: 'GRASS',
  lightning_rod: 'ELECTRIC',
  storm_drain: 'WATER',
  motor_drive: 'ELECTRIC',
}
// Qual stat cada Trait de absorcao sobe (+1 estagio) no proprio defensor.
// Levitate e Flash Fire ficam de fora de proposito: a primeira nao tem efeito
// colateral nenhum, a segunda vira buff de ataque (`flashFireAtivo`), nao
// estagio.
const ESTAGIO_DE_ABSORCAO: Partial<Record<TraitId, 'atkFis' | 'atkEsp' | 'speed'>> = {
  sap_sipper: 'atkFis',
  lightning_rod: 'atkEsp',
  storm_drain: 'atkEsp',
  motor_drive: 'speed',
}
const HP_CURADO_POR_ABSORCAO = 1 / 4
// ~5 turnos de imunidade a GROUND (Magnet Rise), self-target.
const MAGNET_RISE_TURNOS = 5
// Fire absorvido por Flash Fire amplifica os PROPRIOS golpes FIRE do
// defensor dali em diante — mesmo formato de multiplicador condicional que
// LOW_HP_TRAIT_MULTIPLIER, so que gatilho e "ja absorveu 1 vez", nao HP baixo.
const FLASH_FIRE_MULTIPLIER = 1.5

export interface ResultadoImunidadeDeTipo {
  imune: boolean
  curou?: boolean
  buffouEstagio?: boolean
}

/**
 * Resolve as DUAS fontes de imunidade a um TIPO de golpe que a tabela de
 * tipos (`getEffectiveness`) nao sabe: imunidade TEMPORARIA concedida por um
 * golpe (Magnet Rise, self-target) e imunidade PERMANENTE de Trait (Levitate
 * e as 7 Traits de absorcao). Chamada de dentro de computeDamage E
 * estimateDamage — a IA usa a segunda pra ranquear golpes, e sem isto ela
 * escolheria Terremoto contra um Levitate achando que causa dano de verdade.
 *
 * `aplicarEfeitos=false` e o modo LEITURA usado por `estimateDamage`: ela
 * documentadamente nao pode mutar nada (nem avancar o rng principal nem
 * curar/buffar de verdade) — so devolve SE seria imune, pra ranquear. So
 * `computeDamage`, resolvendo o hit de verdade, cura o HP / sobe o estagio /
 * liga `flashFireAtivo`.
 */
function resolverImunidadeDeTipo(
  rng: Rng,
  tipoDoGolpe: ElementType,
  defensor: WorldEntity,
  aplicarEfeitos: boolean,
  /**
   * A habilidade do defensor JA FILTRADA por Mold Breaker / Neutralizing Gas
   * (ver traitsDoConfronto). `undefined` = ler do proprio POKE, que e o
   * comportamento de quem chama sem contexto de atacante.
   *
   * Sem este parametro, Mold Breaker atravessava tudo MENOS a imunidade de
   * tipo — que e justamente a parte mais visivel dela (Terremoto contra
   * Levitate). A imunidade e resolvida aqui dentro, antes de qualquer
   * multiplicador, entao filtrar so no `computeDamage` chegava tarde.
   */
  traitDoDefensor?: TraitId | null,
): ResultadoImunidadeDeTipo {
  // (a) Imunidade temporaria por golpe (Magnet Rise) — so o tipo marcado, so
  // enquanto o timer nao zerar (tickCooldowns em entity.ts derruba o campo).
  if (defensor.imuneAoTipoVolatil && defensor.imuneAoTipoVolatil.tipo === tipoDoGolpe) {
    return { imune: true }
  }

  // (b) Imunidade permanente de Trait.
  const trait = traitDoDefensor !== undefined ? traitDoDefensor : traitDoPoke(defensor.poke)
  if (!trait || IMUNIDADE_POR_TRAIT[trait] !== tipoDoGolpe) return { imune: false }

  if (trait === 'levitate') return { imune: true }

  if (trait === 'volt_absorb' || trait === 'water_absorb' || trait === 'dry_skin') {
    if (aplicarEfeitos) curarNaLuta(defensor, Math.round(getMaxHp(defensor) * HP_CURADO_POR_ABSORCAO))
    return { imune: true, curou: true }
  }

  if (trait === 'flash_fire') {
    if (aplicarEfeitos) defensor.flashFireAtivo = true
    return { imune: true }
  }

  const stat = ESTAGIO_DE_ABSORCAO[trait]
  if (stat) {
    if (aplicarEfeitos) {
      // Reaproveita aplicarMudancasDeStat (clamp de -6/+6 incluso) em vez de
      // duplicar a matematica de estagio — so precisa de um `Ability` valido
      // pro formato, daí o spread de STRUGGLE com os 3 campos que
      // importam sobrescritos.
      aplicarMudancasDeStat(rng, defensor, defensor, {
        ...STRUGGLE,
        statChanges: [{ stat, estagios: 1 }],
        statChance: 100,
        statTarget: 'self',
      })
    }
    return { imune: true, buffouEstagio: true }
  }

  return { imune: true }
}

// Foresight/Miracle Eye/Odor Sleuth: golpes de status sem statChanges (nao
// mexem em estagio nenhum) — o efeito deles e todo em `entity.revelado`, ver
// BaseEntity#revelado. Cada chave diz qual imunidade NATURAL de tipo (nao a
// de Trait acima) aquele golpe remove do alvo pelo resto da luta.
const REVELA_IMUNIDADE: Partial<Record<string, 'ghost' | 'dark'>> = {
  foresight: 'ghost',
  miracle_eye: 'dark',
  // Golpe desta leva: mesmo efeito de Foresight (ignora Fantasma vs
  // Normal/Lutador) — ver moveDescriptions.ts#odor_sleuth.
  odor_sleuth: 'ghost',
}

/**
 * Multiplicador de efetividade de tipo, mas ignorando UMA imunidade NATURAL
 * (nao a de Trait) se o defensor foi "revelado" (Foresight/Miracle
 * Eye/Odor Sleuth). So entra quando o multiplicador cru JA DEU ZERO — nao
 * mexe em resistencia parcial (0.5x), so em imunidade total, exatamente como
 * os golpes reais funcionam.
 *
 * A outra metade do efeito real (ignorar a PROPRIA Evasao do defensor contra
 * este atacante) mora em `golpeErrou`, que ja consulta `defensor.revelado`
 * direto — nao repetido aqui.
 */
function efetividadeConsiderandoRevelado(
  multiplicadorCru: number,
  ability: Ability,
  defenderEntity: WorldEntity,
  defenderSpecies: { type: ElementType; type2: ElementType | null },
): number {
  if (multiplicadorCru !== 0 || !defenderEntity.revelado) return multiplicadorCru
  const ehFantasma = defenderSpecies.type === 'GHOST' || defenderSpecies.type2 === 'GHOST'
  const ehSombrio = defenderSpecies.type === 'DARK' || defenderSpecies.type2 === 'DARK'
  if (defenderEntity.revelado === 'ghost' && ehFantasma && (ability.type === 'NORMAL' || ability.type === 'FIGHTING')) return 1
  if (defenderEntity.revelado === 'dark' && ehSombrio && ability.type === 'PSYCHIC') return 1
  return multiplicadorCru
}

// Clima de combate (Gen3+, sem item): Chuva favorece WATER e enfraquece FIRE,
// Sol faz o oposto. Afeta os dois lados por igual -- computeDamage e o mesmo
// pipeline pro jogador e pro inimigo, entao nao ha lado "dono" do clima.
const CLIMA_MULTIPLICADOR_FAVORECIDO = 1.5
const CLIMA_MULTIPLICADOR_DESFAVORECIDO = 0.5

// NEVE (Gen 9) e NEVOA (Gen 4) — PH-140.
//
// Neve: +50% de Defesa pra tipos ICE, e SO isso. Nao tira HP por turno; o
// granizo e que faz isso. Sao climas distintos, e nas tabelas de sub-bioma os
// dois aparecem juntos (`ice-cave`: 50% de neve, 12,5% de granizo).
const NEVE_DEFESA_GELO = 1.5
// Nevoa: precisao de todo golpe x0,6 (o efeito principal), Solar Beam pela
// metade, e as curas de clima (Moonlight/Morning Sun/Synthesis) caem de 1/2
// para 1/4 do HP maximo. Nenhum golpe cria nevoa — ela so vem do ambiente.
const NEVOA_PRECISAO = 0.6
// Solar Beam perde metade do dano em qualquer clima que nao seja sol.
const SOLAR_BEAM_SOB_CLIMA_RUIM = 0.5

/**
 * O golpe como o CLIMA o deixa (PH-140).
 *
 * Hoje so a Weather Ball muda de forma. Devolve o proprio objeto quando nada
 * muda — golpe comum nao paga alocacao nenhuma, e o pipeline de dano roda pra
 * cada hit de cada inimigo, a 60 Hz.
 *
 * NAO muta `ability`: os objetos de `ABILITIES` sao compartilhados por todas as
 * entidades do mundo. Mutar um aqui deixaria o tipo do golpe "grudado" no
 * catalogo depois que o clima passasse.
 */
/**
 * Quanto o clima multiplica a cura de Moonlight/Synthesis (PH-140).
 *
 * 1 = ceu limpo (o `healPercent` do catalogo ja e esse caso). Sol da 4/3, o que
 * leva os 50% do catalogo aos 2/3 dos jogos; qualquer outro clima da 0,5, que
 * leva a 1/4.
 */
function multiplicadorDeCuraPorClima(
  ability: Ability, clima: Clima | null, atacante: WorldEntity, alvo: WorldEntity,
): number {
  if (!CURA_SENSIVEL_AO_CLIMA.has(ability.id)) return 1
  const climaAtivo = climaEfetivo(clima?.tipo ?? null, traitsDoConfronto(atacante, alvo))
  if (!climaAtivo) return 1
  return climaAtivo === 'sol' ? CURA_NO_SOL : CURA_EM_CLIMA_RUIM
}

/**
 * Growth sob sol forte sobe 2 estagios em vez de 1 (PH-140).
 *
 * Devolve o proprio objeto quando nada muda, e nunca muta o do catalogo — ver a
 * mesma nota em `golpeAjustadoPeloClima`.
 */
function golpeDeEstagioAjustadoPeloClima(
  ability: Ability, clima: Clima | null, atacante: WorldEntity, alvo: WorldEntity,
): Ability {
  if (ability.id !== 'growth' || !ability.statChanges) return ability
  const climaAtivo = climaEfetivo(clima?.tipo ?? null, traitsDoConfronto(atacante, alvo))
  if (climaAtivo !== 'sol') return ability
  return {
    ...ability,
    statChanges: ability.statChanges.map((m) => ({ ...m, estagios: m.estagios * GROWTH_NO_SOL })),
  }
}

function golpeAjustadoPeloClima(ability: Ability, clima: ClimaTipo | null): Ability {
  if (ability.id !== 'weather_ball' || !clima) return ability
  const regra = WEATHER_BALL_POR_CLIMA[clima]
  if (!regra) return ability
  return { ...ability, type: regra.tipo, power: regra.dobra ? ability.power * 2 : ability.power }
}

// --- Fase 12: Traits que multiplicam ATAQUE/DEFESA FISICOS -----------------
//
// Todas as quatro so mexem no fisico (Gen VII): Huge Power/Pure Power dobram
// a stat de Ataque Fisico do portador; Hustle da +50% nela sempre; Guts da
// +50% nela SO com status alterado ativo; Marvel Scale da +50% na Defesa
// fisica do portador, tambem so com status ativo. Multiplicam a stat CRUA,
// mesma entrada que os estagios de atributo — a ficha do POKE continua
// mostrando o numero real.
// Exportadas so pra teste unitario direto (Huge/Pure Power e Marvel Scale
// nao tem dono no roster Gen1/2 atual — ver traits.ts — entao nao da pra
// exercitar via especie real; testar a funcao pura evita depender disso).
export function multiplicadorDeAtaquePorTrait(
  trait: TraitId | null,
  isPhysical: boolean,
  temStatus: boolean,
  // PH-332: Toxic Boost olha um status ESPECIFICO, e nao "tem algum" como o
  // Guts. Parametro proprio em vez de reusar `temStatus` porque os dois
  // convivem: um POKE queimado tem `temStatus` verdadeiro e Toxic Boost NAO
  // dispara — passar o booleano do Guts aqui daria +50% de Ataque a um Guts
  // disfarcado.
  //
  // Opcional pra nao quebrar os chamadores de teste que exercitam a funcao pura
  // com tres argumentos (Huge/Pure Power e Marvel Scale nao tinham dono no
  // roster antes desta leva — Medicham e Meditite trouxeram Pure Power).
  statusDeVeneno = false,
): number {
  if (!isPhysical) return 1
  if (trait === 'huge_power' || trait === 'pure_power') return 2
  if (trait === 'hustle') return 1.5
  if (trait === 'guts' && temStatus) return 1.5
  if (trait === 'toxic_boost' && statusDeVeneno) return 1.5
  return 1
}

export function multiplicadorDeDefesaPorTrait(trait: TraitId | null, isPhysical: boolean, temStatus: boolean): number {
  if (!isPhysical) return 1
  if (trait === 'marvel_scale' && temStatus) return 1.5
  return 1
}

// ---------------------------------------------------------------------------
// QUEM ESTA COM A HABILIDADE VALENDO AGORA
// ---------------------------------------------------------------------------
//
// Duas habilidades DESLIGAM outras habilidades, e as duas precisam ser
// consultadas ANTES de qualquer outra leitura de trait — senao viram letra
// morta em silencio (o efeito continua acontecendo e ninguem percebe que a
// habilidade que deveria cancela-lo nao foi consultada).
//
//   Neutralizing Gas  desliga TODAS as habilidades em campo, dos dois lados.
//                     A propria Gas continua valendo (e ela que segura o
//                     efeito), como nos jogos.
//   Mold Breaker      desliga a habilidade DEFENSIVA do alvo, e so pra quem
//                     esta atacando com ela.
//
// `traitsDoConfronto` e a porta unica dos dois. Todo lugar do motor que precisa
// das duas habilidades de um confronto passa por aqui; leitura de UM lado so
// (hook de entrada, tick de turno) usa `traitDoPoke` direto, porque nesses
// pontos nao ha atacante nem alvo pra Mold Breaker quebrar.
interface TraitsDoConfronto {
  atacante: TraitId | null
  defensor: TraitId | null
}

function traitsDoConfronto(attackerEntity: WorldEntity, defenderEntity: WorldEntity): TraitsDoConfronto {
  const atacante = traitDoPoke(attackerEntity.poke)
  const defensor = traitDoPoke(defenderEntity.poke)
  if (atacante === TRAIT_NEUTRALIZA_TUDO) return { atacante, defensor: null }
  if (defensor === TRAIT_NEUTRALIZA_TUDO) return { atacante: null, defensor }
  if (atacante && TRAIT_QUEBRA_HABILIDADE.has(atacante)) return { atacante, defensor: null }
  return { atacante, defensor }
}

/**
 * O clima que de fato SURTE EFEITO neste confronto.
 *
 * Cloud Nine / Air Lock nao apagam o clima do campo — apagam os efeitos dele.
 * Como a diferenca so aparece quando alguem tenta LER o clima, o lugar certo de
 * resolver isso e aqui, e nao em `world.clima`.
 */
function climaEfetivo(clima: ClimaTipo | null, traits: TraitsDoConfronto): ClimaTipo | null {
  if (!clima) return null
  if (traits.atacante && TRAIT_ANULA_CLIMA.has(traits.atacante)) return null
  if (traits.defensor && TRAIT_ANULA_CLIMA.has(traits.defensor)) return null
  return clima
}

// Soak (Fase 12): tipo forcado pelo golpe substitui o tipo da especie SO pro
// calculo de efetividade do dano recebido (ver types.ts#tipoForcado) — nao
// mexe em STAB nem em imunidade de status, que continuam olhando a especie
// real.
function tiposEfetivosParaEfetividade(entity: WorldEntity, species: { type: ElementType; type2: ElementType | null }): [ElementType, ElementType | null] {
  if (entity.tipoForcado) return [entity.tipoForcado, null]
  return tiposEmBatalha(entity, species)
}

// STAB com os tipos EM BATALHA (Transform, Conversion...) e Protean, que da
// STAB em todo golpe por virar o tipo dele antes de usar.
function ehStab(entity: WorldEntity, species: { type: ElementType; type2: ElementType | null }, ability: Ability, trait: TraitId | null): boolean {
  if (!ability.type) return false
  if (trait === 'protean') return true
  const [t1, t2] = tiposEmBatalha(entity, species)
  return ability.type === t1 || ability.type === t2
}

// Golpes reais de auto-KO Gen1/2 — bug relatado explicitamente pelo usuario:
// causavam dano no ALVO sem nenhum recoil no usuario, diferente dos jogos
// reais. Corrigido por spec explicita: usar qualquer um dos dois custa ao
// usuario 50% do seu PROPRIO hp atual (nao um desmaio completo como nos
// jogos reais — um debuff mais leve, independente da planilha), aplicado
// uma vez por uso, nao importa quantos inimigos o AOE realmente acerte (ver
// branch isAoeVisual de resolveHit abaixo, que ja dispara exatamente uma
// vez por uso).
// A chave era `selfdestruct` e ficou ORFA na migracao pro catalogo do Ultra
// Sun, que renomeou pra `self_destruct` (PH-73). Enquanto durou, Autodestruicao
// causava os 200 de poder EM AREA e quem usou nao desmaiava — o custo inteiro
// do golpe desaparecido, sem erro em lugar nenhum. O mesmo rename ja tinha
// furado a lista de golpes de area (ver o comentario de AOE_ABILITY_KEYS em
// data/abilities.ts); esta lista passou batida na mesma limpeza.
//
// EXPORTADO pra combatSystem.chavesDoCatalogo.test.ts poder reprovar chave
// orfa. Lista de id escrita a mao neste arquivo tem que entrar naquele teste —
// e a unica coisa que impede o proximo rename de repetir isto em silencio.
export const SELF_DESTRUCT_ABILITY_KEYS = new Set(['explosion', 'self_destruct'])
const SELF_DESTRUCT_HP_LOSS_PERCENT = 0.5

// Escudos ("Screens"): golpe -> chave de `Escudos` que ele liga em quem usou.
// Todos os 6 SEMPRE afetam quem usou (`attacker` do hit), nunca `hit.target`
// — mesmo padrao de cura pura (`ability.healPercent`, ver resolveHit): o
// catalogo (ABILITIES em data/abilities.ts) forca `target: 'single'|'aoe'`
// pra todo golpe sem excecao, entao golpe self-target continua chegando aqui
// com `target: 'single'` e um `hit.targetId` que e o INIMIGO, nao quem usou.
//
// quick_guard (bloqueia golpe de prioridade) fica DE FORA de proposito: este
// motor nao tem conceito de prioridade de golpe (todo golpe "pousa" no mesmo
// pipeline de hit, sem ordem de turno), entao nao ha nada pra quick_guard
// bloquear. Fica no catalogo/kit como golpe de status comum, mas sem
// nenhum efeito mecanico — golpe morto de verdade, e nao um esquecimento.
export const ESCUDO_ABILITIES: Record<string, keyof Escudos> = {
  reflect: 'reflect',
  light_screen: 'lightScreen',
  safeguard: 'safeguard',
  mist: 'mist',
  lucky_chant: 'luckyChant',
  wide_guard: 'wideGuard',
}
const ESCUDO_DURACAO_TURNOS = 5 // igual aos jogos reais (Gen2-VII, fora de Dobrado item/Light Clay)
const ESCUDO_DURACAO_SEGUNDOS = ESCUDO_DURACAO_TURNOS * TURNO_SEGUNDOS

// Golpes de disable/lock (imprison/embargo descartados por decisao anterior,
// nao entram). Duracao em SEGUNDOS, nao turnos -- mesma convencao de
// imunidadeDeStatus, decrementada por dt em statusSystem#tickStatus, com
// TURNO_SEGUNDOS so pra manter a leitura em "quantos turnos" o resto do
// balanceamento do jogo usa.
const TAUNT_DURATION = TURNO_SEGUNDOS * 3 // Taunt: 3 turnos sem golpe de status (Gen6+)
const DISABLE_DURATION = TURNO_SEGUNDOS * 4 // Disable: 4 turnos travando 1 golpe especifico
const ENCORE_DURATION = TURNO_SEGUNDOS * 3 // Encore: 3 turnos forcando repetir o ultimo golpe
// Torment nos jogos reais dura ate o POKE trocar de campo -- sem troca nesta
// hunt continua, 3 turnos e a aproximacao (mesma janela de Taunt/Encore).
const TORMENT_DURATION = TURNO_SEGUNDOS * 3

// PRENDER (PH-72): Wrap, Bind, Fire Spin, Clamp, Whirlpool, Sand Tomb,
// Infestation. Os 7 chegam do catalogo como `damage-ailment` com `status: null`
// — o efeito de prender foi descartado na geracao e sobrou so o dano.
//
// O QUE "PRESO" SIGNIFICA AQUI, e SO ISTO: o POKE preso nao pode ser trocado por
// outro da equipe enquanto durar. Nada de dano por turno — os 7 golpes ja tem
// poder proprio, e dano extra nao foi pedido.
//
// EXPORTADO: a tela precisa da lista pra explicar o bloqueio, e o teste pra
// conferir a lista contra o catalogo.
export const GOLPES_QUE_PRENDEM = new Set([
  'wrap', 'bind', 'fire_spin', 'clamp', 'whirlpool', 'sand_tomb', 'infestation',
])
// 4 ou 5 turnos, como nos jogos (Gen V+ sem Grip Claw). Um sorteio por
// aplicacao, do mesmo `rng` que os dois lados compartilham.
const PRESO_DURACAO_SEGUNDOS = (rng: Rng): number =>
  TURNO_SEGUNDOS * (nextFloat(rng) < 0.5 ? 4 : 5)
// Spite: "reduz 4 PP do ultimo golpe" mapeado pro cooldown deste motor (PP e
// cooldown sao o mesmo conceito aqui, ver TURNO_SEGUNDOS acima) -- 4 PP vira
// 4 turnos de cooldown extra.
const SPITE_COOLDOWN_BONUS = TURNO_SEGUNDOS * 4

// Golpes novos de tick volatil (leech_seed/curse/nightmare/ingrain/aqua_ring/
// wish) — nenhum vem com campo dedicado no catalogo (ver
// data/generated/abilities.generated.ts: todos sao so {type, category:
// 'status', power:0}), entao o efeito de cada um e por `ability.id`, mesmo
// padrao de SELF_DESTRUCT_ABILITY_KEYS acima.
//
// Curse (variante Ghost): diferente de SELF_DESTRUCT_HP_LOSS_PERCENT (que e
// sobre o HP ATUAL do atacante), este custo e sobre o HP MAXIMO — variante
// dedicada porque o helper de cima esta hardcoded pro HP atual.
const CURSE_SELF_MAX_HP_LOSS_PERCENT = 0.5
// Ingrain/Aqua Ring: mesmo campo `regenPercent` pros dois, mesma fracao.
const INGRAIN_AQUA_RING_REGEN_PERCENT = 1 / 16
// Wish: 50% do HP MAXIMO de quem lanca, virando cura atrasada 2 turnos.
const WISH_HEAL_PERCENT = 0.5

// Ambos editaveis pela planilha (ver CLAUDE.md "Balanceamento de economia")
// com fallback batendo o valor hardcoded antigo.
const SPEED_REFERENCE = formulaEngine.evalOrDefault('ATTACK_SPEED_REFERENCE', 100)
/**
 * A Velocidade de referencia, exportada pra tela (PH-493).
 *
 * A bolha do golpe pode ser aberta SEM POKE nenhum (`poke` e opcional em
 * `AbilityTooltip` — item linkado no chat, por exemplo), e ali a recarga
 * precisa de uma Velocidade pra dividir. A referencia e a escolha honesta: com
 * ela `scaledCooldown` devolve exatamente a recarga nominal do catalogo, que e
 * o numero "do golpe", sem dono.
 */
export const VELOCIDADE_DE_REFERENCIA = SPEED_REFERENCE
const BASE_ATTACK_INTERVAL = formulaEngine.evalOrDefault('BASIC_ATTACK_COOLDOWN', 2)
// O turno. Um numero so, em vez dos dois que existiam antes: o `TICK_MS` de
// 1400ms (que convertia PP em cooldown) e este cooldown global de 2s, que na
// pratica ja engolia o outro — 61% dos golpes de dano batiam no piso de 2s com
// Velocidade 100, entao o ritmo real do combate sempre foi 2s, e o 1.4 so
// mentia nos numeros de cooldown mostrados. Ver data/abilities.ts.
const MIN_ACTION_GAP = TURNO_SEGUNDOS

// Quao perto `attacker` precisa estar de `defender` pra lutar — sempre
// toque corpo-a-corpo, fisico ou especial. Golpes especiais tinham 3x esse
// alcance antes (mecanica de "conjurar a distancia"), mas isso lia como o
// POKE atacando sem realmente se aproximar — agora todo atacante precisa
// chegar bem perto do alvo primeiro, seja qual for o golpe usado.
// A folga entre os corpos mora em distanciaDeLuta.ts.
export function engageRangeFor(attacker: WorldEntity, defender: WorldEntity): number {
  return attacker.radius + defender.radius + FOLGA_DE_LUTA
}

// Cooldown do STRUGGLE e fixo, sem escala por Velocidade. Todo outro golpe:
// o turno (fixo) mais a parte que o PP baixo acrescenta, escalada pela
// Velocidade com limite (ver scaledCooldown).
/**
 * Recarga CHEIA deste golpe para ESTE POKE, ja escalada pela Velocidade.
 *
 * Existe pra tela ter um denominador: o HUD desenha a barra de recarga como
 * `1 - restante/total`, e sem o total ele so teria o numero absoluto (que nao
 * diz se 3s e quase pronto ou o comeco da conta). Envolve `scaledCooldown` em
 * vez de exporta-la crua porque a Velocidade que conta e a EFETIVA (status e
 * clima entram), e deixar isso pro chamador seria mais um lugar pra esquecer.
 */
export function cooldownTotalDoGolpe(entity: WorldEntity, ability: Ability, clima: ClimaTipo | null = null): number {
  return scaledCooldown(ability, velocidadeEfetiva(entity, clima))
}

/**
 * QUANTO TEMPO REALMENTE PASSA entre dois usos deste golpe, com esta
 * Velocidade — o numero que a ficha e a bolha do golpe mostram (PH-493).
 *
 * O QUE ESTAVA ERRADO. As duas telas escreviam `ability.cooldown` cru, e esse
 * campo e a recarga NOMINAL derivada do PP (`abilities.ts#cooldownFromPp`) —
 * antes de tudo que o combate faz com ela. Duas coisas mexem no numero, e as
 * duas o jogador sente:
 *
 *   1. VELOCIDADE. `scaledCooldown` divide pela Velocidade sobre a referencia
 *      de 100. Um POKE de Velocidade 200 recarrega na METADE do tempo escrito,
 *      um de Velocidade 50 no DOBRO. A ficha nem citava o atributo.
 *   2. O TURNO. Toda acao passa por `globalCooldown = MIN_ACTION_GAP` (o turno,
 *      3s desde a PH-376), entao NENHUM golpe sai antes disso, por mais rapido
 *      que ele seja no papel. Golpe de recarga nominal 1,4s exibia "1.4s" e
 *      saia de 3 em 3 segundos — mais que o DOBRO do prometido, e essa e a
 *      queixa que o dono do projeto trouxe.
 *
 * O `Math.max` e nao a soma pelo mesmo motivo de `segundosAtePoderUsar`: os
 * dois relogios correm ao mesmo tempo, e quem manda e o maior.
 *
 * `velocidade` entra crua em vez de uma `WorldEntity` porque os dois maiores
 * leitores nao tem entidade nenhuma: a ficha do golpe na tela de Status e a
 * bolha do slot recebem uma `PokeInstance`. Quem tem a entidade viva passa
 * `velocidadeEfetiva(...)` e ve o numero COM paralisia, estagio e clima; quem
 * so tem a instancia passa `poke.stats.speed` e ve o caso neutro — a mesma
 * escolha que a lista de efeitos do tooltip ja faz ("o tooltip e lido antes de
 * escolher o golpe, e nesse instante nao existe estagio atual").
 */
export function recargaEfetivaDoGolpe(ability: Ability, velocidade: number): number {
  return Math.max(scaledCooldown(ability, velocidade), MIN_ACTION_GAP)
}

/**
 * PH-176: arma o cooldown do golpe. Chamado em 3 pontos, nunca no disparo
 * incondicional (era assim ate esta leva, em paralelo com a animacao
 * inteira):
 *
 *  1. Golpe ERROU (`executePlayerAction`/`executeEnemyAction`) — nao ha
 *     "pouso" pra esperar, o erro ja e instantaneo.
 *  2. AOE sem NENHUM alvo no raio (`executePlayerAction`) — mesmo caso, e um
 *     erro na pratica.
 *  3. `resolveHit`, guardado por `isAbilityReady` — golpe em area gera varios
 *     `pendingHits` (um por alvo) pro MESMO uso; so a PRIMEIRA resolucao
 *     encontra a habilidade "pronta" e arma, as seguintes ja veem em cooldown
 *     e pulam. Cobre o caso comum (1 alvo) e a area sem repetir a chamada.
 */
function armarCooldown(entity: WorldEntity, ability: Ability, world: WorldState): void {
  startCooldown(entity, ability.id, scaledCooldown(ability, velocidadeEfetiva(entity, world.clima?.tipo ?? null)) * fatorDeRecarga(world, entity, ability))
}

/**
 * Quanto a Velocidade pode encurtar ou alongar a parte da recarga que passa do
 * turno (19/10/2026). Sem limite, um POKE de Velocidade 6 (nivel 1) esperava
 * ~16x: um golpe de PP 25 levaria mais de 20 s. Rapido no maximo corta pela
 * metade; lento no maximo dobra.
 */
export const FATOR_DE_VELOCIDADE_MIN = 0.5
export const FATOR_DE_VELOCIDADE_MAX = 2

function scaledCooldown(ability: Ability, speed: number): number {
  if (ability.id === STRUGGLE.id) return BASE_ATTACK_INTERVAL
  // O turno e fixo; a Velocidade so escala o que passa dele (golpe de PP baixo).
  const nominal = ability.cooldown ?? 0
  const alemDoTurno = Math.max(0, nominal - TURNO_SEGUNDOS)
  const fator = Math.min(FATOR_DE_VELOCIDADE_MAX, Math.max(FATOR_DE_VELOCIDADE_MIN, SPEED_REFERENCE / Math.max(1, speed)))
  return Math.min(nominal, TURNO_SEGUNDOS) + alemDoTurno * fator
}

// A Velocidade que conta pro cooldown, ja com o efeito de status. Paralisia
// corta pela metade na Gen VII (era 75% antes) — e aqui, onde Velocidade vira
// ritmo de acao, isso significa literalmente agir na metade da frequencia.
//
// Quick Feet (Fase 12): com QUALQUER status alterado ativo, da +50% de
// Velocidade E IGNORA o multiplicador normal do status (nos jogos reais isso
// existe justamente pra apagar o corte de paralisia — um POKE paralisado com
// Quick Feet fica mais rapido do que o normal, nao mais lento).
export function velocidadeEfetiva(entity: WorldEntity, clima: ClimaTipo | null = null): number {
  const trait = traitDoPoke(entity.poke)
  // Chlorophyll (sol), Swift Swim (chuva) e Sand Rush (areia) DOBRAM a
  // Velocidade. `clima` e opcional pra todo chamador antigo continuar valido —
  // sem ele o multiplicador e 1, que e exatamente o comportamento anterior.
  // Choice Scarf e Quick Powder entram no mesmo fator.
  const porClima = multiplicadorDeVelocidadePorTrait(trait, clima)
    * (efeitoDoItem(entity)?.atributos?.speed ?? 1)
    * multiplicadorDeAtributoTemporario(entity, 'speed')
  if (trait === 'quick_feet' && entity.poke.status) {
    return entity.poke.stats.speed * 1.5 * porClima * multiplicadorDeStat(entity.estagios, 'speed')
  }
  return entity.poke.stats.speed
    * multiplicadorDeVelocidade(entity.poke.status?.tipo ?? null)
    * porClima
    * multiplicadorDeStat(entity.estagios, 'speed')
}

// Dano que o POKE causa em si mesmo quando confuso: golpe fisico SEM TIPO de
// poder 40, sem critico e sem STAB (Bulbapedia). Passa pelo mesmo DAMAGE_BASE
// do resto do combate, usando o proprio Ataque contra a propria Defesa.
function danoDeConfusao(entity: WorldEntity, poder: number): number {
  if (poder <= 0) return 0
  const p = entity.poke
  return Math.max(1, Math.round(formulaEngine.eval('DAMAGE_BASE', {
    level: p.level, power: poder, atk: p.stats.atkFis, def: p.stats.def,
  })))
}

function averageIv(ivs: PokeInstance['ivs'] | undefined): number {
  const vals = ivs ? Object.values(ivs) : []
  if (!vals.length) return 0
  return vals.reduce((sum, v) => sum + v, 0) / vals.length
}

// Roll real de Magnitude Gen2: 7 magnitudes possiveis (4-10), cada uma com
// sua propria probabilidade e poder fixo.
const MAGNITUDE_TABLE = [
  { chance: 5, power: 10 }, { chance: 10, power: 30 }, { chance: 20, power: 50 },
  { chance: 30, power: 70 }, { chance: 20, power: 90 }, { chance: 10, power: 110 },
  { chance: 5, power: 150 },
]
function rollMagnitudePower(rng: Rng): number {
  let roll = nextFloat(rng) * 100
  for (const tier of MAGNITUDE_TABLE) {
    if (roll < tier.chance) return tier.power
    roll -= tier.chance
  }
  return MAGNITUDE_TABLE[MAGNITUDE_TABLE.length - 1].power
}

// Reversal/Flail: poder sobe conforme o hp restante do proprio usuario cai.
function hpRatioPower(attackerPoke: PokeInstance): number {
  const ratio = Math.max(0, attackerPoke.hp) / attackerPoke.stats.hp
  if (ratio <= 0.04) return 200
  if (ratio <= 0.09) return 150
  if (ratio <= 0.16) return 100
  if (ratio <= 0.32) return 80
  if (ratio <= 0.48) return 40
  return 20
}

// O 4o resultado real de Present (curar o alvo) nao tem equivalente neste
// motor (nao existe mecanica de curar o oponente) — suas chances sao
// dobradas proporcionalmente nos 3 tiers de dano em vez disso.
function rollPresentPower(rng: Rng): number {
  const roll = nextFloat(rng)
  if (roll < 0.4) return 40
  if (roll < 0.7) return 80
  return 120
}

// Este elenco usa IVs em escala 0-31 (convencao Gen3+), nao os DVs 0-15 que
// a formula real de tipo/poder de Hidden Power da Gen2 le — sem dado DV pra
// derivar um tipo "real", mantem o placeholder NORMAL da planilha e so
// deixa o poder dinamico (faixa 30-70, escalado por quao perto do maximo
// esta a media de IV do POKE), documentado como simplificacao deliberada,
// nao port fiel da formula Gen2.
function hiddenPowerPower(attackerPoke: PokeInstance): number {
  return 30 + Math.round((averageIv(attackerPoke.ivs) / 31) * 40)
}

// Psywave real Gen1/2: dano aleatorio entre ~0.5x-1.5x o nivel do usuario,
// ignorando ATK/DEF por completo.
function psywaveDamage(rng: Rng, attackerPoke: PokeInstance): number {
  return Math.max(1, Math.round(attackerPoke.level * randRange(rng, 0.5, 1.5)))
}

// Gyro Ball: quanto mais LENTO o usuario em relacao ao alvo, mais forte. Teto
// de 150 como nos jogos. Usa a Velocidade EFETIVA (estagio, status, clima) —
// senao Scary Face num alvo rapido nao mudaria nada num golpe que existe
// justamente pra isso.
function gyroBallPower(attackerEntity: WorldEntity, defenderEntity: WorldEntity): number {
  const minha = Math.max(1, velocidadeEfetiva(attackerEntity))
  const dela = Math.max(1, velocidadeEfetiva(defenderEntity))
  return Math.min(150, Math.floor(25 * dela / minha) + 1)
}

// Electro Ball: o inverso do Gyro Ball — quanto mais RAPIDO o usuario em
// relacao ao alvo, mais forte. Faixas da Gen VI/VII.
function electroBallPower(attackerEntity: WorldEntity, defenderEntity: WorldEntity): number {
  const minha = Math.max(1, velocidadeEfetiva(attackerEntity))
  const dela = Math.max(1, velocidadeEfetiva(defenderEntity))
  const razao = minha / dela
  if (razao >= 4) return 150
  if (razao >= 3) return 120
  if (razao >= 2) return 80
  if (razao > 1) return 60
  return 40
}

// Wring Out / Crush Grip: poder proporcional ao HP que o ALVO ainda tem.
function wringOutPower(defenderPoke: PokeInstance): number {
  const fracao = Math.max(0, defenderPoke.hp) / defenderPoke.stats.hp
  return Math.max(1, Math.floor(120 * fracao))
}

// Punishment: +20 de poder por estagio POSITIVO do alvo, base 60, teto 200 —
// o golpe que pune quem passou a luta se fortalecendo.
function punishmentPower(defenderEntity: WorldEntity): number {
  const positivos = Object.values(defenderEntity.estagios)
    .reduce((soma, n) => soma + Math.max(0, n ?? 0), 0)
  return Math.min(200, 60 + 20 * positivos)
}

// PESO, em kg. Vem do catalogo (`pesoHg` da PokeAPI, em hectogramas — Machamp =
// 1300 = 130,0 kg), dividido por 10 aqui porque as tabelas dos jogos sao todas
// escritas em kg. Ver scripts/fetch-usum-catalog.js.
//
// HEAVY METAL / LIGHT METAL (PH-332) dobram e reduzem a metade o peso, e por
// isso vivem AQUI e nao numa tabela de dano: peso nao e um multiplicador, e uma
// ENTRADA de tres tabelas de poder (Low Kick pela faixa do alvo, Heavy Slam pela
// razao entre os dois, Heat Crash igual). Aplicar o dobro em cada uma delas
// seria a mesma conta escrita tres vezes.
//
// As duas ja existiam no catalogo de habilidades (`light_metal` tem 6 donos); o
// que faltava era alguem consultar. Sem isso as duas eram texto na ficha e mais
// nada — o modo de falha que `traitInfo.ts` existe pra denunciar.
function pesoEmKg(poke: PokeInstance): number {
  const bruto = SPECIES[poke.speciesId].pesoHg / 10
  const trait = traitDoPoke(poke)
  if (trait === 'heavy_metal') return bruto * 2
  if (trait === 'light_metal') return bruto / 2
  return bruto
}

// Low Kick: poder pela faixa de peso do ALVO. Tabela da Gen III em diante,
// identica no Ultra Sun.
function lowKickPower(defenderPoke: PokeInstance): number {
  const kg = pesoEmKg(defenderPoke)
  if (kg >= 200) return 120
  if (kg >= 100) return 100
  if (kg >= 50) return 80
  if (kg >= 25) return 60
  if (kg >= 10) return 40
  return 20
}

// Heavy Slam: poder pela RAZAO entre o peso de quem usa e o do alvo — quanto
// mais pesado que o alvo, mais forte. Mesmas faixas dos jogos.
function heavySlamPower(attackerPoke: PokeInstance, defenderPoke: PokeInstance): number {
  // Peso do alvo nunca e 0 no catalogo (o menor e Gastly, 0,1 kg), mas o guard
  // fica: uma divisao por zero aqui viraria Infinity e depois NaN de dano, que
  // e o tipo de coisa que aparece como "golpe que nao faz nada" em vez de erro.
  const razao = pesoEmKg(attackerPoke) / Math.max(0.1, pesoEmKg(defenderPoke))
  if (razao >= 5) return 120
  if (razao >= 4) return 100
  if (razao >= 3) return 80
  if (razao >= 2) return 60
  return 40
}

export const DYNAMIC_POWER_ABILITIES: Record<string, (rng: Rng, attackerPoke: PokeInstance, defenderPoke: PokeInstance, attackerEntity: WorldEntity, defenderEntity: WorldEntity) => number> = {
  grass_knot: (_rng, _a, defenderPoke) => lowKickPower(defenderPoke),
  fling: () => 30,
  // Não há amizade no jogo: ambos usam o teto de poder, explicitado na Wiki.
  return: () => 102,
  frustration: () => 102,
  magnitude: (rng) => rollMagnitudePower(rng),
  reversal: (_rng, attackerPoke) => hpRatioPower(attackerPoke),
  flail: (_rng, attackerPoke) => hpRatioPower(attackerPoke),
  present: (rng) => rollPresentPower(rng),
  hidden_power: (_rng, attackerPoke) => hiddenPowerPower(attackerPoke),
  // PH-69: os quatro abaixo vinham do catalogo com `power: 0` e ficaram fora
  // desta tabela, entao `isDamagingAbility` era falso e `pickAbilityDaFila`
  // pulava eles em TODA rotacao — slot morto, e a descricao prometendo dano.
  gyro_ball: (_rng, _a, _d, attackerEntity, defenderEntity) => gyroBallPower(attackerEntity, defenderEntity),
  electro_ball: (_rng, _a, _d, attackerEntity, defenderEntity) => electroBallPower(attackerEntity, defenderEntity),
  wring_out: (_rng, _a, defenderPoke) => wringOutPower(defenderPoke),
  punishment: (_rng, _a, _d, _attackerEntity, defenderEntity) => punishmentPower(defenderEntity),
  // Os dois de PESO. O dado nao existia — `pesoHg` foi adicionado ao catalogo
  // nesta mesma leva (fetch-usum-catalog.js), direto da PokeAPI.
  low_kick: (_rng, _a, defenderPoke) => lowKickPower(defenderPoke),
  heavy_slam: (_rng, attackerPoke, defenderPoke) => heavySlamPower(attackerPoke, defenderPoke),
}

// Counter/Mirror Coat refletem 2x o ultimo golpe daquela categoria que o
// PROPRIO usuario sofreu — o Counter real Gen2 so lembra "este turno";
// aproximado aqui como uma janela recente curta, ja que o combate nao e
// estritamente por turno. Sem nada recente pra refletir, o Counter real so
// falha (0 de dano), mas um golpe hard-0 que a IA de um auto-battler
// idle poderia ranquear bem alto pareceria quebrado — entao o chamador
// (specialDamageFor) cai pra um hit comum em vez disso.
const COUNTER_MEMORY_WINDOW = 3 // segundos
function counterDamage(attackerEntity: WorldEntity, category: 'physical' | 'special'): number | null {
  const memory = attackerEntity.lastDamageTaken[category]
  if (memory.amount > 0 && memory.age <= COUNTER_MEMORY_WINDOW) return memory.amount * 2
  return null
}

export const FIXED_DAMAGE_ABILITIES: Record<string, (attackerPoke: PokeInstance, defenderPoke: PokeInstance, attackerEntity: WorldEntity, rng: Rng) => number | null> = {
  // horn_drill/fissure continuam aqui (a regra existe e funciona se o golpe
  // chegar), mas `isDamagingAbility` nao os deixa ser escolhidos enquanto nao
  // houver precisao — ver a nota em data/abilities.ts.
  seismic_toss: (attackerPoke) => attackerPoke.level,
  night_shade: (attackerPoke) => attackerPoke.level,
  dragon_rage: () => 40,
  super_fang: (_a, defenderPoke) => Math.max(1, Math.floor(defenderPoke.hp / 2)),
  horn_drill: (_a, defenderPoke) => defenderPoke.hp,
  fissure: (_a, defenderPoke) => defenderPoke.hp,
  psywave: (attackerPoke, _d, _e, rng) => psywaveDamage(rng, attackerPoke),
  counter: (_a, _d, attackerEntity) => counterDamage(attackerEntity, 'physical'),
  mirror_coat: (_a, _d, attackerEntity) => counterDamage(attackerEntity, 'special'),
  // METAL BURST (leva 12/2026): devolve 1,5x o maior dano recente, fisico ou especial.
  metal_burst: (_a, _d, attackerEntity) => {
    const f = attackerEntity.lastDamageTaken.physical
    const e = attackerEntity.lastDamageTaken.special
    const recente = Math.max(f.age <= COUNTER_MEMORY_WINDOW ? f.amount : 0, e.age <= COUNTER_MEMORY_WINDOW ? e.amount : 0)
    return recente > 0 ? Math.round(recente * 1.5) : null
  },
  // OHKO: implementados como Horn Drill e Fissure, e desligados como eles (OHKO_DESLIGADO).
  guillotine: (_a, defenderPoke) => defenderPoke.hp,
  sheer_cold: (_a, defenderPoke) => defenderPoke.hp,
  // PH-69, mesma historia do bloco de DYNAMIC_POWER: `power: 0` no catalogo,
  // fora desta tabela, logo pulados pra sempre pela fila.
  sonic_boom: () => 20,
  // Bide: o dobro do que levou enquanto aguentava. Nada levado = falha (0).
  bide: (_a, _d, attackerEntity) => (attackerEntity.danoDoBide ?? 0) * 2,
  // Endeavor iguala o HP do alvo ao do usuario. Alvo com HP menor ou igual:
  // devolve 0, que aqui e "o golpe falha" — e o comportamento real, e nao pode
  // devolver `null`, que a linha do Counter transforma num hit comum de 40.
  endeavor: (attackerPoke, defenderPoke) => Math.max(0, defenderPoke.hp - attackerPoke.hp),
  // Final Gambit: dano igual ao HP que o usuario tem. O CUSTO nao esta aqui, e
  // sim no bloco de auto-dano de resolveHit.
  final_gambit: (attackerPoke) => Math.max(1, attackerPoke.hp),
}

// GOLPE DE MULTIPLOS ACERTOS (PH-68): quantas vezes este uso vai bater.
//
// Distribuicao da Gen V+ (a mesma do Ultra Sun, que e a base de dados deste
// jogo): 2 e 3 acertos com 3/8 de chance cada, 4 e 5 com 1/8 cada. Golpe de
// contagem FIXA (min === max, ex. Double Kick) nao sorteia nada — e isso
// importa, porque um sorteio a mais aqui dessincronizaria a predicao do cliente
// da re-simulacao do servidor, que compartilham este mesmo `rng`.
const CHANCE_ACUMULADA_DE_ACERTOS: [number, number][] = [
  [2, 3 / 8], [3, 6 / 8], [4, 7 / 8], [5, 1],
]
function quantidadeDeAcertos(rng: Rng, ability: Ability, trait: TraitId | null = null): number {
  const min = ability.minHits ?? 1
  const max = ability.maxHits ?? 1
  if (max <= 1) return 1
  if (min === max) return min
  // SKILL LINK: sempre o maximo, sem sorteio (e sem gastar numero do RNG).
  if (trait === 'skill_link') return max
  const sorteio = nextFloat(rng)
  for (const [acertos, limite] of CHANCE_ACUMULADA_DE_ACERTOS) {
    if (acertos >= min && acertos <= max && sorteio < limite) return acertos
  }
  return max
}

// PODER CONDICIONAL (PH-70): golpe que "dobra de forca" contra um alvo em certa
// condicao. Vinha tudo do catalogo como golpe comum — a condicao esta na
// descricao da PokeAPI, em texto livre, e o gerador nao tem campo pra ela.
// Resultado: 11 golpes que prometiam dobrar nunca dobravam.
//
// Implementados so os que dependem de estado que ESTE motor tem. Ficaram de
// fora, de proposito: knock_off e acrobatics (item carregado), payback e
// stomping_tantrum (ordem de turno / golpe anterior ter falhado — nao existe
// ordem de turno aqui), retaliate e round (aliado, e a luta e sempre 1 contra
// N). Ver a mesma logica de DANO_POR_REGRA_NAO_IMPLEMENTADA em data/abilities.ts.
//
// Le o MESMO ponto do pipeline nos dois lados (computeDamage e estimateDamage):
// se so o dano real dobrasse, a IA do selvagem ranquearia o golpe pela metade do
// que ele faz e quase nunca o escolheria.
// Golpe que sorteia QUAL status tenta aplicar. `Ability.status` guarda um so, e
// Tri Attack tem tres — na geracao do catalogo os tres foram descartados
// (categoria PokeAPI `damage-ailment` com `status: null`) e o golpe virou dano
// puro. EXPORTADO pro teste poder conferir sem duplicar a lista.
export const STATUS_SORTEADO: Record<string, StatusCondition[]> = {
  tri_attack: ['burn', 'freeze', 'paralysis'],
}

const JANELA_DE_DANO_RECENTE = 3 // segundos, mesma janela do Counter
export const MULTIPLICADOR_CONDICIONAL: Record<string, (defenderEntity: WorldEntity) => number> = {
  // Brine: dobra contra alvo com metade do HP ou menos.
  brine: (d) => (d.poke.hp <= d.poke.stats.hp / 2 ? 2 : 1),
  // Hex: dobra contra alvo com qualquer status nao-volatil.
  hex: (d) => (d.poke.status ? 2 : 1),
  // Venoshock: dobra contra alvo envenenado.
  venoshock: (d) => (d.poke.status?.tipo === 'poison' ? 2 : 1),
  // Wake-Up Slap: dobra contra alvo dormindo. (Nos jogos ainda ACORDA o alvo
  // depois; isso nao esta implementado — dobrar o dano e a metade que muda o
  // resultado da luta, acordar so devolveria o turno pro inimigo.)
  wake_up_slap: (d) => (d.poke.status?.tipo === 'sleep' ? 2 : 1),
  // Assurance: dobra se o alvo JA levou dano recentemente. `lastDamageTaken`
  // existe pro Counter e serve exatamente pra isso; "neste turno" dos jogos vira
  // a mesma janela curta que o Counter usa, porque este combate nao e
  // estritamente por turno.
  assurance: (d) => {
    const recente = (categoria: 'physical' | 'special') => {
      const m = d.lastDamageTaken[categoria]
      return m.amount > 0 && m.age <= JANELA_DE_DANO_RECENTE
    }
    return recente('physical') || recente('special') ? 2 : 1
  },
}

function multiplicadorCondicional(ability: Ability, defenderEntity: WorldEntity): number {
  return MULTIPLICADOR_CONDICIONAL[ability.id]?.(defenderEntity) ?? 1
}

type SpecialDamage = { mode: 'dynamicPower'; power: number } | { mode: 'fixed'; amount: number } | null

// Devolve null (usa o `power` fixo do golpe pelo pipeline normal) ou uma das
// formas acima.
function specialDamageFor(rng: Rng, ability: Ability, attackerEntity: WorldEntity, defenderEntity: WorldEntity): SpecialDamage {
  const attackerPoke = attackerEntity.poke
  const defenderPoke = defenderEntity.poke

  const dynamic = DYNAMIC_POWER_ABILITIES[ability.id]
  if (dynamic) {
    return { mode: 'dynamicPower', power: dynamic(rng, attackerPoke, defenderPoke, attackerEntity, defenderEntity) }
  }

  const fixed = FIXED_DAMAGE_ABILITIES[ability.id]
  if (fixed) {
    const amount = fixed(attackerPoke, defenderPoke, attackerEntity, rng)
    if (amount === null) return { mode: 'dynamicPower', power: 40 } // Counter/Mirror Coat sem nada pra refletir
    return { mode: 'fixed', amount }
  }

  return null
}

// Estimativa aproximada de dano (sem crit, sem variacao de roll) usada so
// pra ranquear golpes candidatos contra um alvo especifico — espelha o
// pipeline de computeDamage menos os 2 passos aleatorios.
// Recebe o rng so pra DERIVAR um scratch: estimar dano nao pode consumir a
// sequencia principal. Ranquear candidatos e uma decisao interna da IA e o
// numero de candidatos varia por nivel/cooldown — se a estimativa gastasse
// sorteios, a sequencia que o servidor verifica dependeria de detalhes que nao
// sao eventos de jogo.  le o estado sem avanca-lo.
/**
 * PH-301: este golpe causa dano ZERO neste alvo por IMUNIDADE — nao "pouco
 * dano", nao "resistido": zero, sempre, enquanto o par golpe/alvo for este.
 *
 * As duas fontes sao as MESMAS que `estimateDamage` consulta nas primeiras
 * linhas dela (tabela de tipos e `resolverImunidadeDeTipo`), e a resposta e
 * separada em funcao propria porque quem pergunta nao quer um numero: quer
 * saber se vale gastar o turno. Usar `estimateDamage(...) === 0` no lugar
 * disto pegaria junto casos que NAO sao imunidade (poder condicional zerado,
 * golpe de status), e pular esses seria mudar estrategia, nao evitar
 * desperdicio.
 *
 * Nao muta nada: `aplicarEfeitos=false` e rng derivado, mesmo contrato de
 * leitura de `estimateDamage`.
 *
 * O TRAVAMENTO QUE ISTO EXISTE PRA FECHAR: o POKE do jogador escolhe golpe por
 * `pickAbilityDaFila`, que roda a fila na ordem e nunca perguntou se o golpe
 * pode causar dano. Um POKE monotipo contra um alvo imune aquele tipo (um
 * Charmander de 4 golpes de FOGO contra um Ponyta com Flash Fire, medido)
 * lanca golpe de 0 pra sempre. Com mob comum isso so ocupa um slot de spawn;
 * com o PROTETOR da sala, que e o unico inimigo em campo, a sala nunca avanca.
 */
export function golpeAnuladoPorImunidade(
  rng: Rng, attackerEntity: WorldEntity, defenderEntity: WorldEntity, ability: Ability,
): boolean {
  if (!isDamagingAbility(ability)) return false
  const defenderSpecies = SPECIES[defenderEntity.poke.speciesId]
  const [defType1, defType2] = tiposEfetivosParaEfetividade(defenderEntity, defenderSpecies)
  const efetividade = efetividadeConsiderandoRevelado(
    getEffectiveness(ability.type, defType1, defType2), ability, defenderEntity, defenderSpecies,
  )
  if (efetividade === 0) return true
  return resolverImunidadeDeTipo(
    deriveRng(rng.state, 'anulado-por-imunidade'), ability.type, defenderEntity, false,
    traitsDoConfronto(attackerEntity, defenderEntity).defensor,
  ).imune
}

// Inimigo de campo luta com o kit de selvagem por nivel; inimigo marcado
// `golpesProprios` (convidado do PvP, PH-539) luta com o que escolheu.
function usaKitDeSelvagem(entity: WorldEntity): boolean {
  return entity.kind === 'enemy' && !entity.golpesProprios
}

/**
 * PH-301: existe ALGUM golpe no arsenal deste atacante que causa dano neste
 * alvo? Usado em dois lugares que nao se enxergam: a escolha de golpe (pra so
 * pular golpe anulado quando ha alternativa) e o sorteio do protetor da sala
 * (pra nao entregar a sala um protetor que o POKE ativo nao consegue arranhar).
 */
export function podeDanificar(rng: Rng, attackerEntity: WorldEntity, defenderEntity: WorldEntity): boolean {
  const especie = SPECIES[attackerEntity.poke.speciesId]
  if (!especie) return true
  const golpes = golpesUtilizaveis(attackerEntity.poke, especie, usaKitDeSelvagem(attackerEntity))
    .map((id) => getAbility(id))
    .filter((a): a is Ability => a != null)
  const comDano = golpes.filter((a) => isDamagingAbility(a))
  // Arsenal sem nenhum golpe de dano nao e caso de imunidade — nao ha o que
  // filtrar, e responder `false` aqui faria o sorteio do protetor girar em
  // falso ate o teto de tentativas.
  if (comDano.length === 0) return true
  return comDano.some((a) => !golpeAnuladoPorImunidade(rng, attackerEntity, defenderEntity, a))
}

function estimateDamage(rng: Rng, attackerEntity: WorldEntity, defenderEntity: WorldEntity, ability: Ability): number {
  const attackerPoke = attackerEntity.poke
  const defenderPoke = defenderEntity.poke
  const attackerSpecies = SPECIES[attackerPoke.speciesId]
  const defenderSpecies = SPECIES[defenderPoke.speciesId]
  const [defType1, defType2] = tiposEfetivosParaEfetividade(defenderEntity, defenderSpecies)
  const effectivenessMultiplier = efetividadeConsiderandoRevelado(
    getEffectiveness(ability.type, defType1, defType2),
    ability, defenderEntity, defenderSpecies,
  )
  // Leitura, nao aplica efeito (`aplicarEfeitos=false`): estimar dano nao pode
  // curar/buffar de verdade, so responder "esse golpe seria inutil aqui" pra
  // IA nao rankear Terremoto contra um Levitate como se causasse dano.
  if (resolverImunidadeDeTipo(
    deriveRng(rng.state, 'estimate-imunidade'), ability.type, defenderEntity, false,
    traitsDoConfronto(attackerEntity, defenderEntity).defensor,
  ).imune) return 0
  if (effectivenessMultiplier === 0) return 0

  const special = specialDamageFor(deriveRng(rng.state, 'estimate'), ability, attackerEntity, defenderEntity)
  if (special && special.mode === 'fixed') return special.amount

  const isPhysical = resolveAbilityCategory(ability, attackerPoke) === 'physical'
  // Mesmo filtro de Neutralizing Gas / Mold Breaker do dano real: se a
  // estimativa lesse a habilidade crua, a IA ranquearia contando com um efeito
  // que o hit nao vai ter.
  const { atacante: attackerTraitEstimate, defensor: defenderTraitEstimate } = traitsDoConfronto(attackerEntity, defenderEntity)
  const itemAtk = efeitoDoItem(attackerEntity)
  const atk = (isPhysical ? attackerPoke.stats.atkFis : attackerPoke.stats.atkEsp)
    * multiplicadorDeAtaquePorTrait(attackerTraitEstimate, isPhysical, Boolean(attackerPoke.status), attackerPoke.status?.tipo === 'poison')
    * (itemAtk?.atributos?.[isPhysical ? 'atkFis' : 'atkEsp'] ?? 1)
    * multiplicadorDeAtributoTemporario(attackerEntity, isPhysical ? 'atkFis' : 'atkEsp')
  const def = (isPhysical ? defenderPoke.stats.def : defenderPoke.stats.defEsp)
    * multiplicadorDeDefesaPorTrait(defenderTraitEstimate, isPhysical, Boolean(defenderPoke.status))
    * multiplicadorDeAtributoTemporario(defenderEntity, isPhysical ? 'def' : 'defEsp')
  const poderBruto = special && special.mode === 'dynamicPower' ? special.power : ability.power
  // Sem o multiplicador de poder aqui, a IA ranquearia um golpe de 60 de poder
  // como pior que um de 80 mesmo com Technician transformando o primeiro em 90.
  // O clima nao entra na estimativa (ela nao recebe `world`), o que subestima
  // Sand Force — aceitavel: a estimativa so ordena golpes do MESMO atacante, e
  // o clima e igual pra todos eles.
  // O condicional entra na estimativa tambem: sem ele a IA ranquearia Hex/Brine
  // pela metade do dano que eles vao causar contra o alvo que esta na frente
  // dela, e praticamente nunca os escolheria.
  const power = poderBruto
    * multiplicadorDePoderPorTrait(attackerTraitEstimate, ability, null)
    * poderDoItem(itemAtk, ability, isPhysical)
    * multiplicadorCondicional(ability, defenderEntity)
  if (power === 0) return 0

  let dmg = formulaEngine.eval('DAMAGE_BASE', { level: attackerPoke.level, power, atk, def })

  const isStab = ehStab(attackerEntity, attackerSpecies, ability, attackerTraitEstimate)
  dmg *= multiplicadorDaLeva(attackerEntity, defenderEntity, ability, attackerTraitEstimate, effectivenessMultiplier, !isPhysical, false)
  if (isStab) dmg *= stabPorTrait(attackerTraitEstimate, STAB_MULTIPLIER)

  if (attackerTraitEstimate && LOW_HP_TRAIT_TYPE_MULTIPLIER[attackerTraitEstimate] === ability.type
    && attackerPoke.hp / attackerPoke.stats.hp < LOW_HP_TRAIT_HP_FRACTION) {
    dmg *= LOW_HP_TRAIT_MULTIPLIER
  }
  // Flash Fire: buff permanente-ate-fim-de-luta no ATACANTE (nao no
  // defensor), ligado quando ele mesmo absorveu um golpe FIRE antes — ver
  // resolverImunidadeDeTipo.
  if (attackerEntity.flashFireAtivo && ability.type === 'FIRE') dmg *= FLASH_FIRE_MULTIPLIER

  dmg *= effectivenessMultiplier
  // Espelha o dano real: Thick Fat/Dry Skin/Filter do lado do defensor,
  // Tinted Lens do lado do atacante. Sem isto a IA acha que Chama vale a pena
  // contra um Thick Fat que corta o dano dela pela metade.
  dmg *= multiplicadorDeDanoRecebidoPorTrait(defenderTraitEstimate, ability, effectivenessMultiplier)
  dmg *= multiplicadorDeDanoCausadoPorTrait(attackerTraitEstimate, effectivenessMultiplier)
  dmg *= danoDoItem(itemAtk, attackerEntity, ability, effectivenessMultiplier)
  // GOLPE DE MULTIPLOS ACERTOS (PH-68): a estimativa e por ACERTO, e o `power`
  // do catalogo desses golpes tambem. Sem multiplicar pela media de acertos, a
  // IA do selvagem ranquearia Fury Swipes (18 por acerto) como o pior golpe do
  // kit dele, e o overkill-guard da fila do jogador acharia que nenhum golpe
  // pronto mata o alvo quando o multi-acerto mataria. Media da distribuicao de
  // `quantidadeDeAcertos`: 3 acertos pro 2-5, e min pro de contagem fixa.
  const minHits = ability.minHits ?? 1
  const maxHits = ability.maxHits ?? 1
  const acertosMedios = maxHits <= 1 ? 1 : (minHits === maxHits ? minHits : 3)
  return dmg * acertosMedios
}

// Ate que estagio a IA se da ao trabalho de buffar/debuffar.
//
// O teto NAO e +6 de proposito. Cada uso de Danca das Espadas custa um turno
// inteiro, e o ganho por estagio cai rapido: de 0 pra +2 o Ataque dobra, de +4
// pra +6 sobe 33%. Sem teto o POKE gastaria seis turnos se preparando enquanto
// apanha — que e um jeito de perder a luta com a stat mais alta da hunt.
const ESTAGIO_ALVO_DA_IA = 2

// Teto de `estagioDeCritico` (Focus Energy) que a IA persegue. Nao e um valor
// arbitrario tipo ESTAGIO_ALVO_DA_IA: a formula de critico (computeDamage) usa
// `Math.pow(3, Math.min(3, critStagesTotal))`, entao qualquer total >= 3 JA
// SATURA no teto de 50% de chance (CRIT_CHANCE=1/24, 3^3=27 -> 27/24 > 0.5).
// Cada uso soma +2: comecando de 0, a IA usa em 0 (0<3), fica em 2, usa nao
// de novo (2<3), fica em 4 -- primeiro total >= 3, para. Um teto menor (ex:
// 2) pararia em 37.5% pra sempre sem nunca saturar; um teto maior (ex: 6)
// gastaria mais um turno inteiro depois de ja estar saturado.
const FOCUS_ENERGY_TETO_DA_IA = 3

/**
 * Vale a pena usar este golpe de APOIO puro (sem dano, sem status) agora?
 *
 * Cobre buff em si mesmo (Danca das Espadas), debuff no oponente (Rosnado) e
 * ARMADILHA DE CAMPO (Spikes/Toxic Spikes/Stealth Rock/Sticky Web). Nos dois
 * primeiros, so vale se o estagio ainda nao chegou no alvo da IA — repetir um
 * buff no teto e um turno jogado fora, e o jogador ve o POKE "dancando" em
 * vez de atacar. No terceiro, so vale enquanto o teto daquela armadilha (3
 * camadas de Spikes, 2 de Toxic Spikes, 1 flag de Stealth Rock/Sticky Web)
 * ainda nao foi atingido do lado INIMIGO.
 *
 * Focus Energy e Laser Focus NAO usam StatChange (contador/flag paralelos, ver
 * types.ts), entao caem fora do `ability.statChanges` generico abaixo e
 * precisam de um `if` proprio cada. Golpe de clima (Rain Dance/Sunny
 * Day/Hail/Sandstorm) entra pelo mesmo crivo: so vale usar se o clima ativo
 * agora NAO for o que este golpe ligaria — sem isso a IA repetiria Chuva a
 * cada cooldown com Chuva ja ativa, jogando o turno fora (e sobrescrevendo os
 * mesmos 5 turnos por cima dos que ja tinha).
 */
// Soma de todos os estagios de uma entidade — usada so pelas heuristicas
// abaixo (Haze/Psych Up) pra comparar "quem esta mais buffado" sem precisar
// somar stat a stat toda vez.
function somaDeEstagios(entity: WorldEntity): number {
  return Object.values(entity.estagios).reduce((soma: number, v) => soma + (v ?? 0), 0)
}

/**
 * GOLPE DE PROTECAO: Protect, Detect e Endure.
 *
 * Os tres anulam o resultado do golpe recebido, e por isso sao os unicos do
 * elenco que, repetidos, impedem a batalha de TERMINAR em vez de so mudar o
 * ritmo dela. O caso relatado pelo usuario era literalmente esse: um Kangaskhan
 * selvagem (que leva Endure no kit a partir do Nv50) parado em 1 de HP enquanto
 * o POKE do jogador batia nele por minutos.
 *
 * A REGRA QUE OS EQUILIBRA NOS JOGOS NAO E O PP — E A FALHA POR USO
 * CONSECUTIVO. Desde a Gen V, cada uso seguido bem-sucedido de um golpe de
 * protecao tem 1/2 da chance do anterior: 100%, 50%, 25%, 12,5%... Usar
 * QUALQUER outro golpe zera o contador. E o que impede exatamente este travamento
 * no jogo real, e nao o PP (que so limitaria depois de 10 usos).
 *
 * POR QUE NAO O PP: este motor nao gasta PP de proposito — o PP e a BASE DO
 * COOLDOWN (`abilities.ts#cooldownFromPp`), e um golpe de 5 PP ja recarrega em
 * 8s por causa disso. Contar usos aqui seria inventar um segundo significado pro
 * mesmo campo.
 */
export const PROTECAO_ABILITY_KEYS = new Set(['protect', 'detect', 'endure'])

/**
 * Chance de o golpe de protecao FUNCIONAR agora, dado quantas vezes seguidas ele
 * ja funcionou. 1 no primeiro uso, metade a cada repeticao.
 */
function chanceDeProtecao(entity: WorldEntity): number {
  return 1 / Math.pow(2, entity.protecoesSeguidas ?? 0)
}

/**
 * Zera o contador de protecoes seguidas quando o POKE usa OUTRA coisa.
 *
 * Chamado no momento do CAST (nao do acerto), pros dois lados, porque e assim
 * que os jogos contam: o que reseta e ter USADO outro golpe, acerte ele ou nao.
 */
function registrarUsoParaProtecao(entity: WorldEntity, ability: Ability): void {
  if (!PROTECAO_ABILITY_KEYS.has(ability.id)) entity.protecoesSeguidas = 0
}

/** Luta arrastada (cansacoDaLuta.ts): curar pela metade ou menos nao paga o turno. */
function curaAindaVale(entity: WorldEntity): boolean {
  return forcaDaCura(entity.tempoDeLuta) > 0.5
}

function golpeDeApoioUtil(
  world: WorldState,
  entity: WorldEntity,
  defenderEntity: WorldEntity,
  ability: Ability,
  golpesDeDanoProntos: Ability[],
  clima: ClimaTipo | null,
): boolean {
  // Golpes de disable/lock (Taunt/Spite/Disable/Encore/Torment): nenhum tem
  // `status` nem `statChanges` no catalogo, entao sem este bloco eles NUNCA
  // entrariam em statusPronto -- ficariam catalogados mas inalcancaveis pela
  // IA. So vale a pena se o efeito ainda vai pegar em algo (senao e um turno
  // jogado fora re-taunting quem ja esta calado, por exemplo).
  if (ability.id === 'taunt') return !(defenderEntity.silenciadoAte && defenderEntity.silenciadoAte > 0)
  if (ability.id === 'torment') return !(defenderEntity.tormentedUntil && defenderEntity.tormentedUntil > 0)
  if (ability.id === 'disable') {
    return !!defenderEntity.lastUsedAbilityId
      && !(defenderEntity.disabledAbilityUntil && defenderEntity.disabledAbilityUntil > 0)
  }
  if (ability.id === 'encore') {
    return !!defenderEntity.lastUsedAbilityId
      && !(defenderEntity.forcedAbilityUntil && defenderEntity.forcedAbilityUntil > 0)
  }
  if (ability.id === 'spite') return !!defenderEntity.lastUsedAbilityId

  // Golpes novos de tick volatil (leech_seed/curse/nightmare/ingrain/aqua_ring/
  // wish): nenhum usa `ability.status`/`statChanges`/`healPercent` do
  // catalogo — o efeito inteiro e custom (ver resolveHit) — entao a
  // heuristica de "vale a pena usar" tambem precisa ser custom por golpe.
  // SEM ISTO os 6 nunca sairiam do papel: `pickAbility` so considera um golpe
  // power:0 quando `ability.status` pega OU `golpeDeApoioUtil` diz sim — e
  // nenhum dos 6 tem `ability.status` setado.
  switch (ability.id) {
    case 'leech_seed': {
      if (defenderEntity.seeded) return false
      const especie = SPECIES[defenderEntity.poke.speciesId]
      return especie.type !== 'GRASS' && especie.type2 !== 'GRASS'
    }
    case 'curse': {
      // So vale se o alvo ainda nao tiver, e o atacante sobreviver ao custo
      // de 50% do proprio HP MAXIMO — sem este segundo check o POKE Ghost se
      // suicidaria toda vez que Curse saisse do cooldown.
      if (defenderEntity.curseDot) return false
      return entity.poke.hp > entity.poke.stats.hp * CURSE_SELF_MAX_HP_LOSS_PERCENT
    }
    case 'nightmare':
      // So e util se o alvo JA estiver dormindo agora — nao ha timer aqui pra
      // "esperar ele dormir depois".
      return !defenderEntity.nightmareDot && defenderEntity.poke.status?.tipo === 'sleep'
    case 'ingrain':
    case 'aqua_ring':
      return curaAindaVale(entity) && !entity.regenPercent && entity.poke.hp < entity.poke.stats.hp
    case 'wish':
      if (!curaAindaVale(entity)) return false
      // Mesmo limiar que healPercent usa embaixo (so vale gastar o turno se
      // realmente falta HP pra recuperar), com a fracao equivalente de Wish.
      return entity.poke.hp / entity.poke.stats.hp <= 1 - WISH_HEAL_PERCENT
    default:
      break
  }

  // Cura pura (Recover): so quando ha HP de verdade a recuperar. O limiar existe
  // pra o POKE nao gastar turno curando 5 de HP com a vida quase cheia.
  if (ability.healPercent) {
    return curaAindaVale(entity) && entity.poke.hp / entity.poke.stats.hp <= 1 - ability.healPercent / 100
  }
  // Escudo (Screen): so vale usar se o proprio escudo daquele golpe ainda nao
  // esta de pe — repetir Reflect com 4s restantes de 10s e turno jogado fora.
  const chaveDeEscudo = ESCUDO_ABILITIES[ability.id]
  if (chaveDeEscudo) {
    return (entity.escudos?.[chaveDeEscudo] ?? 0) <= 0
  }
  if (ability.id === 'aurora_veil') return (clima === 'granizo' || clima === 'neve')
    && ((entity.escudos?.reflect ?? 0) <= 0 || (entity.escudos?.lightScreen ?? 0) <= 0)
  if (ability.id === 'trick_room') return !(world.trickRoomRestante && world.trickRoomRestante > 0)
  if (ability.id === 'substitute') return !(entity.substitutoHp! > 0) && entity.poke.hp > entity.poke.stats.hp / 4
  if (ability.id === 'attract') return !(defenderEntity.atracaoRestante! > 0) && traitDoPoke(defenderEntity.poke) !== 'oblivious'
  if (ability.id === 'embargo') return !(defenderEntity.embargoRestante! > 0)
  if (ability.id === 'sleep_talk') return entity.poke.status?.tipo === 'sleep'
  if (['roar', 'quash', 'nature_power', 'fling'].includes(ability.id)) return true
  // Magnet Rise: self-buff sem statChanges (nao ativa nenhum estagio) — so
  // vale enquanto a imunidade a GROUND nao esta ativa nele mesmo. Sem esta
  // checagem o golpe nunca entraria em `statusPronto` (nao tem `.status` nem
  // `.statChanges`) e ficaria inerte mesmo escolhido pro moveset.
  if (ability.id === 'magnet_rise') {
    return !entity.imuneAoTipoVolatil || entity.imuneAoTipoVolatil.tipo !== 'GROUND'
  }
  // Odor Sleuth: so vale contra um alvo Fantasma ainda nao revelado — e o
  // unico caso em que ele desbloqueia dano de verdade (Normal/Lutador contra
  // Fantasma, ver REVELA_IMUNIDADE/efetividadeConsiderandoRevelado).
  if (ability.id === 'odor_sleuth') {
    const especieAlvo = SPECIES[defenderEntity.poke.speciesId]
    const ehFantasma = especieAlvo.type === 'GHOST' || especieAlvo.type2 === 'GHOST'
    return ehFantasma && defenderEntity.revelado !== 'ghost'
  }
  // Focus Energy: so vale enquanto o estagio de critico nao saturou (ver
  // FOCUS_ENERGY_TETO_DA_IA acima).
  if (ability.id === 'focus_energy') {
    return (entity.estagioDeCritico ?? 0) < FOCUS_ENERGY_TETO_DA_IA
  }
  // Laser Focus: so vale se tiver um golpe de DANO pronto pra render o
  // critico garantido no proximo turno — gastar o turno nisso sem golpe de
  // dano pronto pra seguir e um turno perdido esperando cooldown, o mesmo
  // raciocinio de "so abre status se o alvo for sobreviver" mais abaixo em
  // pickAbility.
  if (ability.id === 'laser_focus') {
    return golpesDeDanoProntos.length > 0
  }
  const climaDoGolpe = CLIMA_DO_GOLPE[ability.id]
  if (climaDoGolpe) return clima !== climaDoGolpe
  if (ability.hazard) {
    // So a IA do JOGADOR planta armadilha — ela mira o campo INIMIGO
    // (`world.enemyHazards`), que so faz sentido do lado de quem caca. O
    // selvagem nao tem conceito de "seu proprio lado" pra isto.
    if (entity.kind !== 'player') return false
    const hazards = world.enemyHazards
    switch (ability.hazard) {
      case 'spikes': return (hazards?.spikes ?? 0) < 3
      case 'toxic_spikes': return (hazards?.toxicSpikes ?? 0) < 2
      case 'stealth_rock': return !hazards?.stealthRock
      case 'sticky_web': return !hazards?.stickyWeb
    }
  }
  if (ability.statChanges && ability.statChanges.length) {
    const destino = ability.statTarget === 'self' ? entity : defenderEntity
    const proprio = destino === entity
    return ability.statChanges.some((m) => {
      const atual = destino.estagios[m.stat] ?? 0
      const abaixoDoAlvo = m.estagios > 0
        ? atual < ESTAGIO_ALVO_DA_IA
        : atual > -ESTAGIO_ALVO_DA_IA
      if (abaixoDoAlvo) return true
      // RENOVACAO PREVENTIVA (PH-419). Chegar no alvo deixava a IA parada ate o
      // prazo vencer, e ai o estagio caia de +2 pra 0 de uma vez — o POKE passava
      // a maior parte do tempo SEM o buff que a PH-418 promete, e o prazo virava
      // teto de uso em vez de duracao.
      //
      // O gatilho e o prazo da fonte DESTE golpe, e nao "tem fonte viva": num
      // auto-battler de campo aberto o atributo costuma ter fonte alheia junto
      // (Rosnado de selvagem em atkFis), e renovar olhando o prazo do debuff do
      // outro reaplicaria buff na hora errada.
      const prazo = prazoDaFonteDoGolpe(destino, m.stat, ability.id, proprio)
      return prazo != null && prazo <= FOLGA_DE_RENOVACAO_SEGUNDOS
    })
  }

  // Golpes de suporte da Fase 12: nao tem `statChanges`/`healPercent` no
  // catalogo (o efeito inteiro e hardcoded por id em resolveHit), entao cada
  // um precisa da propria heuristica de "vale usar agora" aqui.
  switch (ability.id) {
    case 'rest':
      return curaAindaVale(entity) && entity.poke.hp / entity.poke.stats.hp <= 0.5 && !entity.poke.status
    case 'belly_drum':
      // BELLY DRUM E A EXCECAO NOMEADA DA PH-419, e por preco, nao por gosto: ele
      // custa 50% do HP maximo e vai direto ao teto. Renovar preventivamente a
      // cada 18s mataria o POKE de graca, entao ele fica FORA da renovacao (esta
      // guarda vive no switch, que a renovacao nao alcanca) e ainda ganha a
      // condicao extra: nao entra se ja existe buff PROPRIO de Ataque de pe.
      return (entity.estagios.atkFis ?? 0) < ESTAGIO_MAXIMO
        && entity.poke.hp / entity.poke.stats.hp > 0.5
        && !temFontePropriaViva(entity, 'atkFis')
    case 'acupressure':
      return true // sempre sobe algum stat aleatorio em +2 — nunca e turno jogado fora
    case 'endure':
      return entity.poke.hp / entity.poke.stats.hp <= 0.25 && !entity.enduraAtiva
    case 'protect':
    case 'detect':
      return !entity.protegida
    case 'destiny_bond':
      return entity.poke.hp / entity.poke.stats.hp <= 0.15 && !entity.destinyBondAtiva
    case 'aromatherapy':
    case 'heal_bell':
      return Boolean(entity.poke.status)
    case 'yawn':
      return !defenderEntity.poke.status
    case 'heal_block':
      return !(defenderEntity.curaBloqueadaAte && defenderEntity.curaBloqueadaAte > 0)
    case 'soak':
      return defenderEntity.tipoForcado !== 'WATER'
    case 'perish_song':
      return entity.perishCountdown == null
    case 'lock_on':
    case 'mind_reader':
      return entity.miraGarantidaAlvoId !== defenderEntity.id
    case 'psycho_shift':
      return Boolean(entity.poke.status) && !defenderEntity.poke.status
    case 'guard_swap':
      return (defenderEntity.estagios.def ?? 0) + (defenderEntity.estagios.defEsp ?? 0)
        > (entity.estagios.def ?? 0) + (entity.estagios.defEsp ?? 0)
    case 'power_swap':
      return (defenderEntity.estagios.atkFis ?? 0) + (defenderEntity.estagios.atkEsp ?? 0)
        > (entity.estagios.atkFis ?? 0) + (entity.estagios.atkEsp ?? 0)
    case 'psych_up':
      return somaDeEstagios(defenderEntity) > somaDeEstagios(entity)
    case 'haze':
      return somaDeEstagios(entity) < 0 || somaDeEstagios(defenderEntity) > 0
    case 'pain_split':
      return defenderEntity.poke.hp > entity.poke.hp
    // --- Leva 12/2026: quando cada golpe novo vale o turno -----------------
    case 'rage_powder':
    case 'follow_me':
      // So o inimigo tem pra quem chamar a atencao (o jogador e quem escolhe alvo).
      return entity.kind === 'enemy' && !temEfeito(entity, 'follow_me')
        && entity.poke.hp / entity.poke.stats.hp > 0.5
    case 'transform':
      return !temEfeito(entity, 'transformado') && golpesDaEntidade(defenderEntity).some((id) => id !== 'transform')
    case 'mimic':
    case 'sketch': {
      const ultimo = defenderEntity.lastUsedAbilityId
      return !!ultimo && !GOLPES_FORA_DA_COPIA.has(ultimo) && !golpesDaEntidade(entity).includes(ultimo)
        && isDamagingAbility(getAbility(ultimo))
    }
    case 'mirror_move':
    case 'copycat':
    case 'me_first': {
      const ultimo = defenderEntity.lastUsedAbilityId ? getAbility(defenderEntity.lastUsedAbilityId) : null
      return !!ultimo && ultimo.power > 0 && !GOLPES_FORA_DA_COPIA.has(ultimo.id)
    }
    case 'metronome':
    case 'assist':
    case 'trump_card':
      // Sorteio/condicao: so quando nao ha golpe de dano pronto, pra nao trocar o certo pelo acaso.
      return golpesDeDanoProntos.length === 0
    case 'beat_up':
      return golpesDeDanoProntos.length === 0 || (entity.kind === 'player' && vivosNaEquipe() >= 3)
    case 'spit_up':
      return (entity.estagiosFonte?.def ?? []).some((f) => f.id === 'stockpile')
    case 'natural_gift':
      return berryDisponivel(entity) != null && golpesDeDanoProntos.length === 0
    case 'role_play': {
      const t = traitDoPoke(defenderEntity.poke)
      return !!t && !TRACE_NAO_COPIA.has(t) && t !== traitDoPoke(entity.poke) && entity.traitOriginal === undefined
    }
    case 'entrainment':
      return defenderEntity.traitOriginal === undefined && traitDoPoke(entity.poke) !== traitDoPoke(defenderEntity.poke)
    case 'gastro_acid':
      return defenderEntity.poke.trait !== TRAIT_ANULADA && traitDoPoke(defenderEntity.poke) != null
    case 'worry_seed':
      return traitDoPoke(defenderEntity.poke) !== 'insomnia' && defenderEntity.traitOriginal === undefined
    case 'imprison':
      return !temEfeito(entity, 'imprison')
    case 'reflect_type':
    case 'conversion':
    case 'conversion_2':
    case 'camouflage':
      return entity.tiposEmBatalha == null && (ability.id !== 'conversion_2' || !!defenderEntity.lastUsedAbilityId)
    case 'power_split':
      return defenderEntity.poke.stats.atkFis + defenderEntity.poke.stats.atkEsp > (entity.poke.stats.atkFis + entity.poke.stats.atkEsp) * 1.15
        && !entity.razaoDeAtributos?.atkFis
    case 'guard_split':
      return defenderEntity.poke.stats.def + defenderEntity.poke.stats.defEsp > (entity.poke.stats.def + entity.poke.stats.defEsp) * 1.15
        && !entity.razaoDeAtributos?.def
    case 'power_trick':
      return !temEfeito(entity, 'power_trick') && entity.poke.stats.def > entity.poke.stats.atkFis * 1.2
    case 'tailwind':
    case 'telekinesis':
    case 'helping_hand':
    case 'ally_switch':
    case 'spiky_shield':
    case 'quick_guard':
    case 'magic_coat':
    case 'snatch':
      return !temEfeito(entity, ability.id)
    case 'grudge':
      return !temEfeito(entity, 'grudge') && entity.poke.hp / entity.poke.stats.hp <= 0.3
    case 'refresh':
      return ['burn', 'poison', 'paralysis'].includes(entity.poke.status?.tipo ?? '')
    case 'spotlight':
      return !temEfeito(defenderEntity, 'spotlight')
    case 'after_you':
      return golpesDeDanoProntos.length === 0
    case 'spider_web':
    case 'block':
    case 'mean_look':
      return entity.kind === 'player' && !temEfeito(defenderEntity, 'sem_fuga')
    case 'baton_pass':
      return entity.kind === 'player' && vivosNaEquipe() > 1 && somaDeEstagios(entity) >= 2
    case 'healing_wish':
      return entity.kind === 'player' && vivosNaEquipe() > 1 && entity.poke.hp / entity.poke.stats.hp <= 0.15
    case 'gravity':
    case 'magic_room':
    case 'wonder_room':
    case 'water_sport':
    case 'mud_sport':
    case 'ion_deluge':
    case 'grassy_terrain':
    case 'electric_terrain':
      return !campoAtivo(ability.id) && campoVale(ability.id, entity, defenderEntity)
    case 'trick':
    case 'switcheroo':
      // Uma troca por luta: sem a guarda de `itemDaLuta`, os dois trocariam de volta pra sempre.
      return entity.itemDaLuta === undefined && itemNaLuta(entity) !== itemNaLuta(defenderEntity)
        && traitDoPoke(defenderEntity.poke) !== 'sticky_hold'
        && entity.kind === 'enemy' // o jogador nao abre mao do proprio item por iniciativa da IA
    case 'bestow':
      return false // dar o proprio item ao inimigo nunca e boa ideia pra IA
    case 'recycle':
      return temEfeito(entity, 'berry_comida')
    case 'flash':
      return (defenderEntity.estagios.accuracy ?? 0) > -2
    default:
      return false
  }
}

/** O efeito de campo ajuda quem o usa agora? Cada um pelo que faz. */
function campoVale(id: string, entity: WorldEntity, oponente: WorldEntity): boolean {
  const meus = golpesDaEntidade(entity).map(getAbility)
  const tipos = (lista: (Ability | null)[]) => new Set(lista.filter((a): a is Ability => !!a && a.power > 0).map((a) => a.type))
  switch (id) {
    case 'grassy_terrain': return tipos(meus).has('GRASS') || entity.poke.hp < entity.poke.stats.hp * 0.7
    case 'electric_terrain': return tipos(meus).has('ELECTRIC')
    case 'water_sport': return tipos(golpesDaEntidade(oponente).map(getAbility)).has('FIRE')
    case 'mud_sport': return tipos(golpesDaEntidade(oponente).map(getAbility)).has('ELECTRIC')
    case 'ion_deluge': return tipos(meus).has('NORMAL') && tipos(meus).has('ELECTRIC')
    case 'magic_room': return efeitoDoItem(oponente) != null
    case 'wonder_room': return entity.poke.stats.defEsp > entity.poke.stats.def * 1.2
    case 'gravity': return meus.some((a) => a != null && a.power > 0 && (a.accuracy ?? 100) < 90)
    default: return false
  }
}

/** A Berry que este POKE pode comer agora (nao comeu, ninguem o impede). */
function berryDisponivel(entity: WorldEntity) {
  if (temEfeito(entity, 'berry_comida') || temEfeito(entity, 'unnerve')) return null
  return efeitoDoItem(entity)?.berry ?? null
}

/**
 * Dano estimado JA DESCONTADA a chance de errar.
 *
 * `estimateDamage` responde "quanto isso tira se acertar", que era a pergunta
 * certa enquanto todo golpe sempre acertava. Com precisao valendo, ranquear por
 * ela faz o POKE escolher Blizzard (110 de poder, 70% de precisao) em vez de um
 * golpe de 100% quase tao forte — e perder o turno inteiro em 3 de cada 10
 * tentativas.
 *
 * Medido: so essa troca vale 15% das kills/hora numa hunt onde o jogador esta
 * muito acima do nivel, que e onde os golpes fortes e imprecisos dominam o
 * moveset.
 */
function danoEsperado(rng: Rng, atacante: WorldEntity, defensor: WorldEntity, ability: Ability): number {
  return estimateDamage(rng, atacante, defensor, ability) * ((ability.accuracy ?? 100) / 100)
}

/**
 * Dano esperado POR TURNO gasto: e o que a IA compara. Golpe de dois turnos tem
 * o dano limitado ao HP do alvo antes de dividir — senao ele venceria um golpe
 * que ja derruba o alvo na hora.
 */
function danoPorTurno(rng: Rng, atacante: WorldEntity, defensor: WorldEntity, ability: Ability, clima: ClimaTipo | null): number {
  const dano = danoEsperado(rng, atacante, defensor, ability)
  const turnos = turnosDoGolpe(ability.id, clima)
  if (turnos <= 1) return dano
  const valor = Math.min(dano, defensor.poke.hp) / turnos
  // Focus Punch contra quem pode revidar quase sempre e cancelado.
  const seguro = imobilizadoPorStatus(defensor) || (atacante.substitutoHp ?? 0) > 0
  return GOLPES_COM_PREPARO[ability.id]?.perdeSeApanhar && !seguro ? valor * 0.2 : valor
}

/**
 * Quanto os buffs/debuffs de atributo mudam este golpe. `estimateDamage` nao os
 * conta de proposito: ela so ordena golpes, e mexer la mudaria a escolha dos
 * selvagens e dos outros modos. A Tatica precisa deles: e o que ela compara.
 */
function fatorDosEstagios(de: WorldEntity, em: WorldEntity, ability: Ability): number {
  if (ability.id in FIXED_DAMAGE_ABILITIES) return 1
  const fisico = resolveAbilityCategory(ability, de.poke) === 'physical'
  return multiplicadorDeStat(de.estagios, fisico ? 'atkFis' : 'atkEsp')
    / multiplicadorDeStat(em.estagios, fisico ? 'def' : 'defEsp')
}

/** Quantos adversarios faltam ate a troca de sala ou o fim do time do outro lado. */
function alvosPelaFrente(world: WorldState, entity: WorldEntity): number {
  if (world.arena) {
    const { meuTime, rivalTime, indiceMeu, indiceRival } = world.arena
    return Math.max(1, entity.kind === 'player' ? rivalTime.length - indiceRival : meuTime.length - indiceMeu)
  }
  return world.sala ? Math.max(1, ABATES_POR_SALA - world.sala.abates) : Number.POSITIVE_INFINITY
}

/** O dano que a Tatica compara: conta clima e buffs, que `estimateDamage` ignora. */
function danoDaTatica(rng: Rng, de: WorldEntity, em: WorldEntity, base: Ability, climaCru: ClimaTipo | null): number {
  const clima = climaEfetivo(climaCru, traitsDoConfronto(de, em))
  const ability = golpeAjustadoPeloClima(base, clima)
  let fator = 1
  if (!(ability.id in FIXED_DAMAGE_ABILITIES)) {
    if (clima === 'sol' || clima === 'chuva') {
      const [favorecido, fraco] = clima === 'sol' ? ['FIRE', 'WATER'] : ['WATER', 'FIRE']
      if (ability.type === favorecido) fator = CLIMA_MULTIPLICADOR_FAVORECIDO
      else if (ability.type === fraco) fator = CLIMA_MULTIPLICADOR_DESFAVORECIDO
    }
    if (ability.id === 'solar_beam' && clima != null && clima !== 'sol') fator *= SOLAR_BEAM_SOB_CLIMA_RUIM
  }
  return danoPorTurno(rng, de, em, ability, clima) * fator * fatorDosEstagios(de, em, ability)
}

export type Effectiveness = 'normal' | 'immune' | 'super' | 'effective' | 'weak'

export interface DamageResult {
  amount: number
  effectiveness: Effectiveness
  effectivenessLabel: string | null
  isCrit: boolean
  /** De onde veio, quando nao foi um golpe recebido (veneno, recuo...). So a tela le. */
  causas?: string[]
}

// Pipeline de dano real Gen2: DAMAGE_BASE -> STAB -> efetividade de tipo ->
// crit -> variacao 85-100%. Golpes de dano fixo (ver specialDamageFor) vao
// direto pro valor bruto e pulam STAB/crit/variancia, igual ao real — mas
// ainda zerados por imunidade total de tipo.
// `DANO_VARIACAO_MINIMA` e o piso da formula DAMAGE_VARIATION da planilha
// ((floor(random()*16)+85)/100). Repetido aqui como constante, e nao lido de la,
// porque o que o modo pessimista precisa e o MINIMO da distribuicao — a formula
// so sabe sortear dentro dela.
const DANO_VARIACAO_MINIMA = 0.85

function computeDamage(rng: Rng, attackerEntity: WorldEntity, defenderEntity: WorldEntity, abilityBase: Ability, pessimista = false, clima: ClimaTipo | null = null, especialidadeNiveis: WorldState['especialidadeNiveis'] = null): DamageResult {
  const attackerPoke = attackerEntity.poke
  const defenderPoke = defenderEntity.poke
  const attackerSpecies = SPECIES[attackerPoke.speciesId]
  const defenderSpecies = SPECIES[defenderPoke.speciesId]
  // Neutralizing Gas e Mold Breaker resolvidos AQUI, uma vez, pra todo o resto
  // da funcao ler o valor ja filtrado — ver traitsDoConfronto.
  const { atacante: attackerTrait, defensor: defenderTrait } = traitsDoConfronto(attackerEntity, defenderEntity)
  const climaAtivo = climaEfetivo(clima, { atacante: attackerTrait, defensor: defenderTrait })
  // WEATHER BALL (PH-140): o clima troca o TIPO e o PODER do golpe, e as duas
  // coisas precisam valer antes da primeira leitura de `ability.type` — que
  // vem na proxima linha, na tabela de efetividade. Por isso a substituicao
  // acontece AQUI e nao mais pra baixo: STAB, imunidade de tipo, Flash Fire e
  // efetividade tem todos que enxergar o tipo novo.
  //
  // `climaEfetivo` e nao `clima` cru: sob Cloud Nine/Air Lock o clima existe
  // mas nao surte efeito, e Weather Ball volta a ser NORMAL sem bonus.
  const ability = golpeComTipoDaLeva(golpeAjustadoPeloClima(abilityBase, climaAtivo), attackerTrait)
  const [defType1, defType2] = tiposEfetivosParaEfetividade(defenderEntity, defenderSpecies)
  let effectivenessMultiplier = efetividadeConsiderandoRevelado(
    getEffectiveness(ability.type, defType1, defType2),
    ability, defenderEntity, defenderSpecies,
  )
  // Hit de verdade (`aplicarEfeitos=true`): imunidade de Trait/golpe zera o
  // multiplicador igual a imunidade natural de tipo, e AQUI de fato cura o
  // HP / sobe o estagio / liga `flashFireAtivo` quando a Trait pedir.
  if (resolverImunidadeDeTipo(rng, ability.type, defenderEntity, true, defenderTrait).imune) effectivenessMultiplier = 0
  // SCRAPPY: NORMAL e FIGHTING do portador acertam GHOST. E a UNICA coisa que
  // ela muda na tabela de tipos, dai o teste ser "isto zerou por causa do
  // fantasma?" e nao um recalculo geral. Mesmo efeito que Odor Sleuth/Foresight
  // conseguem pelo caminho de `revelado` (REVELA_IMUNIDADE acima), so que
  // permanente e sem gastar turno.
  if (attackerTrait === TRAIT_SCRAPPY && effectivenessMultiplier === 0
    && (ability.type === 'NORMAL' || ability.type === 'FIGHTING')) {
    const ehFantasma = defType1 === 'GHOST' || defType2 === 'GHOST'
    if (ehFantasma) {
      effectivenessMultiplier = getEffectiveness(
        ability.type,
        defType1 === 'GHOST' ? 'NORMAL' : defType1,
        defType2 === 'GHOST' ? null : defType2,
      )
    }
  }
  // Struggle nao tem tipo: acerta tudo com efetividade 1 (inclusive Fantasma).
  if (ability.id === STRUGGLE.id) effectivenessMultiplier = 1
  const special = specialDamageFor(rng, ability, attackerEntity, defenderEntity)
  const itemDoAtacante = efeitoDoItem(attackerEntity)

  let dmg: number
  let isCrit = false

  if (special && special.mode === 'fixed') {
    dmg = effectivenessMultiplier === 0 ? 0 : special.amount
  } else {
    const isPhysical = resolveAbilityCategory(ability, attackerPoke) === 'physical'
    // Estagios entram MULTIPLICANDO a stat crua, nao alterando-a: a ficha do
    // POKE continua mostrando o Ataque de verdade, e o buff some quando ele sai
    // de campo. E como os jogos fazem. Traits de Fase 12 (Huge/Pure Power,
    // Hustle, Guts, Marvel Scale) empilham do mesmo jeito, multiplicando a
    // stat crua.
    // UNAWARE dos dois lados: quem a tem IGNORA os estagios do oponente. Do
    // lado do atacante isso apaga os buffs de Defesa do alvo; do lado do
    // defensor, apaga os buffs de Ataque de quem bate nele. A stat crua
    // continua valendo — Unaware nao anula estagio, so nao enxerga.
    const estagiosDoDefensorValem = attackerTrait !== TRAIT_UNAWARE
    const estagiosDoAtacanteValem = defenderTrait !== TRAIT_UNAWARE
    const atk = (isPhysical ? attackerPoke.stats.atkFis : attackerPoke.stats.atkEsp)
      * (estagiosDoAtacanteValem ? multiplicadorDeStat(attackerEntity.estagios, isPhysical ? 'atkFis' : 'atkEsp') : 1)
      * multiplicadorDeAtaquePorTrait(attackerTrait, isPhysical, Boolean(attackerPoke.status), attackerPoke.status?.tipo === 'poison')
      // SOLAR POWER: +50% de Ataque Especial sob sol. O custo (1/8 do HP por
      // turno) e cobrado no tick de turno, nao aqui.
      * (attackerTrait === 'solar_power' && !isPhysical && climaAtivo === 'sol' ? SOLAR_POWER_BONUS : 1)
      * (itemDoAtacante?.atributos?.[isPhysical ? 'atkFis' : 'atkEsp'] ?? 1)
      * multiplicadorDeAtributoTemporario(attackerEntity, isPhysical ? 'atkFis' : 'atkEsp')
    const def = (isPhysical ? defenderPoke.stats.def : defenderPoke.stats.defEsp)
      * (estagiosDoDefensorValem ? multiplicadorDeStat(defenderEntity.estagios, isPhysical ? 'def' : 'defEsp') : 1)
      * multiplicadorDeDefesaPorTrait(defenderTrait, isPhysical, Boolean(defenderPoke.status))
      * (efeitoDoItem(defenderEntity)?.atributos?.[isPhysical ? 'def' : 'defEsp'] ?? 1)
      * multiplicadorDeAtributoTemporario(defenderEntity, isPhysical ? 'def' : 'defEsp')
    // PODER: Technician, Iron Fist, Reckless, Sheer Force, Sand Force.
    // Multiplica o poder ANTES de DAMAGE_BASE, como nos jogos — a diferenca
    // aparece de verdade porque DAMAGE_BASE tem divisao inteira no meio.
    const poderBruto = special && special.mode === 'dynamicPower' ? special.power : ability.power
    const power = poderBruto
      * multiplicadorDePoderPorTrait(attackerTrait, ability, climaAtivo)
      * poderDoItem(itemDoAtacante, ability, isPhysical)
      * multiplicadorCondicional(ability, defenderEntity)
      * (ability.id === 'facade' && ['burn', 'poison', 'paralysis'].includes(attackerPoke.status?.tipo ?? '') ? 2 : 1)

    // DAMAGE_BASE tem um +2 fixo na formula (Gen2 legitimo pra golpe de dano
    // real), mas golpe de status puro (power 0, sem dynamicPower/fixed) nao
    // pode causar esse chip damage silencioso.
    dmg = power === 0 ? 0 : formulaEngine.eval('DAMAGE_BASE', { level: attackerPoke.level, power, atk, def })

    // Queimadura corta o dano FISICO do atacante pela metade (Gen VII). Entra
    // aqui, e nao na stat de Ataque, exatamente como nos jogos desde a Gen IV:
    // "a burn now technically halves the damage a burned Pokemon does with
    // physical moves" — a diferenca importa porque a stat crua continua sendo
    // a exibida na ficha do POKE. Facade e a habilidade Guts ignoram o corte.
    if (isPhysical && ability.id !== 'facade' && attackerTrait !== 'guts') dmg *= multiplicadorDeDanoFisico(attackerPoke.status?.tipo ?? null)

    const isStab = ehStab(attackerEntity, attackerSpecies, ability, attackerTrait)
    dmg *= multiplicadorDaLeva(attackerEntity, defenderEntity, ability, attackerTrait, effectivenessMultiplier, !isPhysical, true)
    // ADAPTABILITY sobe o STAB de 1.5x pra 2x. Passa por `stabPorTrait` em vez
    // de um `if` solto pra o 1.5 continuar vindo da planilha (STAB_MULTIPLIER)
    // num lugar so.
    if (isStab) dmg *= stabPorTrait(attackerTrait, STAB_MULTIPLIER)

    if (attackerTrait && LOW_HP_TRAIT_TYPE_MULTIPLIER[attackerTrait] === ability.type
      && attackerPoke.hp / attackerPoke.stats.hp < LOW_HP_TRAIT_HP_FRACTION) {
      dmg *= LOW_HP_TRAIT_MULTIPLIER
    }
    // Flash Fire: buff permanente-ate-fim-de-luta no ATACANTE, ligado quando
    // ele mesmo absorveu um golpe FIRE antes (ver resolverImunidadeDeTipo).
    if (attackerEntity.flashFireAtivo && ability.type === 'FIRE') dmg *= FLASH_FIRE_MULTIPLIER

    dmg *= effectivenessMultiplier

    // Clima: Chuva/Sol -- entra depois da efetividade de tipo, igual ao
    // Multiscale logo abaixo (mais um multiplicador de "estado do combate"
    // empilhando sobre o resto). So mexe em golpe WATER/FIRE; qualquer outro
    // tipo passa ileso pelos dois climas.
    if (climaAtivo === 'chuva') {
      if (ability.type === 'WATER') dmg *= CLIMA_MULTIPLICADOR_FAVORECIDO
      else if (ability.type === 'FIRE') dmg *= CLIMA_MULTIPLICADOR_DESFAVORECIDO
    } else if (climaAtivo === 'sol') {
      if (ability.type === 'FIRE') dmg *= CLIMA_MULTIPLICADOR_FAVORECIDO
      else if (ability.type === 'WATER') dmg *= CLIMA_MULTIPLICADOR_DESFAVORECIDO
    } else if (climaAtivo === 'neve') {
      // NEVE (Gen 9, PH-140): +50% de DEFESA pra tipos ICE. Defesa, e nao
      // Defesa Especial — entao so corta golpe FISICO. Aplicado como divisao do
      // dano em vez de mexer no stat: o pipeline de dano deste motor le
      // `stats.def` uma vez la em cima, e um buff temporario de stat nao tem
      // onde morar sem inventar um campo novo.
      //
      // E o unico efeito da neve. Ela NAO tira HP por turno — quem faz isso e o
      // granizo (ver statusSystem#danoDeClimaPorTurno). Confundir os dois e o
      // erro mais provavel aqui.
      const ehGelo = defenderSpecies.type === 'ICE' || defenderSpecies.type2 === 'ICE'
      if (ehGelo && isPhysical) dmg /= NEVE_DEFESA_GELO
    }

    // SOLAR BEAM sob clima ruim: dano pela metade em QUALQUER clima que nao
    // seja sol nem ceu limpo — chuva, areia, granizo, neve e nevoa (PH-140).
    // Generalizado de proposito: a regra dos jogos nunca foi "so na nevoa", e
    // implementar so o caso novo deixaria o mesmo golpe com fidelidade
    // diferente dependendo de qual clima estivesse em campo.
    //
    // O outro lado da regra (sol dispensa o turno de carga) nao existe aqui:
    // este motor nao tem golpe de carga nenhum.
    if (ability.id === 'solar_beam' && climaAtivo != null && climaAtivo !== 'sol') {
      dmg *= SOLAR_BEAM_SOB_CLIMA_RUIM
    }

    // HABILIDADES QUE MEXEM NO DANO JA CALCULADO, depois da efetividade de tipo
    // (que duas delas leem) e junto com Multiscale, que e o mesmo tipo de
    // multiplicador "estado do confronto":
    //   defensor: Thick Fat (metade de FIRE/ICE), Dry Skin (+25% de FIRE),
    //             Filter/Solid Rock (-25% do super efetivo);
    //   atacante: Tinted Lens (dobro no pouco efetivo).
    dmg *= multiplicadorDeDanoRecebidoPorTrait(defenderTrait, ability, effectivenessMultiplier)
    dmg *= multiplicadorDeDanoCausadoPorTrait(attackerTrait, effectivenessMultiplier)
    dmg *= danoDoItem(itemDoAtacante, attackerEntity, ability, effectivenessMultiplier)

    // Especialidades (PH-198): bonus/reducao +1%/nivel (ate 5%) por tipo de
    // golpe, so no lado do JOGADOR — nunca no inimigo. Mesmo grupo de
    // multiplicador "estado do confronto" das linhas acima, so que o "estado"
    // aqui e progresso de longo prazo do jogador, nao a Trait do POKE em campo.
    if (attackerEntity.kind === 'player') dmg *= bonusDeAtaque(especialidadeNiveis, ability.type)
    if (defenderEntity.kind === 'player') dmg *= reducaoDeDefesa(especialidadeNiveis, ability.type)

    // Multiscale: HP do defensor CHEIO (nao so alto) corta o dano recebido
    // pela metade. Depois da efetividade de tipo, igual ao pipeline real —
    // um multiplicador de "estado do defensor" empilha sobre o resto.
    if (defenderTrait === 'multiscale' && defenderPoke.hp === defenderPoke.stats.hp) {
      dmg *= MULTISCALE_MULTIPLIER
    }

    // Reflect/Light Screen: escudo do DEFENSOR corta pela metade o dano da
    // categoria correspondente. Reflect cobre fisico, Light Screen cobre
    // especial — os dois podem estar de pe ao mesmo tempo sem se somar (cada
    // um so mexe na sua propria categoria).
    // INFILTRATOR atravessa Reflect/Light Screen (e Safeguard/Mist, ver
    // statusSystem). O escudo continua de pe pros outros golpes.
    const escudosValem = attackerTrait !== TRAIT_INFILTRATOR
    if (escudosValem && isPhysical && (defenderEntity.escudos?.reflect ?? 0) > 0) dmg *= 0.5
    if (escudosValem && !isPhysical && (defenderEntity.escudos?.lightScreen ?? 0) > 0) dmg *= 0.5

    // Estagio de critico: Slash/Razor Leaf e outros 16 golpes tem +1 estagio,
    // que na Gen VII e 1/8 em vez de 1/24. A tabela real vai ate +3 (1/2), mas
    // nenhum golpe deste elenco passa de +1 — o `Math.min` existe pra ela nao
    // virar um multiplicador solto se algum dia passar.
    //
    // Focus Energy soma `estagioDeCritico` (contador PARALELO, ver types.ts)
    // ao estagio do PROPRIO golpe antes do teto — mesma formula, so mais
    // estagio somado. O `Math.min(3, ...)` de baixo ja tampa os dois juntos.
    // SUPER LUCK soma +1 estagio de critico, na mesma conta do golpe e do Focus
    // Energy. SHELL ARMOR / BATTLE ARMOR sao o oposto e entram logo abaixo: nao
    // reduzem a chance, ZERAM a possibilidade.
    const critStagesTotal = (ability.critStages ?? 0)
      + (attackerEntity.estagioDeCritico ?? 0)
      + estagiosDeCriticoPorTrait(attackerTrait)
      + (itemDoAtacante?.estagiosDeCritico ?? 0)
    const chanceDeCritico = CRIT_CHANCE * Math.pow(3, Math.min(3, critStagesTotal))
    const imuneACritico = Boolean(defenderTrait && TRAIT_SEM_CRITICO_RECEBIDO.has(defenderTrait))

    // Lucky Chant: escudo do DEFENSOR ignora o sorteio inteiro E o critico
    // garantido de Laser Focus — nunca critico contra quem esta protegido,
    // nao so "chance reduzida".
    const protegidoPorLuckyChant = (defenderEntity.escudos?.luckyChant ?? 0) > 0

    // Laser Focus: flag de uso unico que forca o PROXIMO golpe de DANO
    // (power > 0) a sair critico garantido — bypass completo do roll e do
    // teto de 50% logo abaixo. So conta pra golpe de DANO de verdade: este
    // mesmo pipeline roda ate pra golpe de status (power 0, dmg fica 0), e
    // esse caso nao pode consumir a flag (ver types.ts#proximoGolpeCriticoGarantido).
    // Consumida mesmo se Lucky Chant bloquear o critico — senao a flag
    // ficaria pendurada pra sempre contra um defensor com o escudo de pe.
    // Nao gated por `pessimista` de proposito: e uma garantia determinada
    // pela propria entidade, nao um sorteio de sorte — pessimista so zera
    // ALEATORIEDADE (ver PH-15), e aplica identico nos dois modos, entao nao
    // quebra a invariante de "farm offline nunca renderiza melhor que ao vivo".
    const criticoGarantido = ability.power > 0 && attackerEntity.proximoGolpeCriticoGarantido === true
    if (criticoGarantido) attackerEntity.proximoGolpeCriticoGarantido = false
    if (protegidoPorLuckyChant || imuneACritico) {
      isCrit = false
    } else if (criticoGarantido) {
      isCrit = true
    } else {
      isCrit = pessimista ? false : rollChance(rng, Math.min(0.5, chanceDeCritico))
    }
    // SNIPER amplifica o proprio critico. Ver a nota em SNIPER_MULTIPLICADOR
    // sobre por que e uma multiplicacao SOBRE o CRIT_MULTIPLIER deste jogo, e
    // nao o "3x" literal dos jogos (que pressupoe critico base de 2x).
    if (isCrit) dmg *= CRIT_MULTIPLIER * (attackerTrait === 'sniper' ? SNIPER_MULTIPLICADOR : 1)

    dmg *= pessimista ? DANO_VARIACAO_MINIMA : formulaEngine.eval('DAMAGE_VARIATION', {}, rng)
  }

  let effectiveness: Effectiveness = 'normal'
  let effectivenessLabel: string | null = null
  if (effectivenessMultiplier === 0) {
    effectiveness = 'immune'
    effectivenessLabel = 'Imune!'
  } else if (effectivenessMultiplier > 2) {
    effectiveness = 'super'
    effectivenessLabel = 'Super efetivo!'
  } else if (effectivenessMultiplier > 1) {
    effectiveness = 'effective'
    effectivenessLabel = 'Efetivo!'
  } else if (effectivenessMultiplier < 1) {
    effectiveness = 'weak'
    effectivenessLabel = 'Pouco efetivo'
  }

  return {
    amount: effectivenessMultiplier === 0 || dmg === 0 ? 0 : Math.max(1, Math.round(dmg)),
    effectiveness,
    effectivenessLabel,
    isCrit,
  }
}

// Cor do numero de dano segue a efetividade de tipo. O CRITICO nao entra aqui
// de proposito (PH-131): os dois sao ortogonais — um hit pode ser critico E
// super efetivo — entao o critico usa canal proprio (tamanho + marca escrita,
// ver render/sprites.ts#drawDamageNumber) em vez de disputar a cor.
const EFFECTIVENESS_COLORS: Record<Effectiveness, string> = {
  super: '#ff8c1a',
  effective: '#ffe14d',
  normal: '#ffffff',
  // Era `#5a5a5a`: cinza escuro com contorno preto sobre cena escura de hunt,
  // ilegivel justamente no caso que o jogador mais precisa ler ("meu golpe nao
  // esta funcionando neste inimigo"). Continua o mais apagado da escala — a
  // leitura de "pouco dano" e o ponto —, agora acima do fundo.
  weak: '#8b98a8',
  immune: '#000000',
}

// Pedido explicito do dono do projeto (PH-560): o numero de dano ficava so
// 0,9s na tela, tempo curto demais pra ler no meio de um combate com varios
// POKEs. Sobe pra 2,8s — so o dano, nao os outros textos flutuantes
// (`abilityName`: mudanca de stat, "Truant!", "Perish Song!"), que nao foram
// pedidos e continuam com a duracao antiga.
const DURACAO_DO_NUMERO_DE_DANO_S = 2.8

// Texto de combate flutuante acima do alvo. Hits com rotulo de efetividade
// (ex: "Super efetivo!") desenham 2 linhas empilhadas, entao reservam 2
// slots de raia em vez de 1.
/**
 * Dois numeros que nascem quase juntos no MESMO alvo (varios selvagens batendo
 * no jogador no mesmo instante) se espaçam por esta folga — so no desenho. Sem
 * ela, os golpes de quem atacou junto liam como um borrao unico.
 */
const FOLGA_ENTRE_NUMEROS_DO_MESMO_ALVO = 0.12

function spawnDamageNumber(world: WorldState, target: WorldEntity, result: DamageResult, abilityId?: string, atraso = 0, lado?: 1 | -1): void {
  // Ultimo numero ainda por aparecer (ou recem-aparecido) neste alvo, vindo de
  // OUTRO golpe: o novo espera a folga atras dele. Os do mesmo golpe ja vem
  // escalonados por `atraso`.
  let delay = atraso
  if (atraso === 0) {
    for (const e of world.effects) {
      if (e.type !== 'damageNumber' || e.ownerId !== target.id) continue
      const faltaPraAparecer = e.delay - e.age
      if (faltaPraAparecer > -FOLGA_ENTRE_NUMEROS_DO_MESMO_ALVO) {
        delay = Math.max(delay, faltaPraAparecer + FOLGA_ENTRE_NUMEROS_DO_MESMO_ALVO)
      }
    }
  }
  world.effects.push(createWorldEffect(world.counters, {
    delay,
    type: 'damageNumber',
    x: target.x, y: target.y,
    targetX: target.x, targetY: target.y - target.radius - 40,
    color: EFFECTIVENESS_COLORS[result.effectiveness],
    duration: DURACAO_DO_NUMERO_DE_DANO_S,
    value: result.amount,
    effectiveness: result.effectiveness !== 'normal' ? result.effectiveness : undefined,
    effectivenessLabel: result.effectivenessLabel,
    // `isCrit` NAO soma raia: a marca de critico sai na MESMA linha do numero
    // (ver drawDamageNumber). Critico + super efetivo ja seriam 3 linhas de
    // texto flutuando sobre o alvo, e a raia e espaco disputado com o nome do
    // golpe e o texto de status.
    isCrit: result.isCrit || undefined,
    causas: result.causas,
    owner: target,
    laneSize: result.effectivenessLabel || result.causas?.length ? 2 : 1,
    // So desenho: o render atrasa o numero ate o impacto da coreografia do
    // golpe (render/vfx). A simulacao nunca le.
    abilityId,
    lado,
  }))
}

// BASIC_ATTACK e um unico objeto module-level compartilhado — mutar seu
// `.type` direto corromperia pra qualquer outra entidade usando ele no meio
// de outra luta. Isso monta um override por-ataque tipado pro tipo primario
// do atacante.

// Escolhe o golpe pronto (fora de cooldown) que causa mais dano no
// `defenderEntity`. Golpes de status/nao-dano (power 0) sao excluidos da
// selecao. Golpes que o jogador desligou manualmente (poke.disabledAbilities)
// tambem sao excluidos da auto-selecao — inimigos selvagens nunca tem esse
// campo setado, entao o filtro e um no-op pra eles.
// `aoeTargetCounter` e uma funcao (ability) => numero de alvos que um cast
// AOE atingiria, usada pra preferir AOE quando atingiria 2+ alvos.
// Ataque Basico e o Struggle deste jogo pro caminho GREEDY (inimigo): entra
// quando NENHUM dos golpes selecionados pode ser usado agora. Nos jogos
// reais Struggle dispara por falta de PP; aqui o cooldown E o PP, entao
// "todos em cooldown" e o mesmo estado. Sem isto, um POKE de poucos golpes de
// dano (Igglybuff tem 1, e Togepi/Unown/Forretress ficam perto disso)
// passaria metade dos turnos parado.
//
// SO PRO SELVAGEM desde 2026-08-18. O POKE do jogador escolhe os 4 golpes, e
// o Ataque Basico e um deles se ele quiser — dar de graca aqui devolveria por
// baixo o slot gratis que a leva tirou.
/** Struggle pronto? So e chamado quando o POKE nao tem golpe de dano e esgotou o PP. */
function tentarStruggle(entity: WorldEntity): Ability | null {
  return isAbilityReady(entity, STRUGGLE.id) ? STRUGGLE : null
}

// Selvagem nao tem `activeAbilities` escolhido por ninguem (ver
// data/activeAbilities.ts#activeAbilitiesSelvagem) — sem uma ORDEM com
// significado pra respeitar, mantem a heuristica antiga: golpe de maior dano
// esperado entre os prontos, com golpe de status entrando so quando vale a
// pena (ver golpeDeApoioUtil) e preferencia por AOE que atinge 2+ alvos.
/**
 * Golpe de status so vale se o alvo aguentar MAIS que isto de golpes do melhor
 * golpe de dano pronto (19/10/2026). Era 1 (so pulava contra quem morre num
 * golpe): Growl gastava metade dos turnos de um POKE de nivel baixo contra
 * selvagem que cai em dois Scratches.
 */
export const GOLPES_PRA_STATUS_VALER = 2

function pickAbilityGreedy(
  world: WorldState, entity: WorldEntity, defenderEntity: WorldEntity,
  prontos: Ability[], estaSilenciado: boolean, clima: ClimaTipo | null,
  aoeTargetCounter: (a: Ability) => number,
  /**
   * Jogador com a rotacao DESLIGADA (19/10/2026): "o golpe que mais causa dano
   * naquele inimigo" — golpe de status nunca entra (o POKE espera o golpe de
   * dano recarregar). Quem NAO tem golpe de dano nem chega aqui: cai no ramo
   * do PP/Struggle em `pickAbility`. O selvagem segue com a regra antiga.
   */
  soDano = false,
  /** Como comparar os golpes de dano. A Tatica conta clima e buffs. */
  comparar: typeof danoPorTurno = danoPorTurno,
): Ability | null {
  const rng = world.rng
  const ready = prontos.filter((ability) => isDamagingAbility(ability))
  if (soDano) estaSilenciado = true

  // ...MAS SO SE O ALVO FOR SOBREVIVER AO MELHOR GOLPE DE DANO.
  //
  // Sem essa condicao o POKE abre TODA luta com um golpe de status, inclusive
  // contra inimigo que ele mata em um golpe — e ai o status e um turno jogado
  // fora num alvo que nem chega a sofrer o efeito. Medido: sem a checagem, uma
  // hunt onde o jogador esta muito acima do nivel (Clareira Nv85) caiu de 1.308
  // para 997 kills/hora, um quarto do farm, porque metade dos turnos virava
  // abertura de status inutil.
  const statusPronto = estaSilenciado ? [] : prontos.filter((a) => (
    !isDamagingAbility(a) && (
      (a.status != null && statusVaiPegar(defenderEntity, a.status, a.id))
      || golpeDeApoioUtil(world, entity, defenderEntity, a, ready, clima)
    )
  ))
  if (statusPronto.length > 0) {
    // Dano CRU aqui, nao o esperado: a pergunta e "esse golpe mata se acertar?",
    // nao "quanto ele tira em media". Medido: com a comparacao errada, a hunt
    // de nivel alto caiu de 1.052 pra 796 kills/hora.
    const maiorDano = ready.reduce(
      (max, a) => Math.max(max, estimateDamage(rng, entity, defenderEntity, a)),
      0,
    )
    if (maiorDano * GOLPES_PRA_STATUS_VALER < defenderEntity.poke.hp) {
      return statusPronto.reduce((melhor, a) => (
        (a.statusChance ?? 0) > (melhor.statusChance ?? 0) ? a : melhor
      ))
    }
  }

  if (ready.length === 0) return null

  const aoeReady = ready.filter((a) => a.target === 'aoe' && aoeTargetCounter(a) >= 2)
  const pool = aoeReady.length > 0 ? aoeReady : ready
  return pool.reduce((best, a) => (
    comparar(rng, entity, defenderEntity, a, clima) > comparar(rng, entity, defenderEntity, best, clima) ? a : best
  ))
}

// POKE do jogador: percorre a rotacao NA ORDEM — `activeAbilities`, do jeito
// que o jogador ordenou na tela de golpes (ver data/activeAbilities.ts) —
// comecando de
// `entity.filaGolpeIndex`. Golpe da vez em cooldown/filtrado nao trava o
// turno — pula pro proximo da fila, sem avancar o indice (ele tenta de novo
// no proximo turno, e nao "perde a vez" pra sempre). So avanca o indice
// quando um golpe da fila e de fato escolhido.
//
// Pedido explicito do usuario: com golpes de buff/debuff/area no jogo agora,
// quem decide QUANDO usar cada um e o jogador pela ordem dos slots — nao mais
// uma IA que sempre repete os 1-2 golpes de maior dano esperado e deixa o
// resto do moveset parado.
//
// O Ataque Basico participa da fila como QUALQUER outro golpe, se o jogador
// tiver gasto um dos 4 slots nele. Quando esta na fila ele executa toda vez
// que a vez dele chega e nao esta em cooldown, mesmo com golpe forte pronto —
// custa DPS de proposito (cooldown curto e fixo rouba turno de golpe real), e
// isso agora e uma escolha do jogador, nao uma imposicao do motor.
function pickAbilityDaFila(
  world: WorldState, entity: WorldEntity, defenderEntity: WorldEntity,
  candidatos: Ability[], estaSilenciado: boolean, clima: ClimaTipo | null,
): Ability | null {
  const rng = world.rng
  const n = candidatos.length
  if (n === 0) return null
  const inicio = ((entity.filaGolpeIndex ?? 0) % n + n) % n
  // Ataque Basico FICA FORA desta conta mesmo agora que ele ocupa slot: o
  // cooldown dele e curto e fixo, entao ele quase sempre esta pronto, e
  // inclui-lo faria o overkill-guard abaixo concluir que SEMPRE ha dano letal
  // disponivel — nenhum golpe de status executaria nunca. O guard pergunta
  // "o alvo sobrevive ao meu melhor golpe?", e o Basico nao e resposta pra
  // isso em POKE nenhum.
  const prontosDeDano = candidatos.filter((a) => (
    isDamagingAbility(a) && isAbilityReady(entity, a.id)
  ))

  // PH-301: ha ALTERNATIVA a um golpe anulado por imunidade? A pergunta olha a
  // fila INTEIRA, nao so os golpes prontos: se o unico que funciona esta em
  // cooldown, esperar por ele e melhor que gastar o turno num golpe que causa
  // zero por definicao. Sem esta condicao, um POKE cujos golpes sao TODOS
  // anulados nao escolheria nada e ficaria parado sem nem tentar — trocar
  // "bate de graca" por "nao bate" nao e correcao.
  const temGolpeQueFunciona = candidatos.some(
    (a) => isDamagingAbility(a) && !golpeAnuladoPorImunidade(rng, entity, defenderEntity, a),
  )

  // So calcula (e so uma vez) se algum golpe de status da fila realmente
  // pedir a checagem de overkill abaixo.
  let maiorDanoCache: number | null = null
  const maiorDanoSePronto = () => {
    if (maiorDanoCache == null) {
      maiorDanoCache = prontosDeDano.reduce(
        (max, a) => Math.max(max, estimateDamage(rng, entity, defenderEntity, a)), 0,
      )
    }
    return maiorDanoCache
  }

  for (let passo = 0; passo < n; passo++) {
    const idx = (inicio + passo) % n
    const ability = candidatos[idx]
    if (!isAbilityReady(entity, ability.id)) continue
    // PH-301: golpe anulado por imunidade nao gasta turno enquanto houver outro
    // que funcione. A fila do jogador e uma ORDEM, nao um ranking — pular aqui
    // preserva a ordem escolhida e so tira da rotacao o que nao pode dar
    // resultado nenhum contra ESTE alvo. Ver `golpeAnuladoPorImunidade`.
    if (temGolpeQueFunciona && golpeAnuladoPorImunidade(rng, entity, defenderEntity, ability)) continue
    // NAO e `ability.power === 0`. Os 12 golpes de DANO SEM PODER BASE
    // (data/abilities.ts#DANO_SEM_PODER_BASE: Flail, Reversal, Seismic Toss,
    // Night Shade, Dragon Rage, Super Fang, Psywave, Magnitude, Present,
    // Hidden Power, Counter, Mirror Coat) tem `power` 0 no catalogo e o dano
    // deles nasce em `specialDamageFor`. Com a comparacao crua eles caiam
    // nesta perna de "golpe de status": nao tem `status`, nao valem como
    // apoio, e o `continue` logo abaixo os pulava — PARA SEMPRE, em toda
    // rotacao de POKE do jogador. Sintoma medido: Magikarp Nv30+ recebe Flail
    // no padrao (`activeAbilitiesPadrao` filtra por `isDamagingAbility`, que
    // os aceita), o slot aparecia cheio no HUD e o golpe nunca disparava.
    if (!isDamagingAbility(ability)) {
      // Mesma sanidade do caminho selvagem: nao gastar o turno com status que
      // nao vai pegar (Taunt/silencio, alvo ja com o status, buff saturado) —
      // isso e "golpe sem efeito nenhum agora", nao uma escolha estrategica.
      if (estaSilenciado) continue
      const statusVale = (ability.status != null && statusVaiPegar(defenderEntity, ability.status, ability.id))
        || golpeDeApoioUtil(world, entity, defenderEntity, ability, prontosDeDano, clima)
      if (!statusVale) continue
      // Mesmo overkill-guard do caminho selvagem: se um golpe de dano pronto
      // ja mata o alvo, nao abre com status na frente dele.
      if (maiorDanoSePronto() * GOLPES_PRA_STATUS_VALER >= defenderEntity.poke.hp) continue
    }
    entity.filaGolpeIndex = (idx + 1) % n
    return ability
  }
  return null
}

/** O arsenal desta entidade nao tem nenhum golpe de dano (so status)? */
function semGolpeDeDano(entity: WorldEntity): boolean {
  const especie = SPECIES[entity.poke.speciesId]
  return especie ? semGolpeDeDanoNoArsenal(entity.poke, especie, usaKitDeSelvagem(entity)) : false
}

function pickAbility(world: WorldState, entity: WorldEntity, defenderEntity: WorldEntity, aoeTargetCounter: (a: Ability) => number): Ability | null {
  // No meio de um golpe de dois turnos nao ha escolha: so falta terminar.
  const emPreparo = golpeEmPreparo(entity)
  if (emPreparo) return emPreparo
  const clima = world.clima?.tipo ?? null
  const attackerSpecies = SPECIES[entity.poke.speciesId]
  const disabled = entity.poke.disabledAbilities || {}
  // No maximo 4 golpes (+ o AOE de nivel 50 pro POKE do jogador). Selvagem usa
  // os 4 ultimos que a especie aprenderia naquele nivel, sem AOE — ver
  // data/activeAbilities.ts.
  // Cura pura gasta PP contado por alvo (19/10/2026): sem PP contra ESTE alvo,
  // sai dos candidatos. Ver engine/ppDeCura.ts.
  sincronizarAlvoDaCura(entity, defenderEntity.id)
  // IMPRISON do oponente: o que ELE conhece, este nao usa.
  const aprisionados = temEfeito(defenderEntity, 'imprison') ? new Set(golpesDaEntidade(defenderEntity)) : null
  const candidateIds = golpesDaEntidade(entity)
    .filter((id) => !disabled[id])
    .filter((id) => !aprisionados?.has(id))
    .filter((id) => { const a = getAbility(id); return !a || temPpDeCura(entity, a) })
    // Disable: golpe especifico temporariamente fora dos candidatos enquanto
    // o timer nao zera -- mesmo ponto de filtro do "desligado pelo jogador"
    // acima, so que temporario (ver types.ts#disabledAbilityId).
    .filter((id) => !(entity.disabledAbilityUntil && entity.disabledAbilityUntil > 0 && id === entity.disabledAbilityId))
    // Torment: nunca deixa repetir o ultimo golpe usado enquanto o timer nao
    // zera. Recalculado a cada chamada (nao fixado no momento do cast): "o
    // ultimo usado" muda de golpe a cada turno.
    .filter((id) => !(entity.tormentedUntil && entity.tormentedUntil > 0 && id === entity.lastUsedAbilityId))
    // Curse (variante Ghost): a variante pra outros tipos (buff proprio, sem
    // custo de HP) nao esta implementada neste motor — fora do tipo GHOST o
    // golpe fica descartado aqui mesmo, antes de golpeDeApoioUtil decidir se
    // "vale a pena". Sem precedente de golpe restrito por tipo neste arquivo
    // (conferido: nenhum outro golpe filtra `candidateIds` por tipo do
    // atacante) — checagem nova.
    .filter((id) => id !== 'curse' || attackerSpecies.type === 'GHOST' || attackerSpecies.type2 === 'GHOST')

  // Encore: enquanto o timer nao zera, SO o golpe forcado entra na escolha.
  // Se ele estiver em recarga, o POKE espera.
  const encoreAtivo = !!(entity.forcedAbilityUntil && entity.forcedAbilityUntil > 0 && entity.forcedAbilityId)
  const candidatosFinais = encoreAtivo
    ? candidateIds.filter((id) => id === entity.forcedAbilityId)
    : golpesQueOItemDeixa(entity, candidateIds)

  if (entity.poke.status?.tipo === 'sleep') {
    return candidatosFinais.includes('sleep_talk') && isAbilityReady(entity, 'sleep_talk')
      && !(entity.silenciadoAte! > 0) ? getAbility('sleep_talk') : null
  }

  // Taunt: enquanto silenciado, golpe de status nunca entra na escolha (nos
  // jogos, estar calado significa exatamente isso).
  const estaSilenciado = !!(entity.silenciadoAte && entity.silenciadoAte > 0) || itemVetaStatus(entity)

  const abilidadesFinais = candidatosFinais.map((id) => getAbility(id)).filter((a): a is Ability => a != null)

  // SEM GOLPE DE DANO (19/10/2026, fim do Ataque Basico): o POKE usa o que tem,
  // gastando PP contra o alvo atual, e so quando tudo esgota parte pro
  // Struggle — como no jogo original. Ver engine/ppDeCura.ts.
  // Lista VAZIA (tudo desligado de proposito) continua sendo "nao ataca":
  // Struggle e pra quem tem golpes e gastou o PP deles, nao pra quem nao tem.
  if (abilidadesFinais.length === 0) return null
  if (!abilidadesFinais.some((a) => isDamagingAbility(a))) {
    const comPp = abilidadesFinais.filter((a) => temPpDeCura(entity, a, true))
    if (comPp.length === 0) return tentarStruggle(entity)
    return comPp.find((a) => isAbilityReady(entity, a.id)) ?? null
  }
  const rotacaoDoJogador = abilidadesFinais

  // Rotacao DESLIGADA (padrao, 19/10/2026): o jogador tambem cai no "melhor
  // dano contra este inimigo", igual ao selvagem. Ligada: segue a fila dele.
  // Na arena (ginasio/PvP) cada POKE traz a escolha do slot, dos DOIS lados;
  // sem ela, vale a chave global do jogador no modo livre.
  const doPoke = 'poke' in entity ? entity.poke.rotacaoDeGolpes : undefined
  const segueFila = doPoke ?? (entity.kind === 'player' && world.rotacaoDeGolpes === true)
  // Tatica: na arena vale a escolha do slot, dos dois lados; no modo livre, a chave do jogador.
  const usaTatica = doPoke === undefined
    ? entity.kind === 'player' && world.tatica === true
    : !doPoke && entity.poke.tatica === true
  if (usaTatica && !estaSilenciado) {
    const danosProntos = abilidadesFinais.filter((a) => isDamagingAbility(a) && isAbilityReady(entity, a.id))
    const segundosPorTurno = world.mapDef?.encarada ? 2 * TURNO_SEGUNDOS : TURNO_SEGUNDOS
    const apoio = golpeDaTatica(
      entity, defenderEntity, abilidadesFinais,
      golpesDaEntidade(defenderEntity).map((id) => getAbility(id)).filter((a): a is Ability => a != null),
      {
        dano: (de, em, a, novo) => danoDaTatica(world.rng, de, em, a, novo ?? clima),
        segundosPorTurno,
        recarga: (a) => cooldownTotalDoGolpe(entity, a, clima) / segundosPorTurno,
        apoioUtil: (a) => (a.status != null && statusVaiPegar(defenderEntity, a.status, a.id, clima))
          || golpeDeApoioUtil(world, entity, defenderEntity, a, danosProntos, clima),
        climaDoGolpe: (a) => CLIMA_DO_GOLPE[a.id] ?? null,
        alvosPelaFrente: alvosPelaFrente(world, entity),
      },
    )
    if (apoio) return apoio
  }
  const escolhido = !segueFila
    ? pickAbilityGreedy(
      world, entity, defenderEntity,
      abilidadesFinais.filter((a) => isAbilityReady(entity, a.id)),
      estaSilenciado, clima, aoeTargetCounter,
      entity.kind === 'player' || usaTatica,
      usaTatica ? danoDaTatica : danoPorTurno,
    )
    : pickAbilityDaFila(
      world, entity, defenderEntity,
      rotacaoDoJogador,
      estaSilenciado, clima,
    )

  // Com golpe de dano, ninguem usa Struggle: golpe em recarga e esperar.
  return escolhido
}

// Contador no WorldState, nao em modulo — ver a nota em types.ts#WorldCounters.

// Comeca a pose e a FRASE do golpe (engine/partitura.ts) e devolve a linha do
// tempo dele. Mesmo caminho pro jogador e pro selvagem, livre e duelo.
function iniciarPoseDoGolpe(world: WorldState, atacante: PlayerEntity | EnemyEntity, ability: Ability, alvo?: WorldEntity): TempoDoGolpe {
  const duelo = world.mapDef?.encarada === true
  const area = ability.target === 'aoe'
  // A pose combina com o golpe (chute, soco, mordida...) quando a especie tem
  // a arte; senao e a de sempre do modo. Ver engine/poseDoGolpe.ts.
  const pose = poseDoGolpe(atacante.poke.speciesId, ability, duelo)
  const tempo = tempoDoGolpe(ability, duelo)
  const n = atacante.frasesDadas = (atacante.frasesDadas ?? 0) + 1
  triggerAttackAnim(atacante, area, alvo, duelo, tempo.pose, pose)
  const dx = alvo ? alvo.x - atacante.x : 0, dy = alvo ? alvo.y - atacante.y : 0
  atacante.frase = {
    n, partitura: tempo.partitura, idade: 0, tipo: ability.type, alvoId: alvo?.id ?? null,
    angulo: dx === 0 && dy === 0 ? null : Math.atan2(dy, dx), distancia: Math.hypot(dx, dy),
  }
  return tempo
}

/**
 * O POKE nao anda enquanto o proprio golpe nao bateu pela ultima vez — mesmo
 * que o alvo ja tenha caido e ele queira ir pro proximo (pedido do dono, 11/10).
 * Armada no DISPARO e fora do `silent`: o servidor re-simula o movimento e tem
 * que parar o POKE igual ao cliente. Golpe de status nao trava (nao tem
 * coreografia que fique pra tras); so a pose segura a posicao.
 * Substitui a trava fixa de 0,7 s depois do pouso (03/10).
 */
function travarAteOGolpeAcabar(atacante: PlayerEntity | EnemyEntity, ability: Ability, tempo: TempoDoGolpe): void {
  const trava = ability.target === 'aoe' ? isDamagingAbility(ability) : ability.power > 0
  if (trava && tempo.soltura > (atacante.travaDoGolpe ?? 0)) atacante.travaDoGolpe = tempo.soltura
}

/** Saiu o sorteio de quantos acertos o golpe multiplo tem: a frase cresce junto. */
function ajustarFraseAosAcertos(world: WorldState, atacante: PlayerEntity | EnemyEntity, ability: Ability, acertos: number): void {
  if (!atacante.frase || acertos <= 1) return
  const antes = tempoDoGolpe(ability, world.mapDef?.encarada === true)
  const agora = tempoDoGolpe(ability, world.mapDef?.encarada === true, acertos)
  atacante.frase.partitura = agora.partitura
  atacante.attackAnimTimer += agora.pose - antes.pose
  if (atacante.travaDoGolpe) atacante.travaDoGolpe += agora.soltura - antes.soltura
}

/** Segundos entre um acerto e o outro na tela, com a pausa de contato do meio. */
function intervaloEntreAcertos(p: Partitura): number {
  return p.impactos.length > 1 ? (p.impactos[1] - p.impactos[0] + PAUSA_DO_MEIO) / 1000 : 0.1
}

/** O golpe acertou: a frase ganha peso, e o VFX congela nas mesmas pausas que os corpos. */
function darPesoAFrase(world: WorldState, atacante: PlayerEntity | EnemyEntity, p: Partitura): void {
  const frase = atacante.frase!
  // Em area cada alvo resolve por si: vale o acerto mais pesado.
  const ordem: Record<Peso, number> = { comum: 0, forte: 1, climax: 2 }
  if (frase.partitura.pausas.length > 0 && ordem[frase.partitura.peso] >= ordem[p.peso]) return
  // Hit que esperou o do mais rapido (`esperaOMaisRapido`): a pausa ja passou, e
  // encaixa-la agora faria a cena voltar no tempo.
  if (frase.idade * 1000 > p.contato + FAISCA_ABRE) { frase.partitura = { ...p, pausas: [], duracao: p.fim }; return }
  frase.partitura = p
  const efeito = frase.efeitoId ? world.effects.find((e) => e.id === frase.efeitoId) : undefined
  if (efeito) efeito.pausas = p.pausas.map((q) => ({ em: (q.em - p.soltura) / 1000, dura: q.dura / 1000 }))
}

function removerEfeitoDoGolpe(world: WorldState, efeitoId: string | undefined): void {
  if (efeitoId) world.effects = world.effects.filter((e) => e.id !== efeitoId)
}

/** As mudancas de atributo do golpe, copiadas pro efeito (o efeito sobrevive ao golpe). */
function mudancasDoGolpe(statChanges: StatChange[] | undefined): CreateWorldEffectParams['statusMudancas'] {
  if (!statChanges?.length) return undefined
  return statChanges.map((m) => ({ stat: m.stat, estagios: m.estagios }))
}

// O VFX de golpe de alvo unico. Nasce no DISPARO com `delay` = apice (o golpe
// sai junto do quadro de ataque) ou, quando o disparo nao pode saber o que vai
// acontecer (golpe de status que so mostra arte se pegou, Sleep Talk trocando o
// golpe), na resolucao com `delay` 0.
function efeitoDoGolpeUnico(
  attacker: WorldEntity, local: WorldEntity, ability: Ability,
  extra: { delay: number; isCrit?: boolean; acertosVisuais?: number },
): CreateWorldEffectParams {
  // Golpe em si mesmo (Danca das Espadas e afins) nao tem direcao: dx=dy=0
  // sairia como angulo 0 e apontaria a arte pra direita sem motivo.
  const mesmoLugar = local.x === attacker.x && local.y === attacker.y
  return {
    type: 'abilityEffect',
    x: local.x, y: local.y,
    targetX: local.x, targetY: local.y - local.radius * 0.6,
    anguloDeAtaque: mesmoLugar ? undefined : Math.atan2(local.y - attacker.y, local.x - attacker.x),
    // Mesma altura de "peito" do alvo logo acima, pra o jato sair e chegar
    // no mesmo plano. So o VFX procedural le (render/vfx).
    origemX: attacker.x, origemY: attacker.y - attacker.radius * 0.6,
    color: colorForType(ability.type),
    isAoe: false,
    delay: extra.delay,
    // Critico sobe um tier visual (D7 do spec de VFX) — so quando o efeito nasce
    // na resolucao. O que nasce no apice ainda nao sabe se vai ser critico.
    isCrit: extra.isCrit || undefined,
    acertosVisuais: extra.acertosVisuais,
    duration: !isDamagingAbility(ability) ? STATUS_VFX_DURATION : IMPACT_EFFECT_DURATION,
    elementType: ability.type,
    abilityId: ability.id,
    // PH-416: a direcao E o atributo saem do MESMO `statChanges[0]`, por
    // `estagioDoGolpe`. Derivar os dois por regras diferentes produziria par
    // torto — escudo com motes subindo num golpe que baixa Defesa.
    statusDirection: !isDamagingAbility(ability)
      ? (estagioDoGolpe(ability.statChanges)?.direcao ?? 'diminui')
      : undefined,
    statusStat: !isDamagingAbility(ability) ? estagioDoGolpe(ability.statChanges)?.stat : undefined,
    statusMudancas: !isDamagingAbility(ability) ? mudancasDoGolpe(ability.statChanges) : undefined,
    // A arte pousa em cima de `local` (o alvo, ou quem de fato recebeu o
    // status) e acompanha ele enquanto dura.
    seguir: local,
    // Arte direcional (PH-110) e um risco que LIGA atacante e alvo: congelar
    // uma ponta descola o rastro do punho. Essas reapontam a cada frame.
    apontarPara: mesmoLugar || !ehDirecional(ability.id) ? undefined : attacker,
  }
}

// O UNICO anel de um golpe em area, centrado em quem lancou (e o acompanha).
function anelDoGolpeEmArea(attacker: WorldEntity, ability: Ability, delay: number): CreateWorldEffectParams {
  return {
    type: 'abilityEffect',
    x: attacker.x, y: attacker.y,
    targetX: attacker.x, targetY: attacker.y - attacker.radius * 0.6,
    origemX: attacker.x, origemY: attacker.y - attacker.radius * 0.6,
    color: colorForType(ability.type),
    isAoe: true,
    delay,
    duration: !isDamagingAbility(ability) ? STATUS_VFX_DURATION : AOE_EFFECT_DURATION,
    worldSize: (ability.radius ?? 0) * 2,
    elementType: ability.type,
    abilityId: ability.id,
    // Golpe de status em area troca pra arte de buff/debuff mesmo que acerte 0
    // alvos (mesmo espirito de announceAbility). PH-416: ver efeitoDoGolpeUnico.
    statusDirection: !isDamagingAbility(ability)
      ? (estagioDoGolpe(ability.statChanges)?.direcao ?? 'diminui')
      : undefined,
    statusStat: !isDamagingAbility(ability) ? estagioDoGolpe(ability.statChanges)?.stat : undefined,
    statusMudancas: !isDamagingAbility(ability) ? mudancasDoGolpe(ability.statChanges) : undefined,
    seguir: attacker,
  }
}

// Enfileira o hit pra pousar no PRIMEIRO impacto do VFX (`tempo.impacto`).
// Golpe de dano de alvo unico ja cria o VFX aqui, nascendo no apice da pose, e
// sorteia os acertos de golpe multiplo pra o desenho saber quantos sao.
function queueHit(world: WorldState, attacker: WorldEntity, target: WorldEntity, ability: Ability, tempo: TempoDoGolpe, silent: boolean): void {
  const unico = ability.target !== 'aoe'
  const acertos = unico ? quantidadeDeAcertos(world.rng, ability, traitDoPoke(attacker.poke)) : undefined
  if (acertos) ajustarFraseAosAcertos(world, attacker, ability, acertos)
  const atraso = (GOLPES_COM_ATRASO[ability.id] ?? 0) * TURNO_SEGUNDOS
  if (atraso > 0) {
    // O golpe ja saiu: a recarga conta de agora, e nunca acaba antes do dano.
    armarCooldown(attacker, ability, world)
    attacker.cooldowns[ability.id] = Math.max(attacker.cooldowns[ability.id] ?? 0, atraso + tempo.impacto)
    world.pendingHits.push({ id: `hit-${world.counters.pendingHit++}`, timer: tempo.impacto + atraso, attackerId: attacker.id, targetId: target.id, ability, acertos, atrasadoDe: attacker.poke.uid, uso: attacker.usosDeGolpe })
    return
  }
  let efeitoId: string | undefined
  if (unico && ability.power > 0 && !silent) {
    const efeito = createWorldEffect(world.counters, efeitoDoGolpeUnico(attacker, target, ability, {
      delay: tempo.apice, acertosVisuais: acertos && acertos > 1 ? acertos : undefined,
    }))
    world.effects.push(efeito)
    efeitoId = efeito.id
    if (attacker.frase) attacker.frase.efeitoId = efeitoId
  }
  world.pendingHits.push({ id: `hit-${world.counters.pendingHit++}`, timer: tempo.impacto, attackerId: attacker.id, targetId: target.id, ability, acertos, efeitoId, frase: attacker.frase?.n, pouso: tempo.impacto, uso: attacker.usosDeGolpe, naFrente: attacker.garraNesteUso })
}

// Golpes AOE ganham EXATAMENTE UM anel visual, centrado no atacante, nascendo
// no apice e pousando (efeitos do cast) junto dos hits de dano por-alvo.
// resolveHit trata `isAoeVisual` como caso especial e pula o anel por-alvo.
function queueAoeVisual(world: WorldState, attacker: WorldEntity, ability: Ability, tempo: TempoDoGolpe, silent: boolean): void {
  let efeitoId: string | undefined
  if (!silent) {
    const efeito = createWorldEffect(world.counters, anelDoGolpeEmArea(attacker, ability, tempo.apice))
    world.effects.push(efeito)
    efeitoId = efeito.id
    if (attacker.frase) attacker.frase.efeitoId = efeitoId
  }
  world.pendingHits.push({ id: `hit-${world.counters.pendingHit++}`, timer: tempo.impacto, attackerId: attacker.id, targetId: null, ability, isAoeVisual: true, efeitoId, pouso: tempo.impacto })
}

// Texto flutuante de status ("Envenenado!", "Acordou"). Reusa o mesmo efeito
// `abilityName` do nome do golpe: o jogador precisa VER o status entrando e
// saindo, senao o POKE simplesmente para de agir sem explicacao — e o tipo de
// coisa que le como travamento do jogo.
function anunciarStatus(world: WorldState, alvo: WorldEntity, tipo: StatusCondition, quando: 'entrou' | 'saiu' = 'entrou'): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: quando === 'entrou' ? `${nomeDoStatus(tipo)}!` : `${nomeDoStatus(tipo)} passou`,
    color: corDoStatus(tipo),
    duration: 0.8,
    owner: alvo,
  }))
}

// Texto flutuante de mudanca de atributo ("Ataque ↑↑", "Defesa ↓").
// Uma seta por estagio: e o mesmo vocabulario dos jogos, e diz de relance se o
// golpe subiu um ou dois.
const ROTULO_DE_STAT: Record<string, string> = {
  atkFis: 'Ataque', atkEsp: 'Atq. Esp.', def: 'Defesa', defEsp: 'Def. Esp.', speed: 'Velocidade',
  accuracy: 'Precisão', evasion: 'Evasão',
}

function anunciarEstagios(world: WorldState, alvo: WorldEntity, mudancas: StatChange[]): void {
  // PH-421: MOSTRA O TOTAL RESULTANTE, e nao o passo.
  //
  // O delta em multiplicador nao e o que o jogador pensa que e: de +1 pra +2 o
  // Ataque sobe 2,0/1,5 = +33%, e nao +50%. Um flutuante dizendo "+50%" na
  // segunda Danca das Espadas estaria aritmeticamente errado. O total e sempre
  // verdade e e o numero com que se decide continuar a luta ou fugir.
  // PH-481: PORCENTAGEM, e nao multiplicador. `Ataque 0,67x` era o texto ate
  // aqui, e o dono foi textual sobre ele: "a forma que estamos descrevendo o
  // aumento ou a diminuicao de status e uma forma que o publico nao entende com
  // facilidade. Entao ao inves de colocar 0.75, colocaremos -25% de perda".
  //
  // So a porcentagem, sem o `(0,67x)` ao lado que o tooltip mostra: este texto
  // e lido de relance, no meio da luta, e ele ja concorre por espaco com o
  // numero de dano (a faixa util tem 169px de mundo — ver a nota de `drawEffect`
  // sobre o `rewardText`).
  const texto = mudancas
    .map((m) => {
      const total = alvo.estagios[m.stat] ?? 0
      // Setas do TOTAL (plano 2026-12-06-buffs-debuffs): o mesmo vocabulario da
      // etiqueta que fica embaixo da barra de HP, pra o flutuante e o estado se
      // reconhecerem.
      return [ROTULO_DE_STAT[m.stat] ?? m.stat, setasDeEstagio(total), formatarVariacao(multiplicadorDoStat(m.stat, total))]
        .filter(Boolean).join(' ')
    })
    .join('  ')
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: texto,
    color: mudancas[0].estagios > 0 ? '#4ade80' : '#fb7185',
    duration: 0.9,
    owner: alvo,
  }))
}

/**
 * HABILIDADE (trait) ATIVADA (12/12/2026, pedido do dono): o nome aparece em
 * cima do POKE, com placa propria (dourada, com estrelas) pra nao ser
 * confundido com o nome do golpe, que sai embaixo.
 */
function anunciarHabilidade(world: WorldState, dono: WorldEntity, trait: TraitId | null | undefined): void {
  const nome = nomeDaTrait(trait)
  if (!nome) return
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    estilo: 'habilidade',
    x: dono.x, y: dono.y,
    targetX: dono.x, targetY: dono.y - 34,
    text: `✦ ${nome} ✦`,
    color: '#fde68a',
    duration: 1.1,
    owner: dono,
  }))
}

// Aparece o nome do golpe logo abaixo do usuario no instante em que e
// usado — separado do numero de dano de queueHit, que so aparece quando o
// hit realmente pousa no impacto do VFX (engine/tempoDoGolpe.ts).
function announceAbility(world: WorldState, attacker: WorldEntity, ability: Ability): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: attacker.x, y: attacker.y,
    targetX: attacker.x, targetY: attacker.y + getGroundOffset(attacker) + 14,
    text: ability.name,
    color: colorForType(ability.type),
    // Entra na intencao e fica ate um instante depois do contato.
    duration: Math.max(0.8, (attacker.frase?.partitura.contato ?? 0) / 1000 + 0.35),
    owner: attacker,
  }))
}

// Mira de AOE precisa alcancar todo inimigo vivo dentro do raio real do
// splash, nao so os que ja estao a distancia de toque melee
// (`engagedEnemies` — o pool que updateCombat usa so pra decidir se o
// jogador pode agir). Bug relatado explicitamente: com um raio de AOE de
// 240 unidades mas alvos pegos so de engagedEnemies (~raio+raio+10), o
// splash nunca alcancava alem de qualquer inimigo unico ja tocando o
// jogador — o raio grande nao tinha efeito real nenhum.
function nearbyAliveEnemies(world: WorldState): EnemyEntity[] {
  return world.enemies.filter((e) => !isDead(e))
}

/**
 * O status deixa este POKE agir agora? Roda ANTES de escolher o golpe, como
 * nos jogos: sono, congelamento e paralisia comem o turno inteiro, e a
 * confusao troca o golpe por uma pancada em si mesmo.
 *
 * Consome o cooldown global mesmo quando o turno e perdido. Sem isso um POKE
 * dormindo tentaria agir a cada frame e o sono viraria um sorteio de 60 vezes
 * por segundo em vez de um por turno.
 */
/**
 * O golpe errou?
 *
 * A precisao existia no catalogo desde a migracao pro Ultra Sun, mas nao era
 * emitida pro cliente nem usada — todo golpe sempre acertava. Passa a valer
 * agora porque sem ela o status nao tem como ser fiel: Hypnosis com 60% de
 * precisao e Sing com 55% viram sono garantido, e um golpe de sono garantido
 * desequilibra o combate inteiro.
 *
 * UM sorteio por USO, nao por alvo. Nos jogos, um golpe de area rola precisao
 * contra cada alvo; aqui o AOE ja e uma aproximacao (raio em pixels, sem
 * posicionamento de batalha), e rolar por alvo so somaria variancia invisivel
 * a uma mecanica que o jogador nem ve alvo a alvo.
 *
 * PRECISAO EFETIVA leva em conta os estagios de Precisao do atacante e Evasao
 * do defensor (Areia-Fina, Fumaca, Duplo Time, ...) — formula real dos jogos,
 * base 3 (`multiplicadorDeAccuracyOuEvasion`), NAO a formula generica de
 * estagio (base 2) que atkFis/def usam. Precisao do atacante SOBE a chance de
 * acerto; Evasao do defensor DESCE. Foresight/Miracle Eye (`revelado`) fazem o
 * defensor ignorar a propria Evasao contra este atacante.
 *
 * Hustle (Fase 12): +50% de Ataque Fisico custa -20% de precisao nos golpes
 * FISICOS do proprio portador — aplicado ANTES dos estagios de accuracy/evasao.
 */
/**
 * Exportada pra teste (PH-140): a rolagem de acerto acontece no CAST, dentro de
 * `executePlayerAction`, e nao na resolucao do hit. Um teste que enfileira o
 * hit direto — como os de dano fazem — PULA a precisao inteira e mediria sempre
 * acerto, inclusive quando a regra de clima estivesse desligada.
 */
export function golpeErrou(
  rng: Rng, ability: Ability, atacante: WorldEntity, defensor: WorldEntity,
  clima: ClimaTipo | null = null,
): boolean {
  if (ability.id === 'smart_strike') return false
  // TELEKINESIS (leva 12/2026): os golpes do portador acertam sempre enquanto durar.
  if (temEfeito(atacante, 'telekinesis')) return false
  const { atacante: traitAtk, defensor: traitDef } = traitsDoConfronto(atacante, defensor)

  // NO GUARD, dos DOIS lados: nos jogos ela garante acerto tanto dos golpes
  // DELA quanto dos golpes CONTRA ela — e uma faca de dois gumes, nao um buff.
  if (traitAtk === TRAIT_NO_GUARD || traitDef === TRAIT_NO_GUARD) return false
  // Golpe em area passa: `resolveHit` poupa so quem esta escondido.
  if (ability.target !== 'aoe' && foraDeAlcance(defensor, ability)) return true

  // PH-140: o clima manda na precisao antes de qualquer outra coisa.
  //
  // `climaEfetivo` e nao `clima` cru: sob Cloud Nine/Air Lock o clima nao surte
  // efeito nenhum, entao Thunder volta a errar normalmente na chuva.
  const climaAtivo = climaEfetivo(clima, { atacante: traitAtk, defensor: traitDef })

  // ACERTO GARANTIDO (Thunder/Hurricane na chuva, Blizzard no granizo e na
  // neve). Sai ANTES de estagios, evasao e neblina de proposito: nos jogos, o
  // golpe que pula a checagem de precisao pula tudo que mexe nela — inclusive o
  // x0,6 da neblina e a Evasao do Snow Cloak.
  if (climaAtivo && GOLPE_NUNCA_ERRA_NO_CLIMA[ability.id]?.includes(climaAtivo)) return false

  const isPhysical = resolveAbilityCategory(ability, atacante.poke) === 'physical'
  // PRECISAO FIXA por clima (Thunder e Hurricane despencam pra 50% sob sol).
  // Substitui a precisao do catalogo, e nao multiplica: o numero dos jogos e
  // absoluto. As traits de precisao continuam valendo por cima, igual valeriam
  // sobre a precisao normal.
  const regraDePrecisao = PRECISAO_DO_GOLPE_NO_CLIMA[ability.id]
  const precisaoDeCatalogo = (climaAtivo && regraDePrecisao?.climas.includes(climaAtivo))
    ? regraDePrecisao.precisao
    : (ability.accuracy ?? 100)
  // Compound Eyes (1.3x) e Hustle (-20% no fisico) vivem na mesma funcao pura.
  let precisaoBase = precisaoDeCatalogo * multiplicadorDePrecisaoPorTrait(traitAtk, isPhysical)
  // WONDER SKIN: golpe SEM DANO contra o portador cai pra 50% fixos — o
  // "exatamente 50%" da descricao e um TETO, entao golpe de 30% de precisao
  // continua com 30%.
  if (traitDef === 'wonder_skin' && ability.power <= 0) {
    precisaoBase = Math.min(precisaoBase, WONDER_SKIN_PRECISAO)
  }

  const multAtacante = multiplicadorDeAccuracyOuEvasion(atacante.estagios.accuracy ?? 0)
  // KEEN EYE e UNAWARE ignoram a Evasao do alvo — a primeira por regra propria,
  // a segunda porque evasao E estagio de atributo do oponente. Mesmo efeito
  // que `revelado` (Foresight/Odor Sleuth) ja tinha.
  const ignoraEvasao = defensor.revelado || (traitAtk != null && TRAIT_IGNORA_EVASAO.has(traitAtk))
  let multDefensor = ignoraEvasao ? 1 : multiplicadorDeAccuracyOuEvasion(defensor.estagios.evasion ?? 0)
  if (!ignoraEvasao) {
    // SAND VEIL / SNOW CLOAK: 1.25x de evasao no clima certo.
    // `includes` e nao igualdade: Snow Cloak vale no granizo E na neve (PH-140).
    if (traitDef && clima && EVASAO_POR_CLIMA[traitDef]?.includes(clima)) multDefensor *= 1.25
    // TANGLED FEET: evasao DOBRADA enquanto o portador esta confuso — a
    // habilidade transforma o proprio atrapalho em esquiva.
    if (traitDef === TRAIT_TANGLED_FEET && defensor.statusVolatil?.tipo === 'confusion') multDefensor *= 2
  }

  // NEVOA (PH-140): precisao de TODO golpe x0,6, dos dois lados. Entra por
  // ultimo, depois de estagios e evasao, porque e efeito de CAMPO — ele nao
  // disputa com Sand Veil/Snow Cloak, empilha por cima. Golpe de acerto
  // garantido ja saiu la em cima e nao chega aqui.
  // GRAVITY: precisao x5/3 pra todos, efeito de campo (leva 12/2026).
  const multClima = (climaAtivo === 'nevoa' ? NEVOA_PRECISAO : 1) * (campoAtivo('gravity') ? 5 / 3 : 1)

  // ITENS: so em golpe que tem precisao e mira o oponente (Danca das Espadas nao
  // passa a errar porque o inimigo segura Bright Powder).
  let multItem = 1
  if (ability.accuracy != null && golpeAtingeOAlvo(ability)) {
    const doAtacante = efeitoDoItem(atacante)
    multItem = (doAtacante?.precisao ?? 1) * (efeitoDoItem(defensor)?.precisaoDoInimigo ?? 1)
    if (doAtacante?.precisaoSeMaisLento && velocidadeEfetiva(atacante, clima) < velocidadeEfetiva(defensor, clima)) {
      multItem *= doAtacante.precisaoSeMaisLento
    }
  }

  const precisaoEfetiva = precisaoBase * multAtacante * multClima * multItem / multDefensor
  if (precisaoEfetiva >= 100) return false
  return nextFloat(rng) * 100 >= precisaoEfetiva
}

/**
 * O "Errou!" sai no INSTANTE em que o golpe acertaria (`tempo.impacto`) e em
 * cima de quem ele mirava — igual ao numero de dano (coreografia, 23/11/2026).
 * Antes saia no disparo, nos pes de quem atacou, antes de o golpe existir.
 */
function anunciarErro(world: WorldState, sobreQuem: WorldEntity, delay: number): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: sobreQuem.x, y: sobreQuem.y,
    targetX: sobreQuem.x, targetY: sobreQuem.y - sobreQuem.radius - 40,
    text: TEXTO_DO_ERRO,
    color: '#cbd5e1',
    delay,
    duration: 0.9,
    owner: sobreQuem,
  }))
}

/** Quanto o golpe que errou passa ao lado do alvo (px de mundo). */
const DESVIO_DO_GOLPE_QUE_ERRA = 22

/**
 * GOLPE QUE ERRA NA TELA (23/11/2026, opcao A do brainstorm). O sorteio continua
 * no disparo (determinismo, servidor igual); so a cena muda:
 *  - quem atacou fica parado ate o golpe "passar" (`travaDoGolpe`, sim tambem
 *    no servidor — mesmo caminho do acerto);
 *  - o VFX de dano de alvo unico sai e passa RASPANDO ao lado do alvo;
 *  - o alvo esquiva pro lado no instante do impacto (`esquivaVisual`);
 *  - "Errou!" aparece em cima do alvo nesse mesmo instante.
 * Golpe em area que erra: so o "Errou!" sobre quem lancou.
 */
function golpeErrouNaCena(
  world: WorldState, atacante: PlayerEntity | EnemyEntity, alvo: PlayerEntity | EnemyEntity | null | undefined,
  ability: Ability, tempo: TempoDoGolpe, silent: boolean,
): void {
  travarAteOGolpeAcabar(atacante, ability, tempo)
  if (silent) return
  const unico = ability.target !== 'aoe' && alvo != null && alvo.id !== atacante.id
  anunciarErro(world, unico ? alvo : atacante, tempo.impacto)
  if (!unico) return
  const angulo = Math.atan2(alvo.y - atacante.y, alvo.x - atacante.x)
  // Lado alternado pelo contador de efeitos: so desenho, nao gasta o rng.
  const lado = world.counters.effect % 2 === 0 ? 1 : -1
  const px = -Math.sin(angulo) * lado, py = Math.cos(angulo) * lado
  if (ability.power > 0) {
    const efeito = efeitoDoGolpeUnico(atacante, alvo, ability, { delay: tempo.apice })
    // Do lado OPOSTO ao do dash: o golpe passa por onde o POKE estava.
    const dx = -px * DESVIO_DO_GOLPE_QUE_ERRA + Math.cos(angulo) * 10
    const dy = -py * DESVIO_DO_GOLPE_QUE_ERRA + Math.sin(angulo) * 10
    world.effects.push(createWorldEffect(world.counters, {
      ...efeito,
      x: efeito.x + dx, y: efeito.y + dy,
      targetX: (efeito.targetX ?? efeito.x) + dx, targetY: (efeito.targetY ?? efeito.y) + dy,
      // Nao gruda no alvo: o golpe passou do lado e segue onde estava.
      seguir: null,
    }))
  }
  alvo.esquivaVisual = { espera: tempo.impacto, idade: 0, angulo, lado }
}

function statusImpedeAcao(world: WorldState, entity: WorldEntity, silent: boolean): boolean {
  if ((entity.atracaoRestante ?? 0) > 0 && nextFloat(world.rng) < 0.5) {
    startGlobalCooldown(entity, MIN_ACTION_GAP)
    return true
  }
  if (entity.poke.status?.tipo === 'sleep'
    && golpesUtilizaveis(entity.poke, SPECIES[entity.poke.speciesId], usaKitDeSelvagem(entity)).includes('sleep_talk')
    && !entity.poke.disabledAbilities?.sleep_talk && isAbilityReady(entity, 'sleep_talk')
    && !(entity.silenciadoAte! > 0)) return false
  const r = tentarAgir(world.rng, entity, (poder) => danoDeConfusao(entity, poder))
  if (r.agir) return false

  startGlobalCooldown(entity, MIN_ACTION_GAP)
  if (r.autoDano != null && r.autoDano > 0) {
    takeDamage(entity, r.autoDano, 'physical')
    if (!silent) spawnDamageNumber(world, entity, { amount: r.autoDano, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Confusão'] })
  }
  if (!silent) anunciarStatus(world, entity, r.motivo)
  return true
}

/**
 * TRUANT (PH-332): age em turnos alternados. Devolve `true` no turno de folga.
 *
 * ---------------------------------------------------------------------------
 * POR QUE ELA NAO PODIA FICAR SEM EFEITO
 * ---------------------------------------------------------------------------
 * Truant e a UNICA habilidade do elenco cujo efeito e uma DESVANTAGEM que paga
 * o preco de atributos altos. A dona dela e Slaking, e Slaking tem o maior BST
 * do jogo (670, acima de Tyranitar e Dragonite, 600). Deixa-la sem efeito nao
 * seria "uma habilidade a menos": seria entregar o POKE mais forte do jogo com o
 * contrapeso dele removido — e como selvagem, num encontro de rotina.
 *
 * O CORTE GASTA O TURNO. `startGlobalCooldown(MIN_ACTION_GAP)` e o mesmo caminho
 * que sono e paralisia usam pra "perdeu a vez" — sem ele o POKE tentaria agir de
 * novo no tick seguinte e a folga duraria um frame, nao um turno.
 *
 * APROXIMACAO ASSUMIDA: a folga e marcada AQUI, no gate, e nao no ponto em que o
 * golpe de fato sai. Se `pickAbility` devolvesse `null` logo depois (POKE sem
 * nenhum golpe utilizavel), a tentativa contaria como turno gasto. E irrelevante
 * na pratica — todo POKE tem Ataque Basico, que nunca fica indisponivel — e a
 * alternativa seria duplicar a marcacao nos dois executores de acao, que e como
 * uma delas fica pra tras na proxima mudanca.
 */
function truantImpedeAcao(world: WorldState, entity: WorldEntity, silent: boolean): boolean {
  if (traitDoPoke(entity.poke) !== 'truant') return false
  if (!entity.truantDeFolga) {
    entity.truantDeFolga = true
    return false
  }
  entity.truantDeFolga = false
  startGlobalCooldown(entity, MIN_ACTION_GAP)
  if (!silent) {
    world.effects.push(createWorldEffect(world.counters, {
      type: 'abilityName',
      x: entity.x, y: entity.y,
      targetX: entity.x, targetY: entity.y + getGroundOffset(entity) + 14,
      text: 'Truant!',
      color: '#a3a3a3',
      duration: 0.9,
      owner: entity,
    }))
  }
  return true
}

/** O golpe de dois turnos que esta entidade ja comecou, se ainda vale. */
function golpeEmPreparo(entity: WorldEntity): Ability | null {
  const p = entity.preparando
  if (!p || p.uid !== entity.poke.uid) return null
  if (p.dano > 0 && GOLPES_COM_PREPARO[p.abilityId]?.perdeSeApanhar) return null
  return getAbility(p.abilityId) ?? null
}

/** Escondido pela preparacao (no ar, no chao...) e fora do alcance deste golpe. */
function foraDeAlcance(alvo: WorldEntity, ability: Ability): boolean {
  const onde = golpeEmPreparo(alvo) && GOLPES_COM_PREPARO[alvo.preparando!.abilityId]?.escondido
  if (!onde || !golpeAtingeOAlvo(ability)) return false
  const miraNoAlvo = isDamagingAbility(ability) || ability.status != null || (ability.statChanges?.length ?? 0) > 0
  return miraNoAlvo && !alcancaEscondido(ability.id, onde)
}

function anunciarTexto(world: WorldState, entity: WorldEntity, text: string, color: string, delay = 0): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: entity.x, y: entity.y,
    targetX: entity.x, targetY: entity.y + getGroundOffset(entity) + 14,
    text, color, delay, duration: 1,
    owner: entity,
  }))
}

/** Tira a proxima vez: no duelo e uma vez da fila, no campo livre e tempo. */
function tirarProximaVez(world: WorldState, entity: WorldEntity, motivo: 'recarga' | 'erguido', segundos: number): void {
  if (world.mapDef?.encarada) entity.perdeVez = { motivo, uid: entity.poke.uid }
  else startGlobalCooldown(entity, Math.max(entity.globalCooldown, segundos))
}

function perdeuAVez(world: WorldState, entity: WorldEntity, silent: boolean): boolean {
  const p = entity.perdeVez
  if (!p) return false
  entity.perdeVez = undefined
  if (p.uid !== entity.poke.uid) return false
  startGlobalCooldown(entity, MIN_ACTION_GAP)
  if (!silent && p.motivo === 'recarga') anunciarTexto(world, entity, 'Recarregando', '#a3a3a3')
  return true
}

/**
 * Turno de preparacao do golpe de dois turnos. `true` = a vez foi gasta se
 * preparando; `false` = o golpe sai agora (terminou, ou nao tem preparo).
 */
function gastarVezPreparando(world: WorldState, entity: PlayerEntity | EnemyEntity, alvo: PlayerEntity | EnemyEntity | undefined, ability: Ability, silent: boolean): boolean {
  const preparo = GOLPES_COM_PREPARO[ability.id]
  if (!preparo) return false
  const atual = golpeEmPreparo(entity) ? entity.preparando! : null
  if (atual) {
    atual.turnos--
    if (atual.turnos <= 0) {
      if (ability.id === 'bide') entity.danoDoBide = atual.dano
      entity.preparando = undefined
      return false
    }
  } else {
    if (preparo.diretoNoClima && preparo.diretoNoClima === (world.clima?.tipo ?? null)) return false
    entity.preparando = { abilityId: ability.id, uid: entity.poke.uid, turnos: preparo.turnos, dano: 0, idade: 0 }
    if (preparo.sobe) {
      const mudanca = aplicarEstagioUnico(entity, preparo.sobe, 1, {
        id: ability.id, tipo: 'golpe', proprio: true, deQuem: SPECIES[entity.poke.speciesId]?.name ?? entity.poke.speciesId,
      })
      if (mudanca && !silent) anunciarEstagios(world, entity, [mudanca])
    }
    if (preparo.levaOAlvo && alvo && !foraDeAlcance(alvo, ability)) {
      entity.preparando.alvoId = alvo.id
      tirarProximaVez(world, alvo, 'erguido', MIN_ACTION_GAP)
    }
    if (!silent) announceAbility(world, entity, ability)
  }
  startGlobalCooldown(entity, MIN_ACTION_GAP)
  triggerAttackAnim(entity, false, alvo, world.mapDef?.encarada === true, 0.6, 'Charge')
  entity.travaDoGolpe = Math.max(entity.travaDoGolpe ?? 0, MIN_ACTION_GAP)
  return true
}

/** Focus Punch cancelado por apanhar: avisa e libera o POKE pra escolher outro golpe. */
function perdeuOFoco(world: WorldState, entity: WorldEntity, silent: boolean): boolean {
  if (!entity.preparando || golpeEmPreparo(entity)) return false
  const doMesmoPoke = entity.preparando.uid === entity.poke.uid
  entity.preparando = undefined
  if (doMesmoPoke && !silent) anunciarTexto(world, entity, 'Perdeu o foco!', '#fca5a5')
  return true
}

/** Hyper Beam/Giga Impact: depois de bater, a vez seguinte e de recarga. */
function cobrarRecarga(world: WorldState, entity: WorldEntity, ability: Ability, silent: boolean): void {
  if (!GOLPES_COM_RECARGA.has(ability.id)) return
  tirarProximaVez(world, entity, 'recarga', 2 * MIN_ACTION_GAP)
  if (!silent && !world.mapDef?.encarada) anunciarTexto(world, entity, 'Recarregando', '#a3a3a3', MIN_ACTION_GAP * 0.6)
}

// `golpeEscolhido` (PH-545): o round do duelo ja escolheu o golpe na abertura
// (a prioridade dele definiu a ordem); aqui so se usa. Ausente = escolhe agora.
function executePlayerAction(world: WorldState, player: PlayerEntity, engagedEnemies: EnemyEntity[], silent: boolean, golpeEscolhido: Ability | null = null): void {
  if (!canAct(player)) return
  if (perdeuAVez(world, player, silent)) return
  if (statusImpedeAcao(world, player, silent)) { player.preparando = undefined; return }
  if (truantImpedeAcao(world, player, silent)) return

  if (perdeuOFoco(world, player, silent)) golpeEscolhido = null

  const primaryTarget = engagedEnemies[0]
  const allEnemies = nearbyAliveEnemies(world)
  // Golpe escolhido na mao (atalho da HUD) tambem respeita o PP de cura.
  sincronizarAlvoDaCura(player, primaryTarget?.id)
  if (golpeEscolhido && !temPpDeCura(player, golpeEscolhido)) return
  const ability = golpeEscolhido ?? pickAbility(world, player, primaryTarget, (a) =>
    allEnemies.filter((e) => Math.hypot(e.x - player.x, e.y - player.y) <= (a.radius ?? 0)).length,
  )
  if (!ability) return

  // Registrado no momento da ESCOLHA, nao do acerto: nos jogos o "ultimo
  // golpe usado" (o que Spite/Disable/Encore leem) e fixado quando o golpe e
  // usado, PP gasto ou nao, golpe acertando ou nao. Ataque Basico fica de
  // fora -- e o Struggle deste jogo, nao um golpe de moveset de verdade.
  if (ability.id !== STRUGGLE.id) player.lastUsedAbilityId = ability.id

  if (gastarVezPreparando(world, player, primaryTarget, ability, silent)) return

  registrarUsoParaProtecao(player, ability)
  sincronizarAlvoDaCura(player, primaryTarget?.id)
  gastarPpDeCura(player, ability, semGolpeDeDano(player))
  // PH-176: cooldown NAO arma aqui mais — so no erro/AOE-sem-alvo abaixo, ou
  // em `resolveHit` quando o golpe de fato acerta (ver `armarCooldown`).
  startGlobalCooldown(player, MIN_ACTION_GAP)
  const tempo = iniciarPoseDoGolpe(world, player, ability, primaryTarget)
  announceAbility(world, player, ability)

  // Lock-On/Mind Reader (Fase 12): garantia de acerto e "uma vez, contra
  // aquele alvo especifico" — consumida aqui, acerte ou nao precisasse do
  // sorteio, exatamente como nos jogos (o proximo golpe usado contra o alvo
  // marcado e o unico que se beneficia).
  const miraGarantida = player.miraGarantidaAlvoId != null && player.miraGarantidaAlvoId === primaryTarget?.id
  if (miraGarantida) player.miraGarantidaAlvoId = null
  if (!miraGarantida && golpeErrou(world.rng, ability, player, primaryTarget, world.clima?.tipo ?? null)) {
    armarCooldown(player, ability, world) // erro nao tem pouso pra esperar
    golpeErrouNaCena(world, player, primaryTarget, ability, tempo, silent)
    return
  }

  const targets = ability.target === 'aoe'
    ? allEnemies.filter((e) => Math.hypot(e.x - player.x, e.y - player.y) <= (ability.radius ?? 0))
    : [engagedEnemies[0]].filter(Boolean)

  if (targets.length === 0) {
    armarCooldown(player, ability, world) // AOE sem ninguem no raio -- e um erro na pratica
    return
  }

  // Dano real primeiro, visual/recoil de AOE depois (PH-10): os dois pousam
  // no MESMO tick (mesmo timer), mas `landed` processa na ordem de insercao
  // e `resolveHit` cancela um hit inteiro se o atacante ja estiver morto
  // (guard contra acao enfileirada antes de um desmaio anterior). Recoil de
  // Explosao/Autodestruicao mata o proprio atacante — enfileirado antes dos
  // hits de dano real, o guard cancelava o dano no(s) alvo(s) sempre que o
  // recoil terminava de matar quem usou o golpe.
  registrarUsoDoItem(world.rng, player, ability, primaryTarget.id)
  travarAteOGolpeAcabar(player, ability, tempo)
  for (const target of targets) {
    queueHit(world, player, target, ability, tempo, silent)
  }
  if (ability.target === 'aoe') queueAoeVisual(world, player, ability, tempo, silent)
  cobrarRecarga(world, player, ability, silent)
}

function executeEnemyAction(world: WorldState, enemy: EnemyEntity, player: PlayerEntity, silent: boolean, golpeEscolhido: Ability | null = null): void {
  // Boneco de treino (data/trainingDummy.ts, `HuntMapDef.passiveEnemies`):
  // NUNCA revida. Apanha a distancia inteira (IVs de ataque no minimo,
  // ver TREINO_IVS) nao bastava — medido AO VIVO nesta leva, um Wobbuffet
  // Lv60 desmaiou um Charmander Lv2 de 11 HP com o proprio Ataque Basico so
  // pelo tamanho do gap de nivel na formula de dano (o termo de nivel pesa
  // mais que o ATK quase zerado). "Seguro pra qualquer time" so fica
  // verdadeiro travando o ataque aqui, nao ajustando atributo.
  if (world.mapDef?.passiveEnemies) return
  if (!canAct(enemy)) return
  if (perdeuAVez(world, enemy, silent)) return
  if (statusImpedeAcao(world, enemy, silent)) { enemy.preparando = undefined; return }
  if (truantImpedeAcao(world, enemy, silent)) return

  if (perdeuOFoco(world, enemy, silent)) golpeEscolhido = null
  const ability = golpeEscolhido ?? pickAbility(world, enemy, player, () => 1) // inimigos so miram no jogador unico
  if (!ability) return

  // Mesma logica de executePlayerAction acima -- registrado na escolha, nao
  // no acerto.
  if (ability.id !== STRUGGLE.id) enemy.lastUsedAbilityId = ability.id

  if (gastarVezPreparando(world, enemy, player, ability, silent)) return

  registrarUsoParaProtecao(enemy, ability)
  sincronizarAlvoDaCura(enemy, player.id)
  gastarPpDeCura(enemy, ability, semGolpeDeDano(enemy))
  // PH-176: cooldown NAO arma aqui mais — so no erro abaixo, ou em
  // `resolveHit` quando o golpe de fato acerta (ver `armarCooldown`). Inimigo
  // sempre mira o jogador unico, entao nao existe caso "AOE sem alvo".
  startGlobalCooldown(enemy, MIN_ACTION_GAP)
  const tempo = iniciarPoseDoGolpe(world, enemy, ability, player)
  announceAbility(world, enemy, ability)

  const miraGarantida = enemy.miraGarantidaAlvoId != null && enemy.miraGarantidaAlvoId === player.id
  if (miraGarantida) enemy.miraGarantidaAlvoId = null
  if (!miraGarantida && golpeErrou(world.rng, ability, enemy, player, world.clima?.tipo ?? null)) {
    armarCooldown(enemy, ability, world) // erro nao tem pouso pra esperar
    golpeErrouNaCena(world, enemy, player, ability, tempo, silent)
    return
  }

  // Mesma ordem de executePlayerAction acima — dano real antes do recoil de
  // AOE (PH-10).
  registrarUsoDoItem(world.rng, enemy, ability, world.player!.id)
  travarAteOGolpeAcabar(enemy, ability, tempo)
  queueHit(world, enemy, player, ability, tempo, silent)
  if (ability.target === 'aoe') queueAoeVisual(world, enemy, ability, tempo, silent)
  cobrarRecarga(world, enemy, ability, silent)
}

// Credita a morte de `entity` pelo mesmo caminho que qualquer outra —
// recoil de Explosao, Rough Skin/Iron Barbs, Aftermath, drenagem negativa,
// Destiny Bond. Helper pra nao repetir o mesmo par de ifs em cada ponto do
// hit que pode matar alguem fora do dano principal.
function creditarMorteSeNecessario(entity: WorldEntity, defeatedEnemyIds: string[], onPlayerFainted: () => void): void {
  if (!isDead(entity)) return
  if (entity.kind === 'player') {
    if (!entity.fainted) {
      entity.fainted = true
      onPlayerFainted()
    }
  } else if (!entity.deathHandled) {
    entity.deathHandled = true
    defeatedEnemyIds.push(entity.id)
  }
}

// Golpes de suporte da Fase 12 cujo "alvo" na fila de hits deste motor
// (`hit.targetId`) e so um inimigo pra fila TER alguem — o efeito de
// verdade e todo no proprio usuario (Endure, Protect/Detect, Destiny Bond,
// Rest, Belly Drum, Acupressure, Aromatherapy/Heal Bell) ou nao mira
// ninguem de verdade (Haze e campo inteiro; Psych Up, por regra dos jogos
// reais, ignora Protect). Protect/Detect do ALVO nao bloqueia nenhum
// destes — mesma excecao dos jogos reais pro Psych Up, generalizada pros
// golpes de auto-alvo deste catalogo.
export const PROTECT_BYPASS_ABILITY_IDS = new Set([
  'endure', 'protect', 'detect', 'destiny_bond', 'rest', 'belly_drum',
  'acupressure', 'aromatherapy', 'heal_bell', 'haze', 'psych_up',
  'perish_song', 'rage_powder',
])

// Alem da lista acima, qualquer golpe pre-existente que ja mirava o proprio
// usuario (Danca das Espadas, Recover, ...) tambem nao e "recebido" por quem
// tem Protect ativo — ele nunca tocou no alvo pra comecar.
function golpeAtingeOAlvo(ability: Ability): boolean {
  if (ability.id === 'substitute') return false
  if (ability.id === 'aurora_veil' || ability.id === 'trick_room') return false
  if (ability.statTarget === 'self') return false
  if (ability.healPercent) return false
  if (PROTECT_BYPASS_ABILITY_IDS.has(ability.id)) return false
  return true
}

function anunciarProtegido(world: WorldState, alvo: WorldEntity): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: 'Protegido!',
    color: '#94a3b8',
    duration: 0.7,
    owner: alvo,
  }))
}

/**
 * "Falhou!" — o golpe foi usado, gastou o turno e nao surtiu efeito. Hoje so o
 * sorteio de uso consecutivo de Protect/Detect/Endure produz isso.
 */
function anunciarFalhou(world: WorldState, alvo: WorldEntity): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: 'Falhou!',
    color: '#94a3b8',
    duration: 0.7,
    owner: alvo,
  }))
}

function anunciarAguentou(world: WorldState, alvo: WorldEntity): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: 'Aguentou!',
    color: '#facc15',
    duration: 0.7,
    owner: alvo,
  }))
}

function anunciarPereceu(world: WorldState, alvo: WorldEntity): void {
  world.effects.push(createWorldEffect(world.counters, {
    type: 'abilityName',
    x: alvo.x, y: alvo.y,
    targetX: alvo.x, targetY: alvo.y + getGroundOffset(alvo) + 14,
    text: 'Perish Song!',
    color: '#c084fc',
    duration: 0.9,
    owner: alvo,
  }))
}

// Heal Block (Fase 12): dura alguns turnos, convertidos em segundos pelo
// mesmo padrao de `SEGUNDOS_DE_IMUNIDADE_APOS_CURA`.
const HEAL_BLOCK_TURNOS = 5
const HEAL_BLOCK_SEGUNDOS = HEAL_BLOCK_TURNOS * TURNO_SEGUNDOS

function curaBloqueada(entity: WorldEntity): boolean {
  return Boolean(entity.curaBloqueadaAte && entity.curaBloqueadaAte > 0)
}

/**
 * Procedencia de estagio que o proprio POKE aplicou em si por um golpe de caso
 * especial (PH-121) — Belly Drum e Acupressure escrevem em `estagios` direto,
 * sem passar por `aplicarMudancasDeStat`, entao nao ganhariam fonte sozinhos.
 */
function registrarFonteDoProprioGolpe(
  entity: WorldEntity, stat: StatDeEstagio, ability: Ability,
  /** Quantos degraus esta fonte vale (PH-418). */
  estagios: number,
): void {
  registrarFonteDeEstagio(entity, stat, comPrazoPadrao({
    id: ability.id,
    tipo: 'golpe',
    proprio: true,
    deQuem: SPECIES[entity.poke.speciesId]?.name ?? entity.poke.speciesId,
    estagios,
  }))
}

/**
 * Copia as contribuicoes de estagio de `origem` para `destino` com o prazo
 * cheio (PH-418) — Psych Up.
 *
 * Substitui o que o destino tinha, e nao soma: o golpe copia o estado do alvo,
 * nao acumula com o proprio.
 */
function copiarEstagiosComPrazoCheio(origem: WorldEntity, destino: WorldEntity): void {
  apagarTodosOsEstagios(destino)
  if (!origem.estagiosFonte) return
  const copia: NonNullable<WorldEntity['estagiosFonte']> = {}
  for (const chave of Object.keys(origem.estagiosFonte) as StatDeEstagio[]) {
    const fontes = origem.estagiosFonte[chave]
    if (!fontes?.length) continue
    copia[chave] = fontes.map((f) => ({
      ...f,
      expiraEm: f.expiraEm == null ? null : DURACAO_DE_ESTAGIO_SEGUNDOS,
    }))
    destino.estagios[chave] = totalDeEstagio(copia[chave])
  }
  destino.estagiosFonte = copia
}

// Troca os estagios de `stats` entre duas entidades (Guard Swap/Power Swap).
// `delete` em vez de setar 0 — estagio ausente e estagio 0, mas o objeto fica
// mais limpo e bate com o resto do codebase (aplicarMudancasDeStat nunca
// grava estagio 0 explicito).
function trocarEstagios(a: WorldEntity, b: WorldEntity, stats: StatDeEstagio[]): void {
  for (const stat of stats) {
    const av = a.estagios[stat]
    const bv = b.estagios[stat]
    if (bv === undefined) delete a.estagios[stat]
    else a.estagios[stat] = bv
    if (av === undefined) delete b.estagios[stat]
    else b.estagios[stat] = av

    // A PROCEDENCIA TROCA JUNTO (PH-121). Sem isto o selo mentiria depois de um
    // Guard Swap: o estagio que veio do outro POKE apareceria explicado pelo
    // golpe que o dono ANTIGO tinha usado.
    //
    // PH-418: com a fonte carregando contribuicao e prazo, trocar a lista troca
    // o buff INTEIRO — inclusive quanto tempo falta. E o que Power Swap faz nos
    // jogos: os dois trocam de modificador, e o modificador inclui a validade.
    const af = a.estagiosFonte?.[stat]
    const bf = b.estagiosFonte?.[stat]
    if (bf === undefined) { if (a.estagiosFonte) delete a.estagiosFonte[stat] }
    else (a.estagiosFonte ??= {})[stat] = bf
    if (af === undefined) { if (b.estagiosFonte) delete b.estagiosFonte[stat] }
    else (b.estagiosFonte ??= {})[stat] = af
  }
}

// ===========================================================================
// LEVA DE 12/2026: habilidades e golpes que estavam sem efeito
// ===========================================================================
// Pedido do dono: fazer funcionar, relidas pro formato deste jogo, as 37
// habilidades e os 62 golpes que a Wiki marcava como "sem efeito". Cada uma
// tem a regra escrita no proprio ponto em que age; aqui ficam as pecas que
// mais de um ponto usa. Efeito com prazo vive em efeitosTemporarios.ts.
const EFEITO_CURTO_S = 3 * TURNO_SEGUNDOS
const EFEITO_DE_CAMPO_S = 5 * TURNO_SEGUNDOS
/** Dura a luta inteira: limparEstadoVolatil apaga no fim. */
const ATE_O_FIM_DA_LUTA_S = 1e6
const TAILWIND_S = 4 * TURNO_SEGUNDOS
export const PRANKSTER_FATOR_DE_RECARGA = 0.7
export const STALL_FATOR_DE_RECARGA = 1.25
export const PRESSURE_FATOR_DE_RECARGA = 1.2
const GRUDGE_RECARGA_EXTRA_S = 5 * TURNO_SEGUNDOS

/** Os golpes que esta entidade usa agora: os copiados (Transform/Mimic) ou os dela. */
function golpesDaEntidade(entity: WorldEntity): string[] {
  return entity.golpesCopiados ?? golpesUtilizaveis(entity.poke, SPECIES[entity.poke.speciesId], usaKitDeSelvagem(entity))
}

/** Troca a habilidade ate o fim da luta, pelo mesmo caminho do Trace. */
function trocarTraitNaLuta(entity: WorldEntity, nova: string): void {
  if (entity.traitOriginal === undefined) entity.traitOriginal = entity.poke.trait ?? null
  entity.poke.trait = nova
}

const STATS_COPIAVEIS = ['atkFis', 'atkEsp', 'def', 'defEsp', 'speed'] as const

/**
 * TRANSFORM / IMPOSTER: vira uma copia do oponente ate o fim da luta — os
 * golpes, os atributos (menos HP), os tipos, os estagios e a habilidade.
 *
 * Nada disso toca em `poke`: os golpes vao pra `golpesCopiados`, os atributos
 * viram razao em `razaoDeAtributos` e os tipos em `tiposEmBatalha`. O `poke` do
 * jogador e o mesmo objeto da equipe, e o que for escrito nele chega ao save
 * no proximo abate. A habilidade e a excecao, pelo caminho que o Trace ja usa
 * (`traitOriginal`), que limparEstadoVolatil desfaz.
 */
function transformarEm(self: WorldEntity, alvo: WorldEntity): boolean {
  if (temEfeito(self, 'transformado')) return false
  const golpes = golpesDaEntidade(alvo).filter((id) => id !== 'transform')
  if (!golpes.length) return false
  self.golpesCopiados = golpes
  const razao: NonNullable<WorldEntity['razaoDeAtributos']> = {}
  for (const st of STATS_COPIAVEIS) {
    razao[st] = (alvo.poke.stats[st] || 1) * (alvo.razaoDeAtributos?.[st] ?? 1) / Math.max(1, self.poke.stats[st] || 1)
  }
  self.razaoDeAtributos = razao
  self.tiposEmBatalha = tiposEmBatalha(alvo, SPECIES[alvo.poke.speciesId])
  copiarEstagiosComPrazoCheio(alvo, self)
  const traitDoAlvo = traitDoPoke(alvo.poke)
  if (traitDoAlvo && !TRACE_NAO_COPIA.has(traitDoAlvo)) trocarTraitNaLuta(self, traitDoAlvo)
  darEfeito(self, 'transformado', ATE_O_FIM_DA_LUTA_S)
  return true
}

/** Power Split / Guard Split: os dois ficam com a MEDIA dos atributos. */
function dividirAtributos(a: WorldEntity, b: WorldEntity, stats: readonly ('atkFis' | 'atkEsp' | 'def' | 'defEsp')[]): void {
  for (const st of stats) {
    const va = a.poke.stats[st] * (a.razaoDeAtributos?.[st] ?? 1)
    const vb = b.poke.stats[st] * (b.razaoDeAtributos?.[st] ?? 1)
    const media = (va + vb) / 2;
    (a.razaoDeAtributos ??= {})[st] = media / Math.max(1, a.poke.stats[st]);
    (b.razaoDeAtributos ??= {})[st] = media / Math.max(1, b.poke.stats[st])
  }
}

/** Golpes que repetem o ultimo golpe do alvo (Mirror Move, Copycat, Me First). */
const GOLPES_QUE_COPIAM_O_ULTIMO = new Set(['mirror_move', 'copycat', 'me_first'])
/** Nunca copiados nem sorteados: os proprios copiadores e os que dependem de preparo. */
const GOLPES_FORA_DA_COPIA = new Set([
  ...GOLPES_QUE_COPIAM_O_ULTIMO, 'metronome', 'assist', 'mimic', 'sketch', 'transform',
  'struggle', 'explosion', 'self_destruct', 'final_gambit', 'horn_drill', 'fissure', 'guillotine', 'sheer_cold',
])

let poolDoMetronome: Ability[] | null = null
/** METRONOME: um golpe de dano qualquer do catalogo, sorteado com o RNG do mundo. */
function golpeDoMetronome(rng: Rng): Ability | null {
  poolDoMetronome ??= Object.values(ABILITIES)
    .filter((a) => a.power > 0 && !GOLPES_FORA_DA_COPIA.has(a.id) && !GOLPES_COM_PREPARO[a.id]
      && !GOLPES_COM_ATRASO[a.id] && !GOLPES_COM_RECARGA.has(a.id))
    .sort((x, y) => x.id.localeCompare(y.id))
  if (!poolDoMetronome.length) return null
  return poolDoMetronome[Math.floor(nextFloat(rng) * poolDoMetronome.length)]
}

/** Golpes de VENTO, marcados a mao (o catalogo nao tem o campo). Wind Rider. */
export const GOLPES_DE_VENTO = new Set([
  'gust', 'whirlwind', 'hurricane', 'air_cutter', 'twister', 'tailwind', 'petal_blizzard',
  'fairy_wind', 'icy_wind', 'heat_wave', 'razor_wind', 'ominous_wind', 'silver_wind', 'blizzard', 'air_slash',
])

/** Os 18 tipos, na ordem da tabela (Conversion 2 escolhe o primeiro que resiste). */
const ORDEM_DOS_TIPOS: ElementType[] = [
  'NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'ICE', 'FIGHTING', 'POISON', 'GROUND',
  'FLYING', 'PSYCHIC', 'BUG', 'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL', 'FAIRY',
]

/** CAMOUFLAGE: o tipo que o ambiente da. Sem chao de batalha, quem manda e o clima. */
function tipoDaCamuflagem(clima: ClimaTipo | null): ElementType {
  switch (clima) {
    case 'chuva': return 'WATER'
    case 'sol': return 'FIRE'
    case 'areia': return 'GROUND'
    case 'granizo': case 'neve': return 'ICE'
    case 'nevoa': return 'FAIRY'
    default: return 'NORMAL'
  }
}

/** Fator da recarga: Prankster, Stall e a Pressure do oponente. */
function fatorDeRecarga(world: WorldState, entity: WorldEntity, ability: Ability): number {
  if (ability.id === STRUGGLE.id) return 1
  const trait = traitDoPoke(entity.poke)
  let fator = 1
  if (trait === 'prankster' && !isDamagingAbility(ability)) fator *= PRANKSTER_FATOR_DE_RECARGA
  if (trait === 'stall') fator *= STALL_FATOR_DE_RECARGA
  const oponentes: WorldEntity[] = entity.kind === 'player'
    ? world.enemies.filter((e) => !isDead(e) && e.id === entity.targetId)
    : world.player && !isDead(world.player) ? [world.player] : []
  if (oponentes.some((o) => traitDoPoke(o.poke) === 'pressure')) fator *= PRESSURE_FATOR_DE_RECARGA
  return fator
}

/**
 * Multiplicadores de DANO desta leva, todos no dano final: Helping Hand,
 * Spotlight, Analytic, Rivalry, Plus/Minus, Friend Guard e Telepathy (do banco),
 * Forewarn/Anticipation, Mud/Water Sport e os terrenos.
 *
 * `consumir` e falso na estimativa da IA: Forewarn e Anticipation se gastam no
 * primeiro golpe de verdade, nunca numa conta de "quanto isso tiraria".
 */
function multiplicadorDaLeva(
  atk: WorldEntity, def: WorldEntity, ability: Ability, traitAtk: TraitId | null,
  efetividade: number, especial: boolean, consumir: boolean,
): number {
  let m = 1
  if (temEfeito(atk, 'helping_hand')) m *= 1.5
  if (temEfeito(def, 'spotlight')) m *= 1.2
  if (traitAtk === 'analytic' && velocidadeEfetiva(atk) < velocidadeEfetiva(def)) m *= 1.3
  if (traitAtk === 'rivalry') {
    const [a1, a2] = tiposEmBatalha(atk, SPECIES[atk.poke.speciesId])
    const [d1, d2] = tiposEmBatalha(def, SPECIES[def.poke.speciesId])
    if (a1 === d1 || a1 === d2 || (a2 != null && (a2 === d1 || a2 === d2))) m *= 1.25
  }
  if (especial && atk.kind === 'player' && (traitAtk === 'plus' || traitAtk === 'minus') && (bancoTem('plus') || bancoTem('minus'))) m *= 1.5
  if (def.kind === 'player' && bancoTem('friend_guard')) m *= 0.75
  if (def.kind === 'player' && ability.target === 'aoe' && (bancoTem('telepathy') || traitDoPoke(def.poke) === 'telepathy')) m *= 0.75
  if (ability.type === 'FIRE' && campoAtivo('water_sport')) m *= 0.5
  if (ability.type === 'ELECTRIC' && campoAtivo('mud_sport')) m *= 0.5
  if (ability.type === 'GRASS' && campoAtivo('grassy_terrain')) m *= 1.3
  if (ability.type === 'ELECTRIC' && campoAtivo('electric_terrain')) m *= 1.3
  if (temEfeito(def, 'forewarn')) { m *= 0.75; if (consumir) tirarEfeito(def, 'forewarn') }
  if (efetividade > 1 && temEfeito(def, 'anticipation')) { m *= 0.5; if (consumir) tirarEfeito(def, 'anticipation') }
  return m
}

/** Normalize e Ion Deluge mudam o TIPO do golpe antes de tudo. */
function golpeComTipoDaLeva(ability: Ability, traitAtk: TraitId | null): Ability {
  if (traitAtk === 'normalize' && ability.type !== 'NORMAL' && ability.power > 0) {
    return { ...ability, type: 'NORMAL', power: Math.round(ability.power * 1.2) }
  }
  if (ability.type === 'NORMAL' && campoAtivo('ion_deluge')) return { ...ability, type: 'ELECTRIC' }
  return ability
}

/** O item que vale na luta: Trick/Switcheroo/Bestow trocam so ate o fim dela. */
export function itemNaLuta(entity: WorldEntity): string | null {
  return entity.itemDaLuta !== undefined ? entity.itemDaLuta : entity.poke.itemSegurado ?? null
}

// Aplica o dano/texto/efeito-de-golpe/tratamento-de-derrota de um hit
// enfileirado — chamado quando seu timer chega a 0, ou seja, quando a pose
// Shoot/Charge do atacante ja terminou de tocar.
/**
 * A ORDEM EM QUE OS GOLPES DO MESMO INSTANTE RESOLVEM: o mais RAPIDO primeiro.
 *
 * PH-493, pedido do dono do projeto: "se os dois atacam ao mesmo tempo os dois
 * tomam dano, mesmo se um deles morrer... em caso o pokemon mais veloz derrotar
 * o outro com o golpe, o pokemon derrotado nao efetuara o golpe."
 *
 * O CANCELAMENTO JA EXISTIA E NUNCA DISPARAVA. `resolveHit` desiste na primeira
 * linha quando o atacante ja esta morto — mas dois golpes disparados no mesmo
 * tick nasciam com o mesmo atraso fixo, entao pousavam no mesmo tick, e a
 * ordem de resolucao era a de ENFILEIRAMENTO. Quem tivesse enfileirado antes
 * batia primeiro, independentemente de Velocidade, e o segundo ja estava com o
 * dano gravado antes de a guarda poder olhar pra ele. Resultado: troca mutua em
 * todo duelo simetrico — exatamente o que o dono descreveu.
 *
 * Ordenar aqui e o conserto INTEIRO: com o rapido resolvendo primeiro, a guarda
 * de `resolveHit` cancela o hit do derrotado sozinha, sem estado novo e sem
 * mexer em dano, precisao ou cooldown.
 *
 * A VELOCIDADE E A EFETIVA (`velocidadeEfetiva`), e nao `stats.speed` cru:
 * paralisia corta pela metade, Danca das Espadas nao mexe nela, e Swift Swim na
 * chuva dobra. O jogador que gastou um turno em Rosnado de Velocidade tem que
 * ver isso decidir a troca — senao o atributo decide o RITMO das acoes mas nao
 * decide quem age primeiro, que e meia mecanica.
 *
 * DESEMPATE POR `hit.id`, e ele nao e enfeite: `id` e `hit-<contador>`, sortido
 * pelo mesmo contador determinista do mundo, entao dois POKE de Velocidade
 * identica resolvem na mesma ordem no cliente e no resim da autoridade. Cair no
 * `sort` "estavel do V8" seria depender da ordem de enfileiramento, que e
 * justamente o que este ordenador existe pra tirar do caminho.
 *
 * ATACANTE SUMIDO vai pro fim (velocidade -Infinity): ele nao vai concretizar
 * nada de qualquer forma (`resolveHit` devolve na primeira linha), e coloca-lo
 * na frente so atrasaria quem tem dano de verdade pra aplicar.
 */
function ordenarPorVelocidade(world: WorldState, hits: PendingHit[]): PendingHit[] {
  if (hits.length < 2) return hits
  return [...hits].sort((a, b) => {
    const diff = rapidezNaOrdem(world, b) - rapidezNaOrdem(world, a)
    // NaN: os dois com Quick Claw (infinito menos infinito) — empate.
    return diff || a.id.localeCompare(b.id)
  })
}

/** Velocidade efetiva com o sinal do Trick Room — maior age antes. Sumido: -Infinity. */
function rapidezNaOrdem(world: WorldState, hit: PendingHit): number {
  const atacante = findEntityById(world.player, world.enemies, hit.attackerId)
  if (!atacante) return -Infinity
  if (hit.naFrente) return Infinity
  return velocidadeEfetiva(atacante, world.clima?.tipo ?? null) * ((world.trickRoomRestante ?? 0) > 0 ? -1 : 1)
}

/**
 * PH-493 COM POUSO POR GOLPE (11/10). Desde que o dano cai no impacto do VFX,
 * dois golpes disparados no MESMO tick um contra o outro pousam em instantes
 * diferentes — o mais lento, com VFX curto, bateria antes e mataria quem era
 * mais rapido. Aqui o hit do mais lento ESPERA o pouso do mais rapido; os dois
 * caem no mesmo tick e `ordenarPorVelocidade` + a guarda de `resolveHit`
 * fazem o resto, como antes. So vale pro par que se ataca e saiu junto: golpe
 * disparado depois segue o proprio pouso.
 */
function esperaOMaisRapido(world: WorldState, hit: PendingHit): boolean {
  if (hit.targetId == null || hit.pouso === undefined) return false
  const disparoDoHit = hit.pouso - hit.timer
  const meu = rapidezNaOrdem(world, hit)
  let espera = 0
  for (const outro of world.pendingHits) {
    if (outro.attackerId !== hit.targetId || outro.targetId !== hit.attackerId || outro.pouso === undefined) continue
    if (Math.abs((outro.pouso - outro.timer) - disparoDoHit) > 1e-6) continue
    if (rapidezNaOrdem(world, outro) <= meu) continue
    espera = Math.max(espera, outro.timer)
  }
  if (espera <= 0) return false
  hit.timer = espera
  return true
}

function resolveHit(world: WorldState, hit: PendingHit, defeatedEnemyIds: string[], onPlayerFainted: () => void, silent: boolean): void {
  const attacker = findEntityById(world.player, world.enemies, hit.attackerId)
  // Golpe cancelado leva junto o VFX que ja tinha saido no apice.
  if (!attacker) { removerEfeitoDoGolpe(world, hit.efeitoId); return }
  let { ability } = hit

  // Bug relatado explicitamente: um POKE derrotado entre o enfileiramento
  // de um hit (pose de ataque comeca) e o hit realmente pousar
  // (no impacto do VFX) ainda causava dano. Um atacante desmaiado/morto
  // nao pode mais concretizar nada que enfileirou antes de morrer — cancela
  // a acao inteira, dano incluso — e o VFX que ja tinha saido no apice.
  if (isDead(attacker)) { removerEfeitoDoGolpe(world, hit.efeitoId); return }

  // PH-176: golpe que acertou arma o cooldown AQUI, na resolucao, nao no
  // disparo. AOE gera varios `pendingHits` (um por alvo) pro MESMO uso —
  // `isAbilityReady` guarda pra so a PRIMEIRA resolucao armar; as seguintes ja
  // veem a habilidade em cooldown e pulam, sem precisar de estado novo.
  if (!hit.atrasadoDe && isAbilityReady(attacker, ability.id)) armarCooldown(attacker, ability, world)
  if (hit.atrasadoDe) {
    // Quem usou saiu de campo: o golpe se perde, o POKE novo nao o herda.
    if (attacker.poke.uid !== hit.atrasadoDe) return
    // Acerta quem estiver na frente quando o prazo acabar, como nos jogos.
    const previsto = findEntityById(world.player, world.enemies, hit.targetId)
    if ((!previsto || isDead(previsto)) && attacker.kind === 'player') hit.targetId = attacker.targetId
  }

  // Adaptações sem inventário equipado nem terreno de batalha.
  if (ability.id === 'fling') ability = { ...ability, power: 30 }
  if (ability.id === 'nature_power') ability = getAbility('tri_attack')!
  // --- Leva 12/2026: golpes que viram OUTRO golpe na hora de pousar ---------
  // Mesmo ponto do Nature Power: a recarga ja foi armada com o id original
  // logo acima, entao o golpe copiado nao queima a recarga do proprio slot.
  {
    const previsto = findEntityById(world.player, world.enemies, hit.targetId)
    if (GOLPES_QUE_COPIAM_O_ULTIMO.has(ability.id)) {
      const copiado = previsto?.lastUsedAbilityId ? getAbility(previsto.lastUsedAbilityId) : null
      if (!copiado || copiado.power <= 0 || GOLPES_FORA_DA_COPIA.has(copiado.id)) { if (!silent) anunciarFalhou(world, attacker); return }
      ability = { ...copiado, target: 'single', power: ability.id === 'me_first' ? Math.round(copiado.power * 1.5) : copiado.power }
    } else if (ability.id === 'metronome') {
      const sorteado = golpeDoMetronome(world.rng)
      if (!sorteado) return
      ability = { ...sorteado, target: 'single' }
    } else if (ability.id === 'assist') {
      const opcoes = golpesDaEntidade(attacker).map(getAbility)
        .filter((a): a is Ability => a != null && a.power > 0 && !GOLPES_FORA_DA_COPIA.has(a.id))
      if (!opcoes.length) return
      ability = { ...opcoes[Math.floor(nextFloat(world.rng) * opcoes.length)], target: 'single' }
    } else if (ability.id === 'natural_gift') {
      // NATURAL GIFT: gasta a Berry do portador num golpe de 80 do tipo dela.
      const berry = berryDisponivel(attacker)
      if (!berry) { if (!silent) anunciarFalhou(world, attacker); return }
      darEfeito(attacker, 'berry_comida', ATE_O_FIM_DA_LUTA_S)
      ability = { ...ability, power: 80, type: berry.tipoDoPresente, category: 'physical', target: 'single' }
    } else if (ability.id === 'beat_up') {
      // BEAT UP: a equipe inteira ajuda. Um acerto de 15 por POKE vivo do
      // jogador, somados num golpe so (o selvagem nao tem equipe: vale 1).
      const membros = attacker.kind === 'player' ? vivosNaEquipe() : 1
      ability = { ...ability, power: 15 * Math.max(1, membros), category: 'physical', target: 'single' }
    } else if (ability.id === 'spit_up') {
      // SPIT UP: solta o que o Stockpile guardou. 100 de poder por camada.
      const camadas = (attacker.estagiosFonte?.def ?? []).filter((f) => f.id === 'stockpile').reduce((t, f) => t + f.estagios, 0)
      if (camadas <= 0) { if (!silent) anunciarFalhou(world, attacker); return }
      for (const st of ['def', 'defEsp'] as const) {
        const fontes = attacker.estagiosFonte?.[st]
        if (!fontes) continue
        attacker.estagiosFonte![st] = fontes.filter((f) => f.id !== 'stockpile')
        attacker.estagios[st] = totalDeEstagio(attacker.estagiosFonte![st]!)
      }
      ability = { ...ability, power: 100 * camadas, category: 'special', target: 'single' }
    } else if (ability.id === 'trump_card') {
      // TRUMP CARD: aqui nao ha PP, ha recarga — mais golpes do portador
      // esperando, mais forte a carta na manga (40 a 160).
      const emRecarga = golpesDaEntidade(attacker).filter((id) => id !== 'trump_card' && (attacker.cooldowns[id] ?? 0) > 0).length
      ability = { ...ability, power: 40 + 40 * Math.min(3, emRecarga), category: 'special', target: 'single' }
    } else if (ability.id === 'flash' && !ability.statChanges?.length) {
      ability = { ...ability, statChanges: [{ stat: 'accuracy', estagios: -1 }] }
    }
  }
  // PROTEAN: vira o tipo do golpe de dano que vai usar.
  if (traitDoPoke(attacker.poke) === 'protean' && ability.power > 0 && ability.type) attacker.tiposEmBatalha = [ability.type, null]
  if (ability.id === 'sleep_talk') {
    if (attacker.poke.status?.tipo !== 'sleep') return
    const opcoes = golpesUtilizaveis(attacker.poke, SPECIES[attacker.poke.speciesId], usaKitDeSelvagem(attacker))
      .filter(id => !['sleep_talk', 'rest'].includes(id) && !attacker.poke.disabledAbilities?.[id])
      .map(getAbility).filter((a): a is Ability => a != null && a.target !== 'aoe')
    if (!opcoes.length) return
    ability = opcoes[Math.floor(nextFloat(world.rng) * opcoes.length)]
  }

  if (hit.isAoeVisual) {
    // O anel nasce no disparo (queueAoeVisual), no apice da pose. So nasce aqui
    // quando o disparo nao o criou (Sleep Talk troca o golpe na resolucao).
    if (!silent && !hit.efeitoId) world.effects.push(createWorldEffect(world.counters, anelDoGolpeEmArea(attacker, ability, 0)))

    // DAMP: "enquanto o Pokemon estiver EM CAMPO" — por isso a varredura no
    // mundo inteiro e nao no par atacante/alvo. Este ramo e o do anel visual da
    // Explosao, que roda uma vez por uso e ainda nao tem alvo nenhum resolvido.
    //
    // O que fica de fora do fiel: a habilidade real cancela o golpe INTEIRO, e
    // aqui os hits por alvo ja pousaram quando este ramo roda. O que da pra
    // impedir sem reescrever a ordem da fila e o auto-KO de quem usou, que e a
    // parte que muda o resultado da luta.
    const alguemComDamp = [world.player, ...world.enemies].some(
      (e) => e && !isDead(e) && traitDoPoke(e.poke) === TRAIT_DAMP,
    )
    if (SELF_DESTRUCT_ABILITY_KEYS.has(ability.id) && !isDead(attacker) && !alguemComDamp) {
      const recoil = Math.round(attacker.poke.hp * SELF_DESTRUCT_HP_LOSS_PERCENT)
      takeDamage(attacker, recoil)
      if (!silent) spawnDamageNumber(world, attacker, { amount: recoil, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Recuo'] })
      if (isDead(attacker)) {
        if (attacker.kind === 'player') {
          if (!attacker.fainted) {
            attacker.fainted = true
            onPlayerFainted()
          }
        } else if (!attacker.deathHandled) {
          attacker.deathHandled = true
          defeatedEnemyIds.push(attacker.id)
        }
      }
    }
    return
  }

  const alvoDoHit = findEntityById(world.player, world.enemies, hit.targetId)
  if (alvoDoHit && ability.target === 'aoe' && foraDeAlcance(alvoDoHit, ability)) return
  if (!alvoDoHit || isDead(alvoDoHit)) return // ex: um aliado de AOE ja tinha finalizado antes

  // SOUNDPROOF: imune a golpe de SOM, seja ele de dano ou de status. Antes de
  // qualquer outro guard porque a habilidade cancela o golpe inteiro, e nao
  // uma parte dele.
  if (traitDoPoke(alvoDoHit.poke) === 'soundproof' && ehGolpeDeSom(ability.id)) return
  // SAFETY GOGGLES: o mesmo, pra golpe de po.
  if (ehGolpeDePo(ability.id) && golpeAtingeOAlvo(ability) && efeitoDoItem(alvoDoHit)?.imuneAClimaEPo) return

  // MAGIC BOUNCE: golpe SEM DANO volta pra quem usou. Modelado como troca de
  // alvo (o resto de `resolveHit` roda inteiro, so que com os papeis
  // invertidos) — e o efeito observavel exato, e evita duplicar o pipeline de
  // status/estagio num ramo proprio.
  //
  // O guard `golpeAtingeOAlvo` e o mesmo do Protect: golpe de auto-alvo (Danca
  // das Espadas, Recover) nunca mirou o oponente, entao nao ha o que refletir.
  // Sem ele, um Recover do inimigo "refletiria" e curaria o jogador.
  const refletido = ability.power <= 0
    && golpeAtingeOAlvo(ability)
    && (traitDoPoke(alvoDoHit.poke) === TRAIT_MAGIC_BOUNCE || temEfeito(alvoDoHit, 'magic_coat'))
    && alvoDoHit.id !== attacker.id
  // MAGIC COAT: o mesmo reflexo do Magic Bounce, por um golpe so.
  if (refletido) tirarEfeito(alvoDoHit, 'magic_coat')
  const target = refletido ? attacker : alvoDoHit
  if (isDead(target)) return

  // Wide Guard: escudo do ALVO cancela o hit de AREA inteiro nele — sem dano,
  // sem efeito colateral, como se o golpe nunca tivesse pousado. So mexe em
  // AOE (`ability.target === 'aoe'`); golpe de alvo unico passa direto, igual
  // aos jogos reais (Wide Guard nao bloqueia golpe single-target).
  if (ability.target === 'aoe' && (target.escudos?.wideGuard ?? 0) > 0) return

  // PROTECT/DETECT (Fase 12): bloqueia o hit INTEIRO — dano, status, estagio
  // — exceto os golpes de auto-alvo que nunca miraram o `target` de verdade
  // (ver golpeAtingeOAlvo). Consumida por este hit, bloqueado ou nao seria o
  // caso de bloquear.
  if (target.protegida && golpeAtingeOAlvo(ability)) {
    target.protegida = false
    if (!silent) anunciarProtegido(world, target)
    return
  }

  // --- Leva 12/2026: quem anula o golpe inteiro antes do dano ---------------
  if (golpeAtingeOAlvo(ability) && target !== attacker) {
    // WIND RIDER: imune a golpe de vento, e o vento sobe o Atk Fis.
    if (GOLPES_DE_VENTO.has(ability.id) && traitDoPoke(target.poke) === 'wind_rider') {
      const mudanca = aplicarEstagioUnico(target, 'atkFis', 1, fonteDeTrait(target, 'wind_rider'))
      if (!silent) { anunciarHabilidade(world, target, 'wind_rider'); if (mudanca) anunciarEstagios(world, target, [mudanca]) }
      return
    }
    // SPIKY SHIELD: bloqueia como o Protect e fere quem encostou (1/8 do HP).
    if (temEfeito(target, 'spiky_shield')) {
      tirarEfeito(target, 'spiky_shield')
      if (!silent) anunciarProtegido(world, target)
      if (ability.category === 'physical' && !isDead(attacker)) {
        const recoil = Math.max(1, Math.round(attacker.poke.stats.hp / 8))
        takeDamage(attacker, recoil)
        if (!silent) spawnDamageNumber(world, attacker, { amount: recoil, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Spiky Shield'] })
        creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
      }
      return
    }
    // QUICK GUARD (relido): sem prioridade de golpe aqui, bloqueia o proximo golpe em area.
    if (ability.target === 'aoe' && temEfeito(target, 'quick_guard')) {
      tirarEfeito(target, 'quick_guard')
      if (!silent) anunciarProtegido(world, target)
      return
    }
    // ALLY SWITCH (relido): troca de lugar e o proximo golpe de alvo unico passa no vazio.
    if (ability.target !== 'aoe' && temEfeito(target, 'ally_switch')) {
      tirarEfeito(target, 'ally_switch')
      if (!silent) anunciarErro(world, target, 0)
      return
    }
  }
  // SNATCH: o buff proprio do oponente vai pra quem esta de tocaia.
  if (ability.statTarget === 'self' && ability.power <= 0 && ability.statChanges?.some((m) => m.estagios > 0)) {
    const ladrao = attacker.kind === 'enemy'
      ? (world.player && !isDead(world.player) && temEfeito(world.player, 'snatch') ? world.player : null)
      : world.enemies.find((e) => !isDead(e) && temEfeito(e, 'snatch')) ?? null
    if (ladrao) {
      tirarEfeito(ladrao, 'snatch')
      for (const m of ability.statChanges) {
        if (m.estagios <= 0) continue
        const mudanca = aplicarEstagioUnico(ladrao, m.stat, m.estagios, { id: 'snatch', tipo: 'golpe', proprio: true, deQuem: SPECIES[ladrao.poke.speciesId]?.name ?? ladrao.poke.speciesId })
        if (mudanca && !silent) anunciarEstagios(world, ladrao, [mudanca])
      }
      return
    }
  }

  // GOLPE DE MULTIPLOS ACERTOS (PH-68): o bloco de DANO roda uma vez por
  // acerto — cada um com formula, critico e efetividade proprios, como nos
  // jogos. Todo o resto de `resolveHit` (habilidade que reage a hit, dreno,
  // status, estagio, flinch) continua rodando UMA vez, com o TOTAL da
  // sequencia. Golpe normal tem `acertos === 1` e passa por aqui igual a antes.
  const protegidoPorSubstituto = (target.substitutoHp ?? 0) > 0 && golpeAtingeOAlvo(ability) && !ehGolpeDeSom(ability.id)
  if (protegidoPorSubstituto && !isDamagingAbility(ability)) return
  // So desenho (13/11): golpe de suporte resolvido por id nao tem `status`/
  // `statChanges`, entao nunca marcava "algo pegou" e saia sem efeito na tela.
  // Quem recebe o desenho fica aqui ate `statusRecebeuEm` existir, la embaixo.
  // Nada de dano, rng ou relogio muda.
  let desenhoDeSuporte: WorldEntity | null = null
  if (ability.id === 'substitute' && !(attacker.substitutoHp! > 0)) {
    const custo = Math.max(1, Math.floor(attacker.poke.stats.hp / 4))
    if (attacker.poke.hp > custo) {
      attacker.poke.hp -= custo
      attacker.substitutoHp = custo
      desenhoDeSuporte = attacker
    }
  }
  if (ability.id === 'attract' && traitDoPoke(target.poke) !== 'oblivious') target.atracaoRestante = 5 * TURNO_SEGUNDOS
  if (ability.id === 'embargo') { target.embargoRestante = 5 * TURNO_SEGUNDOS; desenhoDeSuporte = target }
  if (ability.id === 'quash') {
    desenhoDeSuporte = target
    target.ultimoQuash = hit.id
    target.globalCooldown = Math.max(target.globalCooldown, TURNO_SEGUNDOS)
    for (const pendente of world.pendingHits) if (pendente.attackerId === target.id) pendente.timer += TURNO_SEGUNDOS
  }
  if (ability.id === 'teleport') {
    // TELEPORT (relido): sem fuga, o portador se afasta do alvo e ganha folga.
    desenhoDeSuporte = attacker
    const dx = attacker.x - target.x, dy = attacker.y - target.y
    recuarAteParede(attacker, dx || 1, dy, 120, world.mapDef)
  }
  // SUCTION CUPS: grudado no chao, nao e empurrado por Roar nem Whirlwind.
  if ((ability.id === 'roar' || ability.id === 'whirlwind') && traitDoPoke(target.poke) === 'suction_cups') {
    if (!silent) anunciarHabilidade(world, target, 'suction_cups')
  } else if (ability.id === 'roar' || ability.id === 'whirlwind') {
    desenhoDeSuporte = target
    const dx = target.x - attacker.x, dy = target.y - attacker.y
    recuarAteParede(target, dx || (dy === 0 ? 1 : 0), dy, 100, world.mapDef)
    target.globalCooldown = Math.max(target.globalCooldown, TURNO_SEGUNDOS)
  }
  const acertos = hit.acertos ?? quantidadeDeAcertos(world.rng, ability, traitDoPoke(attacker.poke))
  // `danoFinal` daqui pra baixo e o total da sequencia. Os usos posteriores
  // dele sao todos `danoFinal > 0` ("este golpe causou dano?"), entao somar e o
  // que preserva o significado com 1 ou com 5 acertos.
  let danoFinal = 0
  let danoCausado = 0
  let houveCritico = false
  let acertosVisuais = 0
  let grauVisual: GrauDoImpacto | 0 = 0
  let pulsosVisuais = 0
  const danosDosPulsos: number[] = []
  // Golpe atrasado ou trocado na resolucao nao tem frase no atacante: a reacao
  // de quem leva sai de uma frase curta de um impacto so.
  const fraseDoAtacante = hit.frase !== undefined && attacker.frase?.n === hit.frase ? attacker.frase : undefined
  const partituraDoHit = fraseDoAtacante?.partitura
    ?? escreverPartitura(world.mapDef?.encarada ? 'duelo' : 'campo', 'canal', { impactos: [0], duracao: 0 })
  const intervaloDosAcertos = intervaloEntreAcertos(partituraDoHit)
  // O numero nasce do lado de fora do alvo, longe do corpo de quem encostou.
  const ladoDoNumero = target.x - attacker.x < -Math.abs(target.y - attacker.y) * 0.2 ? -1 : 1
  for (let acerto = 0; acerto < acertos; acerto++) {
    // Alvo caiu no acerto anterior: a sequencia para. Nos jogos e igual — os
    // acertos restantes de um Fury Swipes nao saem depois do KO.
    if (acerto > 0 && isDead(target)) break
    const result = computeDamage(world.rng, attacker, target, ability, world.pessimista, world.clima?.tipo ?? null, world.especialidadeNiveis)
    acertosVisuais++
    // Feitos de Especialidade (23/10/2026): acerto super-efetivo com golpe do
    // tipo, e golpe "pouco efetivo" aguentado pelo POKE do jogador.
    if (attacker.kind === 'player' && (result.effectiveness === 'super' || result.effectiveness === 'effective')) {
      contarFeito(world, `supereficaz_tipo:${ability.type}`)
    } else if (target.kind === 'player' && result.effectiveness === 'weak') {
      contarParaOsTipos(world, 'resistido_tipo', target.poke.speciesId)
    }
    if (result.isCrit) houveCritico = true

    // ENDURE / STURDY (Fase 12): sobrevive com 1 HP num golpe que mataria.
    // Endure e um golpe (flag consumida no proximo hit recebido, mate ele ou
    // nao); Sturdy e a MESMA mecanica sempre ativa via Trait, mas so em HP
    // CHEIO — perde o efeito no primeiro hit que ja tirou HP, igual ao
    // Multiscale acima.
    let danoDoAcerto = result.amount
    if ((target.substitutoHp ?? 0) > 0 && protegidoPorSubstituto) {
      target.substitutoHp = Math.max(0, target.substitutoHp! - danoDoAcerto)
      continue
    }
    const enduraGolpe = target.enduraAtiva === true
    if (enduraGolpe) target.enduraAtiva = false
    const sturdyTrait = !enduraGolpe
      && traitDoPoke(target.poke) === 'sturdy'
      && target.poke.hp === target.poke.stats.hp
    const letal = danoDoAcerto >= target.poke.hp && target.poke.hp > 0
    // FOCUS BAND: o sorteio so acontece no golpe que mataria.
    const chanceDaFaixa = letal && !enduraGolpe && !sturdyTrait ? efeitoDoItem(target)?.chanceDeAguentar ?? 0 : 0
    const aguentou = letal && (enduraGolpe || sturdyTrait || (chanceDaFaixa > 0 && nextFloat(world.rng) * 100 < chanceDaFaixa))
    if (aguentou) danoDoAcerto = target.poke.hp - 1
    if (aguentou && sturdyTrait && !silent) anunciarHabilidade(world, target, 'sturdy')

    // Dano REALMENTE causado, limitado ao HP que o alvo tinha. `result.amount` e
    // o numero cru da formula e pode passar MUITO do HP do alvo (um POKE Nivel 85
    // batendo num Nivel 40 causa varias vezes a vida dele). E o que dreno e recuo
    // precisam usar, como nos jogos: Double-Edge devolve 33% do que TIROU, nao
    // 33% do que teria tirado num alvo infinito.
    //
    // BUG QUE ISTO CORRIGE: sem o teto, um golpe de recuo virava suicidio em
    // qualquer hunt onde o jogador estivesse acima do nivel. Medido, custava um
    // quarto das kills/hora no Nivel 85 — o POKE se matava sozinho.
    danoCausado += Math.min(danoDoAcerto, target.poke.hp)
    danoFinal += danoDoAcerto
    // Golpe de status causa 0 de dano — nao mostra "0" flutuando sobre o alvo
    // nem registra "ultimo dano recebido" (Counter/Mirror Coat refletiriam nada).
    if (danoDoAcerto > 0) {
      const hpAntes = target.poke.hp
      takeDamage(target, danoDoAcerto, resolveAbilityCategory(ability, attacker.poke))
      danosDosPulsos.push(hpAntes - target.poke.hp)
      const detalhe = {
        critico: result.isCrit,
        superEfetivo: result.effectiveness === 'super' || result.effectiveness === 'effective',
      }
      const grau = grauDoImpacto(danoDoAcerto, target.poke.stats.hp, detalhe)
      registrarDanoParaHurt(target, danoDoAcerto, detalhe)
      if (grau > grauVisual) grauVisual = grau
      // Golpe de varios acertos: um numero por impacto, no ritmo dos impactos
      // da coreografia, em vez dos N numeros juntos no primeiro. So o desenho
      // espera — o HP ja caiu aqui, como sempre (ver `intervaloEntreAcertos`).
      if (!silent) spawnDamageNumber(world, target, { ...result, amount: danoDoAcerto }, ability.id, pulsosVisuais * intervaloDosAcertos, ladoDoNumero)
      pulsosVisuais++
      if (aguentou && !silent) anunciarAguentou(world, target)
    }
  }
  // BUFF POR GOLPES (12/12/2026): o golpe de dano que acabou de sair gasta uma
  // carga dos buffs de ataque do proprio POKE (ver `consumirGolpeDosBuffs`).
  if (acertosVisuais > 0) consumirGolpeDosBuffs(attacker)
  // O peso do golpe so se sabe aqui. Roda tambem no servidor: o flinch segura a
  // encarada do duelo, e os dois lados precisam do mesmo tanto.
  if (grauVisual !== 0) {
    const partitura = comPeso(
      partituraDoHit, isDead(target) ? 'climax' : grauVisual === 3 ? 'forte' : 'comum',
      acertos > 1 ? pulsosVisuais : undefined,
    )
    if (fraseDoAtacante) darPesoAFrase(world, attacker, partitura)
    esticarHurtPelaFrase(target, partitura)
    // Derrubou: sem rival pra esperar, assim que o corpo pousa ele ja volta pra
    // casa — o proximo entra em poucos segundos (casaNoDuelo.ts).
    if (isDead(target) && attacker.travaDoGolpe) attacker.travaDoGolpe = Math.min(attacker.travaDoGolpe, attacker.attackAnimTimer)
    // Recuo de quem levou — um pulso por numero de dano. So desenho.
    if (!silent) registrarImpactoVisual(target, attacker, grauVisual, partitura, {
      pulsos: pulsosVisuais, intervalo: intervaloDosAcertos,
      // A barra de HP cai um acerto por vez, junto do numero (`hpEmCena`).
      danos: danosDosPulsos,
    })
  }

  // HABILIDADES QUE REAGEM A LEVAR UM HIT (Justified, Rattled, Weak Armor,
  // Anger Point, Steadfast). Todas do lado de QUEM LEVOU, todas subindo algum
  // estagio, todas so quando o hit de fato causou dano — a tabela do que sobe
  // esta em data/traitEffects.ts#REACAO_A_HIT.
  //
  // Fica DEPOIS de `takeDamage` e ANTES do tratamento de morte de proposito:
  // subir estagio num POKE que ja caiu neste hit seria buff em cadaver, e o
  // guard `!isDead(target)` cobre isso.
  if (danoFinal > 0 && !isDead(target)) {
    const traitDoAlvo = traitsDoConfronto(attacker, target).defensor
    const reacao = traitDoAlvo ? REACAO_A_HIT[traitDoAlvo] : undefined
    const ehFisico = resolveAbilityCategory(ability, attacker.poke) === 'physical'
    const tipoBate = !reacao?.tipos || reacao.tipos.includes(ability.type)
    const categoriaBate = !reacao?.soFisico || ehFisico
    // ANGER POINT so dispara em CRITICO recebido — a unica das cinco com
    // gatilho proprio, entao o `if` extra em vez de mais um campo na tabela.
    // Com golpe de multiplos acertos, QUALQUER acerto critico da sequencia
    // serve de gatilho — nao so o ultimo.
    const gatilhoDeAngerPoint = traitDoAlvo !== 'anger_point' || houveCritico
    if (reacao && tipoBate && categoriaBate && gatilhoDeAngerPoint) {
      // A fonte e a TRAIT do proprio alvo (PH-121): quem produziu o estagio foi
      // o Weak Armor/Anger Point dele reagindo, nao o golpe que chegou.
      const fonteDaTrait = fonteDeTrait(target, traitDoAlvo)
      const mudanca = aplicarEstagioUnico(target, reacao.stat as StatDeEstagio, reacao.estagios, fonteDaTrait)
      if (mudanca && !silent) { anunciarHabilidade(world, target, traitDoAlvo); anunciarEstagios(world, target, [mudanca]) }
      // WEAK ARMOR e a unica com DOIS lados: sobe Velocidade (acima) e desce
      // Defesa (aqui). Nao cabe na tabela, que so guarda um par stat/estagio.
      if (traitDoAlvo === 'weak_armor') {
        const queda = aplicarEstagioUnico(target, 'def', -1, fonteDaTrait)
        if (queda && !silent) anunciarEstagios(world, target, [queda])
      }
    }
  }

  // DESTINY BOND (Fase 12): se quem primou o vinculo morreu NESTE hit, quem
  // matou tambem morre — dano fixo = HP atual do atacante (equivale a zerar
  // o HP dele). So cobre morte por dano DIRETO deste hit (o caso comum); nao
  // persegue morte por dano residual (veneno/recoil) num tick separado —
  // simplificacao deliberada, documentada aqui em vez de tentar interceptar
  // toda chamada de takeDamage do arquivo.
  if (target.destinyBondAtiva && isDead(target)) {
    target.destinyBondAtiva = false
    const contraAtaque = attacker.poke.hp
    if (contraAtaque > 0) {
      takeDamage(attacker, contraAtaque)
      if (!silent) spawnDamageNumber(world, attacker, { amount: contraAtaque, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Destiny Bond'] })
      creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
    }
  }

  // ARMADILHA DE CAMPO (Spikes/Toxic Spikes/Stealth Rock/Sticky Web): golpe
  // sem alvo real de verdade — o "hit" acima e so o veiculo que o resto do
  // pipeline exige, o efeito de fato e incrementar o placar do lado INIMIGO
  // (`world.enemyHazards`), descarregado no proximo inimigo que nascer (ver
  // simulation.ts#aplicarHazardsAoInimigo). So o JOGADOR planta — golpeDeApoioUtil
  // acima ja restringe a IA a so considerar isto util nesse lado.
  if (ability.hazard && attacker.kind === 'player') {
    world.enemyHazards ??= { spikes: 0, toxicSpikes: 0, stealthRock: false, stickyWeb: false }
    switch (ability.hazard) {
      case 'spikes':
        world.enemyHazards.spikes = Math.min(3, world.enemyHazards.spikes + 1)
        break
      case 'toxic_spikes':
        world.enemyHazards.toxicSpikes = Math.min(2, world.enemyHazards.toxicSpikes + 1)
        break
      case 'stealth_rock':
        world.enemyHazards.stealthRock = true
        break
      case 'sticky_web':
        world.enemyHazards.stickyWeb = true
        break
    }
  }

  // HABILIDADES PASSIVAS DE PUNICAO POR CONTATO (Static, Flame Body, Poison
  // Point, Rough Skin, Aftermath, Effect Spore, Iron Barbs).
  //
  // SIMPLIFICACAO CONSCIENTE: este catalogo de golpes nao tem um campo
  // "contact"/"makesContact" como a PokeAPI real -- `ability.category ===
  // 'physical'` e usado aqui como aproximacao de "golpe de contato" (na
  // Pokedex de verdade a maioria dos golpes fisicos encosta no alvo; os
  // poucos que nao encostam ficam fora de escopo).
  //
  // A Trait pertence a quem FOI ATINGIDO (`target`) e reage contra quem
  // golpeou (`attacker`) -- como nos jogos: encostar num POKE com Static
  // pode paralisar VOCE, nao ele.
  if (ability.category === 'physical' && danoFinal > 0) {
    const traitDoAtingido = traitDoPoke(target.poke)
    const itemDoAtacante = efeitoDoItem(attacker)
    // PROTECTIVE PADS: ignora tudo que depende de encostar. Cursed Body vale pra
    // qualquer golpe, entao fica. Os Goggles tambem barram os esporos.
    const trait = (itemDoAtacante?.ignoraContato && traitDoAtingido !== 'cursed_body')
      || (itemDoAtacante?.imuneAClimaEPo && traitDoAtingido === 'effect_spore') ? null : traitDoAtingido
    // ROCKY HELMET: funciona mesmo se quem segura cair neste golpe.
    const espinho = itemDoAtacante?.ignoraContato ? 0 : efeitoDoItem(target)?.danoDeContato ?? 0
    if (espinho > 0 && target !== attacker && !isDead(attacker) && traitDoPoke(attacker.poke) !== TRAIT_SO_DANO_DIRETO) {
      const recoil = Math.max(1, Math.round(attacker.poke.stats.hp * espinho))
      takeDamage(attacker, recoil)
      if (!silent) spawnDamageNumber(world, attacker, { amount: recoil, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Item'] })
      creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
    }
    switch (trait) {
      // CUTE CHARM (relido): sem "apaixonado", quem encosta pode ficar confuso.
      case 'cute_charm':
        aplicarStatus(world.rng, attacker, 'confusion', 30)
        break
      case 'static':
        aplicarStatus(world.rng, attacker, 'paralysis', 30)
        break
      case 'flame_body':
        aplicarStatus(world.rng, attacker, 'burn', 30)
        break
      case 'poison_point':
        aplicarStatus(world.rng, attacker, 'poison', 30)
        break
      case 'effect_spore': {
        // Golpe de po real (Spore/Stun Spore/etc) e imune pra GRASS -- aqui
        // e uma Trait, nao um golpe, entao a checagem de tipo e manual: se o
        // ATACANTE (quem receberia o status) e GRASS, nem sorteia.
        const especieAtacante = SPECIES[attacker.poke.speciesId]
        const atacanteEhGrass = especieAtacante.type === 'GRASS' || especieAtacante.type2 === 'GRASS'
        if (!atacanteEhGrass && nextFloat(world.rng) * 100 < 30) {
          const opcoes: StatusCondition[] = ['poison', 'paralysis', 'sleep']
          const escolhido = opcoes[Math.floor(nextFloat(world.rng) * opcoes.length)]
          aplicarStatus(world.rng, attacker, escolhido, 100)
        }
        break
      }
      case 'rough_skin':
      case 'iron_barbs': {
        // Sempre dispara (nao e chance) -- recoil de 1/8 do HP MAXIMO do
        // atacante, minimo 1. Mesmo guard de morte em cascata que
        // SELF_DESTRUCT_ABILITY_KEYS usa acima: se o recoil matar o
        // atacante, credita o kill/desmaio corretamente.
        const recoil = Math.max(1, Math.round(attacker.poke.stats.hp / 8))
        takeDamage(attacker, recoil)
        if (!silent) spawnDamageNumber(world, attacker, { amount: recoil, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: [nomeDaTrait(traitDoPoke(target.poke)) ?? 'Recuo'] })
        creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
        break
      }
      case 'cursed_body': {
        // 30% de TRANCAR o golpe que acabou de acertar — reusa o mesmo par de
        // campos que o golpe Disable ja usa (`disabledAbilityId`/`Until`), pra
        // nao existirem dois mecanismos de "golpe trancado" no mesmo motor.
        if (nextFloat(world.rng) * 100 < CURSED_BODY_CHANCE) {
          attacker.disabledAbilityId = ability.id
          attacker.disabledAbilityUntil = DISABLE_DURATION
        }
        break
      }
      case 'aftermath': {
        // Diferente das outras: so dispara quando o ALVO (portador da
        // Trait) DESMAIA por este hit fisico. `target` ja tomou o dano
        // acima nesta mesma resolveHit, entao isDead(target) aqui reflete
        // o resultado real deste hit.
        //
        // DAMP tambem cancela Aftermath (a descricao dela cita as tres coisas:
        // Self-Destruct, Explosion e Aftermath).
        if (isDead(target) && traitDoPoke(attacker.poke) !== TRAIT_DAMP) {
          const recoil = Math.round(attacker.poke.stats.hp / 4)
          takeDamage(attacker, recoil)
          if (!silent) spawnDamageNumber(world, attacker, { amount: recoil, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Aftermath'] })
          creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
        }
        break
      }
      default:
        break
    }
  }

  // POISON TOUCH: o espelho das habilidades de contato acima — aqui quem tem a
  // habilidade e quem ATACA, e quem sofre e o alvo. 30% de veneno em golpe de
  // contato (a aproximacao deste motor: golpe fisico).
  if (ability.category === 'physical' && danoFinal > 0 && !isDead(target)
    && traitsDoConfronto(attacker, target).atacante === 'poison_touch' && !efeitoDoItem(attacker)?.ignoraContato) {
    aplicarStatus(world.rng, target, 'poison', POISON_TOUCH_CHANCE)
  }

  // Golpes de clima (Rain Dance/Sunny Day/Hail/Sandstorm): efeito de CAMPO, nao
  // de status numa entidade -- sobrescreve o clima atual (last-caster-wins,
  // sem empilhar) e passa a afetar os dois lados do combate dali em diante.
  // Fora do `if (!isDead(target))` de proposito: poder 0, nunca mata ninguem,
  // e o efeito nao depende do alvo ter sobrevivido.
  const climaDoGolpe = CLIMA_DO_GOLPE[ability.id]
  if (climaDoGolpe) {
    world.clima = { tipo: climaDoGolpe, turnosRestantes: turnosDoClima(attacker, climaDoGolpe, CLIMA_DE_GOLPE_TURNOS), origem: 'golpe' }
  }

  // Efeito de status DEPOIS do dano, como nos jogos: um golpe que mata nao
  // chega a envenenar. `aplicarEfeitosDoGolpe` tambem descongela o alvo quando
  // o golpe e de FIRE.
  //
  // `statusRecebeuEm` guarda quem de fato recebeu ALGUM efeito (pra decidir,
  // logo abaixo, se mostra o VFX de status e em cima de quem) — nao existia
  // antes desta leva porque nada fora deste `if` precisava saber.
  let statusRecebeuEm: WorldEntity | null = null
  // So desenho: a invocacao do clima aparece em QUEM INVOCOU (render/vfx,
  // familia Clima). O clima em si e de campo e continua em `world.clima`.
  if (climaDoGolpe) statusRecebeuEm = attacker
  // So desenho: o plantio da armadilha vai de quem usou ate o chao do ALVO
  // (render/vfx, familia Armadilhas). So o jogador planta — mesma guarda do
  // placar em `world.enemyHazards` acima.
  if (ability.hazard && attacker.kind === 'player') statusRecebeuEm = target
  if (desenhoDeSuporte) statusRecebeuEm = desenhoDeSuporte
  if (isDead(target) && ability.statTarget === 'self' && !isDead(attacker)) {
    aplicarMudancasDeStat(world.rng, attacker, target, ability)
  }
  if (!isDead(target) && !protegidoPorSubstituto) {
    // SHIELD DUST (alvo) apaga o efeito SECUNDARIO do golpe; SERENE GRACE
    // (atacante) dobra a chance dele. As duas mexem no MESMO campo, entao a
    // forma mais honesta e montar a versao do golpe que de fato vai valer
    // neste hit, em vez de espalhar os dois testes por dentro de
    // `aplicarEfeitosDoGolpe`/`aplicarMudancasDeStat` (que sao compartilhados
    // com o caminho de golpe de status puro, onde nenhuma das duas se aplica).
    const traits = traitsDoConfronto(attacker, target)
    const secundario = temEfeitoSecundario(ability)
    let abilityEfetiva = ability

    // TRI ATTACK (PH-70): o golpe pode queimar, congelar OU paralisar, e
    // `Ability.status` guarda UM status — na geracao do catalogo os tres foram
    // descartados e o golpe virou dano puro, com a descricao prometendo os tres.
    //
    // Sorteia qual dos tres tenta pegar neste hit, antes de qualquer outra
    // coisa: `statusVaiPegar` (imunidade por tipo, status ja ativo) roda depois,
    // dentro de aplicarEfeitosDoGolpe, exatamente como em qualquer outro golpe —
    // Tri Attack contra um ICE que tirou congelamento simplesmente falha, como
    // nos jogos. Mesmo padrao do Effect Spore, que ja sorteia entre tres.
    //
    // O sorteio acontece mesmo que a chance de status falhe depois. Isso e
    // proposital: consumir sempre o mesmo numero de valores do `rng` e o que
    // mantem a predicao do cliente e a re-simulacao do servidor sincronizadas.
    const statusSorteados = STATUS_SORTEADO[ability.id]
    if (statusSorteados) {
      const escolhido = statusSorteados[Math.floor(nextFloat(world.rng) * statusSorteados.length)]
      abilityEfetiva = { ...abilityEfetiva, status: escolhido }
    }

    // Spread de `abilityEfetiva`, NAO de `ability`: senao estes dois ramos
    // descartariam o status sorteado do Tri Attack logo acima.
    if (secundario && traits.defensor === TRAIT_SHIELD_DUST) {
      abilityEfetiva = { ...abilityEfetiva, statusChance: 0, statChance: 0, flinchChance: 0 }
    } else if (secundario && traits.atacante === TRAIT_SERENE_GRACE) {
      abilityEfetiva = {
        ...abilityEfetiva,
        statusChance: Math.min(100, (ability.statusChance ?? 0) * 2),
        statChance: Math.min(100, (ability.statChance ?? 0) * 2),
      }
    }
    const aplicado = aplicarEfeitosDoGolpe(world.rng, target, abilityEfetiva, world.clima?.tipo ?? null)
    if (aplicado) {
      statusRecebeuEm = target
      if (!silent) anunciarStatus(world, target, aplicado.tipo, 'entrou')

      // Synchronize (Fase 12): se quem RECEBEU o status tem a Trait, o
      // ATACANTE (quem aplicou) leva o mesmo de volta — so pros tres status
      // que o jogo real cobre (poison/paralysis/burn; sleep e freeze ficam de
      // fora mesmo nos jogos). `aplicarStatus` de novo, nao um assignment
      // direto: o atacante ainda pode ser imune por tipo/trait/ja ter status.
      if (
        (aplicado.tipo === 'poison' || aplicado.tipo === 'paralysis' || aplicado.tipo === 'burn')
        && traitDoPoke(target.poke) === 'synchronize'
      ) {
        aplicarStatus(world.rng, attacker, aplicado.tipo, 100)
      }
    }

    // Mudanca de atributo. O anuncio vai em quem RECEBEU (o proprio usuario num
    // Danca das Espadas, o alvo num Rosnado) — mostrar "+Ataque" flutuando
    // sobre o inimigo quando quem se fortaleceu foi voce leria como o contrario
    // do que aconteceu.
    // PH-140: Growth sobe DOIS estagios sob sol forte, em vez de um. Ajustado
    // aqui, no golpe que vai ser aplicado, em vez de dentro de
    // `aplicarMudancasDeStat` — a funcao nao conhece clima, e dar um parametro
    // de clima a ela espalharia a dependencia por todos os chamadores.
    const mudancas = aplicarMudancasDeStat(
      world.rng, attacker, target, golpeDeEstagioAjustadoPeloClima(abilityEfetiva, world.clima, attacker, target),
    )
    if (mudancas.length) {
      statusRecebeuEm = ability.statTarget === 'self' ? attacker : target
      if (!silent) anunciarEstagios(world, statusRecebeuEm, mudancas)
    }

    // Odor Sleuth/Foresight/Miracle Eye: ignora UMA imunidade natural de tipo
    // do ALVO pelo resto da luta — sem timer, so `limparEstadoVolatil` (fim
    // de luta) tira. Generico por id (mesmo golpe novo que entrar no mapa
    // funciona sem tocar aqui de novo) — ver REVELA_IMUNIDADE.
    const imunidadeRevelada = REVELA_IMUNIDADE[ability.id]
    if (imunidadeRevelada) target.revelado = imunidadeRevelada

    // Magnet Rise: self-target, ~5 turnos de imunidade a GROUND. Golpe de
    // status sem statChanges (nao passa por aplicarMudancasDeStat acima) —
    // por isso o id do golpe e checado direto, mesmo padrao do bloco acima.
    if (ability.id === 'magnet_rise') {
      attacker.imuneAoTipoVolatil = { tipo: 'GROUND', restante: MAGNET_RISE_TURNOS * TURNO_SEGUNDOS }
      statusRecebeuEm = attacker
    }

    // Golpes de disable/lock (Taunt/Spite/Disable/Encore/Torment). Depois do
    // dano, como o resto dos efeitos colaterais acima: golpe que mata nao
    // chega a travar nada. Spite/Disable/Encore agem sobre o ULTIMO golpe que
    // o ALVO usou (`target.lastUsedAbilityId`) -- se o alvo nunca usou nenhum
    // golpe ainda, o efeito falha em silencio, sem VFX (mesmo espirito de
    // statusVaiPegar acima: nao ha "acertou nada" pra anunciar).
    switch (ability.id) {
      case 'taunt':
        // OBLIVIOUS: "previne atracao e protege contra Captivate" nos jogos —
        // e, desde a Gen VI, tambem contra Taunt. Atracao e Captivate nao
        // existem neste motor; Taunt existe, e e a parte da descricao que da
        // pra honrar.
        if (traitDoPoke(target.poke) !== TRAIT_OBLIVIOUS) {
          target.silenciadoAte = TAUNT_DURATION
          statusRecebeuEm = target
        }
        break
      case 'torment':
        target.tormentedUntil = TORMENT_DURATION
        statusRecebeuEm = target
        break
      case 'spite': {
        const golpeAnterior = target.lastUsedAbilityId
        if (golpeAnterior) {
          target.cooldowns[golpeAnterior] = (target.cooldowns[golpeAnterior] ?? 0) + SPITE_COOLDOWN_BONUS
          statusRecebeuEm = target
        }
        break
      }
      case 'disable': {
        const golpeAnterior = target.lastUsedAbilityId
        if (golpeAnterior) {
          target.disabledAbilityId = golpeAnterior
          target.disabledAbilityUntil = DISABLE_DURATION
          statusRecebeuEm = target
        }
        break
      }
      case 'encore': {
        const golpeAnterior = target.lastUsedAbilityId
        if (golpeAnterior) {
          target.forcedAbilityId = golpeAnterior
          target.forcedAbilityUntil = ENCORE_DURATION
          statusRecebeuEm = target
        }
        break
      }
      default:
        break
    }

    // LEECH_SEED / NIGHTMARE: setam flag volatil no ALVO, sem timer —
    // tickada por tickStatus (statusSystem.ts) a cada turno DELE. Nenhum dos
    // dois usa o sistema de `ability.status` do catalogo (paralysis/poison/
    // etc), entao a aplicacao e toda custom aqui, no mesmo espirito do resto
    // desta secao.
    if (ability.id === 'leech_seed' && !target.seeded) {
      const especieAlvo = SPECIES[target.poke.speciesId]
      const alvoEhGrass = especieAlvo.type === 'GRASS' || especieAlvo.type2 === 'GRASS'
      if (!alvoEhGrass) { target.seeded = { sourceId: attacker.id }; statusRecebeuEm = target }
    }
    if (ability.id === 'nightmare') { target.nightmareDot = true; statusRecebeuEm = target }

    // PRENDER (PH-72): Wrap/Bind/Fire Spin/Clamp/Whirlpool/Sand Tomb/
    // Infestation. Os 7 vem do catalogo como `damage-ailment` com `status: null`
    // — o efeito de prender foi descartado na geracao e sobrou o dano.
    //
    // Nao reaplica em alvo JA preso: nos jogos o golpe falha nesse caso, e aqui
    // renovar o timer a cada uso faria o dano por turno virar infinito enquanto
    // o golpe estivesse na fila. O dano do hit acontece de qualquer forma (o
    // bloco de dano roda antes deste), entao nenhum turno e perdido — e por isso
    // que `golpeDeApoioUtil` NAO precisa saber deste golpe, ao contrario do
    // leech_seed: estes tem poder proprio e a fila os usa como golpe de dano.
    // RUN AWAY: nos jogos escapa ate de quem prende. Aqui, nunca fica preso.
    if (GOLPES_QUE_PRENDEM.has(ability.id) && !(target.presoAte && target.presoAte > 0) && traitDoPoke(target.poke) !== 'run_away') {
      target.presoAte = PRESO_DURACAO_SEGUNDOS(world.rng)
    }
  }

  // FOCUS ENERGY (self-target): soma +2 num contador PARALELO de estagio de
  // critico (`estagioDeCritico`, ver types.ts), que persiste ate fim de luta
  // sem timer proprio — igual `estagios`, mas NAO e um deles (aqueles estao
  // presos aos 5 stats do catalogo gerado). Consumido pela formula de critico
  // em computeDamage.
  if (ability.id === 'focus_energy') {
    attacker.estagioDeCritico = (attacker.estagioDeCritico ?? 0) + 2
    statusRecebeuEm = attacker
  }

  // LASER FOCUS (self-target): seta a flag de uso unico que garante critico
  // no PROXIMO golpe de DANO deste atacante (ver computeDamage, que consome a
  // flag). Nada acontece aqui alem de setar a flag — o bypass e a chance
  // moram todos no calculo de dano.
  if (ability.id === 'laser_focus') {
    attacker.proximoGolpeCriticoGarantido = true
    statusRecebeuEm = attacker
  }

  // CURA PURA (Recover, Synthesis, Soft-Boiled — 10 golpes). Cura sempre o
  // ATACANTE, nunca o alvo do hit: todos eles tem `target: 'user'` no catalogo,
  // e o "alvo" so existe aqui porque a fila de hits deste motor sempre tem um.
  // Heal Block (Fase 12) trava isto: nao cura nada enquanto ativo.
  if (ability.healPercent && !curaBloqueada(attacker)) {
    // PH-140: Moonlight e Synthesis dependem do clima — 2/3 do HP maximo no
    // sol, 1/2 com ceu limpo, 1/4 em qualquer outro. O `healPercent` do
    // catalogo (50) e o caso de ceu limpo, entao o clima entra como
    // multiplicador e o dado gerado continua sendo a fonte do numero base.
    //
    // Recover, Soft-Boiled e o resto dos 10 golpes de cura NAO entram: nos
    // jogos so a familia "solar" olha pro tempo.
    const quanto = Math.max(1, Math.round(
      attacker.poke.stats.hp * ability.healPercent / 100 * multiplicadorDeCuraPorClima(ability, world.clima, attacker, target)
    ))
    const curou = curarNaLuta(attacker, quanto)
    if (!silent && curou) spawnDamageNumber(world, attacker, { amount: -curou, effectiveness: 'normal', effectivenessLabel: null, isCrit: false })
  }

  // ESCUDOS (Screens: Reflect/Light Screen/Safeguard/Mist/Lucky Chant/Wide
  // Guard). Mesma logica de "self-target" da cura pura acima: liga o timer no
  // proprio ATACANTE, nunca no `target` do hit — ver ESCUDO_ABILITIES no topo
  // do arquivo pro porque disso.
  const chaveDeEscudo = ESCUDO_ABILITIES[ability.id]
  if (chaveDeEscudo) {
    attacker.escudos ??= {}
    attacker.escudos[chaveDeEscudo] = chaveDeEscudo === 'reflect' || chaveDeEscudo === 'lightScreen'
      ? duracaoDoEscudo(attacker, ESCUDO_DURACAO_SEGUNDOS) : ESCUDO_DURACAO_SEGUNDOS
    // So desenho: a barreira sobe em volta de QUEM USOU (render/vfx, familia
    // Barreiras). Sem isto o golpe nao criava efeito nenhum.
    statusRecebeuEm = attacker
  }
  if (ability.id === 'aurora_veil' && (world.clima?.tipo === 'granizo' || world.clima?.tipo === 'neve')) {
    attacker.escudos ??= {}
    attacker.escudos.reflect = duracaoDoEscudo(attacker, ESCUDO_DURACAO_SEGUNDOS)
    attacker.escudos.lightScreen = duracaoDoEscudo(attacker, ESCUDO_DURACAO_SEGUNDOS)
    statusRecebeuEm = attacker
  }
  if (ability.id === 'trick_room') {
    world.trickRoomRestante = (world.trickRoomRestante ?? 0) > 0 ? 0 : 5 * TURNO_SEGUNDOS
    statusRecebeuEm = attacker
  }

  // CURSE (variante Ghost): custa 50% do PROPRIO HP MAXIMO do atacante
  // (CURSE_SELF_MAX_HP_LOSS_PERCENT — variante de SELF_DESTRUCT_HP_LOSS_PERCENT
  // com HP maximo em vez de atual). Gate por tipo GHOST ja filtra em
  // pickAbility/candidateIds; repetido aqui como defesa — se por algum motivo
  // um curse escapar do filtro (ex.: chamado direto num teste), fizzla
  // silenciosamente em vez de aplicar o efeito errado num atacante nao-Ghost.
  if (ability.id === 'curse') {
    const especieAtacante = SPECIES[attacker.poke.speciesId]
    const atacanteEhGhost = especieAtacante.type === 'GHOST' || especieAtacante.type2 === 'GHOST'
    if (atacanteEhGhost && !isDead(attacker)) {
      const custo = Math.max(1, Math.round(attacker.poke.stats.hp * CURSE_SELF_MAX_HP_LOSS_PERCENT))
      takeDamage(attacker, custo)
      if (!silent) spawnDamageNumber(world, attacker, { amount: custo, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Maldição'] })
      if (!isDead(target)) { target.curseDot = true; statusRecebeuEm = target }
      if (isDead(attacker)) {
        if (attacker.kind === 'player') {
          if (!attacker.fainted) {
            attacker.fainted = true
            onPlayerFainted()
          }
        } else if (!attacker.deathHandled) {
          attacker.deathHandled = true
          defeatedEnemyIds.push(attacker.id)
        }
      }
    }
  }

  // INGRAIN / AQUA RING: mesmo campo `regenPercent` pros dois (HoT self-target
  // sem timer, dura ate o fim da luta — ver limparEstadoVolatil).
  if (ability.id === 'ingrain' || ability.id === 'aqua_ring') {
    attacker.regenPercent = INGRAIN_AQUA_RING_REGEN_PERCENT
    statusRecebeuEm = attacker
  }

  // WISH: enfileira uma cura atrasada 2 turnos, MESMO PADRAO de pendingHits
  // (tick down em updateCombat, resolve quando timer<=0, lookup por id em vez
  // de referencia direta). `targetId` e o id da ENTIDADE que lancou (nao do
  // poke): world.player mantem o mesmo id mesmo trocando de poke ativo por
  // desmaio (autoSwitchTeamOnFaint em simulation.ts so troca `player.poke`).
  if (ability.id === 'wish') {
    const healAmount = Math.max(1, Math.round(attacker.poke.stats.hp * WISH_HEAL_PERCENT))
    world.pendingWishes.push({ timer: 2 * TURNO_SEGUNDOS, healAmount, targetId: attacker.id })
  }

  // FLINCH: o alvo perde o proximo turno.
  //
  // DESVIO CONSCIENTE. Nos jogos flinch so pega se quem usou agir PRIMEIRO no
  // turno — aqui nao ha ordem de turno pra consultar, o combate e continuo.
  // Modelado como "o alvo leva um cooldown global extra", que e o efeito
  // observavel do flinch. Mais fiel que ignorar (25 golpes voltariam a ser
  // dado morto) e mais honesto que fingir uma ordem de turno que nao existe.
  //
  // Inner Focus (Fase 12): imune a flinch — nunca perde o turno por isto.
  //
  // STENCH da 10% de flinch a QUALQUER golpe de quem a tem — somado a chance
  // do proprio golpe, nao substituindo. SERENE GRACE dobra a chance do golpe
  // (nao a do Stench, que nao e "efeito secundario do golpe"). SHIELD DUST do
  // lado do alvo apaga o efeito secundario, e flinch e um.
  {
    const { atacante: traitAtk, defensor: traitDef } = traitsDoConfronto(attacker, target)
    const chanceDoGolpe = (ability.flinchChance ?? 0) * (traitAtk === TRAIT_SERENE_GRACE ? 2 : 1)
    const chanceDoStench = danoFinal > 0 && traitAtk === 'stench' ? STENCH_FLINCH_CHANCE : 0
    // KING'S ROCK / RAZOR FANG: so em golpe de dano que ainda nao tem flinch.
    const chanceDoItem = danoFinal > 0 && !ability.flinchChance
      ? (efeitoDoItem(attacker)?.chanceDeFlinch ?? 0) * (traitAtk === TRAIT_SERENE_GRACE ? 2 : 1) : 0
    const chance = Math.max(chanceDoGolpe, chanceDoStench, chanceDoItem)
    const bloqueadoPorShieldDust = traitDef === TRAIT_SHIELD_DUST && chanceDoGolpe + chanceDoItem > 0 && chanceDoStench === 0
    if (
      chance > 0 && !bloqueadoPorShieldDust
      && nextFloat(world.rng) * 100 < chance
      && traitDef !== 'inner_focus'
    ) {
      startGlobalCooldown(target, MIN_ACTION_GAP)
      // STEADFAST: cada flinch sofrido vira +1 de Velocidade. A habilidade
      // transforma a punicao em buff, e por isso mora aqui dentro e nao num
      // bloco proprio — ela precisa do flinch ter DE FATO acontecido.
      if (traitDef === TRAIT_STEADFAST) {
        const mudanca = aplicarEstagioUnico(target, 'speed', 1, fonteDeTrait(target, traitDef))
        if (mudanca && !silent) { anunciarHabilidade(world, target, traitDef); anunciarEstagios(world, target, [mudanca]) }
      }
    }
  }

  // DRENO e RECUO, os dois no mesmo campo: `drainPercent` positivo cura o
  // atacante (Absorb = 50% do dano causado), negativo machuca (Double-Edge =
  // -33%). E como a PokeAPI modela, e manter os dois juntos evita que um golpe
  // de recuo passe a curar por engano de sinal. Heal Block so trava o lado
  // POSITIVO (e cura); o recuo negativo continua machucando normalmente.
  if (ability.drainPercent && danoCausado > 0) {
    // BIG ROOT: so o dreno (positivo); o recuo fica como esta.
    const raiz = ability.drainPercent > 0 ? efeitoDoItem(attacker)?.dreno ?? 1 : 1
    const quanto = Math.max(1, Math.round(danoCausado * Math.abs(ability.drainPercent) / 100 * raiz))
    const { atacante: traitAtk, defensor: traitDef } = traitsDoConfronto(attacker, target)
    if (ability.drainPercent > 0) {
      // LIQUID OOZE inverte o dreno: quem sugar HP deste alvo TOMA o valor em
      // vez de curar. Mesmo numero, sinal trocado — e por isso que ela e
      // perigosa de verdade e nao so um cancelamento.
      if (traitDef === TRAIT_LIQUID_OOZE) {
        takeDamage(attacker, quanto)
        if (!silent) spawnDamageNumber(world, attacker, { amount: quanto, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Liquid Ooze'] })
        creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
      } else if (!curaBloqueada(attacker)) {
        const curou = curarNaLuta(attacker, quanto)
        if (!silent && curou) spawnDamageNumber(world, attacker, { amount: -curou, effectiveness: 'normal', effectivenessLabel: null, isCrit: false })
      }
    } else if (traitAtk !== TRAIT_ROCK_HEAD) {
      // ROCK HEAD: recuo simplesmente nao acontece. Nao e reducao, e imunidade.
      takeDamage(attacker, quanto)
      if (!silent) spawnDamageNumber(world, attacker, { amount: quanto, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Recuo'] })
      creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
    }
  }

  // ITEM DE QUEM ATACOU, depois do dreno e do recuo do proprio golpe.
  const itemDeQuemBateu = efeitoDoItem(attacker)
  if (itemDeQuemBateu && target !== attacker) {
    if (itemDeQuemBateu.curaDoDano && danoCausado > 0 && !isDead(attacker) && !curaBloqueada(attacker)) {
      const cura = Math.max(1, Math.round(danoCausado * itemDeQuemBateu.curaDoDano))
      const curou = curarNaLuta(attacker, cura)
      if (!silent && curou) spawnDamageNumber(world, attacker, { amount: -curou, effectiveness: 'normal', effectivenessLabel: null, isCrit: false })
    }
    // LIFE ORB: uma vez por uso. Magic Guard nao paga; Sheer Force tambem nao,
    // quando o golpe perdeu o efeito secundario por causa dela.
    const traitDeQuemBateu = traitsDoConfronto(attacker, target).atacante
    const isento = traitDeQuemBateu === TRAIT_SO_DANO_DIRETO
      || (traitDeQuemBateu === 'sheer_force' && temEfeitoSecundario(ability))
    if (itemDeQuemBateu.custoPorGolpe && danoFinal > 0 && !isento && !isDead(attacker)
      && (hit.uso === undefined || attacker.usoCobradoPeloItem !== hit.uso)) {
      attacker.usoCobradoPeloItem = hit.uso
      const custo = Math.max(1, Math.round(attacker.poke.stats.hp * itemDeQuemBateu.custoPorGolpe))
      takeDamage(attacker, custo)
      if (!silent) spawnDamageNumber(world, attacker, { amount: custo, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Item'] })
      creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
    }
  }

  // STRUGGLE (19/10/2026): recuo de 1/4 do HP MAXIMO de quem usa, acertando ou
  // nao o alvo forte — regra da geracao 4 em diante. Rock Head nao protege
  // (no jogo original tambem nao). So existe pra quem nao tem golpe de dano.
  if (ability.id === STRUGGLE.id && !isDead(attacker)) {
    const recuo = Math.max(1, Math.round(attacker.poke.stats.hp * RECUO_DO_STRUGGLE))
    takeDamage(attacker, recuo)
    if (!silent) spawnDamageNumber(world, attacker, { amount: recuo, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Recuo'] })
    creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
  }

  // FINAL GAMBIT (PH-69): o dano sai em FIXED_DAMAGE_ABILITIES (HP atual do
  // usuario) e o CUSTO e aqui.
  //
  // DESVIO CONSCIENTE DO JOGO ORIGINAL: la o usuario desmaia. Aqui a fila dos 4
  // slots dispara sozinha em rotacao, entao um auto-KO fiel faria o POKE se
  // suicidar a cada volta da fila e encerrar a hunt — o mesmo motivo pelo qual
  // horn_drill/fissure ficaram fora da selecao (ver data/abilities.ts). Cobra
  // metade do HP atual, reaproveitando SELF_DESTRUCT_HP_LOSS_PERCENT, que existe
  // exatamente por esta razao: Explosao/Autodestruicao tambem foram suavizadas
  // de auto-KO pra -50%. Sem custo nenhum seria o bug do PH-73 de novo.
  // --- Leva 12/2026: reacoes ao dano que acabou de cair ------------------------
  if (danoCausado > 0) {
    tirarEfeito(attacker, 'helping_hand')
    // COLOR CHANGE: vira o tipo do golpe que o acertou.
    if (!isDead(target) && target !== attacker && ability.type && traitDoPoke(target.poke) === 'color_change') {
      target.tiposEmBatalha = [ability.type, null]
    }
    // GRUDGE: quem derruba o portador fica com o golpe usado muito mais tempo em recarga.
    if (isDead(target) && temEfeito(target, 'grudge') && !isDead(attacker)) {
      attacker.cooldowns[hit.ability.id] = (attacker.cooldowns[hit.ability.id] ?? 0) + GRUDGE_RECARGA_EXTRA_S
    }
  }

  if (ability.id === 'final_gambit' && danoCausado > 0 && !isDead(attacker)) {
    const custo = Math.max(1, Math.round(attacker.poke.hp * SELF_DESTRUCT_HP_LOSS_PERCENT))
    takeDamage(attacker, custo)
    if (!silent) spawnDamageNumber(world, attacker, { amount: custo, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Recuo'] })
    creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
  }

  // --- GOLPES DE SUPORTE SEM DANO (Fase 12) ---------------------------------
  //
  // Nenhum destes vem com `status`/`statChanges`/`healPercent` no catalogo —
  // o efeito inteiro e hardcoded por id aqui, no mesmo espirito de
  // FIXED_DAMAGE_ABILITIES/DYNAMIC_POWER_ABILITIES la em cima. `golpeDeApoioUtil`
  // decide QUANDO a IA usa cada um; aqui e so O QUE acontece quando usa.
  switch (ability.id) {
    // PROTECT / DETECT / ENDURE: sorteio de USO CONSECUTIVO (Gen V+). O
    // primeiro uso vale 100%, o segundo seguido 50%, o terceiro 25%... Falhar
    // gasta o turno e ZERA o contador, que e o que impede o travamento em 1 de
    // HP. Ver a nota em chanceDeProtecao / types.ts#protecoesSeguidas.
    //
    // O sorteio fica AQUI, no efeito, e nao em `golpeDeApoioUtil`: nos jogos o
    // golpe e USADO e FALHA (perdendo o turno), nao "nao esta disponivel".
    // Deixar a IA saber da chance a faria parar de tentar, e o custo do turno
    // perdido — que e metade do equilibrio — sumiria junto.
    case 'endure':
    case 'protect':
    case 'detect': {
      const funcionou = world.pessimista
        // PESSIMISTA (farm offline) NAO E "sempre falha" — e "sempre pior PRO
        // JOGADOR". A protecao DELE falha; a do INIMIGO pega. Zerar os dois
        // lados faria o farm offline render MELHOR que a mesma luta ao vivo
        // (todo Endure inimigo falharia), que e exatamente a invariante que o
        // modo existe pra nunca quebrar.
        ? attacker.kind === 'enemy'
        : rollChance(world.rng, chanceDeProtecao(attacker))
      if (funcionou) {
        if (ability.id === 'endure') attacker.enduraAtiva = true
        else attacker.protegida = true
        attacker.protecoesSeguidas = (attacker.protecoesSeguidas ?? 0) + 1
        // So desenho: a protecao que PEGOU mostra a barreira; a que falhou, nao.
        statusRecebeuEm = attacker
      } else {
        attacker.protecoesSeguidas = 0
        if (!silent) anunciarFalhou(world, attacker)
      }
      break
    }
    case 'destiny_bond':
      attacker.destinyBondAtiva = true
      statusRecebeuEm = attacker
      break
    case 'haze':
      // Reseta TODOS os estagios dos DOIS lados — nao mexe em status (nem o
      // nao-volatil nem a confusao), so nos estagios de atributo.
      //
      // PH-418: apaga as FONTES, e nao so os numeros. Com o total derivado das
      // fontes, zerar `estagios` sozinho seria desfeito no proximo tick — a
      // primeira fonte a vencer recalcularia o total e o buff "apagado"
      // reapareceria.
      apagarTodosOsEstagios(attacker)
      if (!isDead(target)) apagarTodosOsEstagios(target)
      statusRecebeuEm = attacker
      break
    case 'psych_up':
      // Copia os estagios do ALVO pro usuario — golpe reconhecidamente ignora
      // Protect nos jogos reais (ver PROTECT_BYPASS_ABILITY_IDS).
      //
      // PH-418: copia as fontes COM PRAZO CHEIO, nao com o prazo que sobrou no
      // alvo. Psych Up copia o estado, e herdar "faltam 1,2s" entregaria um buff
      // que morre antes de ser usado — ilegivel na tela e inutil no combate.
      if (!isDead(target)) { copiarEstagiosComPrazoCheio(target, attacker); statusRecebeuEm = attacker }
      break
    case 'pain_split':
      if (!isDead(target)) {
        const media = Math.round((attacker.poke.hp + target.poke.hp) / 2)
        for (const entity of [attacker, target]) {
          if (media > entity.poke.hp) curarNaLuta(entity, media - entity.poke.hp)
          else entity.poke.hp = Math.min(entity.poke.stats.hp, media)
        }
      }
      break
    case 'heal_block':
      if (!isDead(target)) target.curaBloqueadaAte = HEAL_BLOCK_SEGUNDOS
      break
    case 'rest': {
      // Cura 100% e aplica sono de 2 turnos no proprio usuario — sempre, sem
      // sorteio de chance nem checagem de "ja tem status" (Rest SUBSTITUI
      // qualquer status que o usuario tivesse, como nos jogos). Insomnia/
      // Vital Spirit ainda assim impedem o proprio sono — o portador so cura.
      curarNaLuta(attacker, attacker.poke.stats.hp - attacker.poke.hp)
      const traitAttacker = traitDoPoke(attacker.poke)
      if (traitAttacker !== 'insomnia' && traitAttacker !== 'vital_spirit') {
        attacker.poke.status = { tipo: 'sleep', turnosRestantes: 2 }
        attacker.imunidadeDeStatus = 0
      }
      break
    }
    case 'yawn':
      // Sono ATRASADO: nao pega no fechamento do turno em que foi usado, so
      // no seguinte — por isso 2, nao 1 (o primeiro tickStatus so fecha o
      // turno ATUAL; o segundo e que fecha "o proximo turno" de verdade,
      // batendo com a regra real: "falls asleep at the end of the next
      // turn"). So agenda o contador aqui; quem realmente aplica o sono
      // (respeitando imunidade no momento em que pega) e tickStatus, ver
      // statusSystem.ts.
      if (!isDead(target) && !target.poke.status) { target.yawnTurnos = 2; statusRecebeuEm = target }
      break
    case 'belly_drum': {
      // Perde 50% do HP MAXIMO (nao do atual — bate com o poder real do
      // golpe), nunca menos que 1 HP restante, em troca sobe Ataque Fisico
      // pro TETO de uma vez.
      const perda = Math.round(attacker.poke.stats.hp / 2)
      attacker.poke.hp = Math.max(1, attacker.poke.hp - perda)
      // PH-418: a contribuicao E o teto. Somada a qualquer outra fonte viva, o
      // clamp de `totalDeEstagio` segura em +6 — que e o que "vai pro teto de
      // uma vez" significa. E ganha prazo como qualquer outro estagio: sem
      // prazo, este seria o unico buff eterno do jogo.
      registrarFonteDoProprioGolpe(attacker, 'atkFis', ability, ESTAGIO_MAXIMO)
      statusRecebeuEm = attacker
      break
    }
    case 'acupressure': {
      const stats: StatDeEstagio[] = ['atkFis', 'atkEsp', 'def', 'defEsp', 'speed']
      const stat = stats[Math.floor(nextFloat(world.rng) * stats.length)]
      // A chave da fonte e (atributo, id do golpe), entao dois sorteios em
      // atributos diferentes coexistem e somam; o mesmo atributo sorteado de
      // novo renova o prazo em vez de empilhar. E a regra geral, sem excecao.
      registrarFonteDoProprioGolpe(attacker, stat, ability, 2)
      statusRecebeuEm = attacker
      break
    }
    case 'aromatherapy':
    case 'heal_bell':
      // Nos jogos cura o TIME inteiro; sem time de reserva neste motor 1v1,
      // cura so o proprio usuario (ver instrucao da Fase 12).
      curarStatus(attacker)
      statusRecebeuEm = attacker
      break
    case 'lock_on':
    case 'mind_reader':
      if (!isDead(target)) { attacker.miraGarantidaAlvoId = target.id; statusRecebeuEm = target }
      break
    case 'guard_swap':
      if (!isDead(target)) { trocarEstagios(attacker, target, ['def', 'defEsp']); statusRecebeuEm = target }
      break
    case 'power_swap':
      if (!isDead(target)) { trocarEstagios(attacker, target, ['atkFis', 'atkEsp']); statusRecebeuEm = target }
      break
    // --- Leva 12/2026 ----------------------------------------------------------
    // FOLLOW ME / RAGE POWDER (relidos): o jogador e quem tem varios alvos, entao
    // o inimigo que usa puxa os golpes de alvo unico do jogador pra si.
    case 'rage_powder':
    case 'follow_me':
      darEfeito(attacker, 'follow_me', EFEITO_CURTO_S)
      statusRecebeuEm = attacker
      break
    case 'transform':
      if (!isDead(target) && transformarEm(attacker, target)) statusRecebeuEm = attacker
      else if (!silent) anunciarFalhou(world, attacker)
      break
    case 'mimic':
    case 'sketch': {
      // Trocam o PROPRIO slot pelo ultimo golpe do alvo ate o fim da luta. O
      // Sketch dos jogos e permanente; aqui os dois valem a luta, pra nada que
      // o motor copia chegar ao save sem passar pelo servidor.
      const novo = target.lastUsedAbilityId
      if (!novo || GOLPES_FORA_DA_COPIA.has(novo) || !getAbility(novo)) { if (!silent) anunciarFalhou(world, attacker); break }
      const lista = golpesDaEntidade(attacker)
      if (!lista.includes(novo)) attacker.golpesCopiados = lista.map((id) => (id === ability.id ? novo : id))
      statusRecebeuEm = attacker
      break
    }
    case 'role_play': {
      const copiada = traitDoPoke(target.poke)
      if (copiada && !TRACE_NAO_COPIA.has(copiada)) { trocarTraitNaLuta(attacker, copiada); statusRecebeuEm = attacker }
      break
    }
    case 'entrainment': {
      const propria = traitDoPoke(attacker.poke)
      if (propria && !isDead(target)) { trocarTraitNaLuta(target, propria); statusRecebeuEm = target }
      break
    }
    case 'gastro_acid':
      if (!isDead(target)) { trocarTraitNaLuta(target, TRAIT_ANULADA); statusRecebeuEm = target }
      break
    case 'worry_seed':
      if (!isDead(target)) {
        trocarTraitNaLuta(target, 'insomnia')
        if (target.poke.status?.tipo === 'sleep') curarStatus(target, 'sleep')
        statusRecebeuEm = target
      }
      break
    case 'imprison':
      darEfeito(attacker, 'imprison', ATE_O_FIM_DA_LUTA_S)
      statusRecebeuEm = attacker
      break
    case 'reflect_type':
      if (!isDead(target)) { attacker.tiposEmBatalha = tiposEmBatalha(target, SPECIES[target.poke.speciesId]); statusRecebeuEm = attacker }
      break
    case 'conversion': {
      const primeiro = getAbility(golpesDaEntidade(attacker)[0] ?? '')
      if (primeiro?.type) { attacker.tiposEmBatalha = [primeiro.type, null]; statusRecebeuEm = attacker }
      break
    }
    case 'conversion_2': {
      const ultimo = target.lastUsedAbilityId ? getAbility(target.lastUsedAbilityId) : null
      const resiste = ultimo?.type ? ORDEM_DOS_TIPOS.find((t) => getEffectiveness(ultimo.type, t, null) < 1) : undefined
      if (resiste) { attacker.tiposEmBatalha = [resiste, null]; statusRecebeuEm = attacker }
      break
    }
    case 'camouflage':
      attacker.tiposEmBatalha = [tipoDaCamuflagem(world.clima?.tipo ?? null), null]
      statusRecebeuEm = attacker
      break
    case 'power_split':
      if (!isDead(target)) { dividirAtributos(attacker, target, ['atkFis', 'atkEsp']); statusRecebeuEm = attacker }
      break
    case 'guard_split':
      if (!isDead(target)) { dividirAtributos(attacker, target, ['def', 'defEsp']); statusRecebeuEm = attacker }
      break
    case 'power_trick':
      if (temEfeito(attacker, 'power_trick')) tirarEfeito(attacker, 'power_trick')
      else darEfeito(attacker, 'power_trick', ATE_O_FIM_DA_LUTA_S)
      statusRecebeuEm = attacker
      break
    case 'tailwind':
      darEfeito(attacker, 'tailwind', TAILWIND_S)
      statusRecebeuEm = attacker
      break
    case 'telekinesis':
      // Relido: em vez de levitar o alvo, a mente do portador guia os golpes dele.
      darEfeito(attacker, 'telekinesis', EFEITO_CURTO_S)
      statusRecebeuEm = attacker
      break
    case 'refresh':
      if (['burn', 'poison', 'paralysis'].includes(attacker.poke.status?.tipo ?? '')) { curarStatus(attacker); statusRecebeuEm = attacker }
      break
    case 'helping_hand':
      darEfeito(attacker, 'helping_hand', EFEITO_CURTO_S)
      statusRecebeuEm = attacker
      break
    case 'spotlight':
      if (!isDead(target)) { darEfeito(target, 'spotlight', EFEITO_CURTO_S); statusRecebeuEm = target }
      break
    case 'ally_switch':
    case 'spiky_shield':
    case 'quick_guard':
    case 'magic_coat':
    case 'snatch':
    case 'grudge':
      darEfeito(attacker, ability.id, EFEITO_CURTO_S)
      statusRecebeuEm = attacker
      break
    case 'after_you':
      // Relido: "depois de voce" vira o portador agir logo de novo — zera a
      // recarga dos proprios golpes de dano.
      for (const id of golpesDaEntidade(attacker)) {
        const golpe = getAbility(id)
        if (golpe && isDamagingAbility(golpe) && id !== ability.id) attacker.cooldowns[id] = 0
      }
      statusRecebeuEm = attacker
      break
    case 'spider_web':
    case 'block':
    case 'mean_look':
      // Ninguem foge aqui; prender o alvo vira chance de captura maior.
      if (!isDead(target)) { darEfeito(target, 'sem_fuga', ATE_O_FIM_DA_LUTA_S); statusRecebeuEm = target }
      break
    case 'baton_pass':
      // Os estagios do jogador ficam guardados pro proximo POKE da equipe que entrar.
      if (attacker.kind === 'player' && attacker.estagiosFonte) {
        world.bastao = structuredClone(attacker.estagiosFonte)
        statusRecebeuEm = attacker
      }
      break
    case 'healing_wish':
      // Sacrifica o portador; o proximo POKE da equipe entra curado.
      if (attacker.kind === 'player' && vivosNaEquipe() > 1 && !isDead(attacker)) {
        world.desejoDeCura = true
        takeDamage(attacker, attacker.poke.hp)
        creditarMorteSeNecessario(attacker, defeatedEnemyIds, onPlayerFainted)
      }
      break
    case 'gravity':
    case 'magic_room':
    case 'wonder_room':
    case 'water_sport':
    case 'mud_sport':
    case 'ion_deluge':
    case 'grassy_terrain':
    case 'electric_terrain':
      darCampo(world, ability.id, EFEITO_DE_CAMPO_S)
      statusRecebeuEm = attacker
      break
    case 'trick':
    case 'switcheroo': {
      // Trocam os itens SO nesta luta. Sticky Hold segura o item.
      if (isDead(target) || traitDoPoke(target.poke) === 'sticky_hold') break
      const meu = itemNaLuta(attacker)
      const dele = itemNaLuta(target)
      if (meu === dele) break
      attacker.itemDaLuta = dele
      target.itemDaLuta = meu
      statusRecebeuEm = target
      break
    }
    case 'bestow': {
      const meu = itemNaLuta(attacker)
      if (!meu || itemNaLuta(target) || isDead(target)) break
      target.itemDaLuta = meu
      attacker.itemDaLuta = null
      statusRecebeuEm = target
      break
    }
    case 'recycle':
      if (temEfeito(attacker, 'berry_comida')) { tirarEfeito(attacker, 'berry_comida'); statusRecebeuEm = attacker }
      break
    case 'soak':
      if (!isDead(target)) { target.tipoForcado = 'WATER'; statusRecebeuEm = target }
      break
    case 'perish_song':
      // Contador independente pros DOIS lados que estavam em campo quando o
      // golpe foi usado — chegar a 0 mata (ver tickStatus#pereceu).
      if (attacker.perishCountdown == null) attacker.perishCountdown = 3
      if (!isDead(target) && target.perishCountdown == null) target.perishCountdown = 3
      statusRecebeuEm = attacker
      break
    case 'psycho_shift': {
      // Transfere o proprio status nao-volatil pro alvo (se ele puder
      // receber) e cura o usuario. `statusVaiPegar` ja cobre imunidade por
      // tipo/trait/status atual — so falta reaplicar manualmente porque o
      // status esta pronto (nao e um sorteio de chance, e uma transferencia).
      const meuStatus = attacker.poke.status
      if (meuStatus && !isDead(target) && statusVaiPegar(target, meuStatus.tipo)) {
        target.poke.status = { ...meuStatus }
        attacker.poke.status = null
        statusRecebeuEm = target
      }
      break
    }
    default:
      break
  }

  const isPlayerAttacker = attacker.kind === 'player'
  // Volt Switch: recuo espacial no combate contínuo, sem trocar a equipe escolhida.
  if (ability.id === 'volt_switch' && danoCausado > 0 && !isDead(attacker)) {
    const dx = attacker.x - target.x
    const dy = attacker.y - target.y
    recuarAteParede(attacker, dx || (dy ? 0 : 1), dy, 60, world.mapDef)
  }
  const isAoe = ability.target === 'aoe'
  // Golpe de status alvo-unico: SO mostra VFX quando algo de fato pegou
  // (`statusRecebeuEm`) — golpe que falhou (imunidade, ja tinha status,
  // janela de reaplicacao) nao fica com um circulo colorido em cima de nada
  // ter acontecido. Em cima de quem RECEBEU, nao sempre do alvo do hit
  // (Danca das Espadas acerta o proprio atacante). Golpe de dano ja nasceu no
  // apice da pose (queueHit) — aqui so quando o disparo nao o criou.
  // VFX que nasceu no apice desenhou os acertos SORTEADOS; a resolucao cai no
  // primeiro impacto, antes dos socos seguintes — corta os que nao sairam
  // (alvo caiu no primeiro: um Comet Punch nao inventa mais socos).
  if (hit.efeitoId && !silent) {
    const efeito = world.effects.find((e) => e.id === hit.efeitoId)
    if (efeito) efeito.acertosVisuais = acertos > 1 ? acertosVisuais : undefined
  }
  if (!isAoe && !silent && !hit.efeitoId && (ability.power > 0 || statusRecebeuEm)) {
    const local = !isDamagingAbility(ability) && statusRecebeuEm ? statusRecebeuEm : target
    world.effects.push(createWorldEffect(world.counters, efeitoDoGolpeUnico(attacker, local, ability, {
      delay: 0, isCrit: houveCritico, acertosVisuais: acertos > 1 ? acertosVisuais : undefined,
    })))
  }

  if (!isDead(target)) return

  // MOXIE: +1 de Ataque a cada POKE derrubado. Aqui, e nao no tratamento de
  // morte logo abaixo, porque so este ponto sabe QUEM matou.
  if (traitDoPoke(attacker.poke) === TRAIT_MOXIE && !isDead(attacker)) {
    const mudanca = aplicarEstagioUnico(attacker, 'atkFis', 1, fonteDeTrait(attacker, TRAIT_MOXIE))
    if (mudanca && !silent) { anunciarHabilidade(world, attacker, TRAIT_MOXIE); anunciarEstagios(world, attacker, [mudanca]) }
  }

  if (isPlayerAttacker) {
    if (!target.deathHandled) {
      target.deathHandled = true
      defeatedEnemyIds.push(target.id)
    }
  } else if (target.kind === 'player' && !target.fainted) {
    target.fainted = true
    onPlayerFainted()
  }
}

// Trait -> tipo de clima que ela liga automaticamente (Drizzle/Sand Stream/
// Snow Warning/Drought — ver data/traits.ts). So estas 4 tem efeito aqui.
const TRAIT_CLIMA: Partial<Record<TraitId, ClimaTipo>> = {
  drizzle: 'chuva',
  sand_stream: 'areia',
  snow_warning: 'granizo',
  drought: 'sol',
}

/**
 * PH-552: a Trait reage a "acabou de entrar em campo"? E o que decide se a
 * abertura do duelo gasta uma etapa de habilidade com este POKE — a mesma
 * lista que `resolveEntryHook` trata.
 */
export function traitTemHookDeEntrada(poke: PokeInstance): boolean {
  const trait = traitDoPoke(poke)
  if (!trait) return false
  return TRAIT_CLIMA[trait] != null || trait === 'intimidate' || trait === TRAIT_TRACE || trait === 'download'
    || trait === 'imposter' || trait === 'forewarn' || trait === 'anticipation' || trait === 'unnerve'
}

// Clima ligado por TRAIT (Drizzle/Sand Stream/Snow Warning/Drought) e
// INDEFINIDO nos jogos reais — dura ate outra Trait ou golpe de clima
// substituir, sem contagem de turnos. Era `Infinity` aqui por isso, e a PH-140
// reinterpretou o sentinela como "ate a sala trocar".
//
// PH-329 TIROU A EXCECAO: o clima ligado por habilidade passa a durar os mesmos
// 10 turnos do clima de golpe, por pedido explicito ("quando o clima for
// ocasionado por golpes de pokemons ou habilidades ... devera durar 10 turnos").
// A fidelidade ao jogo original cede pra regra do projeto: aqui uma sala dura 30
// abates e um Drizzle indefinido apagava o clima do sub-bioma pelo resto dela,
// que e justamente o que o clima de ambiente (PH-140) existe pra mostrar.
const CLIMA_DE_TRAIT_TURNOS = CLIMA_DE_GOLPE_TURNOS

/**
 * HOOK DE ENTRADA EM COMBATE: dispara UMA vez, no primeiro frame em que
 * `self` fica engajado (ver updateCombat#entradaProcessada), pra Traits que
 * reagem a "acabou de entrar em campo" — Intimidate, Download, e o clima
 * automatico (Drizzle/Sand Stream/Snow Warning/Drought). Chamado
 * simetricamente: uma vez pro jogador contra o alvo principal, e uma vez por
 * cada inimigo que acabou de engajar contra o jogador.
 */
export function resolveEntryHook(world: WorldState, self: WorldEntity, opponent: WorldEntity, silent: boolean): void {
  const trait = traitDoPoke(self.poke)
  if (!trait) return

  const climaTipo = TRAIT_CLIMA[trait]
  if (climaTipo) {
    if (world.clima?.tipo !== climaTipo) {
      world.clima = { tipo: climaTipo, turnosRestantes: turnosDoClima(self, climaTipo, CLIMA_DE_TRAIT_TURNOS), origem: 'golpe' }
    }
    return
  }

  if (trait === 'intimidate') {
    // Intimidate: a trait e de `self`, o estagio cai no oponente — e por isso que
    // `fonteDeTrait` recebe os DOIS (proprio: false, e o nome de quem intimidou).
    const mudanca = aplicarEstagioUnico(opponent, 'atkFis', -1, fonteDeTrait(self, 'intimidate', opponent))
    if (!silent) anunciarHabilidade(world, self, 'intimidate')
    if (mudanca && !silent) anunciarEstagios(world, opponent, [mudanca])
    return
  }

  // TRACE: copia a habilidade do oponente ao entrar em campo. Grava em
  // `self.poke.trait` — o mesmo campo que o save usa — porque no jogo real a
  // copia dura ate o fim da batalha e TUDO neste motor le a habilidade dali.
  // O POKE do jogador so e gravado no banco pelo snapshot da sessao, entao um
  // Trace levado pra fora da luta seria um bug de persistencia; `limparEstadoVolatil`
  // devolve o valor original no fim da batalha (ver traitOriginal em types.ts).
  if (trait === TRAIT_TRACE) {
    const alvo = traitDoPoke(opponent.poke)
    if (alvo && !TRACE_NAO_COPIA.has(alvo)) {
      self.traitOriginal ??= self.poke.trait ?? null
      self.poke.trait = alvo
    }
    return
  }

  // IMPOSTER: entra ja transformado no oponente (ver transformarEm).
  if (trait === 'imposter') {
    if (transformarEm(self, opponent) && !silent) anunciarHabilidade(world, self, 'imposter')
    return
  }
  // FOREWARN / ANTICIPATION (relidas): sem tela pra avisar, o aviso vira
  // preparo — o primeiro golpe (Forewarn) ou o primeiro super efetivo
  // (Anticipation) do oponente chega mais fraco. Ver multiplicadorDaLeva.
  if (trait === 'forewarn' || trait === 'anticipation') {
    darEfeito(self, trait, ATE_O_FIM_DA_LUTA_S)
    if (!silent) anunciarHabilidade(world, self, trait)
    return
  }
  // UNNERVE: o oponente nao consegue comer Berry nesta luta.
  if (trait === 'unnerve') {
    darEfeito(opponent, 'unnerve', ATE_O_FIM_DA_LUTA_S)
    if (!silent) anunciarHabilidade(world, self, 'unnerve')
    return
  }

  if (trait === 'download') {
    // Mesmos valores (stat crua x multiplicador de estagio) que computeDamage
    // usa pro calculo de dano fisico/especial — ver computeDamage#def acima.
    const opponentPoke = opponent.poke
    const defFis = opponentPoke.stats.def * multiplicadorDeStat(opponent.estagios, 'def')
    const defEsp = opponentPoke.stats.defEsp * multiplicadorDeStat(opponent.estagios, 'defEsp')
    const stat: StatDeEstagio = defFis <= defEsp ? 'atkFis' : 'atkEsp'
    const mudanca = aplicarEstagioUnico(self, stat, 1, fonteDeTrait(self, 'download'))
    if (mudanca && !silent) { anunciarHabilidade(world, self, 'download'); anunciarEstagios(world, self, [mudanca]) }
  }
}

/**
 * Envelhece os efeitos visuais, segue o dono, solta a raia de quem terminou e
 * descarta os concluidos. Parte de `updateCombat`; exposta porque a abertura
 * do duelo (PH-552) congela o combate e ainda precisa da bola tocando.
 */
export function tickEffects(world: WorldState, dt: number): void {
  const { player, enemies } = world
  for (const effect of world.effects) {
    tickEffect(effect, dt)
    // Depois do movimento deste frame ja ter rodado, senao a arte andaria um
    // frame atras do POKE.
    if (effect.seguirId) seguirDono(effect, findEntityById(player, enemies, effect.seguirId))
    // DEPOIS do `seguirDono`, e nao antes: o reapontamento le a posicao ja
    // transladada do efeito. Invertido, o angulo sairia calculado contra a
    // posicao do frame anterior — um frame de erro a cada frame, que num golpe
    // rapido e o bastante pra o rastro tremer.
    if (effect.apontarParaId) {
      reapontarParaAtacante(effect, findEntityById(player, enemies, effect.apontarParaId))
    }
  }
  // Bola sob autoridade: termina quando o final (brilho/estouro) acabou.
  for (const effect of world.effects) {
    if (effect.type !== 'captureAnim' || effect.estilo !== 'semResultado') continue
    const b = bolaPendente(effect.id)
    if (b?.resultado !== undefined && b.resolvidaEm !== undefined
      && Math.min((performance.now() - b.resolvidaEm) / 1000,
        effect.age - effect.delay - QUADROS_SEM_RESULTADO * captureAnimFrameDuration()) >= duracaoDoFinal(b.resultado)) {
      effect.age = effect.delay + effect.duration
    }
    if (effectDone(effect)) esquecerBola(effect.id)
  }
  for (const effect of world.effects) {
    if (effectDone(effect) && effect.ownerId) {
      const owner = findEntityById(player, enemies, effect.ownerId)
      if (owner) releaseEffectLane(owner, effect.id)
    }
  }
  world.effects = world.effects.filter((e) => !effectDone(e))
}

export interface CombatResult {
  defeatedEnemyIds: string[]
  playerJustFainted: boolean
}

/**
 * Coloca os alvos PRIORITARIOS (shiny ou protetor, ver
 * movementSystem.ts#ehAlvoPrioritario) na frente da lista de engajados, os mais
 * proximos primeiro. Os demais mantem a ordem original.
 *
 * ---------------------------------------------------------------------------
 * POR QUE REORDENAR A LISTA, E NAO SO ESCOLHER OUTRO `primaryTarget` (PH-331)
 * ---------------------------------------------------------------------------
 * `engagedEnemies[0]` e lido em TRES lugares que precisam concordar: o
 * `primaryTarget` do hook de entrada, o `primaryTarget` de
 * `executePlayerAction` (que tambem monta o alvo unico como
 * `[engagedEnemies[0]]`), e `player.targetId` — que e o que a tela usa pra
 * mostrar de quem sao os status na barra do oponente (PH-132). Trocar so um dos
 * tres faria o jogador bater num inimigo enquanto o HUD explica outro.
 *
 * O DEFEITO QUE ISTO CORRIGE: a ordem era a de `world.enemies`, isto e, a ordem
 * de SPAWN. Com protetor e mob comum engajados ao mesmo tempo — que acontece
 * quando o protetor nasce com uma luta em andamento — quem levava o golpe era
 * quem tivesse nascido primeiro. O movimento ja priorizava o protetor (o
 * jogador ANDAVA ate ele), e o combate batia no outro.
 *
 * A reordenacao e ESTAVEL entre os nao-prioritarios: `sort` com comparador que
 * devolve 0 nao garante estabilidade em toda engine, entao a lista e montada por
 * particao, nao por `sort`. Isso importa porque a ordem dos engajados tambem e a
 * ordem em que os inimigos AGEM (`executeEnemyAction` em loop) e, por
 * consequencia, a ordem em que consomem `world.rng` — o servidor roda este mesmo
 * codigo, entao a sequencia continua reconferivel, mas so se ela for
 * deterministica dos dois lados.
 */
function ordenarPorPrioridade(player: PlayerEntity, engajados: EnemyEntity[]): EnemyEntity[] {
  // FOLLOW ME / RAGE POWDER: quem chamou a atencao vem primeiro.
  if (engajados.some((e) => temEfeito(e, 'follow_me'))) {
    engajados = [...engajados.filter((e) => temEfeito(e, 'follow_me')), ...engajados.filter((e) => !temEfeito(e, 'follow_me'))]
  }
  const prioritarios: EnemyEntity[] = []
  const resto: EnemyEntity[] = []
  for (const enemy of engajados) {
    (ehAlvoPrioritario(enemy) ? prioritarios : resto).push(enemy)
  }
  // Nada a fazer no caso normal (nenhum prioritario, ou nada com que competir):
  // devolver a lista original evita alocar duas por tick a 60 Hz por nada.
  if (prioritarios.length === 0) return engajados
  if (prioritarios.length > 1) {
    prioritarios.sort((a, b) => distanceTo(player, a) - distanceTo(player, b))
  }
  return [...prioritarios, ...resto]
}

// Devolve { defeatedEnemyIds, playerJustFainted } pro chamador (controller.ts)
// distribuir EXP/loot/rolls de captura e disparar reacoes de UI.
export function updateCombat(world: WorldState, dt: number, opts: { silent?: boolean } = {}): CombatResult {
  const silent = opts.silent ?? false
  const { player, enemies } = world
  if (!player) return { defeatedEnemyIds: [], playerJustFainted: false }
  definirCampoAtual(world)

  const defeatedEnemyIds: string[] = []
  let playerJustFainted = false
  // Rede de seguranca: quem chegou a 0 de HP por um caminho que nao credita a
  // morte (bater em si mesmo na confusao, armadilha ao nascer) sumia de campo
  // sem abate. Com o chefe isso prendia a sala em 29/30 para sempre.
  const creditarMortesSoltas = () => {
    for (const e of [player, ...enemies]) creditarMorteSeNecessario(e, defeatedEnemyIds, () => { playerJustFainted = true })
  }

  tickCooldowns(player, dt)
  for (const enemy of enemies) tickCooldowns(enemy, dt)
  tickRodadaDeDuelo(world, dt)

  // PH-329: o prazo do clima NAO e gasto aqui. Ele saiu pra
  // `climaAmbiente.ts#tickClimaDeGolpe`, chamado de `stepWorld`, porque este
  // ponto so roda com combate acontecendo e com o POKE do jogador vivo — as
  // duas amarras que faziam o clima de golpe congelar fora de luta. O motivo
  // completo esta escrito lá.

  // Status ANTES das acoes: veneno/queimadura podem derrubar o POKE neste
  // frame, e um POKE derrubado nao age. Passa pelo mesmo caminho de morte que
  // o dano de golpe (loot, EXP, desmaio) — dano de veneno que matasse sem
  // creditar o kill seria um buraco silencioso na economia.
  for (const entity of [player, ...enemies]) {
    if (isDead(entity)) continue
    const { dano, causas, expirados, drenoParaOrigem, pereceu, entrou } = tickStatus(world.rng, entity, dt, world.clima?.tipo ?? null)
    if (!silent) {
      for (const tipo of expirados) anunciarStatus(world, entity, tipo, 'saiu')
      if (entrou) anunciarStatus(world, entity, entrou)
    }
    // Perish Song (Fase 12): contador chegou a 0 — mata pelo mesmo caminho de
    // qualquer outro dano de turno (veneno/queimadura), so que sempre letal.
    if (pereceu && !silent) anunciarPereceu(world, entity)
    const danoDoTurno = pereceu ? Math.max(dano, entity.poke.hp) : dano
    if (danoDoTurno <= 0) continue

    takeDamage(entity, danoDoTurno)
    if (!silent) spawnDamageNumber(world, entity, { amount: danoDoTurno, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: pereceu ? ['Perish Song'] : causas })

    // LEECH_SEED: dreno vai pra quem plantou a semente, se ela ainda estiver
    // viva. Se a origem ja saiu de campo (derrotada/removida), fizzle
    // parcial — o dano acima ja foi aplicado, so a cura falha em silencio.
    if (drenoParaOrigem) {
      const origem = findEntityById(player, enemies, drenoParaOrigem.sourceId)
      if (origem && !isDead(origem)) {
        const curou = curarNaLuta(origem, drenoParaOrigem.amount)
        if (!silent && curou) spawnDamageNumber(world, origem, { amount: -curou, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Semente'] })
      }
    }

    creditarMorteSeNecessario(entity, defeatedEnemyIds, () => {
      playerJustFainted = true
    })
  }

  tickEffects(world, dt)

  for (const hit of world.pendingHits) hit.timer -= dt
  for (const hit of world.pendingHits) if (hit.timer <= 0) esperaOMaisRapido(world, hit)
  const landed = ordenarPorVelocidade(world, world.pendingHits.filter((hit) => hit.timer <= 0))
  world.pendingHits = world.pendingHits.filter((hit) => hit.timer > 0)
  for (const hit of landed) {
    if (hit.timer > 0) { world.pendingHits.push(hit); continue }
    resolveHit(world, hit, defeatedEnemyIds, () => {
      playerJustFainted = true
    }, silent)
    if (hit.ability.id === 'quash') {
      const alvo = findEntityById(world.player, world.enemies, hit.targetId)
      if (alvo?.ultimoQuash === hit.id) {
        for (const proximo of landed.slice(landed.indexOf(hit) + 1)) {
          if (proximo.attackerId === alvo.id) proximo.timer += TURNO_SEGUNDOS
        }
      }
    }
  }

  // WISH: mesmo padrao de pendingHits acima (tick down, resolve quando
  // timer<=0, lookup por id).
  for (const wish of world.pendingWishes) wish.timer -= dt
  const wishesResolvidas = world.pendingWishes.filter((w) => w.timer <= 0)
  world.pendingWishes = world.pendingWishes.filter((w) => w.timer > 0)
  for (const wish of wishesResolvidas) {
    // Se nao encontrar (lado inimigo, quem lancou ja foi derrotado e removido
    // de world.enemies) ou a entidade estiver morta, a wish fizzla em
    // silencio — sem erro, sem efeito.
    const alvo = findEntityById(player, enemies, wish.targetId)
    if (alvo && !isDead(alvo)) {
      const curou = curarNaLuta(alvo, wish.healAmount)
      if (!silent && curou) spawnDamageNumber(world, alvo, { amount: -curou, effectiveness: 'normal', effectivenessLabel: null, isCrit: false, causas: ['Wish'] })
    }
  }

  if (player.fainted) {
    creditarMortesSoltas()
    return { defeatedEnemyIds, playerJustFainted }
  }

  // Reset por-entidade do HOOK DE ENTRADA EM COMBATE (ver resolveEntryHook):
  // quem desengajou (perdeu o aggro, ou o jogador se afastou) esquece que ja
  // disparou — a proxima vez que reengajar, Intimidate/Download/clima
  // automatico disparam de novo, como uma troca de POKE nos jogos reais. Roda
  // TODO frame, nao so no fim de luta: um unico inimigo pode desengajar
  // enquanto outros continuam engajados com o jogador.
  for (const enemy of enemies) {
    if (enemy.state !== 'engaged' && enemy.entradaProcessada) enemy.entradaProcessada = false
    if (enemy.state !== 'engaged' && enemy.preparando) enemy.preparando = undefined
  }

  const engagedEnemies = ordenarPorPrioridade(
    player,
    enemies.filter((e) => !isDead(e) && e.state === 'engaged' && e.targetId === player.id),
  )
  // O reset DO JOGADOR olha se ainda ha alguem engajado nele, e nao o
  // `player.state` — que foi como isto nasceu e era um bug de verdade.
  //
  // `player.state` e 'engaged' so quando o MOVIMENTO decidiu parar em cima do
  // alvo mais proximo; um inimigo pode estar engajado no jogador enquanto o
  // jogador ainda esta em 'chase' (correndo atras de um shiny do outro lado do
  // mapa, ou — desde o lure — atravessando o mapa pra puxar o proximo
  // selvagem). Nesses frames o par "reseta porque state != engaged" +
  // "dispara porque entradaProcessada e false" se alternava a 60 Hz: Intimidate
  // derrubava o Ataque do oponente ate -6 em ~6 frames, Drizzle reescrevia o
  // clima todo frame, e o chat levava uma linha por frame.
  //
  // Sem nenhum inimigo engajado nao ha luta, e e ai — e so ai — que o hook do
  // jogador rearma.
  if (engagedEnemies.length === 0 && player.entradaProcessada) player.entradaProcessada = false
  // PH-132: quem o jogador esta enfrentando AGORA, publicado pra tela poder
  // mostrar os efeitos do alvo. O motor ja escolhia este inimigo todo tick
  // (`engagedEnemies[0]` e o `primaryTarget` de executePlayerAction) e jogava a
  // informacao fora; a alternativa era o HUD recalcular a mesma regra de
  // proximidade e engajamento por conta propria, que e duas fontes de verdade
  // pra mesma pergunta. Ninguem no motor le `player.targetId` (so o `targetId`
  // DOS INIMIGOS e lido, no filtro logo acima), entao isto nao muda combate.
  player.targetId = engagedEnemies[0]?.id ?? null
  // Relogio da luta: enfraquece a cura de quem se arrasta (cansacoDaLuta.ts).
  for (const enemy of engagedEnemies) {
    if (enemy.lutaCom !== undefined && enemy.lutaCom !== player.poke.uid) enemy.tempoDeLuta = 0
    enemy.lutaCom = player.poke.uid
    enemy.tempoDeLuta = (enemy.tempoDeLuta ?? 0) + dt / (world.mapDef?.encarada ? FATOR_DO_DUELO : 1)
  }
  player.tempoDeLuta = engagedEnemies[0]?.tempoDeLuta ?? 0

  if (engagedEnemies.length > 0) {
    const primaryTarget = engagedEnemies[0]

    // HOOK DE ENTRADA EM COMBATE — dispara so no primeiro frame de cada lado
    // engajado (ver resolveEntryHook), simetrico: o jogador contra o alvo
    // principal, e cada inimigo recem-engajado contra o jogador.
    //
    // NAO NO DUELO (PH-552): la o hook e uma etapa da abertura
    // (systems/aberturaDoDuelo.ts), disparada no fim da apresentacao de quem
    // entrou. Disparar aqui tambem faria o Intimidate sair duas vezes — e o
    // "fim de batalha" entre um rival e o proximo (`limparEstadoVolatil`
    // abaixo) rearma `entradaProcessada` de quem FICOU em campo, que nao se
    // apresenta de novo.
    if (!world.mapDef?.encarada) {
      if (!player.entradaProcessada) {
        player.entradaProcessada = true
        resolveEntryHook(world, player, primaryTarget, silent)
      }
      for (const enemy of engagedEnemies) {
        if (!enemy.entradaProcessada) {
          enemy.entradaProcessada = true
          resolveEntryHook(world, enemy, player, silent)
        }
      }
    }

    // PH-264: reunindo, o jogador NAO golpeia — a mecanica que o painel de Lure
    // promete e "junta a quantidade pedida, depois luta", e ate aqui o POKE
    // comecava a bater no primeiro selvagem que encostasse. So o golpe DELE fica
    // segurado: os hooks de entrada acima ja rodaram e os inimigos agem
    // normalmente logo abaixo (segurar os dois lados seria invulnerabilidade).
    //
    // Quem termina a reuniao e o proprio lure, e ele tem quatro saidas — conta
    // fechada, sem candidato pra puxar, shiny em campo e o teto de tempo —,
    // entao isto nao pode virar um POKE que nunca ataca.
    if (world.mapDef?.encarada) {
      // PH-544: combate duelo age em rounds — um por vez, 3 s entre eles,
      // ordem por Velocidade recalculada a cada round. Ver rodadaDeDuelo.ts.
      const clima = world.clima?.tipo ?? null
      const rival = engagedEnemies[0]
      executarRodadaDeDuelo(world, player, engagedEnemies, {
        // Quick Claw no duelo: o sorteio abre o round. O sinal acompanha o Trick
        // Room, que inverte a comparacao depois.
        velocidade: (e) => {
          const garra = efeitoDoItem(e)?.chanceDeAgirPrimeiro
          if (garra && nextFloat(world.rng) * 100 < garra) return (world.trickRoomRestante ?? 0) > 0 ? -Infinity : Infinity
          return velocidadeEfetiva(e, clima)
        },
        escolher: (e) => e.kind === 'enemy'
          ? pickAbility(world, e, player, () => 1)
          : pickAbility(world, e, rival, (a) => nearbyAliveEnemies(world).filter((x) => Math.hypot(x.x - e.x, x.y - e.y) <= (a.radius ?? 0)).length),
      }, {
        jogador: (golpe) => { if (!reunindoParaLure(world)) executePlayerAction(world, player, engagedEnemies, silent, golpe) },
        inimigo: (enemy, golpe) => { if (!isDead(enemy) && !player.fainted) executeEnemyAction(world, enemy, player, silent, golpe) },
      })
    } else {
      if (!reunindoParaLure(world)) executePlayerAction(world, player, engagedEnemies, silent)

      for (const enemy of engagedEnemies) {
        if (isDead(enemy) || player.fainted) continue
        executeEnemyAction(world, enemy, player, silent)
      }
    }
  } else {
    // FIM DE BATALHA. Sem nenhum inimigo engajado, a luta acabou — e nos jogos
    // e exatamente ai que TODO estado volatil some: estagios de atributo voltam
    // a zero e a confusao passa.
    //
    // Sem este ponto o jogo nao teria fim de batalha nenhum, e a consequencia
    // nao e teorica: medida, ela custava 27% das kills/hora numa hunt de nivel
    // alto. Cada inimigo novo empilhava mais um Rosnado ou String Shot no
    // jogador, os estagios desciam ate -6 (Velocidade e Ataque a um quarto) e
    // NUNCA voltavam, porque nao existe item que cure estagio nem batalha que
    // termine. O POKE ia ficando permanentemente pior a cada inimigo que
    // matava.
    limparEstadoVolatil(player)
    // O CLIMA NAO ENTRA MAIS NESTE RESET (PH-329).
    //
    // Ele entrava: "fim de batalha" chamava `reporClimaDeAmbiente(world)` aqui e
    // derrubava na hora o que tinha vindo de golpe/habilidade. O efeito colateral
    // e que o prazo de 10 turnos quase nunca era alcancado — "sem nenhum inimigo
    // engajado" acontece a cada vao entre um spawn e o proximo, que num
    // auto-battler de campo aberto e o tempo todo. Um Rain Dance lancado no
    // ultimo inimigo do grupo morria menos de um segundo depois, e o jogador nao
    // tinha como saber por que.
    //
    // A regra pedida e explicita: clima de golpe ou de habilidade dura 10 turnos,
    // e "a duracao e por tempo, ponto". Se o fim de batalha continuasse
    // derrubando, o prazo seria decorativo. Quem derruba agora e SO
    // `tickClimaDeGolpe` (climaAmbiente.ts), ao fim do prazo, e a troca de sala.
    //
    // O resto do reset de fim de batalha (estagios, confusao) continua igual: a
    // decisao aqui e sobre o clima, que e do WORLD e nao da entidade, e nunca
    // esteve dentro de `limparEstadoVolatil` por isso mesmo.
  }

  creditarMortesSoltas()
  return { defeatedEnemyIds, playerJustFainted }
}
