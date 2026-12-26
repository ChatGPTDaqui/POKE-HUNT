// Bancada do Social: o Supabase é trocado por respostas fictícias (conversas,
// avisos, amigos, bloqueados e um fio com anúncio e presente), e a janela é a
// de verdade (ScreenOverlay). #escuro troca o tema; ?fio=1
// já abre a conversa com Misty_BR. Rede externa
// bloqueada; escritas só mostram o toast de sucesso.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { supabase } from '@/lib/supabase'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { ThemeProvider } from '@/components/game/ThemeProvider'
import { useVoltarFechaPainel } from '@/features/game/hooks/useVoltarFechaPainel'
import { ScreenOverlay } from '@/features/screens/ScreenOverlay'
import { PokeProfileModal } from '@/components/modals/PokeProfileModal'
import { ConfirmDialog } from '@/components/modals/ConfirmDialog'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

const EU = '00000000-0000-4000-8000-000000000001'
const agora = Date.now()
const ha = (h: number) => new Date(agora - h * 3600_000).toISOString()

// ---------- dados fictícios ----------
const U = { misty: 'u-misty', brock: 'u-brock', gary: 'u-gary', lorelai: 'u-lorelai', jessie: 'u-jessie', tracey: 'u-tracey' }
const AVATAR: Record<string, string | null> = { [U.misty]: 'agatha', [U.brock]: 'blaine', [U.gary]: 'blue', [U.lorelai]: 'steven', [U.jessie]: null, [U.tracey]: 'wallace' }

const CONVERSAS = [
  { userId: U.misty, nick: 'Misty_BR', ultimoTrecho: 'Fechado! Te mando o Lapras agora', ultimaEm: ha(0.2), ultimaMinha: false, naoLidas: 2, anexosPendentes: 1, online: true, bloqueado: false },
  { userId: U.gary, nick: 'GaryOak', ultimoTrecho: 'Bora um PvP mais tarde?', ultimaEm: ha(3), ultimaMinha: true, naoLidas: 0, anexosPendentes: 0, online: true, bloqueado: false },
  { userId: U.brock, nick: 'Brock88', ultimoTrecho: 'Valeu pelas Great Balls!', ultimaEm: ha(28), ultimaMinha: false, naoLidas: 0, anexosPendentes: 0, online: false, bloqueado: false },
  { userId: U.lorelai, nick: 'Lorelai', ultimoTrecho: 'Ainda tem o Gengar shiny à venda? Me interessei bastante nele', ultimaEm: ha(60), ultimaMinha: false, naoLidas: 1, anexosPendentes: 0, online: false, bloqueado: false },
]
const msg = (id: string, o: Record<string, unknown>) => ({
  id, de_id: null, de_nome: 'Poke Inspiration', para_id: EU, tipo: 'sistema', assunto: null, corpo: '',
  estado: 'lido', created_at: ha(1), anexo_itens: [], anexo_poke: null, anexo_coletado_em: null,
  contexto_anuncio: null, excluido_remetente_em: null, excluido_destinatario_em: null, ...o,
})
const AVISOS = [
  msg('av-1', { tipo: 'pedido_amizade', de_id: U.tracey, de_nome: 'Tracey', assunto: 'Pedido de amizade', corpo: 'Tracey quer ser seu amigo.', estado: 'pendente', created_at: ha(0.5) }),
  msg('av-2', { assunto: 'Um presente do Campeão Lance', corpo: 'Parabéns por vencer a Liga! Este POKE é seu.', estado: 'pendente', anexo_poke: { speciesId: 'dragonite', isShiny: false, level: 55 }, created_at: ha(2) }),
  msg('av-3', { assunto: 'Venda no Mercado', corpo: 'Seu Charizard Nv 52 foi vendido por 48.500 de ouro (taxa de 5% já descontada).', estado: 'pendente', created_at: ha(5) }),
  msg('av-4', { assunto: 'Recompensa semanal', corpo: 'Você ficou entre os 100 primeiros do Ranking.', anexo_itens: [{ itemId: 'ultra_ball', quantity: 10 }, { itemId: 'revive', quantity: 2 }], anexo_coletado_em: ha(20), created_at: ha(30) }),
  msg('av-5', { tipo: 'pedido_amizade', de_id: U.jessie, de_nome: 'JessieR', assunto: 'Pedido de amizade', corpo: 'JessieR quer ser seu amigo.', estado: 'recusado', created_at: ha(80) }),
]
const AMIGOS = {
  amigos: [
    { userId: U.misty, nome: 'Misty_BR', nivel: 42, online: true, naoLidas: 2, pokeAtivo: { speciesId: 'starmie', nivel: 48, shiny: false } },
    { userId: U.gary, nome: 'GaryOak', nivel: 57, online: true, naoLidas: 0, pokeAtivo: { speciesId: 'blastoise', nivel: 61, shiny: true } },
    { userId: U.brock, nome: 'Brock88', nivel: 38, online: false, naoLidas: 0, pokeAtivo: { speciesId: 'onix', nivel: 40, shiny: false } },
    { userId: U.lorelai, nome: 'Lorelai', nivel: 64, online: false, naoLidas: 1, pokeAtivo: null },
  ],
  bloqueados: [{ userId: U.jessie, nome: 'JessieR' }],
}
const FIO = [
  msg('f-1', { tipo: 'texto', de_id: EU, de_nome: '', para_id: U.misty, corpo: 'Oi! Vi seu Lapras no Mercado, faz por 22 mil?', created_at: ha(26), contexto_anuncio: { anuncioId: 'a-8', sellerId: U.misty, speciesId: 'lapras', level: 50, isShiny: false, rarity: 'incomum', ivPercent: 74, price: 24000, currency: 'gold', modo: 'preco_fixo', apenasOferta: false } }),
  msg('f-2', { tipo: 'texto', de_id: U.misty, de_nome: 'Misty_BR', corpo: 'Faço por 23, é IV 74%', created_at: ha(25.5) }),
  msg('f-3', { tipo: 'texto', de_id: EU, de_nome: '', para_id: U.misty, corpo: 'Fechado então 👍', created_at: ha(0.6) }),
  msg('f-4', { tipo: 'texto', de_id: U.misty, de_nome: 'Misty_BR', corpo: 'Mandei umas Great Balls de brinde pra você', created_at: ha(0.3), estado: 'pendente', anexo_itens: [{ itemId: 'great_ball', quantity: 15 }] }),
  msg('f-5', { tipo: 'texto', de_id: U.misty, de_nome: 'Misty_BR', corpo: 'Fechado! Te mando o Lapras agora', created_at: ha(0.2), estado: 'pendente' }),
]

