// Farm offline por taxa — o "bau" (08/12/2026, docs/planos/2026-12-08-farm-offline-brainstorm.md).
//
// Substitui a simulacao de ausencia (pausada desde `FARM_OFFLINE_PAUSADO`).
// Em vez de rodar horas de combate, o servidor credita a TAXA que o jogador
// PROVOU sustentar ao vivo na hunt, por no maximo 12 horas.
//
// As travas contra "fechar o jogo numa fase dificil demais":
//  1. AUTONOMIA — o tempo pago nunca passa do que o estoque de itens
//     consumidos (pocao, revive) aguentaria no ritmo medido ao vivo, e esses
//     itens sao debitados na coleta. Fase que queima pocao rende minutos.
//  2. AMOSTRA LIMPA — exige 15 min de jogo ao vivo nesta sessao e 15 min sem
//     desmaio ate o ultimo flush. Desmaio ao vivo reinicia a contagem.
//  3. TAXA REDUZIDA — 50% da taxa ao vivo, entao ficar jogando sempre rende
//     mais que fechar o jogo.
// Captura, shiny e drop nao entram (eventos, nao taxa).
import { grantExp, type GameStateData, type GameStateStore, type PerfStats } from '#engine'
import { atualizarRetornando, selecionar, type Config } from './db.js'
import type { LinhaSessao } from './progresso.js'

export const BAU_TETO_SEGUNDOS = 12 * 3600
export const BAU_FRACAO_DA_TAXA = 0.5
export const BAU_AMOSTRA_MINIMA_SEGUNDOS = 15 * 60
export const BAU_MINIMO_DE_ABATES = 10
/**
 * Fechamento explicito (sair da hunt) flusha e fecha no mesmo request, entao
 * `closed_at - last_flush_at` fica perto de zero. So sessao fechada por
 * ABANDONO (30 min sem flush: varredura ou cron) tem esse vao grande — e so
 * ela e ausencia de verdade. Sair da hunt e ficar 12 h no Hospital nao paga.
 */
export const BAU_VAO_MINIMO_DE_ABANDONO_SEGUNDOS = 25 * 60

export type MotivoDoLimite = 'teto' | 'autonomia' | 'ausencia'

export interface ResultadoBau {
  ausenciaSegundos: number
  creditadoSegundos: number
  autonomiaSegundos: number | null
  limitadoPor: MotivoDoLimite
  gold: number
  xp: number
  itensConsumidos: Record<string, number>
}

export type MotivoSemBau = 'amostra' | 'desmaio' | 'sem_poke'

/**
 * A regra, pura. `fimDaAmostraMs` = ultimo flush ao vivo (o ultimo instante em
 * que o servidor viu o jogador jogando).
 */
export function calcularBau(params: {
  perf: PerfStats
  itens: Record<string, number>
  fimDaAmostraMs: number
  agoraMs: number
}): ResultadoBau | MotivoSemBau {
  const { perf, itens, fimDaAmostraMs, agoraMs } = params
  const amostra = (fimDaAmostraMs - perf.since) / 1000
  if (!Number.isFinite(amostra) || amostra < BAU_AMOSTRA_MINIMA_SEGUNDOS || perf.mobs < BAU_MINIMO_DE_ABATES) {
    return 'amostra'
  }
  const limpoDesde = perf.semDesmaioDesde ?? perf.since
  if ((fimDaAmostraMs - limpoDesde) / 1000 < BAU_AMOSTRA_MINIMA_SEGUNDOS) return 'desmaio'

  const ausencia = Math.max(0, (agoraMs - fimDaAmostraMs) / 1000)

  // Autonomia: o item que acaba primeiro manda. Item consumido ao vivo e que
  // o jogador nao tem mais = autonomia zero.
  let autonomia: number | null = null
  for (const [id, gasto] of Object.entries(perf.consumidos ?? {})) {
    if (!(gasto > 0)) continue
    const porSegundo = gasto / amostra
    const aguenta = (itens[id] ?? 0) / porSegundo
    autonomia = autonomia == null ? aguenta : Math.min(autonomia, aguenta)
  }

  let creditado = Math.min(ausencia, BAU_TETO_SEGUNDOS)
  let limitadoPor: MotivoDoLimite = ausencia > BAU_TETO_SEGUNDOS ? 'teto' : 'ausencia'
  if (autonomia != null && autonomia < creditado) {
    creditado = autonomia
    limitadoPor = 'autonomia'
  }
  creditado = Math.max(0, Math.floor(creditado))

  const fator = (creditado / amostra) * BAU_FRACAO_DA_TAXA
  const itensConsumidos: Record<string, number> = {}
  for (const [id, gasto] of Object.entries(perf.consumidos ?? {})) {
    const n = Math.min(itens[id] ?? 0, Math.ceil((gasto / amostra) * creditado))
    if (n > 0) itensConsumidos[id] = n
  }
  return {
    ausenciaSegundos: Math.floor(ausencia),
    creditadoSegundos: creditado,
    autonomiaSegundos: autonomia == null ? null : Math.floor(autonomia),
    limitadoPor,
    gold: Math.floor(perf.gold * fator),
    xp: Math.floor(perf.xp * fator),
    itensConsumidos,
  }
}

