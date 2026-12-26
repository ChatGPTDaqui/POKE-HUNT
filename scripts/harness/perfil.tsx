// Bancada do Perfil do Treinador: save, carteira e respostas do servidor fictícias
// (perfil, capturas, insígnias, conquistas) já no cache do React Query.
// #escuro troca o tema. Rede externa bloqueada.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import { FAIXAS_DE_GINASIO, TIPOS_DE_GINASIO, idDoGinasio } from '@/data/ginasios'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { useAvatarStore } from '@/stores/avatarStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { PerfilTreinador } from '@/features/perfil/PerfilTreinador'
import { totalExpForLevel } from '@/data/pokes'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

const EU = '00000000-0000-4000-8000-000000000001'
useGameStateStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
const nomes = ['charizard', 'gengar', 'dragonite', 'pikachu', 'lapras', 'scizor']
const pokes = nomes.map((id, i) => createPokeInstance(createRng(90 + i), id, 30 + i * 9, { uid: `p-${i}`, ...(i === 1 ? { isShiny: true } : {}) }))
const kills: Record<string, { normal: number; shiny: number }> = {}
for (const [i, id] of ['pidgey', 'rattata', 'caterpie', 'weedle', 'zubat', 'geodude', 'pikachu', 'eevee', 'gastly', 'abra', 'machop', 'oddish'].entries()) kills[id] = { normal: 40 + i * 31, shiny: i % 5 === 0 ? 1 : 0 }
const st = useGameStateStore.getState()
useGameStateStore.setState({
  trainer: { ...st.trainer, name: 'AshDaVila', level: 47, exp: Math.round(totalExpForLevel(47, 'MEDIUM_SLOW') * 0.4 + totalExpForLevel(48, 'MEDIUM_SLOW') * 0.6) },
  team: pokes.slice(0, 3), bagPokes: pokes.slice(3), activeIndex: 0,
  wallet: { gold: 1284530, diamonds: 1420 },
  pokedexKills: kills,
  especialidades: { ...st.especialidades, FIRE: { dano: 7, defesa: 4 }, GHOST: { dano: 3, defesa: 2 }, DRAGON: { dano: 2, defesa: 0 } },
})
// O authStore inicializa sozinho (sem rede, termina sem usuário): reafirma o
// usuário fictício sempre que ele sumir.
const fixarUsuario = () => { if (useAuthStore.getState().user?.id !== EU) useAuthStore.setState({ user: { id: EU } as never, loading: false }) }
fixarUsuario()
useAuthStore.subscribe(fixarUsuario)
useAvatarStore.setState({ porUsuario: { [EU]: new URLSearchParams(location.search).get('avatar') ?? 'red' } })
// ?todas libera todas as conquistas (e as skins que vem delas).
const ids = CATALOGO_DE_CONQUISTAS.slice(0, new URLSearchParams(location.search).has('todas') ? undefined : 14).map((c) => c.id)
useConquistasStore.setState({ titulo: new URLSearchParams(location.search).has('semtitulo') ? null : 'esp:FIRE:7', vitrine: ids.slice(0, 3), carregado: true, desbloqueadas: Object.fromEntries(ids.map((i) => [i, '2026-11-01'])) })

function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: innerWidth < 600 ? 64 : 0, navHeight: innerWidth < 900 ? 56 : 0 }) }
viewport()
window.addEventListener('resize', viewport)
useUiStore.setState({ perfilOpen: true })
if (location.hash === '#escuro') document.documentElement.dataset.uiTheme = 'dark'

const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
cliente.setQueryData(['perfil'], { rank: 128, totalJogadores: 2417, segundosJogados: 412_380, contaCriadaEm: '2026-08-14T12:00:00Z', noHallDaFama: '2026-11-20T18:30:00Z' })
cliente.setQueryData(['capturas-recentes'], pokes.map((p, i) => ({ ...p, capturedAt: new Date(Date.now() - i * 86400000).toISOString() })))
cliente.setQueryData(['insignias', EU], new Set(FAIXAS_DE_GINASIO.slice(0, 2).flatMap((f, j) => TIPOS_DE_GINASIO.slice(0, j ? 5 : 14).map((t) => idDoGinasio(t, f.nivel)))))
cliente.setQueryData(['conquistas-publicas', EU], { titulo: 'esp:FIRE:7', vitrine: ids.slice(0, 3), ids })

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cliente}>
    <div data-appearance="journey" className="journey-surface" style={{ minHeight: '100vh', fontSize: 16 }}>
      <PerfilTreinador />
    </div>
  </QueryClientProvider>,
)
