// Farm offline por taxa — o "bau" (08/12/2026, docs/planos/2026-12-08-farm-offline-brainstorm.md).
//
// Substitui a simulacao de ausencia (pausada desde `FARM_OFFLINE_PAUSADO`).
// O servidor credita a TAXA que o jogador PROVOU sustentar ao vivo na hunt,
// por no maximo 12 horas, em duas etapas:
//
//  - PREPARAR (no boot, `/sessao/fechar`): a ausencia vira um BAU PENDENTE
//    guardado em `perf_stats.bauPendente` — so tempo e taxa, nada creditado.
//  - COLETAR (botao do HUD, `/farm-offline/coletar`): roda uma SIMULACAO DE
//    REFERENCIA curta na mesma hunt (capturas de verdade + teto de taxa do
//    mapa) e completa ouro/XP pela taxa no resto do tempo.
//
// As travas contra "fechar o jogo numa fase dificil demais":
//  1. AUTONOMIA — o tempo pago nunca passa do que o estoque de itens
//     consumidos ao vivo (pocao, revive...; bola nao) aguentaria, e esses itens
//     sao debitados na coleta. Fase que queima pocao rende minutos.
//  2. AMOSTRA LIMPA — 15 min de jogo ao vivo, 10 abates e 15 min sem desmaio
//     ate o ultimo flush. Sem isso vale a PREVISAO: o servidor simula o POKE em
//     campo naquela hunt (`preverTaxa`), com desmaios e itens descontados.
//  3. TAXA REDUZIDA — 50% da taxa ao vivo.
//  4. TETO DO MAPA — a taxa da amostra nunca passa da previsao, e se o POKE cai
//     nela sem ter como levantar o bau para ali.
import {
  ITEMS, grantExp, efeitosDasProfissoes, buildMapWorld, stepWorld, simulateWorldSeconds, createRng, randomSeed,
  createEmptySummary, MAPS, grauDoProfundo, OFFLINE_SIM_STEP_SECONDS,
  type GameStateData, type GameStateStore, type PerfStats, type OfflineSimSummary,
  type TaxaDoFarm, type BauPendente,
} from '#engine'
import { atualizarRetornando, selecionar, type Config } from './db.js'
import { criarEstadoDoJogador } from './estadoDoJogador.js'
import type { LinhaSessao } from './progresso.js'

export const BAU_TETO_SEGUNDOS = 12 * 3600
export const BAU_FRACAO_DA_TAXA = 0.5
export const BAU_AMOSTRA_MINIMA_SEGUNDOS = 15 * 60
export const BAU_MINIMO_DE_ABATES = 10
/** Teto da simulacao de referencia, somando as partes do bau. */
export const BAU_REFERENCIA_MAX_SEGUNDOS = 3600
/**
 * Orcamento REAL da simulacao de referencia, somando as partes: a Edge mata o
 * request perto de 2s de CPU (HTTP 546). O que nao couber e pago pela taxa.
 */
export const BAU_REFERENCIA_MAX_MS = 1000
/** Orcamento real da previsao, que roda quando a ausencia vira bau. */
export const BAU_PREVISAO_MAX_MS = 700
const BLOCO_DA_PREVISAO_SEGUNDOS = 60
/** Amostra cortada pelo orcamento abaixo disto nao serve de teto de taxa. */
const BAU_REFERENCIA_MINIMA_SEGUNDOS = 60
/**
 * Fechamento explicito (sair da hunt) flusha e fecha no mesmo request, entao
 * `closed_at - last_flush_at` fica perto de zero. So sessao fechada por
 * ABANDONO (30 min sem flush: varredura ou cron) tem esse vao grande — e so
 * ela e ausencia de verdade. Sair da hunt e ficar 12 h no Hospital nao paga.
 */
export const BAU_VAO_MINIMO_DE_ABANDONO_SEGUNDOS = 25 * 60

export type MotivoDoLimite = BauPendente['limitadoPor']
export type MotivoSemBau = 'amostra' | 'desmaio'

