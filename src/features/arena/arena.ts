// Arena no cliente (PH-540): monta o mesmo mundo que o servidor resolveu
// (mesma semente, mesmos snapshots) e deixa o loop normal rodar — HUD,
// renderer e combate sao os de qualquer hunt. O veredito do servidor e o que
// vale; o que a tela mostra e a mesma luta reproduzida pelo motor.
import { create } from 'zustand'
import { criarMundoArena, type ResultadoDaArena } from '@/engine/arena'
import { controller } from '@/engine/controller'
import { fecharSessaoDeHunt } from '@/data/remote/autoridade'
import type { PokeInstance } from '@/data/pokes'
import type { ElementType } from '@/data/generated/types'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'

export type VereditoDaArena = Exclude<ResultadoDaArena, 'lutando'>

export interface VitoriaDeDestronar {
  tipo: ElementType
  faixa: number
  /** Tempo de luta oficial, em ticks de 1/60 s. */
  ticks: number
  naFrente: boolean
  /** A marca que valia antes desta luta, e de quem era. */
  melhorAntes: number | null
  melhorAntesDe: string | null
  mandatoAte: string
}

interface EstadoDaArenaNoCliente {
  /** Veredito oficial (servidor). `null` = duelo local sem stakes. */
  veredito: VereditoDaArena | null
  nomeDoRival: string
  /** PH-548: quem e o rival, pra foto no placar; `null` = sem conta (duelo local/treino). */
  rivalId: string | null
  /** Ginasio destronado: o que a tela de vitoria mostra. */
  destronar: VitoriaDeDestronar | null
  aoSair: (() => void) | null
}

export const useArenaStore = create<EstadoDaArenaNoCliente>(() => ({ veredito: null, nomeDoRival: '', rivalId: null, destronar: null, aoSair: null }))

export interface EntradaNaArena {
  semente: number
  meuTime: PokeInstance[]
  rivalTime: PokeInstance[]
  nomeDoRival: string
  rivalId?: string | null
  veredito: VereditoDaArena | null
  destronar?: VitoriaDeDestronar | null
  aoSair?: () => void
  /** PH-552: eu apresento primeiro? Padrao `false` (a casa e o rival). */
  casaEhOJogador?: boolean
  /** Tipo da arena (ginasio). Ausente = sorteada pela semente. */
  cenario?: ElementType | null
}

/**
 * Entra no duelo. No meio de uma cacada espera a mesma contagem do Hospital:
 * o duelo termina no Hospital, entao entrar na hora era uma fuga sem custo.
 */
export function entrarNaArena(entrada: EntradaNaArena): void {
  const mapa = useWorldStore.getState().mapDef
  if (!mapa || mapa.encarada) { abrirArena(entrada); return }
  useUiStore.getState().closeScreen()
  useUiStore.getState().iniciarViagemPara({
    chamada: 'Indo para',
    titulo: 'Duelo',
    subtitulo: `Contra ${entrada.nomeDoRival}`,
    arte: null,
    corDeFundo: '#5b3a8c',
    aoChegar: () => abrirArena(entrada),
    // O servidor ja resolveu o duelo valendo: desistir so deixa de assistir.
    aoDesistir: () => entrada.aoSair?.(),
    segueSemCacada: true,
  })
}

function abrirArena({ semente, meuTime, rivalTime, nomeDoRival, rivalId, veredito, aoSair, casaEhOJogador, cenario, destronar }: EntradaNaArena): void {
  const world = criarMundoArena({ semente, meuTime, rivalTime, nomeDoRival, casaEhOJogador, cenario })
  useArenaStore.setState({ veredito, nomeDoRival, rivalId: rivalId ?? null, destronar: destronar ?? null, aoSair: aoSair ?? null })
  const cacando = useGameStateStore.getState().currentMapId != null
  useWorldStore.getState().setWorld(world)
  // A cacada acaba AQUI, e nao so ao sair do duelo: aberta, ela seguia pedindo
  // flush de 30 em 30 s e a resposta escrevia a sala dela por cima da arena.
  if (cacando) {
    void fecharSessaoDeHunt()
    useGameStateStore.getState().setCurrentMapId(null)
  }
  useUiStore.getState().closeScreen()
}

export function sairDaArena(): void {
  const { aoSair } = useArenaStore.getState()
  useArenaStore.setState({ veredito: null, nomeDoRival: '', rivalId: null, destronar: null, aoSair: null })
  controller.returnToHospital({ x: 0, y: 0 })
  aoSair?.()
}

/**
 * O que mostrar ao final: o veredito do servidor quando existe. Se a
 * reproducao local discordar, e bug de determinismo — fica no console, e a
 * tela mostra o oficial.
 */
export function vereditoParaTela(local: ResultadoDaArena, oficial: VereditoDaArena | null): VereditoDaArena | null {
  if (local === 'lutando') return null
  if (oficial && oficial !== local) {
    console.warn(`[arena] reproducao local (${local}) divergiu do veredito do servidor (${oficial}); vale o servidor.`)
    return oficial
  }
  return oficial ?? local
}
