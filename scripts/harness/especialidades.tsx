// Bancada do menu de Especialidades (maestria elemental): níveis variados,
// tema escuro e Jornada. #fogo abre o detalhe de FIRE já selecionado.
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/index.css'
import { useGameStateStore } from '@/stores/gameStateStore'
import { especialidadeNiveisDefault } from '@/data/especialidades'
import { EspecialidadesMenu } from '@/features/especialidades/EspecialidadesMenu'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}

const niveis = especialidadeNiveisDefault()
Object.assign(niveis, {
  FIRE: { dano: 7, defesa: 5 }, WATER: { dano: 3, defesa: 1 }, GRASS: { dano: 1, defesa: 0 },
  DRAGON: { dano: 10, defesa: 10 }, ELECTRIC: { dano: 4, defesa: 3 }, GHOST: { dano: 9, defesa: 8 },
})
useGameStateStore.setState((s) => ({
  ...s,
  especialidades: niveis,
  wallet: { ...s.wallet, gold: 250000 },
  items: { ...s.items, stone_fire: 40, stone_water: 3 },
}))

const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
cliente.setQueryData(['missoes-especialidade'], [
  { tipo: 'FIRE', trilha: 'dano', nivel: 8, requisitos: [{ valor: 2400, alvo: 2400 }, { valor: 410, alvo: 650 }, { valor: 1, alvo: 3 }] },
  { tipo: 'FIRE', trilha: 'defesa', nivel: 6, requisitos: [{ valor: 120, alvo: 200 }, { valor: 2, alvo: 3 }, { valor: 6, alvo: 6 }] },
])

const coluna = (aparencia?: string) => (
  <div data-appearance={aparencia} style={{ flex: '1 1 30em', maxWidth: '52em' }}>
    <div className="trainer-menu" style={{ padding: '1em' }}>
      <EspecialidadesMenu />
    </div>
  </div>
)

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={cliente}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1em', padding: '1em', fontSize: 16 }}>
      {coluna('journey')}
      {coluna()}
    </div>
  </QueryClientProvider>,
)