/** A taxa que a amostra ao vivo desta sessao prova, ou por que nao prova. */
export function taxaDaAmostra(
  perf: PerfStats, fimDaAmostraMs: number, mapId: string, pokeUid: string,
): TaxaDoFarm | MotivoSemBau {
  const amostra = (fimDaAmostraMs - perf.since) / 1000
  if (!Number.isFinite(amostra) || amostra < BAU_AMOSTRA_MINIMA_SEGUNDOS || perf.mobs < BAU_MINIMO_DE_ABATES) {
    return 'amostra'
  }
  const limpoDesde = perf.semDesmaioDesde ?? perf.since
  if ((fimDaAmostraMs - limpoDesde) / 1000 < BAU_AMOSTRA_MINIMA_SEGUNDOS) return 'desmaio'
  const consumoPorSeg: Record<string, number> = {}
  for (const [id, n] of Object.entries(perf.consumidos ?? {})) if (n > 0) consumoPorSeg[id] = n / amostra
  return { mapId, pokeUid, ouroPorSeg: perf.gold / amostra, xpPorSeg: perf.xp / amostra, consumoPorSeg }
}

/**
 * O que o POKE EM CAMPO rende na hunt em que estava, medido simulando ELE — com
 * os golpes, stats, itens e regras de auto do jogador. `null` quando nao da pra
 * prever (POKE caido ou fora do time, hunt que nao rende, amostra curta demais).
 *
 * Nunca muta `estado`: roda num clone.
 */
export interface Previsao {
  taxa: TaxaDoFarm
  /** Segundos que o bau aguenta se o POKE cai sem ter como levantar. */
  aguenta: number | null
}
export function preverTaxa(
  estado: GameStateData, mapId: string, pokeUid: string, orcamentoMs = BAU_PREVISAO_MAX_MS,
): Previsao | null {
  if (!MAPS[mapId]) return null
  const { store, dados } = criarEstadoDoJogador(estado)
  const indice = dados.team.findIndex((p) => p.uid === pokeUid)
  if (indice < 0 || dados.team[indice].hp <= 0) return null
  store.setActiveIndex(indice)
  // Em blocos de 60 s: um bloco sem vitoria recomeca com inimigos novos. Sem
  // isso uma unica luta empatada (inimigo que se cura, ex.: Slaking) tomava o
  // resto da amostra e a taxa saia ate 6x menor, por sorteio.
  const r = createEmptySummary()
  const prazo = performance.now() + orcamentoMs
  let world = criarMundo(dados, mapId)
  while (r.simulatedSeconds < BAU_REFERENCIA_MAX_SEGUNDOS && performance.now() < prazo) {
    const bloco = simular(store, world, BLOCO_DA_PREVISAO_SEGUNDOS, prazo - performance.now())
    r.simulatedSeconds += bloco.simulatedSeconds
    somarResumo(r, bloco)
    if (bloco.stoppedEarly) { r.stoppedEarly = true; break }
    if (bloco.kills === 0) world = criarMundo(dados, mapId)
  }
  const s = r.simulatedSeconds
  if (s <= 0 || (!r.stoppedEarly && s < BAU_REFERENCIA_MINIMA_SEGUNDOS)) return null
  const consumoPorSeg: Record<string, number> = {}
  // Bola fica de fora, como na amostra ao vivo: o consumo limita a autonomia.
  for (const [id, n] of Object.entries(r.itemsConsumed)) if (n > 0 && ITEMS[id]?.kind !== 'ball') consumoPorSeg[id] = n / s
  const xpPorSeg = r.xp / s
  if (r.gold <= 0 && xpPorSeg <= 0) return null
  return {
    taxa: { mapId, pokeUid, ouroPorSeg: r.gold / s, xpPorSeg, consumoPorSeg },
    aguenta: r.stoppedEarly ? Math.ceil(s / BAU_FRACAO_DA_TAXA) : null,
  }
}

function criarMundo(estado: GameStateData, mapId: string): ReturnType<typeof buildMapWorld> {
  const semente = randomSeed()
  return buildMapWorld(
    mapId, estado.team[estado.activeIndex],
    { rng: createRng(semente), seed: semente, counters: { entity: 1, effect: 1, pendingHit: 1 } },
    undefined, estado.especialidades, estado.biomaProgress, estado.profissoes,
  )
}

function simular(
  store: GameStateStore, world: ReturnType<typeof buildMapWorld>, segundos: number, orcamentoMs: number,
): OfflineSimSummary {
  return simulateWorldSeconds({
    world, gameState: store, seconds: segundos, stepSeconds: OFFLINE_SIM_STEP_SECONDS,
    maxWallClockMs: orcamentoMs, maxCoarsenRounds: 0,
    stepFn: (w, dt, opts) => stepWorld(w, dt, store, { ...opts, offline: true }),
  })
}

/**
 * A taxa do bau, SEMPRE do POKE em campo na hunt em que estava (16/12/2026;
 * antes, sem amostra, valia a taxa de outro POKE em outra hunt).
 *
 *  - com amostra ao vivo: ela, limitada pelo que a previsao diz que a hunt rende;
 *  - sem amostra: a previsao.
 */
