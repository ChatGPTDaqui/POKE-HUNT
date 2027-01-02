// Bancada: HUD real com o botão Bônus, os banners de 10s, a cena de evolução por
// cima de um menu aberto e a bolinha de Recados. Sem conta: a rede responde vazio.
// O hash escolhe: #nivel #treinador #conquista #liberado #capitulo #cena #equipe #mochila #perfil
globalThis.fetch = async () => new Response('[]', { headers: { 'content-type': 'application/json' } })
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'
import { createRng } from '@/core/rng'
import { ToastStack } from '@/components/toasts/ToastStack'
import { CamadaDeCelebracao } from '@/components/modals/CamadaDeCelebracao'
import { createPokeInstance } from '@/data/pokes'
import { PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { CamadaDeCena } from '@/features/cenas/CamadaDeCena'
import { HudLayer } from '@/features/game/HudLayer'
import { PerfilTreinador } from '@/features/perfil/PerfilTreinador'
import { ScreenOverlay } from '@/features/screens/ScreenOverlay'
import { useAuthStore } from '@/stores/authStore'
import { celebracaoStore, type Celebracao } from '@/stores/celebracaoStoreVanilla'
import { useCenaStore } from '@/stores/cenaStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { usePassosStore } from '@/stores/passosStore'
import { useRecadosStore } from '@/stores/recadosStore'
import { toastStore } from '@/stores/toastStoreVanilla'
import { useUiStore } from '@/stores/uiStore'

const viewport = () => useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900 })
viewport()
addEventListener('resize', viewport)
const rng = createRng(7)
const poke = (id: string, nivel: number, trait: string, extra = {}) => ({ ...createPokeInstance(rng, id, nivel), trait, ...extra })
const bolsa = [poke('dugtrio', 30, 'arena_trap'), poke('magneton', 31, 'magnet_pull'), poke('pikachu', 12, 'static')]
useGameStateStore.setState((s) => ({
  starterId: 'charmander', hasStarter: true,
  team: [poke('charizard', 42, 'blaze', { itemSegurado: 'lucky_egg' }), poke('wobbuffet', 40, 'shadow_tag'), poke('banette', 38, 'frisk'), poke('clefable', 36, 'friend_guard')],
  trainer: { ...s.trainer, name: 'Mark', level: 12 }, especialidades: { FIRE: { dano: 3, defesa: 1 }, WATER: { dano: 0, defesa: 2 } },
}) as never)
useAuthStore.setState({ user: { id: 'bancada' } } as never)
useConquistasStore.setState({ carregado: true, desbloqueadas: { campeao: '2026-12-20T00:00:00Z' } } as never)
usePassosStore.setState({ carregado: true, reivindicados: new Set(PRIMEIROS_PASSOS.map((p) => p.id)), niveisColetados: new Set() })
useMochilaStore.setState({ carregada: true })
useGameStateStore.setState({ bagPokes: bolsa as never })
useRecadosStore.setState({ carregar: async () => {}, conferir: async () => {}, novos: true, recados: [{ id: '1', texto: 'Recado de teste.', criado_em: '2027-01-01T00:00:00Z' }] })

const z = { hp: 0, atkFis: 0, atkEsp: 0, def: 0, defEsp: 0, speed: 0 }
const CASOS: Record<string, Celebracao> = {
  nivel: { tipo: 'nivel', especieId: 'charizard', nome: 'Charizard', nivelInicial: 41, nivel: 42, ganhos: { ...z, hp: 4, atkFis: 2, atkEsp: 3, speed: 2 }, golpesNovos: ['Lança-chamas'], isShiny: false },
  treinador: { tipo: 'treinador', nome: 'Mark', nivelInicial: 9, nivel: 10 },
  conquista: { tipo: 'conquista', ids: ['campeao'] },
  liberado: { tipo: 'liberado', titulos: ['esp:FIRE:3'], skins: ['mentor-60'] },
  capitulo: { tipo: 'capitulo', capitulo: 1, seguinte: 2 },
}
function acao() {
  const h = location.hash.slice(1)
  celebracaoStore.getState().limpar()
  if (CASOS[h]) { celebracaoStore.getState().celebrar(CASOS[h]); toastStore.getState().pushToast('Ouro insuficiente.', 'error', 'world') }
  if (h === 'cena') {
    useUiStore.getState().openScreen('mochila')
    useCenaStore.getState().iniciar({ tipo: 'evolucao', deId: 'charmeleon', deNome: 'Charmeleon', paraId: 'charizard', paraNome: 'Charizard', isShiny: false, resultado: Promise.resolve({ ok: true }) } as never)
  }
  if (h === 'equipe' || h === 'mochila') useUiStore.getState().openScreen(h)
  if (h === 'perfil') useUiStore.setState({ perfilOpen: true })
}
addEventListener('hashchange', acao)
setTimeout(acao, 400)
Object.assign(window, { ui: useUiStore, cel: celebracaoStore })

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>
    <div className="hud-root relative h-svh w-svw overflow-hidden bg-background text-foreground" data-toque={innerWidth < 900 ? '1' : undefined}
      style={{ background: 'url(assets/biome-selector/mata.jpg) center / cover' }}>
      <div className="pointer-events-none absolute inset-0"><div id="camada-hud" className="hud-safe"><HudLayer /></div></div>
      <ScreenOverlay /><ToastStack /><PerfilTreinador /><CamadaDeCelebracao /><CamadaDeCena />
    </div>
  </MemoryRouter></QueryClientProvider>)
