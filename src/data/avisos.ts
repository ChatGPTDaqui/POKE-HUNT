// Aviso do banner que abre toda vez que o jogador entra no jogo
// (features/avisos/BannerDeAvisos). Trocar o aviso é editar este objeto; as
// últimas atualizações vêm sozinhas de patchNotes.ts.
//
// O texto fica em português como o resto do jogo: a tradução para inglês e
// espanhol vem dos dicionários de src/features/traducao, então todo aviso
// novo precisa de entrada lá (chave = este texto).

export interface Aviso {
  /** Etiqueta curta no canto da arte. */
  selo: string
  titulo: string
  texto: string
}

export const AVISO_ATUAL: Aviso = {
  selo: 'Beta',
  titulo: 'O jogo está em beta',
  texto:
    'Poke Inspiration está em beta e em constante atualização: novas áreas, ajustes e correções chegam o tempo todo. Curta, aproveite a jornada e fique de olho nas novidades!',
}

/** Quantas notas de atualização o banner resume. */
export const ATUALIZACOES_NO_BANNER = 3
