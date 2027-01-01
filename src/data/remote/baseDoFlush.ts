// O ultimo estado que o servidor mandou, guardado como texto: quem recebe o
// objeto o altera (reconciliacao de XP, stores), e a base tem de ficar intacta.
// Vai junto do proximo flush, e a resposta traz so a diferenca (`estadoDelta`).
import { aplicarDiferenca, type Delta } from '@/core/deltaDeJson'

let base: string | null = null

/** `bagPokes` e `pokedexKills` sao so os da janela: nunca se repetem. */
function guardar(estado: unknown): void {
  if (!estado || typeof estado !== 'object') return
  const { bagPokes: _bag, pokedexKills: _dex, ...resto } = estado as Record<string, unknown>
  base = JSON.stringify(resto)
}

export function esquecerBaseDoFlush(): void { base = null }

/** Faz o pedido com a base atual e devolve a resposta sempre com `estado` inteiro. */
export async function flushComBase<T extends { estado?: unknown }>(
  corpo: Record<string, unknown>, pedir: (corpo: string) => Promise<T>,
): Promise<T> {
  // Capturada aqui: dois flushes em voo aplicam cada um sobre a base que mandou.
  const enviada = base
  const resposta = await pedir(JSON.stringify(enviada ? { ...corpo, base: JSON.parse(enviada) } : corpo))
  const { estadoDelta, ...resto } = resposta as T & { estadoDelta?: Delta }
  if (!estadoDelta) {
    guardar(resposta?.estado)
    return resposta
  }
  base = null
  const estado = aplicarDiferenca(JSON.parse(enviada!), estadoDelta)
  guardar(estado)
  return { ...resto, estado } as unknown as T
}

/** Guarda como base o estado de uma resposta inteira (boot da hunt). */
export function comoBase<T extends { estado?: unknown }>(resposta: T): T {
  guardar(resposta?.estado)
  return resposta
}
