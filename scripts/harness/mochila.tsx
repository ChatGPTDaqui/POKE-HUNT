// Bancada da Mochila: carteira, mochila e equipe fictícias. #escuro troca o tema.
// Rede externa bloqueada; compra e venda caem no caminho local.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { useUiStore } from '@/stores/uiStore'
import { BagMenu } from '@/features/bag/BagMenu'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

useGameStateStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
const nomes = ['charizard', 'blastoise', 'venusaur', 'pikachu', 'gengar', 'eevee', 'dragonite', 'snorlax', 'lapras', 'gardevoir', 'scizor', 'alakazam', 'magikarp', 'rattata', 'pidgey', 'abra']
const pokes = nomes.map((id, i) => createPokeInstance(createRng(554 + i), id, 5 + i * 6, { uid: `moc-${i}`, ...(i === 4 ? { isShiny: true } : {}) }))
pokes[6].locked = true
useGameStateStore.setState({
  team: pokes.slice(0, 3), bagPokes: pokes.slice(3), activeIndex: 0,
  wallet: { gold: 98540, diamonds: 420 },
  items: { poke_ball: 12345, great_ball: 82, ultra_ball: 14, potion: 25, super_potion: 16, hyper_potion: 8, revive: 5, antidote: 3, full_heal: 2, stone_fire: 4, stone_water: 12, stone_dragon: 1, tm_01: 1, tm_02: 2 },
  lockedItems: { revive: true },
})
useMochilaStore.setState({ carregada: true })
function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: 0 }) }
viewport()
window.addEventListener('resize', viewport)

if (location.hash === '#escuro') document.documentElement.dataset.uiTheme = 'dark'
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
const coluna = () => (
  <div style={{ flex: '1 1 26em', maxWidth: '52em' }}>
    <div className="trainer-menu" style={{ padding: '1em' }}>
      <BagMenu />
    </div>
  </div>
)
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cliente}>
    <div data-appearance="journey" className="journey-surface" style={{ display: 'flex', flexWrap: 'wrap', gap: '1em', padding: '1em', fontSize: 16, minHeight: '100vh' }}>
      {coluna()}
    </div>
  </QueryClientProvider>,
)
