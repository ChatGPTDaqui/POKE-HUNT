// Onde o visitante esta na demo, e a copia que sobrevive a um F5.
//
// O jogo em si mora nas stores de sempre (gameState, world); aqui fica so o
// andamento do roteiro e as escolhas do laboratorio. A copia vai para uma chave
// FORA do prefixo `novo-poke-idle:`, que o reset global apaga na primeira
// abertura de um navegador novo (lib/resetGlobal.ts).
import { create } from 'zustand'
import type { GameStateData } from '@/stores/gameStateDefaults'
import { passoAoRetomar, type IdDoPasso } from './roteiro'

const CHAVE = 'poke-demo:v1'
/** Depois disto a pessoa ja esqueceu o que fez: comeca de novo. */
const VALIDADE_MS = 24 * 3600 * 1000

/** O recorte do jogo que a demo guarda. Tudo o que o roteiro usa, e nada alem. */
export type JogoGuardado = Pick<GameStateData, 'team' | 'bagPokes' | 'items' | 'wallet' | 'trainer' | 'pokedexKills'> & {
  autoCatch: boolean
}

interface CopiaDaDemo {
  em: number
  skin: string
  avatar: string
  inicial: string
  passo: IdDoPasso
  jogo: JogoGuardado
}

interface DemoState {
  fase: 'laboratorio' | 'jogo'
  skin: string
  avatar: string
  inicial: string | null
  passo: IdDoPasso
  /** Falas do passo ja lidas: `falando` enquanto a caixa esta aberta. */
  falando: boolean
  confirmado: boolean
  /** Jogo a restaurar quando a parte pesada montar (F5 no meio da demo). */
  aRestaurar: JogoGuardado | null
  escolherVisual: (skin: string, avatar: string) => void
  escolherInicial: (especie: string) => void
  irParaOJogo: () => void
  irPara: (passo: IdDoPasso, falando: boolean) => void
  calar: () => void
  confirmar: () => void
}

export const useDemoStore = create<DemoState>((set) => ({
  fase: 'laboratorio',
  skin: 'red',
  avatar: 'red',
  inicial: null,
  passo: 'andar',
  falando: true,
  confirmado: false,
  aRestaurar: null,
  escolherVisual: (skin, avatar) => set({ skin, avatar }),
  escolherInicial: (inicial) => set({ inicial }),
  irParaOJogo: () => set({ fase: 'jogo' }),
  irPara: (passo, falando) => set({ passo, falando, confirmado: false }),
  calar: () => set({ falando: false }),
  confirmar: () => set({ confirmado: true }),
}))

export function guardarCopia(jogo: JogoGuardado, agora = Date.now()): void {
  const { skin, avatar, inicial, passo, fase } = useDemoStore.getState()
  if (fase !== 'jogo' || !inicial || jogo.team.length === 0) return
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ em: agora, skin, avatar, inicial, passo, jogo } satisfies CopiaDaDemo))
  } catch { /* modo privado ou cota: a demo segue so na memoria */ }
}

export function apagarCopia(): void {
  try { localStorage.removeItem(CHAVE) } catch { /* idem */ }
}

/** Le a copia e poe a demo no ponto em que parou. Devolve se havia o que retomar. */
export function retomarCopia(agora = Date.now()): boolean {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as CopiaDaDemo | null
    if (!c || agora - c.em > VALIDADE_MS || !c.inicial || !c.jogo?.team?.length) return false
    useDemoStore.setState({
      fase: 'jogo', skin: c.skin, avatar: c.avatar, inicial: c.inicial,
      passo: passoAoRetomar(c.passo), falando: true, confirmado: false, aRestaurar: c.jogo,
    })
    return true
  } catch {
    apagarCopia()
    return false
  }
}

/** A demo do zero (saiu dela para outra tela e voltou). */
export function zerarDemo(): void {
  useDemoStore.setState(useDemoStore.getInitialState())
}
