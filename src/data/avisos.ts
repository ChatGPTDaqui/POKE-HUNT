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

/** Aviso do evento de Natal: vale ate `FIM_DO_NATAL_MS`, depois volta o de sempre. */
export const AVISO_DE_NATAL: Aviso = {
  selo: 'Evento',
  titulo: 'Natal em Poke Inspiration',
  texto:
    'Até 31 de dezembro, todo POKE derrotado pode soltar a Estrela de Natal, um item muito raro que sorteia de novo os IVs de um POKE.',
}

/** Como a Estrela funciona, em passos, no banner do evento. */
export const PASSOS_DO_NATAL: readonly { titulo: string; texto: string }[] = [
  { titulo: 'Cace', texto: 'Ela cai em qualquer caçada. Guardian e Lord têm 5 vezes mais chance.' },
  { titulo: 'Sorteie', texto: 'Na Mochila, use a Estrela em um POKE para sortear 6 IVs novos.' },
  { titulo: 'Escolha', texto: 'Compare e fique com os IVs novos ou com os antigos.' },
]

export const AVISO_ATUAL: Aviso = {
  selo: 'Beta',
  titulo: 'O jogo está em beta',
  texto:
    'Poke Inspiration está em beta e em constante atualização: novas áreas, ajustes e correções chegam o tempo todo. Curta, aproveite a jornada e fique de olho nas novidades!',
}

/** Quantas notas de atualização o banner resume. */
export const ATUALIZACOES_NO_BANNER = 3