// ---------- Supabase falso ----------
type Filtros = Record<string, unknown>
function responder(tabela: string, f: Filtros, ids: unknown[] | null) {
  if (tabela === 'treinadores_publico') return (ids ?? []).map((id) => ({ user_id: id, avatar: AVATAR[id as string] ?? null }))
  if (tabela === 'mail_messages') return f.tipo === 'texto' ? [...FIO].reverse() : AVISOS
  if (tabela === 'player_items') return []
  return []
}
class Consulta {
  private f: Filtros = {}
  private ids: unknown[] | null = null
  constructor(private tabela: string) {}
  select() { return this }
  eq(c: string, v: unknown) { this.f[c] = v; return this }
  in(_c: string, v: unknown[]) { this.ids = v; return this }
  neq() { return this } is() { return this } lt() { return this } or() { return this }
  order() { return this } limit() { return this }
  maybeSingle() { return this } single() { return this }
  then<T>(ok: (v: { data: unknown; error: null }) => T, erro?: (e: unknown) => T) {
    const data = responder(this.tabela, this.f, this.ids)
    return new Promise((r) => setTimeout(r, 120)).then(() => ok({ data, error: null }), erro)
  }
}
const RPC: Record<string, (a: Record<string, unknown>) => unknown> = {
  conversas: () => CONVERSAS,
  amigos_detalhados: () => AMIGOS,
  enviar_mensagem: () => ({ id: `n-${Date.now()}`, para_id: U.misty, para_nome: 'Misty_BR', contexto_anuncio: null }),
  marcar_conversa_lida: () => ({ marcadas: 0 }),
  pedir_amizade: () => ({ mensagem: 'Pedido enviado.' }),
}
const sb = supabase as unknown as Record<string, unknown> & { auth: Record<string, unknown> }
sb.from = (t: string) => new Consulta(t)
sb.rpc = (nome: string, args: Record<string, unknown> = {}) => ({
  then: <T,>(ok: (v: unknown) => T, erro?: (e: unknown) => T) => new Promise((r) => setTimeout(r, 150))
    .then(() => ok({ data: RPC[nome] ? RPC[nome](args) : { ok: true, mensagem: 'Feito.' }, error: null }), erro),
})
const canal = { on: () => canal, subscribe: () => canal }
sb.channel = () => canal
sb.removeChannel = async () => 'ok'
sb.auth.getSession = async () => ({ data: { session: { user: { id: EU } } }, error: null })

// ---------- jogo ----------
useGameStateStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
useGameStateStore.setState({
  items: { poke_ball: 120, great_ball: 40, ultra_ball: 6, potion: 12, revive: 3 },
  lockedItems: { revive: true },
})
const fixarUsuario = () => { if (useAuthStore.getState().user?.id !== EU) useAuthStore.setState({ user: { id: EU } as never, loading: false }) }
fixarUsuario()
useAuthStore.subscribe(fixarUsuario)

function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: innerWidth < 600 ? 64 : 0, navHeight: innerWidth < 900 ? 56 : 0 }) }
viewport()
window.addEventListener('resize', viewport)
useUiStore.setState({ currentScreen: 'social' })
if (new URLSearchParams(location.search).get('fio')) useUiStore.setState({ socialContatoInicial: { userId: U.misty, nick: 'Misty_BR' } })
if (location.hash === '#escuro') document.documentElement.dataset.uiTheme = 'dark'

function VoltarDoAparelho() { useVoltarFechaPainel(); return null }
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
createRoot(document.getElementById('root')!).render(
  <ThemeProvider><QueryClientProvider client={cliente}><VoltarDoAparelho />
    <div data-appearance="journey" className="hud-root journey-surface" data-toque={innerWidth < 900 ? '1' : undefined} style={{ position: 'fixed', inset: 0, fontSize: 16 }}>
      <div id="camada-hud" className="hud-safe" />
      <ScreenOverlay /><PokeProfileModal /><ConfirmDialog />
    </div>
  </QueryClientProvider></ThemeProvider>,
)
