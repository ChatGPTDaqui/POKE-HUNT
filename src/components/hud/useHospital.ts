import { controller } from '@/engine/controller'
import { demoAtiva } from '@/lib/modoDemo'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'

/**
 * O botao Hospital nao abre tela: ele TROCA a cena do canvas. Dentro da hunt o
 * toque MARCA a viagem (PH-263; a contagem mora em `ViagemAoHospitalOverlay`) e
 * o segundo toque durante a contagem CANCELA. Fora dela o jogador ja esta la:
 * so fecha o que estiver aberto por cima.
 */
export function useHospital(): { emHunt: boolean; viagemMarcada: boolean; irAoHospital: () => void } {
  const emHunt = useWorldStore((s) => s.mapDef != null)
  const viagemMarcada = useUiStore((s) => s.viagemAoHospital != null)
  function irAoHospital() {
    const ui = useUiStore.getState()
    ui.closeScreen()
    ui.setMoreOpen(false)
    if (!emHunt) return
    // Na demo o POKE ja caiu quando o roteiro manda voltar: a contagem so atrasaria.
    if (demoAtiva()) { controller.returnToHospital({ x: 0, y: 0 }); return }
    if (viagemMarcada) ui.cancelarViagemAoHospital()
    else ui.iniciarViagemAoHospital()
  }
  return { emHunt, viagemMarcada, irAoHospital }
}
