// Impulso de Novato (24/12/2026): EXP multiplicada enquanto o TREINADOR e novo.
//
// Medido em producao: metade das contas parava antes dos 15 minutos com o POKE
// no nivel 6 ou 7. A primeira evolucao pedia ~90 minutos de caca e o nivel 5->6
// sozinho levava 7. O impulso traz a primeira subida pra menos de um minuto e a
// primeira evolucao pra cerca de meia hora, sem tocar em quem ja passou do 30.
//
// A regua e o nivel do TREINADOR, e nao o do POKE: quem recomeca com um POKE
// Lv 1 num time forte nao e novato. Vale pros dois (POKE e treinador), como toda
// EXP do jogo, e NAO vale no bau offline (`opts.offline`): a taxa dele e
// extrapolada por 12 h, e um multiplicador que cai com o nivel pagaria a mais.
const DEGRAUS: readonly (readonly [ateONivel: number, vezes: number])[] = [
  [10, 8],
  [20, 6],
  [25, 3],
  [30, 2],
]

/** Quantas vezes a EXP rende neste nivel de treinador. 1 = sem impulso. */
export function impulsoDoNovato(nivelDoTreinador: number): number {
  return DEGRAUS.find(([ate]) => nivelDoTreinador <= ate)?.[1] ?? 1
}

/** Ultimo nivel de treinador com impulso. */
export const FIM_DO_IMPULSO = DEGRAUS[DEGRAUS.length - 1][0]