export function taxaDoFarm(
  perf: PerfStats, fimDaAmostraMs: number, mapId: string, pokeUid: string, previsao: Previsao | null,
): { taxa: TaxaDoFarm; prevista: boolean } | MotivoSemBau {
  const t = taxaDaAmostra(perf, fimDaAmostraMs, mapId, pokeUid)
  if (typeof t === 'string') return previsao ? { taxa: previsao.taxa, prevista: true } : t
  return { taxa: previsao ? limitar(t, previsao.taxa) : t, prevista: false }
}

/** O teto entra na taxa CHEIA; a fracao de 50% vem depois, na coleta. */
function limitar(taxa: TaxaDoFarm, teto: TaxaDoFarm): TaxaDoFarm {
  return {
    ...taxa,
    ouroPorSeg: Math.min(taxa.ouroPorSeg, teto.ouroPorSeg),
    xpPorSeg: Math.min(taxa.xpPorSeg, teto.xpPorSeg),
  }
}

/**
 * Quanto tempo de uma ausencia vira bau, a regra pura. `reservado` = consumo
 * ja comprometido por partes anteriores do bau pendente.
 */
export function tempoDoBau(params: {
  taxa: TaxaDoFarm
  itens: Record<string, number>
  ausenciaSegundos: number
  jaCreditado?: number
  reservado?: Record<string, number>
}): { creditado: number; autonomia: number | null; limitadoPor: MotivoDoLimite } {
  const { taxa, itens, ausenciaSegundos, jaCreditado = 0, reservado = {} } = params
  const teto = Math.max(0, BAU_TETO_SEGUNDOS - jaCreditado)
  let autonomia: number | null = null
  for (const [id, porSeg] of Object.entries(taxa.consumoPorSeg)) {
    if (!(porSeg > 0)) continue
    const livre = Math.max(0, (itens[id] ?? 0) - (reservado[id] ?? 0))
    const aguenta = livre / porSeg
    autonomia = autonomia == null ? aguenta : Math.min(autonomia, aguenta)
  }
  let creditado = Math.min(ausenciaSegundos, teto)
  let limitadoPor: MotivoDoLimite = ausenciaSegundos > teto ? 'teto' : 'ausencia'
  if (autonomia != null && autonomia < creditado) {
    creditado = autonomia
    limitadoPor = 'autonomia'
  }
  return { creditado: Math.max(0, Math.floor(creditado)), autonomia: autonomia == null ? null : Math.floor(autonomia), limitadoPor }
}

/** Consumo ja comprometido pelas partes do bau pendente. */
function consumoReservado(bau: BauPendente | undefined): Record<string, number> {
  const r: Record<string, number> = {}
  for (const p of bau?.partes ?? []) {
    for (const [id, porSeg] of Object.entries(p.taxa.consumoPorSeg)) r[id] = (r[id] ?? 0) + Math.ceil(porSeg * p.segundos)
  }
  return r
}

/**
 * Soma uma ausencia ao bau pendente (cria se nao houver). Devolve o tempo que
 * entrou. Puro sobre `perf`: quem chama grava.
 */
export function somarAoBau(params: {
  perf: PerfStats
  itens: Record<string, number>
  mapId: string
  pokeUid: string
  fimDaAmostraMs: number
  ausenciaSegundos: number
  previsao: Previsao | null
}): number {
  const { perf, itens, mapId, pokeUid, fimDaAmostraMs, ausenciaSegundos, previsao } = params
  // Pesadelo Profundo e conteudo de quem esta jogando: nao entra no bau.
  if (grauDoProfundo(mapId)) return 0
  const escolha = taxaDoFarm(perf, fimDaAmostraMs, mapId, pokeUid, previsao)
  if (typeof escolha === 'string') return 0
  const bau = perf.bauPendente
  const t = tempoDoBau({
    taxa: escolha.taxa, itens, ausenciaSegundos,
    jaCreditado: bau?.creditadoSegundos ?? 0, reservado: consumoReservado(bau),
  })
  if (previsao?.aguenta != null && previsao.aguenta < t.creditado) {
    t.creditado = previsao.aguenta
    t.limitadoPor = 'autonomia'
  }
  if (t.creditado <= 0) return 0
  perf.bauPendente = {
    ausenciaSegundos: (bau?.ausenciaSegundos ?? 0) + Math.floor(ausenciaSegundos),
    creditadoSegundos: (bau?.creditadoSegundos ?? 0) + t.creditado,
    autonomiaSegundos: t.autonomia,
    limitadoPor: t.limitadoPor,
    prevista: escolha.prevista || bau?.prevista,
    faseDominada: bau?.faseDominada,
    partes: [...(bau?.partes ?? []), { segundos: t.creditado, taxa: escolha.taxa, doPokeEmCampo: true }],
  }
  return t.creditado
}

