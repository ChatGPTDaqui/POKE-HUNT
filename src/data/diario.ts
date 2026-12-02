// Diário: metas do dia e login do mês. Decisões do dono (10/10/2026), prêmios
// refeitos em 01/12/2026.
//
// Metas: 3 degraus de abates contados desde a primeira abertura do dia (o
// servidor anota a base em `abrir_dia()`; o cliente não consegue forjar).
// Login: um prêmio por dia em que o jogador coleta, contando DIAS COLETADOS no
// mês — perder um dia não zera, só atrasa (regra do dono, mantida).
//
// PRÊMIOS (01/12/2026): antes os dias comuns eram todos iguais (15 Great Balls
// + 5 Super Potions) e só 7/14/21/28 mudavam. Agora cada dia da semana tem um
// prêmio próprio, as semanas escalam (×1, ×1,5, ×2, ×2,5 nos itens) e os
// diamantes — que não tinham fonte no jogo, só o Mercado — entram nos dias 6 e
// nos prêmios da semana. Fonte única: `premiosDoDiario.json`, copiado na
// migration `..._diario_premios_v2_*.sql`; `diario.test.ts` reprova divergência.
// O ouro usa a base dos marcos de treinador, `100×Lv + 5×Lv²`, com piso.
import type { RecompensaDoPasso } from './primeirosPassos'
import PREMIOS from './premiosDoDiario.json'

export type ItemDoDiario = 'login' | 'meta_100' | 'meta_300' | 'meta_1000'

export const METAS_DO_DIA = [
  { id: 'meta_100', alvo: 100 },
  { id: 'meta_300', alvo: 300 },
  { id: 'meta_1000', alvo: 1000 },
] as const satisfies readonly { id: ItemDoDiario; alvo: number }[]

/** Dias do login que dão o prêmio da semana. */
export const DIAS_ESPECIAIS = [7, 14, 21, 28] as const
/** Dias com calendário próprio; do 29 em diante vale o bônus. */
export const DIAS_DO_CALENDARIO = PREMIOS.login.length

export interface RegraDePremio {
  piso: number
  divisor: number
  diamantes: number
  itens: { itemId: string; quantidade: number }[]
}

export const TABELA_DO_LOGIN: readonly RegraDePremio[] = PREMIOS.login
export const BONUS_DO_LOGIN: RegraDePremio = PREMIOS.bonus
export const TABELA_DAS_METAS: Record<(typeof METAS_DO_DIA)[number]['id'], RegraDePremio> = PREMIOS.metas

const ouroBase = (nivel: number) => 100 * nivel + 5 * nivel * nivel

/** `Math.floor` porque o SQL divide bigint por int (trunca). */
export function aplicarRegra(regra: RegraDePremio, nivel: number): RecompensaDoPasso {
  const r: RecompensaDoPasso = { ouro: Math.max(regra.piso, Math.floor(ouroBase(nivel) / regra.divisor)), itens: regra.itens }
  if (regra.diamantes > 0) r.diamantes = regra.diamantes
  return r
}

export const regraDoLogin = (k: number): RegraDePremio => TABELA_DO_LOGIN[k - 1] ?? BONUS_DO_LOGIN

/** Prêmio do k-ésimo login coletado no mês. */
export function recompensaDoLogin(k: number, nivel: number): RecompensaDoPasso {
  return aplicarRegra(regraDoLogin(k), nivel)
}

export function recompensaDaMeta(id: (typeof METAS_DO_DIA)[number]['id'], nivel: number): RecompensaDoPasso {
  return aplicarRegra(TABELA_DAS_METAS[id], nivel)
}

/** Próximo dia especial a partir do login k (inclusive), ou null no fim do mês. */
export function proximoEspecial(k: number): number | null {
  return DIAS_ESPECIAIS.find((d) => d >= k) ?? null
}

/** O dia de Brasília (mesma conta de `_dia_do_diario()` no banco), `YYYY-MM-DD`. */
export function diaDeBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

/** Milissegundos até a próxima meia-noite de Brasília (UTC−3, sem horário de verão). */
export function msAteVirarODia(agora = new Date()): number {
  const BRT = -3 * 3600_000
  const local = agora.getTime() + BRT
  const meiaNoite = Math.floor(local / 86_400_000 + 1) * 86_400_000
  return meiaNoite - local
}
