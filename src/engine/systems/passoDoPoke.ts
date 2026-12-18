// A Velocidade do POKE tambem apressa o PASSO dele na hunt.
//
// Curva que satura, e nao proporcao: a Velocidade vai de ~6 (Lv 1) a mais de
// 1000 (Lv alto), e proporcional o POKE atravessaria o mapa num quadro. Assim
// todo ponto ajuda, nunca fica mais lento que antes, e o ganho tem teto:
//
//   Velocidade   10    50   100   200   400   1000
//   passo       +3%  +12%  +20%  +30%  +40%   +50%   (teto +60%)
export const GANHO_MAXIMO_DE_PASSO = 0.6
export const VELOCIDADE_DO_MEIO_GANHO = 200

export function fatorDePasso(velocidade: number): number {
  const v = Math.max(0, velocidade)
  return 1 + GANHO_MAXIMO_DE_PASSO * v / (v + VELOCIDADE_DO_MEIO_GANHO)
}
