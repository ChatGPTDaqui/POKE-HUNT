// Bancada do Mercado: o Supabase é trocado por respostas fictícias (livro de
// ofertas, vitrine de POKE, anúncios, lances, histórico e preço médio), e a
// janela é a de verdade (ScreenOverlay). #escuro troca o tema; ?aba=vender|
// ativos|historico abre direto na aba. Rede externa bloqueada; escritas só
// mostram o toast de sucesso.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { supabase } from '@/lib/supabase'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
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
const daqui = (h: number) => new Date(agora + h * 3600_000).toISOString()

// ---------- dados fictícios ----------
const LIVRO: Record<string, { vendas: [number, number][]; compras: [number, number][] }> = {
  poke_ball: { vendas: [[18, 420], [19, 1200], [21, 300], [25, 80]], compras: [[16, 900], [15, 2500], [12, 400]] },
  great_ball: { vendas: [[95, 60], [99, 140], [110, 25]], compras: [[88, 50], [80, 200]] },
  ultra_ball: { vendas: [[420, 12], [450, 30]], compras: [[380, 8]] },
  super_potion: { vendas: [[140, 75], [150, 20]], compras: [] },
  revive: { vendas: [], compras: [[1800, 4], [1500, 10]] },
  stone_fire: { vendas: [[24000, 2], [26500, 1]], compras: [[21000, 1]] },
  life_orb: { vendas: [[180000, 1]], compras: [] },
  leftovers: { vendas: [[95000, 2]], compras: [] },
  tm_26: { vendas: [[52000, 1]], compras: [] },
}
const resumoItens = Object.entries(LIVRO).map(([item_id, l]) => ({
  item_id,
  melhor_venda: l.vendas[0]?.[0] ?? null,
  melhor_compra: l.compras[0]?.[0] ?? null,
  em_venda: l.vendas.reduce((s, [, q]) => s + q, 0),
  em_compra: l.compras.reduce((s, [, q]) => s + q, 0),
}))

const NOMES = ['Misty_BR', 'Brock88', 'GaryOak', 'Lorelai', 'JessieR', 'Tracey', 'KarenDark', 'Lance_DR']
const anuncio = (i: number, o: Partial<Record<string, unknown>>) => ({
  id: `a-${i}`, seller_id: `u-${i % NOMES.length}`, vendedor: NOMES[i % NOMES.length], poke_uid: `pu-${i}`,
  price: 5000, apenas_oferta: false, currency: 'gold', species_id: 'charizard', level: 40, rarity: 'comum',
  is_shiny: false, iv_percent: 72, created_at: ha(i * 3), modo: 'preco_fixo', expira_em: null, lance_minimo: null,
  incremento_minimo: null, ofertas: 0, melhor_oferta: null, reservado_para: null, ...o,
})
const ANUNCIOS = [
  anuncio(1, { price: 48500, level: 52, iv_percent: 71 }),
  anuncio(2, { price: 51000, level: 49, iv_percent: 66, rarity: 'incomum' }),
  anuncio(3, { price: null, apenas_oferta: true, level: 61, iv_percent: 75, ofertas: 2, melhor_oferta: 47000 }),
  anuncio(4, { price: null, apenas_oferta: true, modo: 'leilao', expira_em: daqui(5.2), lance_minimo: 30000, incremento_minimo: 500, level: 58, iv_percent: 78, ofertas: 3, melhor_oferta: 41500 }),
  anuncio(5, { price: 62000, level: 70, iv_percent: 79, rarity: 'raro', reservado_para: EU }),
  anuncio(6, { price: 55000, level: 44, iv_percent: 61, seller_id: EU, vendedor: 'AshDaVila' }),
]
const GRUPOS = [
  ['charizard', false, 'f60', 'gold', 6, 48500, 70], ['gengar', true, 'f80', 'diamond', 2, 380, 66],
  ['dragonite', false, 'f95', 'gold', 1, 920000, 88], ['pikachu', false, 'f0', 'gold', 31, 1200, 40],
  ['lapras', false, 'f60', 'gold', 4, 22000, 51], ['scizor', false, 'f80', 'diamond', 3, 150, 57],
  ['eevee', true, 'f0', 'gold', 2, 210000, 22], ['gyarados', false, 'f60', 'gold', 9, 18500, 47],
  ['snorlax', false, 'f80', 'gold', 1, null, 63], ['alakazam', false, 'f60', 'gold', 5, 36000, 55],
].map(([species_id, is_shiny, iv_faixa, currency, anuncios, a_partir_de, maior_nivel], i) => ({ raridades: [['comum', 'incomum', 'raro', 'ultra', 'legendary', 'mythic'][i % 6]], species_id, is_shiny, iv_faixa, currency, anuncios, a_partir_de, maior_nivel, total: 10 }))

