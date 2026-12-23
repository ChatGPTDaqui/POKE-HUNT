// Camada dos avisos da batalha (22/12/2026, pedido do dono): chefe, sala, revive,
// derrota, duelo, nivel, shiny e recompensa ficam ATRAS de qualquer menu aberto.
//
// 28 = acima da HUD (18-22) e dos efeitos (25), abaixo do fundo dos paineis (30).
// Como o painel cobre o aviso sozinho, menu novo nao precisa entrar em lista
// nenhuma. Resposta a um clique do jogador (erro, compra) NAO usa isto: continua
// na frente, em ToastStack.
export const CAMADA_DOS_AVISOS = 'z-[28]'
