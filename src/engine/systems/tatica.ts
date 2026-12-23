// TATICA (23/12/2026): quando vale gastar o turno com buff, debuff ou status.
//
// O modo de "mais dano" nunca usa golpe sem dano, e com os golpes de dano em
// recarga o POKE fica parado. A Tatica completa esse modo: antes de atacar,
// compara a luta COM e SEM cada golpe de apoio pronto, em turnos:
//
//   - quantos turnos ate derrubar o alvo;
//   - quantos turnos o proprio POKE aguenta.
//
// O custo e o turno que deixaria de atacar. Se os golpes de dano ainda estao em
// recarga, esse custo cai na proporcao da espera — e e por isso que o apoio
// ocupa o tempo parado sem atrasar a luta.
//
// Funcao pura: nao sorteia, nao escreve no mundo. Cliente e servidor simulam a
// mesma luta e precisam chegar ao mesmo golpe.
import { TURNO_SEGUNDOS, isDamagingAbility, type Ability } from '@/data/abilities'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import {
  DURACAO_DE_ESTAGIO_SEGUNDOS, DURACAO_DO_BUFF_PROPRIO_SEGUNDOS, ESTAGIO_MAXIMO, ESTAGIO_MINIMO,
  FOLGA_DE_RENOVACAO_SEGUNDOS, GOLPES_DO_BUFF_DE_ATAQUE, danoPorTurno as danoDoStatusPorTurno,
  multiplicadorDeAccuracyOuEvasion, multiplicadorDeDanoFisico, type StatusCondition,
} from '@/data/statusEffects'
import { cooldownProprio, isAbilityReady } from '../entity'
import type { WorldEntity } from '../types'
import { prazoDaFonteDoGolpe } from './statusSystem'

export interface ContasDaTatica {
  /** Dano esperado por turno deste golpe (ja com precisao). */
  dano: (de: WorldEntity, em: WorldEntity, ability: Ability) => number
  /** O golpe de apoio ainda teria efeito agora? (imunidade, repeticao, teto) */
  apoioUtil: (ability: Ability) => boolean
  /** Clima que o golpe liga, se for golpe de clima. */
  climaDoGolpe: (ability: Ability) => string | null
}

/** Ganho minimo para trocar um turno de ataque por apoio. */
const GANHO_MINIMO = 1.05
/** Com ate esta fracao de turno perdida, o apoio conta como tempo livre. */
const TURNO_QUASE_LIVRE = 0.25
/** Aguentando mais que isto vezes o necessario, sobreviver mais pesa pouco. */
const LUTA_FOLGADA = 2
const PESO_DA_DEFESA_FOLGADA = 0.25
const TURNOS_DE_CAMPO = 5
/** Horizonte da comparacao para efeito sem prazo (veneno, semente). */
const TURNOS_DE_JANELA = 8
const DRENO_DA_SEMENTE = 1 / 8

/**
 * Uteis, mas sem conta propria aqui: so entram no tempo livre. Fica de fora o
 * que cobra caro (Belly Drum, Substitute, Rest, Perish Song, Destiny Bond) ou
 * tira o alvo da luta (Roar) — esses continuam sendo decisao do jogador.
 */
const SO_NO_TEMPO_LIVRE = new Set([
  'focus_energy', 'laser_focus', 'acupressure', 'taunt', 'torment', 'disable', 'encore', 'spite',
  'ingrain', 'aqua_ring', 'wish', 'protect', 'detect', 'aromatherapy', 'heal_bell', 'refresh', 'haze',
])

const BLOQUEIA_CATEGORIA: Record<string, 'physical' | 'special'> = { reflect: 'physical', light_screen: 'special' }
const TIPO_DO_CLIMA: Record<string, string> = { sol: 'FIRE', chuva: 'WATER' }

/** Fracao do dano do alvo que sobra enquanto ele esta com o status. */
function danoQueSobra(status: StatusCondition, fisico: boolean, turnos: number): number {
  switch (status) {
    case 'burn': return fisico ? multiplicadorDeDanoFisico('burn') : 1
    case 'paralysis': return 0.75
    case 'confusion': return 0.67
    case 'sleep':
    case 'freeze': return Math.max(0, 1 - 2 / Math.max(2, turnos))
    default: return 1
  }
}