/** A sessao fechada foi ausencia (abandono), e nao saida explicita da hunt? */
export function sessaoFoiAusencia(s: Pick<LinhaSessao, 'closed_at' | 'last_flush_at'>): boolean {
  if (!s.closed_at) return false
  const vao = (new Date(s.closed_at).getTime() - new Date(s.last_flush_at).getTime()) / 1000
  return Number.isFinite(vao) && vao >= BAU_VAO_MINIMO_DE_ABANDONO_SEGUNDOS
}

type LinhaDoBau = Pick<LinhaSessao, 'id' | 'poke_uid' | 'map_id' | 'closed_at' | 'last_flush_at'> & { farm_offline_em: string | null }

/**
 * Transforma a ausencia da sessao da amostra em bau pendente. Idempotente: o
 * claim `farm_offline_em=is.null` garante uma unica vez por sessao. Devolve o
 * id da sessao reivindicada (pra desfazer se a gravacao falhar) ou `null`.
 */
export async function prepararBau(
  cfg: Config, userId: string, estado: GameStateData, agoraMs = Date.now(),
): Promise<string | null> {
  const perf = estado.perfStats
  if (!perf?.sessaoId) return null
  const [linha] = await selecionar<LinhaDoBau>(
    cfg,
    `game_sessions?id=eq.${perf.sessaoId}&user_id=eq.${userId}&farm_offline_em=is.null`
    + '&select=id,poke_uid,map_id,closed_at,last_flush_at,farm_offline_em',
  )
  if (!linha || !sessaoFoiAusencia(linha)) return null
  const fim = new Date(linha.last_flush_at).getTime()
  // Simula num clone: o claim so vale a pena se algo entrar no bau.
  const teste = structuredClone(perf)
  const entrou = somarAoBau({
    perf: teste, itens: estado.items, mapId: linha.map_id, pokeUid: linha.poke_uid,
    fimDaAmostraMs: fim, ausenciaSegundos: Math.max(0, (agoraMs - fim) / 1000),
    previsao: preverTaxa(estado, linha.map_id, linha.poke_uid),
  })
  if (entrou <= 0) return null
  const [ganhou] = await atualizarRetornando<{ id: string }>(
    cfg,
    `game_sessions?id=eq.${linha.id}&farm_offline_em=is.null&select=id`,
    { farm_offline_em: new Date(agoraMs).toISOString() },
  )
  if (!ganhou) return null
  estado.perfStats = teste
  return linha.id
}

/**
 * Paga o bau pendente. Muta o estado via `store`; quem chama grava. `null`
 * quando nao ha bau.
 */
