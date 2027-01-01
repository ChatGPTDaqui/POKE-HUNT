// Camada dos avisos da batalha (22/12/2026, pedido do dono): chefe, sala, revive,
// derrota, duelo e nivel ficam ATRAS de qualquer menu aberto. A recompensa de
// campo (item, captura) fica atras ate da HUD: ver RecompensasDeCampo.
//
// 28 = acima da HUD (18-22) e dos efeitos (25), abaixo do fundo dos paineis (30).
// Como o painel cobre o aviso sozinho, menu novo nao precisa entrar em lista
// nenhuma. Resposta a um clique do jogador (erro, compra) NAO usa isto: continua
// na frente, em ToastStack.
export const CAMADA_DOS_AVISOS = 'z-[28]'
