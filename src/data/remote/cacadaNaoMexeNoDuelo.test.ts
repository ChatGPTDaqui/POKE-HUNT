// Relato do dono: "nos duelos de ginasio o background troca no meio da luta". O
// duelo comecava com a sessao da cacada aberta, e o flush dela (30 s) escrevia a
// sala, o chefe e o POKE da equipe por cima da arena.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const flush = vi.fn()
const fecharSessao = vi.fn()
vi.mock('./servidor', async () => {
  const real = await vi.importActual<typeof import('./servidor')>('./servidor')
  return { ...real, servidorAtivo: () => true, servidor: { abrirSessao: vi.fn(), flush, fecharSessao, estado: vi.fn() } }
})
vi.mock('@/data/preload', () => ({
  preloadEspecies: vi.fn(() => Promise.resolve()), preloadHunt: vi.fn(), preloadArteDeCena: vi.fn(),
  aquecerHuntEmSegundoPlano: vi.fn(), pararAquecimento: vi.fn(),
}))

const { liquidar } = await import('./autoridade')
const { criarMundoArena } = await import('@/engine/arena')
const { entrarNaArena } = await import('@/features/arena/arena')
const { useWorldStore } = await import('@/stores/worldStore')
const { useGameStateStore } = await import('@/stores/gameStateStore')
const { backgroundParaSala } = await import('@/data/maps')
const { createPokeInstance } = await import('@/data/pokes')
const { createRng } = await import('@/core/rng')
const { emptyWorldState } = await import('@/engine/worldState')

const rng = createRng(3)
const daEquipe = createPokeInstance(rng, 'charmander', 12)
const duelo = {
  semente: 7, nomeDoRival: 'Lider', cenario: 'FIRE' as const,
  meuTime: [{ ...createPokeInstance(rng, 'blastoise', 60), uid: 'd-1' }],
  rivalTime: [{ ...createPokeInstance(rng, 'charizard', 60), uid: 'l-1' }],
}
const respostaDaCacada = {
  estado: { team: [daEquipe] }, estadoParcial: true, resumo: { kills: 3, gold: 1, xp: 1 }, segundosCreditados: 30,
  sala: { chave: 'forest', indice: 1, ciclos: 0, abates: 4 }, clima: 'rain', protetor: { resolvido: true, pendente: null },
}

describe('cacada nao mexe no duelo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useGameStateStore.getState().resetToDefaults()
    useWorldStore.getState().setWorld(emptyWorldState())
  })

  it('flush que chega no meio do duelo nao troca o fundo, a sala nem o POKE', async () => {
    useWorldStore.getState().setWorld(criarMundoArena(duelo))
    flush.mockResolvedValue(respostaDaCacada)
    await liquidar()
    const w = useWorldStore.getState()
    expect(flush).toHaveBeenCalledTimes(1)
    expect(w.sala).toBeNull()
    expect(backgroundParaSala(w.mapDef!, w.sala).image).toContain('/arenas/fire.jpg')
    expect(w.player!.poke.uid).toBe('d-1')
    expect(w.protetorResolvido).toBeFalsy()
  })

  it('entrar no duelo encerra a cacada que estava aberta', () => {
    fecharSessao.mockResolvedValue({ estado: null })
    useGameStateStore.setState({ currentMapId: 'route_46' })
    entrarNaArena({ ...duelo, veredito: null })
    expect(fecharSessao).toHaveBeenCalledTimes(1)
    expect(useGameStateStore.getState().currentMapId).toBeNull()
    expect(useWorldStore.getState().arena).not.toBeNull()
  })
})
