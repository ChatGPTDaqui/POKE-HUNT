import { useDiarioStore } from './diarioStore'
import { usePokeProfileStore } from './pokeProfileStore'
import { useUiStore } from './uiStore'

/** Volta ao campo. No celular em pé cada menu cobre a tela, então trocar de aba
 * com um perfil por cima tem que fechar o perfil também. */
export function fecharCamadas(): void {
  const ui = useUiStore.getState()
  if (ui.perfilPublicoAlvo) ui.fecharPerfilPublico()
  useUiStore.setState({ currentScreen: null, moreOpen: false, folhaDoMais: null, autoOpen: false, perfilOpen: false, analyzerOpen: false, chatEmTela: false })
  usePokeProfileStore.getState().close()
  useDiarioStore.getState().fecharPainel()
}
