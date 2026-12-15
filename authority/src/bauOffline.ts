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
//     ate o ultimo flush. Sem isso vale a FASE DOMINADA (a melhor hunt que o
//     jogador ja sustentou), ou nada.
//  3. TAXA REDUZIDA — 50% da taxa ao vivo.
//  4. TETO DO MAPA — a taxa paga nunca passa da taxa da simulacao de
//     referencia, e se o POKE cai nela o bau para ali.
import {
  grantExp, buildMapWorld, stepWorld, simulateWorldSeconds, createRng, randomSeed,
  createEmptySummary, MAPS, OFFLINE_SIM_STEP_SECONDS,
  type GameStateData, type GameStateStore, type PerfStats, type OfflineSimSummary,
  type TaxaDoFarm, type BauPendente,
} from '#engine'
import { atualizarRetornando, selecionar, type Config } from './db.js'
import type { LinhaSessao } from './progresso.js'

export const BAU_TETO_SEGUNDOS = 12 * 3600
export const BAU_FRACAO_DA_TAXA = 0.5
export const BAU_AMOSTRA_MINIMA_SEGUNDOS = 15 * 60
export const BAU_MINIMO_DE_ABATES = 10
/** Teto da simulacao de referencia, somando as partes do bau. */
export const BAU_REFERENCIA_MAX_SEGUNDOS = 3600
/**
 * Orcamento REAL da simulacao de referencia, somando as partes. A Edge mata o
 * request perto de 2s de CPU (HTTP 546); em 15/12/2026 a hora inteira custava
 * ~5s la e o bau de 12h nunca abria. O que nao couber e pago pela taxa.
 */
export const BAU_REFERENCIA_MAX_MS = 1000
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

/** A amostra desta sessao, ou a fase dominada como reserva. */
export function taxaDoFarm(
  perf: PerfStats, fimDaAmostraMs: number, mapId: string, pokeUid: string,
): { taxa: TaxaDoFarm; dominada: boolean } | MotivoSemBau {
  const t = taxaDaAmostra(perf, fimDaAmostraMs, mapId, pokeUid)
  if (typeof t !== 'string') return { taxa: t, dominada: false }
  // A fase dominada so empresta a TAXA. Mapa e POKE sao os da ULTIMA hunt
  // (12/12/2026): antes o bau pagava XP ao POKE da dominada (outro do time) e
  // simulava capturas no mapa dela. O teto do mapa (simulacao de referencia)
  // segura a taxa emprestada.
  if (perf.faseDominada && MAPS[perf.faseDominada.mapId] && MAPS[mapId]) {
    return { taxa: { ...perf.faseDominada, mapId, pokeUid }, dominada: true }
  }
  return t
}

/**
 * Guarda a hunt atual como FASE DOMINADA se a amostra se sustenta e rende pelo
 * menos o que a dominada anterior rendia (ou se e a mesma hunt, que atualiza).
 */