const MEUS = {
  ordens: [
    { id: 'o-1', user_id: EU, item_id: 'poke_ball', side: 'venda', unit_price: 19, quantity: 500, remaining: 320, gold_retido: 0, created_at: ha(5) },
    { id: 'o-2', user_id: EU, item_id: 'revive', side: 'compra', unit_price: 1500, quantity: 10, remaining: 10, gold_retido: 15000, created_at: ha(9) },
  ],
  anuncios: [
    { ...ANUNCIOS[5] },
    anuncio(7, { seller_id: EU, vendedor: 'AshDaVila', species_id: 'gengar', is_shiny: true, price: null, apenas_oferta: true, ofertas: 1, melhor_oferta: 400, currency: 'diamond', level: 39, iv_percent: 83 }),
    anuncio(8, { seller_id: EU, vendedor: 'AshDaVila', species_id: 'lapras', price: 24000, level: 50, reservado_para: 'u-2', reservado_nome: 'GaryOak' }),
  ],
  ofertasRecebidas: [
    { id: 'of-1', listing_id: 'a-7', buyer_id: 'u-3', valor: 400, currency: 'diamond', status: 'pendente', created_at: ha(1), comprador: 'Lorelai', species_id: 'gengar', level: 39, is_shiny: true },
  ],
  minhasOfertas: [
    { id: 'mo-1', listing_id: 'a-4', buyer_id: EU, valor: 41500, currency: 'gold', status: 'pendente', created_at: ha(2), market_listings: { modo: 'leilao', expira_em: daqui(5.2) } },
    { id: 'mo-2', listing_id: 'a-3', buyer_id: EU, valor: 45000, currency: 'gold', status: 'pendente', created_at: ha(4), market_listings: { modo: 'preco_fixo', expira_em: null } },
  ],
}
const negocio = (i: number, o: Record<string, unknown>) => ({
  id: `n-${i}`, kind: 'item', item_id: 'poke_ball', species_id: null, quantity: 100, unit_price: 19, currency: 'gold',
  created_at: ha(i * 7), taxa: 0, buyer_id: EU, seller_id: `u-${i % NOMES.length}`, ...o,
})
const HISTORICO = [
  negocio(1, { kind: 'poke', item_id: null, species_id: 'charizard', quantity: 1, unit_price: 47000, buyer_id: 'u-1', seller_id: EU, taxa: 2350 }),
  negocio(2, { quantity: 250, unit_price: 18 }),
  negocio(3, { item_id: 'stone_fire', quantity: 1, unit_price: 23500, buyer_id: 'u-4', seller_id: EU, taxa: 1175 }),
  negocio(4, { kind: 'poke', item_id: null, species_id: 'gengar', quantity: 1, unit_price: 360, currency: 'diamond' }),
  negocio(5, { item_id: 'great_ball', quantity: 40, unit_price: 96 }),
  negocio(8, { item_id: 'super_potion', quantity: 20, unit_price: 145, buyer_id: 'u-6', seller_id: EU, taxa: 145 }),
]
const serie = (base: number) => Array.from({ length: 30 }, (_, d) => {
  const m = Math.round(base * (0.85 + 0.3 * Math.abs(Math.sin(d / 4))))
  return { dia: new Date(agora - (29 - d) * 86400_000).toISOString().slice(0, 10), mediana: m, minimo: Math.round(m * 0.9), maximo: Math.round(m * 1.12), volume: 20 + (d * 37) % 90, negocios: 3 + (d * 7) % 11 }
})
function precoPorChave(chave: string) {
  const [tipo, id] = chave.split(':')
  if (tipo === 'item') {
    const l = LIVRO[id]
    const base = l?.vendas[0]?.[0] ?? l?.compras[0]?.[0] ?? 100
    return [{ chave, currency: 'gold', mediana_7d: Math.round(base * 1.04), vendas_7d: 42, a_partir_de: l?.vendas[0]?.[0] ?? null, anuncios: l?.vendas.length ?? 0 }]
  }
  const g = GRUPOS.find((x) => x.species_id === id)
  if (!g) return []
  return [{ chave, currency: g.currency, mediana_7d: g.a_partir_de == null ? null : Math.round(Number(g.a_partir_de) * 1.08), vendas_7d: 6, a_partir_de: g.a_partir_de, anuncios: g.anuncios }]
}

