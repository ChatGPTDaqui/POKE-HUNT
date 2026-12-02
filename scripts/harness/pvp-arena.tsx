// Bancada do cartão do treinador no PvP: três divisões, tema escuro e Jornada.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { useAvatarStore } from '@/stores/avatarStore'
import { useTitulosPublicosStore } from '@/stores/titulosPublicosStore'
import { CartaoDoTreinadorPvp } from '@/features/pvp/CartaoDoTreinadorPvp'
import { MoldurasPvp } from '@/features/pvp/MoldurasPvp'
import { TopDaLigaPvp } from '@/features/pvp/TopDaLigaPvp'
import { TelaDeConfronto } from '@/features/pvp/TelaDeConfronto'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

const casos = [
  { id: 'a', avatar: 'ash', titulo: 'Domador de Dragões', rank: { divisao: 'ouro_2', pdl: 64, vitorias: 48, derrotas: 31 }, molduras: ['prata', 'ouro'], equipada: null },
  { id: 'b', avatar: 'misty', titulo: null, rank: { divisao: 'bronze_1', pdl: 12, vitorias: 2, derrotas: 5 }, molduras: ['prata', 'ouro', 'platina', 'diamante'], equipada: 'diamante' },
  { id: 'c', avatar: 'cynthia', titulo: 'Campeã', rank: { divisao: 'mestre', pdl: 340, vitorias: 410, derrotas: 120 }, molduras: ['prata', 'ouro', 'platina', 'diamante', 'mestre'], equipada: null },
]
useAvatarStore.setState({ porUsuario: Object.fromEntries(casos.map((c) => [c.id, c.avatar])), pedir: () => {} })
useTitulosPublicosStore.setState({ porUsuario: Object.fromEntries(casos.map((c) => [c.id, c.titulo])), pedir: () => {} })

const cartao = (userId: string, nome: string, avatar: string, divisao: string | null, pdl: number, moldura: string | null = null, bot = false) =>
  ({ userId, nome, avatar, titulo: null, bot, divisao, pdl, moldura })
const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
cliente.setQueryData(['pvp-top-da-liga', 'a', ''], {
  divisao: 'ouro_2', posicao: 12, total: 40,
  top: [cartao('l', 'Lance_BR', 'lance', 'ouro_3', 97, 'mestre'), cartao('c', 'Clair', 'clair', 'ouro_3', 81, 'diamante'), cartao('e', 'Erika_flor', 'erika', 'ouro_3', 70), cartao('m', 'Misty_99', 'misty', 'ouro_2', 88, 'prata')]
    .map((c, i) => ({ ...c, posicao: i + 1 })),
})
cliente.setQueryData(['pvp-cartao', 'a'], cartao('a', 'Treinador', 'ash', 'ouro_2', 64))
const confronto = location.hash === '#confronto'
  ? { eu: { ...cartao('a', 'Treinador', 'ash', 'ouro_2', 64), titulo: 'Domador de Dragões' }, rival: cartao('y', 'Cynthia_br', 'cynthia', 'platina_1', 20, 'mestre') }
  : null

const coluna = (aparencia?: string) => (
  <div data-appearance={aparencia} style={{ flex: '1 1 22em', maxWidth: '26em' }}>
    <div className="trainer-menu" data-tone="arena" style={{ display: 'flex', flexDirection: 'column', gap: '.75em', padding: '1em' }}>
      {casos.map((c) => {
        const temporada = { temporada: '2026-12', terminaEm: '2027-01-01T03:00:00Z', pico: c.rank.divisao, molduras: c.molduras, equipada: c.equipada }
        return (
          <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: '.5em' }}>
            <CartaoDoTreinadorPvp userId={c.id} temporada={temporada}
              rank={{ mmr: 1000, partidas: 0, partidasHoje: 2, resetEm: '', ...c.rank }} />
            {c.id === 'a' && <TopDaLigaPvp meuId='a' />}
            {c.id === 'a' && <MoldurasPvp temporada={temporada} divisaoAtual={c.rank.divisao} equipar={async () => {}} />}
          </div>
        )
      })}
    </div>
  </div>
)

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cliente}>
    <TelaDeConfronto confronto={confronto} />
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1em', padding: '1em', fontSize: 16 }}>
      {coluna()}
      {coluna('journey')}
    </div>
  </QueryClientProvider>,
)
