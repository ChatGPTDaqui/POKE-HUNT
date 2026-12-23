// A que distancia dois POKEs lutam, em px de mundo alem da soma dos raios
// (14 + 15). Um arquivo so: combate, separacao, encarada e o chefe retomado
// dependem da mesma ordem
//
//   raios  <  FOLGA_ENTRE_CORPOS  <  encarada  <  FOLGA_DE_LUTA
//
// 23/12/2026 (pedido do dono): era 10, os sprites lutavam um em cima do outro.
// O golpe de contato continua encostando — quem viaja e o desenho
// (render/encenacao.ts#alcanceDoGolpe).

/** Ate aqui o par esta em alcance de combate (29 + 36 = 65). */
export const FOLGA_DE_LUTA = 36
/** Mais perto que isto a separacao empurra (29 + 20 = 49). */
export const FOLGA_ENTRE_CORPOS = 20
/** Mais perto que isto luta mesmo com quina no meio: era o alcance antigo. */
export const FOLGA_COLADO = 10
