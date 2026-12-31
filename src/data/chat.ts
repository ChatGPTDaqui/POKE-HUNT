/** O mesmo limite do check de `chat_messages.body` no banco. */
export const LIMITE_DA_MENSAGEM = 240

export type CanalDoChat = 'mundo' | 'comercio'

/** Linha antiga (antes da coluna `canal`) é do Mundo. */
export const canalDe = (m: { canal?: CanalDoChat }): CanalDoChat => m.canal ?? 'mundo'
