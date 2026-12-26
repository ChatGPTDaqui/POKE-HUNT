// Bancada do Ranking: o Supabase é trocado por respostas fictícias
// (treinadores, POKEs por critério, Hall da Fama e conquistas), e a janela é a
// de verdade (ScreenOverlay). #escuro troca o tema. O jogador da bancada
// ("AshDaVila") aparece em 5º para mostrar o destaque de "você".
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { pokeToRow } from '@/data/remote/playerMapper'
import { supabase } from '@/lib/supabase'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { ThemeProvider } from '@/components/game/ThemeProvider'
import { useVoltarFechaPainel } from '@/features/game/hooks/useVoltarFechaPainel'
import { ScreenOverlay } from '@/features/screens/ScreenOverlay'
import { PokeProfileModal } from '@/components/modals/PokeProfileModal'
import { PerfilPublico } from '@/features/perfil/PerfilPublico'
import { ConfirmDialog } from '@/components/modals/ConfirmDialog'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

const EU = '00000000-0000-4000-8000-000000000001'
const NOMES = ['Lance_DR', 'GaryOak', 'Misty_BR', 'Lorelai', 'AshDaVila', 'Brock88', 'KarenDark', 'Tracey', 'JessieR', 'Bruno', 'Erika', 'Sabrina', 'Koga', 'Blaine', 'Giovanni']
const AVATARES = ['lance', 'blue', 'agatha', 'steven', 'ash', 'blaine', null, 'wallace', null, 'maxie', 'red', null, 'giovanni', 'blaine', 'giovanni']
const id = (i: number) => (NOMES[i] === 'AshDaVila' ? EU : `u-${i}`)
const TREINADORES = NOMES.map((n, i) => ({
  user_id: id(i), trainer_name: n, trainer_level: 92 - i * 4 - (i > 6 ? 3 : 0), trainer_exp: 9_840_000 - i * 610_000, avatar: AVATARES[i],
  titulo: [null, 'lenda_consagrada', 'esp:WATER:7', null, 'esp:FIRE:3'][i % 5],
}))
const POR_ID = new Map(TREINADORES.map((t) => [t.user_id, t]))

const ESPECIES = ['dragonite', 'charizard', 'gyarados', 'gengar', 'alakazam', 'snorlax', 'lapras', 'scizor', 'arcanine', 'starmie', 'machamp', 'tyranitar']
const POKES = ESPECIES.map((sp, i) => {
  const p = createPokeInstance(createRng(900 + i), sp, 100 - i * 5, { uid: `rp-${i}`, ...(i === 3 || i === 8 ? { isShiny: true } : {}), ...([0, 1, 5].includes(i) ? { rarity: 'mythic' as const } : {}) })
  const dono = TREINADORES[i % TREINADORES.length]
  return { ...pokeToRow(dono.user_id, p, 'team', 0), treinador: dono.trainer_name, original_trainer: i === 2 ? 'Misty_BR' : null }
})
const HALL = [0, 1, 3, 2, 6, 4, 9].map((i, n) => ({ user_id: id(i), conquistado_em: new Date(Date.UTC(2026, 6 + Math.floor(n / 2), 3 + n * 4)).toISOString() }))
const CONQUISTAS = TREINADORES.slice(0, 12).map((t, i) => ({
  user_id: t.user_id, trainer_name: t.trainer_name, titulo: i % 3 === 0 ? 'lenda_consagrada' : i % 3 === 1 ? 'dragonite_invicto' : null,
  pontos: 4820 - i * 330, feitas: 96 - i * 7, lendas: Math.max(0, 4 - i), platinado: i === 0,
}))

// ---------- Supabase falso ----------
class Consulta {
  private f: Record<string, unknown> = {}
  private ids: unknown[] | null = null
  private ordem: string | null = null
  constructor(private tabela: string) {}
  select() { return this }
  eq(c: string, v: unknown) { this.f[c] = v; return this }
  in(_c: string, v: unknown[]) { this.ids = v; return this }
  order(c: string) { this.ordem ??= c; return this }
  limit() { return this } neq() { return this } is() { return this }
  maybeSingle() { return this } single() { return this }
  then<T>(ok: (v: { data: unknown; error: null }) => T, erro?: (e: unknown) => T) {
    let data: unknown = []
    if (this.tabela === 'treinadores_publico') {
      data = this.ids ? this.ids.map((u) => POR_ID.get(u as string)).filter(Boolean) : TREINADORES
    } else if (this.tabela === 'ranking_pokemon') {
      const c = this.ordem as keyof (typeof POKES)[number]
      data = [...POKES].sort((a, b) => Number(b[c]) - Number(a[c]))
    } else if (this.tabela === 'hall_da_fama') data = HALL
    return new Promise((r) => setTimeout(r, 120)).then(() => ok({ data, error: null }), erro)
  }
}
const sb = supabase as unknown as Record<string, unknown> & { auth: Record<string, unknown> }
sb.from = (t: string) => new Consulta(t)
sb.rpc = (nome: string) => ({
  then: <T,>(ok: (v: unknown) => T, erro?: (e: unknown) => T) => new Promise((r) => setTimeout(r, 150))
    .then(() => ok({ data: nome === 'ranking_conquistas' ? CONQUISTAS : nome === 'perfil_publico' ? { existe: true, userId: 'u-3', nome: 'Lorelai', nivel: 80, exp: 8010000, rank: 4, totalJogadores: 2417, segundosJogados: 412000, contaCriadaEm: '2026-08-20T00:00:00Z', noHallDaFama: true, capturas: 214, anunciosAtivos: 3 } : { ok: true, mensagem: 'Feito.' }, error: null }), erro),
})
sb.auth.getSession = async () => ({ data: { session: { user: { id: EU } } }, error: null })

// ---------- jogo ----------
useGameStateStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
useGameStateStore.setState({ team: [createPokeInstance(createRng(7), 'pikachu', 40, { uid: 'eu-1' })], activeIndex: 0, trainerName: 'AshDaVila' } as never)
const fixarUsuario = () => { if (useAuthStore.getState().user?.id !== EU) useAuthStore.setState({ user: { id: EU } as never, loading: false }) }
fixarUsuario()
useAuthStore.subscribe(fixarUsuario)

function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: innerWidth < 600 ? 64 : 0, navHeight: innerWidth < 900 ? 56 : 0 }) }
viewport()
window.addEventListener('resize', viewport)
useUiStore.setState({ currentScreen: 'ranking' })
if (location.hash === '#escuro') document.documentElement.dataset.uiTheme = 'dark'

function VoltarDoAparelho() { useVoltarFechaPainel(); return null }
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
createRoot(document.getElementById('root')!).render(
  <ThemeProvider><QueryClientProvider client={cliente}><VoltarDoAparelho />
    <div data-appearance="journey" className="hud-root journey-surface" data-toque={innerWidth < 900 ? '1' : undefined} style={{ position: 'fixed', inset: 0, fontSize: 16 }}>
      <div id="camada-hud" className="hud-safe" />
      <ScreenOverlay /><PokeProfileModal /><PerfilPublico /><ConfirmDialog />
    </div>
  </QueryClientProvider></ThemeProvider>,
)