// ---------- Supabase falso ----------
type Filtros = Record<string, unknown>
function responder(tabela: string, f: Filtros, unico: boolean): unknown {
  switch (tabela) {
    case 'mercado_resumo_itens': return resumoItens
    case 'market_orders': {
      if (f.user_id) return MEUS.ordens
      const l = LIVRO[String(f.item_id)]
      const lado = f.side === 'venda' ? l?.vendas : l?.compras
      return (lado ?? []).map(([unit_price, remaining]) => ({ unit_price, remaining }))
    }
    case 'market_trades':
      return f.item_id ? HISTORICO.filter((n) => n.item_id === f.item_id).concat(negocio(20, { item_id: f.item_id, buyer_id: 'u-1', seller_id: 'u-2' })) : HISTORICO
    case 'treinadores_publico': return NOMES.map((trainer_name, i) => ({ user_id: `u-${i}`, trainer_name }))
    case 'mercado_anuncios_ativos':
      if (f.seller_id) return MEUS.anuncios
      return ANUNCIOS.filter((a) => a.species_id === f.species_id || f.species_id === 'charizard').map((a) => ({ ...a, species_id: f.species_id, is_shiny: f.is_shiny, currency: GRUPOS.find((g) => g.species_id === f.species_id)?.currency ?? 'gold' }))
    case 'mercado_ofertas_recebidas': return MEUS.ofertasRecebidas
    case 'market_offers': return MEUS.minhasOfertas
    case 'mercado_historico_itens': return serie(LIVRO[String(f.item_id)]?.vendas[0]?.[0] ?? 100)
    case 'mercado_historico_grupos':
    case 'mercado_historico_pokes': return serie(Number(GRUPOS.find((g) => g.species_id === f.species_id)?.a_partir_de ?? 1000))
    case 'mercado_resumo_historico_itens':
    case 'mercado_resumo_historico_pokes': {
      const base = tabela.endsWith('itens') ? LIVRO[String(f.item_id)]?.vendas[0]?.[0] ?? 100 : Number(GRUPOS.find((g) => g.species_id === f.species_id)?.a_partir_de ?? 1000)
      const r = { mediana_24h: base, mediana_7d: Math.round(base * 1.03), volume_24h: 140, volume_30d: 3100, negocios_30d: 212 }
      return unico ? r : [r]
    }
    default: return []
  }
}
class Consulta {
  private f: Filtros = {}
  private unico = false
  constructor(private tabela: string) {}
  select() { return this }
  eq(c: string, v: unknown) { this.f[c] = v; return this }
  in() { return this } gte() { return this } lte() { return this } ilike() { return this } or() { return this }
  order() { return this } limit() { return this } range() { return this }
  maybeSingle() { this.unico = true; return this }
  single() { this.unico = true; return this }
  then<T>(ok: (v: { data: unknown; error: null; count: number }) => T, erro?: (e: unknown) => T) {
    const data = responder(this.tabela, this.f, this.unico)
    return new Promise((r) => setTimeout(r, 120)).then(() => ok({ data, error: null, count: Array.isArray(data) ? data.length : 1 }), erro)
  }
}
const RPC: Record<string, (a: Record<string, unknown>) => unknown> = {
  vitrine_de_pokes: () => GRUPOS,
  taxa_do_mercado: () => ({ percentual: 5, moedasIsentas: ['diamond'] }),
  preco_de_referencia: (a) => (a.p_chaves as string[]).flatMap(precoPorChave),
}
const sb = supabase as unknown as Record<string, unknown> & { auth: Record<string, unknown> }
sb.from = (t: string) => new Consulta(t)
sb.rpc = (nome: string, args: Record<string, unknown> = {}) => ({
  then: <T,>(ok: (v: unknown) => T, erro?: (e: unknown) => T) => new Promise((r) => setTimeout(r, 150))
    .then(() => ok({ data: RPC[nome] ? RPC[nome](args) : { ok: true }, error: null }), erro),
})
sb.auth.getSession = async () => ({ data: { session: { user: { id: EU } } }, error: null })

// ---------- jogo ----------
useGameStateStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
const nomes = ['charizard', 'gengar', 'lapras', 'pikachu', 'eevee', 'scizor', 'gyarados', 'alakazam']
const pokes = nomes.map((id, i) => createPokeInstance(createRng(310 + i), id, 22 + i * 7, { uid: `m-${i}`, ...(i === 1 ? { isShiny: true } : {}) }))
useGameStateStore.setState({
  team: pokes.slice(0, 2), bagPokes: pokes.slice(2), activeIndex: 0,
  wallet: { gold: 1284530, diamonds: 1420 },
  items: { poke_ball: 12345, great_ball: 82, ultra_ball: 14, potion: 25, super_potion: 16, hyper_potion: 8, revive: 5, antidote: 3, stone_fire: 4, stone_water: 1, tm_26: 1 },
  lockedItems: { revive: true },
})
useMochilaStore.setState({ carregada: true })
const fixarUsuario = () => { if (useAuthStore.getState().user?.id !== EU) useAuthStore.setState({ user: { id: EU } as never, loading: false }) }
fixarUsuario()
useAuthStore.subscribe(fixarUsuario)

function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: innerWidth < 600 ? 64 : 0, navHeight: innerWidth < 900 ? 56 : 0 }) }
viewport()
window.addEventListener('resize', viewport)
useUiStore.setState({ currentScreen: 'mercado' })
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
