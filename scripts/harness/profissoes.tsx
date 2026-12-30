// Bancada do menu de Profissões. Rede bloqueada; a compra roda aqui mesmo, com as
// regras do cliente. ?compacto = celular; ?tema=escuro = sem a Jornada.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import '@/components/game/journey.css'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { arvoreDoTalento, precoDoProximoPonto } from '@/data/profissoes'
import { useGameStateStore } from '@/stores/gameStateStore'
import { ProfissoesMenu } from '@/features/profissoes/ProfissoesMenu'

const fetchLocal = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin === location.origin) return fetchLocal(input, init)
  const corpo = init?.body ? JSON.parse(String(init.body)) : {}
  const s = useGameStateStore.getState()
  let p = structuredClone(s.profissoes)
  if (url.pathname.endsWith('/aprender_talento')) {
    const preco = precoDoProximoPonto(p); const a = arvoreDoTalento(corpo.p_talento)!.id
    p.talentos[corpo.p_talento] = (p.talentos[corpo.p_talento] ?? 0) + 1
    p.pago[a] = (p.pago[a] ?? 0) + preco
    useGameStateStore.setState({ wallet: { ...s.wallet, gold: s.wallet.gold - preco } })
  } else if (url.pathname.endsWith('/configurar_profissao')) {
    p = { ...p, [corpo.p_chave]: corpo.p_valor }
  } else return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  await new Promise((r) => setTimeout(r, 250))
  return new Response(JSON.stringify({ ok: true, profissoes: p }), { headers: { 'content-type': 'application/json' } })
}

const time = (['charizard', 'dratini', 'eevee', 'gengar'] as const).map((id, i) => createPokeInstance(createRng(i + 1), id, [62, 14, 20, 48][i]))
useGameStateStore.setState((s) => ({
  ...s, team: time, activeIndex: 0, wallet: { ...s.wallet, gold: 250_000_000 },
  pokedexKills: { pidgey: { normal: 3, shiny: 0 }, eevee: { normal: 9, shiny: 0 } },
  profissoes: {
    ...s.profissoes, aprendizes: [time[1].uid], pago: { mentor: 120_000_000 }, concluidas: ['criador'],
    talentos: { m_licao: 8, m_caderno: 6, m_exemplo: 6, m_pratica: 1, m_licao2: 4, m_tutoria: 2, p_arremesso: 8, p_bola: 6, p_coleta: 6 },
  },
}))
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
cliente.setQueryData(['profissoes'], {
  provas: { mentor: [300, 23, 0], criador: [0, 0, 0], pesquisador: [31, 31, 0] }, hoje: { mentor: 40, criador: 0, pesquisador: 0 },
})

const q = new URLSearchParams(location.search)
const escuro = q.get('tema') === 'escuro'
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cliente}>
    <div className="hud-root" data-appearance={escuro ? undefined : 'journey'} style={{ fontSize: 16, position: 'static' }}>
      <div className="trainer-menu" style={{ padding: '1em', maxWidth: '54em', height: '100vh', overflowY: 'auto', background: 'var(--color-menu-paper)', color: 'var(--color-menu-ink)' }}>
        <ProfissoesMenu />
      </div>
    </div>
  </QueryClientProvider>,
)
