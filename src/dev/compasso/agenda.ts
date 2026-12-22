// O COMPASSO DO CAMPO: quem fala quando. Prova do conceito, so do lab.
//
// Regra: o jogador age no turno dele e NUNCA espera. Cada inimigo entra num
// intervalo livre — depois que o golpe em curso ja bateu e longe do proximo
// golpe do jogador. Quem espera ha mais tempo entra primeiro.

/** Segundos entre a acao de um corpo e a proxima dele. */
export const TURNO_S = 3
/** Inimigo nao comeca se o jogador for agir antes disto (s): o golpe tem que bater antes. */
export const FOLGA_ANTES_DO_JOGADOR = 0.95

export interface Fala { quem: string; em: number }

/**
 * Falas ate `ate` segundos. `ocupa(quem)` = quanto (s) a fala de alguem segura
 * a cena: ate o ultimo impacto e o comeco da consequencia.
 */
export function agendarCompasso(
  jogador: string, inimigos: readonly string[], ate: number, ocupa: (quem: string) => number,
): Fala[] {
  const falas: Fala[] = []
  const pronto = new Map(inimigos.map((id) => [id, 0]))
  const passo = 0.05
  let proximoDoJogador = 0
  let livreEm = 0
  for (let i = 0; i * passo < ate - 1e-9; i++) {
    const t = i * passo
    if (t >= proximoDoJogador - 1e-9) {
      falas.push({ quem: jogador, em: proximoDoJogador })
      livreEm = Math.max(livreEm, proximoDoJogador + ocupa(jogador))
      proximoDoJogador += TURNO_S
      continue
    }
    if (t < livreEm - 1e-9 || proximoDoJogador - t < FOLGA_ANTES_DO_JOGADOR - 1e-9) continue
    const vez = inimigos.filter((id) => pronto.get(id)! <= t + 1e-9).sort((a, b) => pronto.get(a)! - pronto.get(b)!)[0]
    if (vez === undefined) continue
    falas.push({ quem: vez, em: t })
    pronto.set(vez, t + TURNO_S)
    livreEm = t + ocupa(vez)
  }
  return falas
}