/** A sessao fechada foi ausencia (abandono), e nao saida explicita da hunt? */
export function sessaoFoiAusencia(s: Pick<LinhaSessao, 'closed_at' | 'last_flush_at'>): boolean {
  if (!s.closed_at) return false
  const vao = (new Date(s.closed_at).getTime() - new Date(s.last_flush_at).getTime()) / 1000
  return Number.isFinite(vao) && vao >= BAU_VAO_MINIMO_DE_ABANDONO_SEGUNDOS
}

type LinhaDoBau = Pick<LinhaSessao, 'id' | 'poke_uid' | 'closed_at' | 'last_flush_at'> & { farm_offline_em: string | null }

/**
 * Reivindica e aplica o bau da sessao da amostra, se houver. Muta `estado` via
 * `store`; quem chama grava. Idempotente: o claim `farm_offline_em=is.null`
 * garante uma unica coleta por sessao, mesmo com requests concorrentes.
 */
export async function coletarBau(
  cfg: Config,
  userId: string,
  store: GameStateStore,
  estado: GameStateData,
  agoraMs = Date.now(),
): Promise<ResultadoBau | null> {
  const perf = estado.perfStats
  if (!perf.sessaoId) return null
  const [linha] = await selecionar<LinhaDoBau>(
    cfg,
    `game_sessions?id=eq.${perf.sessaoId}&user_id=eq.${userId}&farm_offline_em=is.null`
    + '&select=id,poke_uid,closed_at,last_flush_at,farm_offline_em',
  )
  if (!linha || !sessaoFoiAusencia(linha)) return null

  const r = calcularBau({ perf, itens: estado.items, fimDaAmostraMs: new Date(linha.last_flush_at).getTime(), agoraMs })
  // Sem amostra valida nao reivindica: o motivo nao muda com o tempo, e deixar
  // a linha livre nao abre nada (o resultado continuaria recusado).
  if (typeof r === 'string' || r.creditadoSegundos <= 0) return null
  const poke = estado.team.find((p) => p.uid === linha.poke_uid)

  const [ganhou] = await atualizarRetornando<{ id: string }>(
    cfg,
    `game_sessions?id=eq.${linha.id}&farm_offline_em=is.null&select=id`,
    { farm_offline_em: new Date(agoraMs).toISOString() },
  )
  if (!ganhou) return null

  if (r.gold > 0) store.addGold(r.gold)
  if (r.xp > 0 && poke) {
    const g = grantExp(poke, r.xp)
    store.updatePokeInstance(poke.uid, () => g.poke)
  } else if (!poke) {
    r.xp = 0
  }
  for (const [id, n] of Object.entries(r.itensConsumidos)) {
    estado.items[id] = Math.max(0, (estado.items[id] ?? 0) - n)
  }
  return r
}
