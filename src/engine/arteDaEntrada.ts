// Comeca a baixar a arte da hunt ANTES da resposta do servidor. Esperar a sessao
// abrir pra so entao pedir a primeira sprite punha as duas esperas em fila. Se o
// servidor recusar a entrada, o custo e banda, e a arte fica no cache.
import { preloadHunt } from '@/data/preload'
import { useGameStateStore } from '@/stores/gameStateStore'

/** Pode ser chamada de novo na mesma entrada: imagem ja pedida nao e repedida. */
export function baixarArteDaHunt(mapId: string): Promise<void> {
  const { team, activeIndex } = useGameStateStore.getState()
  const ativo = team[activeIndex]
  return preloadHunt(mapId, ativo ? { speciesId: ativo.speciesId, isShiny: ativo.isShiny } : null, {
    especies: team.map((p) => p.speciesId),
    golpes: team.flatMap((p) => [...(p.golpesDeMaquina ?? []), ...(p.activeAbilities ?? [])]),
  })
}
