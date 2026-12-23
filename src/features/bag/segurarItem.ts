// Dar, trocar e tirar o item que um POKE segura. A RPC `segurar_item` move a
// unidade entre a Mochila e o POKE numa transacao; aqui so a copia otimista.
import { itemSeguravel } from '@/data/itensSeguraveis'
import { liquidar, pedirAcao } from '@/data/remote/autoridade'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'

export async function mudarItemDoPoke(pokeUid: string, itemId: string | null) {
  // Cacando: credita antes o que ja foi lutado com o item antigo. O servidor
  // simula a janela inteira com o item que encontra no POKE, e recusa a troca
  // enquanto houver caca sem creditar.
  if (useGameStateStore.getState().currentMapId) await liquidar()
  const s = useGameStateStore.getState()
  const itemAnterior = [...s.team, ...s.bagPokes].find((p) => p.uid === pokeUid)?.itemSegurado ?? null
  return pedirAcao({ tipo: 'segurarItem', pokeUid, itemId, itemAnterior }, () => {
    const state = useGameStateStore.getState()
    const poke = [...state.team, ...state.bagPokes].find((p) => p.uid === pokeUid)
    if (!poke || poke.itemSegurado === itemId) return false
    if (itemId && (!itemSeguravel(itemId) || !state.removeItem(itemId, 1))) return false
    if (poke.itemSegurado) state.addItem(poke.itemSegurado, 1)
    state.updatePokeInstance(pokeUid, (p) => ({ ...p, itemSegurado: itemId }))
    useWorldStore.getState().update((w) => {
      if (!w.arena && w.player?.poke.uid === pokeUid) w.player.poke = { ...w.player.poke, itemSegurado: itemId }
    })
  })
}