export function coletarBau(
  store: GameStateStore, estado: GameStateData, orcamentoMs = BAU_REFERENCIA_MAX_MS,
): OfflineSimSummary | null {
  const bau = estado.perfStats?.bauPendente
  if (!bau || bau.creditadoSegundos <= 0) return null
  const resumo = createEmptySummary()
  resumo.requestedSeconds = bau.ausenciaSegundos
  let referenciaRestante = BAU_REFERENCIA_MAX_SEGUNDOS
  const prazo = performance.now() + orcamentoMs
  let pago = 0
  let limitadoPor = bau.limitadoPor

  let prevista = bau.prevista === true

  for (const [i, parte] of bau.partes.entries()) {
    // Divide o que resta do orcamento entre as partes que faltam.
    const orcamentoDaParte = () => Math.max(0, prazo - performance.now()) / (bau.partes.length - i)
    let taxa = parte.taxa
    let segundos = parte.segundos
    if (!parte.doPokeEmCampo) {
      // Bau guardado antes de 16/12/2026: a taxa pode ser de outro POKE e nunca
      // passou pelo teto. Refaz com o POKE em campo.
      const p = preverTaxa(estado, taxa.mapId, taxa.pokeUid, orcamentoDaParte() / 2)
      if (p) {
        prevista ||= bau.faseDominada === true
        taxa = bau.faseDominada ? p.taxa : limitar(taxa, p.taxa)
        const t = tempoDoBau({ taxa, itens: estado.items, ausenciaSegundos: segundos })
        const aguenta = Math.min(t.creditado, p.aguenta ?? Infinity)
        if (aguenta < segundos) {
          segundos = aguenta
          limitadoPor = 'autonomia'
        }
      }
    }
    const poke = estado.team.find((p) => p.uid === taxa.pokeUid)
    let simulado = 0

    // Um trecho simulado de verdade: e dele que saem as capturas.
    const ref = Math.min(Math.floor(segundos * BAU_FRACAO_DA_TAXA), referenciaRestante)
    if (poke && poke.hp > 0 && MAPS[taxa.mapId] && ref >= 60) {
      store.setActiveIndex(estado.team.indexOf(poke))
      const r = simular(store, criarMundo(estado, taxa.mapId), ref, orcamentoDaParte())
      referenciaRestante -= r.simulatedSeconds
      simulado = r.simulatedSeconds
      somarResumo(resumo, r)
    }

    const ouroAlvoPorSeg = taxa.ouroPorSeg * BAU_FRACAO_DA_TAXA
    const xpAlvoPorSeg = taxa.xpPorSeg * BAU_FRACAO_DA_TAXA
    // O trecho simulado rende a taxa CHEIA, entao cobre `simulado / fracao` do
    // bau; so o resto e pago pela taxa. (Pagar o maior dos dois faria a sorte do
    // sorteio contar so a favor.)
    const porTaxa = Math.max(0, segundos - simulado / BAU_FRACAO_DA_TAXA)
    const ouro = Math.floor(ouroAlvoPorSeg * porTaxa)
    // Estudo em casa (Mentor) paga a mais; a taxa medida ja traz os outros bonus.
    const prof = efeitosDasProfissoes(estado.profissoes)
    const xpDaTaxa = xpAlvoPorSeg * porTaxa
    const xp = Math.floor(xpDaTaxa * (prof?.expDoPokeNoBau ?? 1))
    if (ouro > 0) store.addGold(ouro)
    resumo.gold += ouro
    const pokeAgora = estado.team.find((p) => p.uid === taxa.pokeUid)
    if (xp > 0 && pokeAgora) {
      const g = grantExp(pokeAgora, xp)
      store.updatePokeInstance(pokeAgora.uid, () => g.poke)
      resumo.xp += xp
    }
    // Caderno de campo (Mentor): os aprendizes tambem aprendem no trecho por taxa.
    const xpDoAprendiz = prof ? Math.floor(xpDaTaxa / prof.expDoPoke * prof.expDoAprendiz * prof.aprendizNoBau) : 0
    for (const uid of prof?.aprendizes ?? []) {
      const aluno = estado.team.find((p) => p.uid === uid)
      if (xpDoAprendiz > 0 && aluno && uid !== taxa.pokeUid) store.updatePokeInstance(uid, () => grantExp(aluno, xpDoAprendiz).poke)
    }
    // Consumo do resto do tempo (a simulacao ja debitou o dela).
    const resto = Math.max(0, segundos - simulado)
    for (const [id, porSeg] of Object.entries(taxa.consumoPorSeg)) {
      const n = Math.min(estado.items[id] ?? 0, Math.ceil(porSeg * resto))
      if (n <= 0) continue
      estado.items[id] = (estado.items[id] ?? 0) - n
      resumo.itemsConsumed[id] = (resumo.itemsConsumed[id] ?? 0) + n
    }
    pago += segundos
  }

  resumo.simulatedSeconds = pago
  resumo.bau = {
    limitadoPor, autonomiaSegundos: bau.autonomiaSegundos, prevista,
  }
  estado.perfStats.bauPendente = undefined
  return resumo
}

function somarResumo(alvo: OfflineSimSummary, r: OfflineSimSummary): void {
  alvo.kills += r.kills
  alvo.gold += r.gold
  alvo.xp += r.xp
  alvo.captures.push(...r.captures)
  alvo.shinySeen += r.shinySeen
  alvo.shinyCaptured += r.shinyCaptured
  alvo.autoVendidos += r.autoVendidos
  alvo.ouroDeAutoVenda += r.ouroDeAutoVenda
  for (const [id, n] of Object.entries(r.itemsGained)) alvo.itemsGained[id] = (alvo.itemsGained[id] ?? 0) + n
  for (const [id, n] of Object.entries(r.itemsConsumed)) alvo.itemsConsumed[id] = (alvo.itemsConsumed[id] ?? 0) + n
  alvo.pokeLevelsGained += r.pokeLevelsGained
  alvo.trainerLevelsGained += r.trainerLevelsGained
  alvo.mortesDoJogador += r.mortesDoJogador
}
