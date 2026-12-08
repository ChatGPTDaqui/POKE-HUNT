// Reset do servidor anunciado em 08/12/2026: quinta, 10/12/2026, 20:00 de
// Brasília (23:00 UTC). Apaga o progresso de jogo; as contas continuam.
// Depois do horário o banner some sozinho.
export const RESET_DO_SERVIDOR_EM = Date.UTC(2026, 11, 10, 23, 0, 0)

export interface Restante { dias: number; horas: number; minutos: number; segundos: number }

export function tempoAteOReset(agora: number, alvo = RESET_DO_SERVIDOR_EM): Restante | null {
  const ms = alvo - agora
  if (ms <= 0) return null
  const s = Math.floor(ms / 1000)
  return { dias: Math.floor(s / 86400), horas: Math.floor(s / 3600) % 24, minutos: Math.floor(s / 60) % 60, segundos: s % 60 }
}
