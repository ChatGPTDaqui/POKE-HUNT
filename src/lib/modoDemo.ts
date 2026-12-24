// A demo jogavel (24/12/2026): o visitante joga ANTES de ter conta.
//
// Interruptor de MODULO, e nao store: quem pergunta e `servidorAtivo()`, chamado
// fora do React e no meio do motor. Com ele ligado o jogo inteiro cai no caminho
// local que sempre existiu (o `fallback` de `pedirAcao`), e nenhum numero da demo
// chega ao servidor. O que o visitante leva pra conta passa por UMA porta, a RPC
// `concluir_demo`, que refaz as contas com teto proprio.
//
// Nunca ligar com jogador logado: `features/demo/DemoPage` manda quem tem sessao
// direto pro jogo, e a saida da demo e sempre um carregamento novo da pagina.
let ativa = false

export function demoAtiva(): boolean {
  return ativa
}

export function definirDemo(ligada: boolean): void {
  ativa = ligada
}

/** Chave do visitante nos caches por jogador (skin, avatar). Nao e um uuid, entao nunca colide com conta. */
export const JOGADOR_DA_DEMO = 'demo'

/**
 * O id de quem esta jogando: o da conta, ou o do visitante na demo. A demo vem
 * PRIMEIRO: a sessao aparece no meio do cadastro, e trocar de id ali apagaria a
 * skin e a foto escolhidas um segundo antes de a pagina recarregar.
 */
export function idDoJogador(userId: string | null | undefined): string | null {
  return ativa ? JOGADOR_DA_DEMO : userId ?? null
}