export function atualizarFaseDominada(perf: PerfStats, agoraMs: number, mapId: string, pokeUid: string): void {
  const t = taxaDaAmostra(perf, agoraMs, mapId, pokeUid)
  if (typeof t === 'string') return
  const atual = perf.faseDominada
  if (!atual || atual.mapId === mapId || t.ouroPorSeg >= atual.ouroPorSeg) perf.faseDominada = t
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
}): number {
  const { perf, itens, mapId, pokeUid, fimDaAmostraMs, ausenciaSegundos } = params
  const escolha = taxaDoFarm(perf, fimDaAmostraMs, mapId, pokeUid)
  if (typeof escolha === 'string') return 0
  const bau = perf.bauPendente
  const t = tempoDoBau({
    taxa: escolha.taxa, itens, ausenciaSegundos,
    jaCreditado: bau?.creditadoSegundos ?? 0, reservado: consumoReservado(bau),
  })
  if (t.creditado <= 0) return 0
  perf.bauPendente = {
    ausenciaSegundos: (bau?.ausenciaSegundos ?? 0) + Math.floor(ausenciaSegundos),
    creditadoSegundos: (bau?.creditadoSegundos ?? 0) + t.creditado,
    autonomiaSegundos: t.autonomia,
    limitadoPor: t.limitadoPor,
    faseDominada: escolha.dominada,
    partes: [...(bau?.partes ?? []), { segundos: t.creditado, taxa: escolha.taxa }],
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

  for (const [i, parte] of bau.partes.entries()) {
    const poke = estado.team.find((p) => p.uid === parte.taxa.pokeUid)
    let ouroAlvoPorSeg = parte.taxa.ouroPorSeg * BAU_FRACAO_DA_TAXA
    let xpAlvoPorSeg = parte.taxa.xpPorSeg * BAU_FRACAO_DA_TAXA
    let segundos = parte.segundos
    let simulado = 0
    let ouroSim = 0
    let xpSim = 0

    // Simulacao de referencia: capturas de verdade e teto de taxa do mapa.
    const ref = Math.min(Math.floor(segundos * BAU_FRACAO_DA_TAXA), referenciaRestante)
    if (poke && poke.hp > 0 && MAPS[parte.taxa.mapId] && ref >= 60) {
      store.setActiveIndex(estado.team.indexOf(poke))
      const semente = randomSeed()
      const world = buildMapWorld(
        parte.taxa.mapId, poke,
        { rng: createRng(semente), seed: semente, counters: { entity: 1, effect: 1, pendingHit: 1 } },
        undefined, estado.especialidades, estado.biomaProgress,
      )
      const r = simulateWorldSeconds({
        world, gameState: store, seconds: ref, stepSeconds: OFFLINE_SIM_STEP_SECONDS,
        // Divide o que resta entre as partes que faltam: todas tem teto do mapa.
        maxWallClockMs: Math.max(0, prazo - performance.now()) / (bau.partes.length - i),
        maxCoarsenRounds: 0,
        stepFn: (w, dt, opts) => stepWorld(w, dt, store, { ...opts, offline: true }),
      })
      referenciaRestante -= r.simulatedSeconds
      simulado = r.simulatedSeconds
      ouroSim = r.gold
      xpSim = r.xp
      somarResumo(resumo, r)
      if (simulado > 0 && (!r.truncated || simulado >= BAU_REFERENCIA_MINIMA_SEGUNDOS)) {
        ouroAlvoPorSeg = Math.min(ouroAlvoPorSeg, r.gold / simulado)
        xpAlvoPorSeg = Math.min(xpAlvoPorSeg, r.xp / simulado)
      }
      // O POKE caiu ate na simulacao normal: a fase nao se sustenta, o bau para.
      if (r.stoppedEarly) {
        segundos = Math.min(segundos, Math.ceil(simulado / BAU_FRACAO_DA_TAXA))
        limitadoPor = 'autonomia'
      }
    }

    const ouro = Math.max(0, Math.floor(ouroAlvoPorSeg * segundos) - ouroSim)
    const xp = Math.max(0, Math.floor(xpAlvoPorSeg * segundos) - xpSim)
    if (ouro > 0) store.addGold(ouro)
    resumo.gold += ouro
    const pokeAgora = estado.team.find((p) => p.uid === parte.taxa.pokeUid)
    if (xp > 0 && pokeAgora) {
      const g = grantExp(pokeAgora, xp)
      store.updatePokeInstance(pokeAgora.uid, () => g.poke)
      resumo.xp += xp
    }
    // Consumo do resto do tempo (a simulacao ja debitou o dela).
    const resto = Math.max(0, segundos - simulado)
    for (const [id, porSeg] of Object.entries(parte.taxa.consumoPorSeg)) {
      const n = Math.min(estado.items[id] ?? 0, Math.ceil(porSeg * resto))
      if (n <= 0) continue
      estado.items[id] = (estado.items[id] ?? 0) - n
      resumo.itemsConsumed[id] = (resumo.itemsConsumed[id] ?? 0) + n
    }
    pago += segundos
  }

  resumo.simulatedSeconds = pago
  resumo.bau = {
    limitadoPor, autonomiaSegundos: bau.autonomiaSegundos, faseDominada: bau.faseDominada === true,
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
