// O chunk do jogo, num lugar so: a rota /jogo o monta, e quem ja sabe que vai pra
// la (sessao aberta, tela de login) comeca o download antes.
export const baixarJogo = () => import('./GameShell').then((m) => ({ default: m.GameShell }))

/** Download de fundo: falha aqui nao importa, a rota pede de novo. */
export function adiantarJogo(): void {
  void baixarJogo().catch(() => {})
}