/** Turnos para tirar `hp` com `forte` de dano nos `duracao` primeiros turnos e `normal` depois. */
function turnosPraDerrubar(hp: number, normal: number, forte: number, duracao: number): number {
  const noBuff = forte * duracao
  const turnos = noBuff >= hp ? hp / forte : duracao + (hp - noBuff) / normal
  return Math.max(1, turnos)
}

const comEstagios = (e: WorldEntity, estagios: WorldEntity['estagios']): WorldEntity => ({ ...e, estagios })

export function golpeDaTatica(
  eu: WorldEntity, alvo: WorldEntity, golpes: Ability[], golpesDoAlvo: Ability[], contas: ContasDaTatica,
): Ability | null {
  const candidatos = golpes.filter((a) => !isDamagingAbility(a) && isAbilityReady(eu, a.id) && contas.apoioUtil(a))
  if (candidatos.length === 0) return null

  const danos = golpes.filter(isDamagingAbility)
  const danosDele = golpesDoAlvo.filter(isDamagingAbility)
  const melhor = (de: WorldEntity, em: WorldEntity, lista: Ability[]) => (
    lista.reduce((max, a) => Math.max(max, contas.dano(de, em, a)), 0)
  )
  const meuDano = melhor(eu, alvo, danos)
  // Nenhum golpe fere este alvo: nao ha luta para acelerar.
  if (meuDano <= 0) return null

  // Quanto da vez de atacar o apoio consome: 1 com dano pronto, 0 se a espera cobre o turno.
  const espera = Math.min(...danos.map((a) => cooldownProprio(eu, a.id)))
  const custo = Math.max(0, 1 - espera / TURNO_SEGUNDOS)
  const livre = custo <= TURNO_QUASE_LIVRE

  const hp = alvo.poke.hp
  const golpeDele = danosDele.reduce<Ability | null>(
    (top, a) => (!top || contas.dano(alvo, eu, a) > contas.dano(alvo, eu, top) ? a : top), null,
  )
  const danoDele = golpeDele ? Math.max(0.01, contas.dano(alvo, eu, golpeDele)) : 0.01
  const categoriaDele = golpeDele ? resolveAbilityCategory(golpeDele, alvo.poke) : null

  let escolhido: Ability | null = null
  let maiorGanho = livre ? 1 : GANHO_MINIMO

  for (const a of candidatos) {
    // "Sem": como a luta segue se este golpe NAO sair. "Com": se sair.
    let semMeu = meuDano
    let semDele = danoDele
    let comMeu = meuDano
    let comDele = danoDele
    let turnosDoMeu = Number.POSITIVE_INFINITY
    let turnosDoDele = Number.POSITIVE_INFINITY
    let cura = 0
    const turnosBase = Math.max(1, hp / meuDano)

    if (a.statChanges?.length) {
      const proprio = a.statTarget === 'self'
      const destino = proprio ? eu : alvo
      const sem = { ...destino.estagios }
      const com = { ...destino.estagios }
      let muda = false
      for (const m of a.statChanges) {
        // Reaplicar a mesma fonte renova o prazo, nao soma: com o efeito ainda
        // cheio nao ha ganho; perto do fim, a comparacao e contra perde-lo.
        const prazo = prazoDaFonteDoGolpe(destino, m.stat, a.id, proprio)
        if (prazo != null && prazo > FOLGA_DE_RENOVACAO_SEGUNDOS) continue
        const atual = destino.estagios[m.stat] ?? 0
        const fonte = destino.estagiosFonte?.[m.stat]
          ?.find((f) => f.id === a.id && f.tipo === 'golpe' && f.proprio === proprio)
        sem[m.stat] = atual - (fonte?.estagios ?? 0)
        com[m.stat] = Math.max(ESTAGIO_MINIMO, Math.min(ESTAGIO_MAXIMO, sem[m.stat]! + m.estagios))
        muda ||= com[m.stat] !== sem[m.stat]
      }
      if (!muda) continue
      const contra = (estagios: WorldEntity['estagios']) => {
        const x = comEstagios(destino, estagios)
        const e = proprio ? x : eu
        const o = proprio ? alvo : x
        // Precisao dele e minha evasao nao entram na estimativa de dano.
        const pontaria = multiplicadorDeAccuracyOuEvasion(o.estagios.accuracy ?? 0)
          / multiplicadorDeAccuracyOuEvasion(e.estagios.evasion ?? 0)
        // Velocidade so encurta a parte da recarga acima do turno: ganho pequeno.
        const ritmo = 1 + 0.05 * (e.estagios.speed ?? 0)
        return {
          meu: melhor(e, o, danos) * ritmo,
          dele: Math.max(0.01, melhor(o, e, danosDele) * Math.min(1, pontaria)),
        }
      }
      const s = contra(sem)
      const c = contra(com)
      semMeu = s.meu
      semDele = s.dele
      comMeu = c.meu
      comDele = c.dele
      const duracao = (proprio ? DURACAO_DO_BUFF_PROPRIO_SEGUNDOS : DURACAO_DE_ESTAGIO_SEGUNDOS) / TURNO_SEGUNDOS
      const deAtaque = a.statChanges.some((m) => m.stat === 'atkFis' || m.stat === 'atkEsp')
      turnosDoMeu = proprio && deAtaque ? Math.min(duracao, GOLPES_DO_BUFF_DE_ATAQUE) : duracao
      turnosDoDele = duracao
    } else if (a.status) {
      comMeu += danoDoStatusPorTurno(a.status, alvo.poke.stats.hp)
      comDele *= danoQueSobra(a.status, categoriaDele === 'physical', turnosBase)
    } else if (a.id === 'leech_seed') {
      const dreno = alvo.poke.stats.hp * DRENO_DA_SEMENTE
      comMeu += dreno
      cura = dreno * turnosBase
    } else if (a.healPercent) {
      cura = Math.min(eu.poke.stats.hp - eu.poke.hp, eu.poke.stats.hp * a.healPercent / 100)
    } else if (BLOQUEIA_CATEGORIA[a.id]) {
      if (BLOQUEIA_CATEGORIA[a.id] === categoriaDele) comDele *= 0.5
      turnosDoDele = TURNOS_DE_CAMPO
    } else if (contas.climaDoGolpe(a)) {
      const tipo = TIPO_DO_CLIMA[contas.climaDoGolpe(a)!]
      const doTipo = danos.filter((d) => d.type === tipo)
      comMeu = Math.max(meuDano, melhor(eu, alvo, doTipo) * 1.5)
      turnosDoMeu = TURNOS_DE_CAMPO
    } else if (!SO_NO_TEMPO_LIVRE.has(a.id)) {
      continue
    } else {
      if (livre && !escolhido) escolhido = a
      continue
    }

    // Status que erra vale menos (Hypnosis 60%).
    const chance = (a.accuracy ?? 100) / 100
    comMeu = semMeu + (comMeu - semMeu) * chance
    comDele = semDele + (comDele - semDele) * chance

    // A comparacao e so na janela em que o efeito vale: contra alvo de muita
    // vida, contar a luta inteira diluiria qualquer ganho ate parecer nulo.
    const janela = Math.min(TURNOS_DE_JANELA, Math.max(
      turnosDoMeu === Number.POSITIVE_INFINITY ? 0 : turnosDoMeu,
      turnosDoDele === Number.POSITIVE_INFINITY ? 0 : turnosDoDele,
    ) || TURNOS_DE_JANELA)
    const lutaInteira = Math.max(1, hp / semMeu)
    const matarSem = Math.min(lutaInteira, janela)
    const matarCom = custo + turnosPraDerrubar(matarSem * semMeu, semMeu, comMeu, turnosDoMeu)
    const parteCoberta = Math.min(1, turnosDoDele / matarCom)
    const danoMedio = Math.max(0.01, comDele * parteCoberta + semDele * (1 - parteCoberta))
    const aguentoSem = eu.poke.hp / semDele
    const aguentoCom = (eu.poke.hp + cura) / danoMedio
    const peso = aguentoSem / lutaInteira > LUTA_FOLGADA ? PESO_DA_DEFESA_FOLGADA : 1
    const ganho = (matarSem / matarCom) * (aguentoCom / aguentoSem) ** peso
    if (ganho > maiorGanho) {
      maiorGanho = ganho
      escolhido = a
    }
  }
  return escolhido
}
