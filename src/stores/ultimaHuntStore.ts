// A ultima hunt em que o jogador ENTROU de fato (30/11/2026, pedido do dono):
// alimenta o botao de volta rapida no Hospital (`BotaoUltimaHunt`).
//
// Guardada so neste aparelho, no localStorage: e um atalho de conveniencia, e
// nao estado de jogo. `gameState.currentMapId` nao serve pra isso porque o
// servidor o zera quando a sessao acaba — justamente quando o atalho e util.
import { create } from 'zustand'
import { demoAtiva } from '@/lib/modoDemo'

const CHAVE = 'poke:ultima-hunt'

function ler(): string | null {
  try { return localStorage.getItem(CHAVE) } catch { return null }
}

interface UltimaHuntState {
  mapId: string | null
  lembrar: (mapId: string) => void
}

export const useUltimaHuntStore = create<UltimaHuntState>((set) => ({
  mapId: ler(),
  lembrar: (mapId) => {
    if (demoAtiva()) return
    try { localStorage.setItem(CHAVE, mapId) } catch { /* modo privado: fica so na memoria */ }
    set({ mapId })
  },
}))
