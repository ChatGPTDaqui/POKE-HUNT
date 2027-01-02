// Fila de celebracao de marco (PH-192) — a declaracao, sem React.
//
// SEPARADO DO HOOK pelo mesmo motivo de `toastStoreVanilla.ts`: quem empurra
// aqui e `engine/simulation.ts`, que vai pro bundle da Edge Function. Importar
// um store criado com o `create` de `zustand/react` puxaria o React inteiro
// pra dentro de um servidor que nao renderiza nada.
//
// SUBSTITUI `levelUpSplashStore.ts`, que era codigo morto: `show()` nunca foi
// chamado em lugar nenhum desde a migracao pra React (9976ea9c). O splash
// vanilla original era disparado em dois pontos — level-up do TREINADOR
// (js/main.js:288) e EVOLUCAO (js/main.js:658) — e os dois se perderam no
// porte. Os dois voltam aqui, com o nivel do POKE e o shiny por cima.
import { createStore } from 'zustand/vanilla'
import type { StatBlock } from '@/data/pokes'

export type Celebracao =
  | {
      tipo: 'nivel'
      especieId: string
      nome: string
      /**
       * Nivel em que o POKE ESTAVA. Com `nivel`, delimita o intervalo — e e o
       * intervalo que decide se houve marco.
       *
       * Nao e enfeite: `grantExp` tem um `while` interno e um abate pode subir
       * varios niveis de uma vez, devolvendo `statGains` como diff do inicio ao
       * fim. O evento ja vem coalescido; o que faltava era ele dizer DE ONDE
       * veio. O call site tem esse numero em maos (`poke.level` antes da chamada).
       */
      nivelInicial: number
      nivel: number
      ganhos: StatBlock | null
      golpesNovos: string[]
      isShiny: boolean
    }
  | { tipo: 'treinador'; nome: string; nivelInicial: number; nivel: number }
  | {
      tipo: 'evolucao'
      deId: string
      paraId: string
      deNome: string
      paraNome: string
      isShiny: boolean
    }
  | { tipo: 'shiny'; especieId: string; nome: string }
  /**
   * Conquistas que o SERVIDOR fechou (resposta do flush ou `minhas_conquistas`).
   * Varias no mesmo evento viram UM cartao — a primeira janela depois do
   * lancamento pode fechar meia duzia de uma vez, e meia duzia de cartoes de
   * 2,6s seria mais tempo de cartao que de jogo.
   */
  | { tipo: 'conquista'; ids: string[] }
  /** Capitulo da Jornada do Novato que a coleta fechou (features/primeirosPassos). */
  /** `seguinte`: o proximo capitulo ainda aberto; sem ele, a jornada inteira terminou. */
  | { tipo: 'capitulo'; capitulo: number; seguinte?: number }
  /** Titulos e skins liberados fora das conquistas (selo, Especialidade, Profissao). Ids. */
  | { tipo: 'liberado'; titulos: string[]; skins: string[] }

/**
 * Uma celebracao na fila, com identidade propria.
 *
 * O `id` existe pra o React NAO REUSAR o no do DOM entre duas celebracoes
 * (PH-192). Sem ele, a segunda celebracao seguida cai no mesmo elemento, a
 * animacao CSS NAO reinicia, e ela aparece ja no fim do fade — medido: opacity
 * 0 aos 700ms de uma animacao de 2600ms.
 *
 * Mesmo defeito que o ticker do `ChatMobile` ja documenta ("sem `key` o React
 * reaproveita o node e a animacao de chegada nao reinicia — linha nova entrava
 * sem nenhum sinal de que era nova").
 *
 * Juntar com a que esta na tela troca o id de proposito: ver `celebracaoStore`.
 */
export interface CelebracaoNaFila {
  id: number
  celebracao: Celebracao
}

export interface CelebracaoState {
  fila: CelebracaoNaFila[]
  /** Empurra uma celebracao. A COALESCENCIA acontece aqui — ver `coalescer`. */
  celebrar: (c: Celebracao) => void
  /** Tira a da frente. Chamado pelo componente quando a animacao termina. */
  encerrarAtual: () => void
  /**
   * Manda a da frente pro fim da fila, sem perder: ver `esperaAJanelaFechar`. O
   * capitulo fecha com a janela Missoes ABERTA (e la que se coleta).
   */
  adiarAtual: () => void
  limpar: () => void
}

// --- coalescencia ------------------------------------------------------------
type CelebNivel = Extract<Celebracao, { tipo: 'nivel' }>
type CelebTreinador = Extract<Celebracao, { tipo: 'treinador' }>

/** Os ganhos SOMAM: sao deltas de atributo, entao somar e a operacao certa. */
function somarGanhos(a: StatBlock | null, b: StatBlock | null): StatBlock | null {
  if (!a) return b
  if (!b) return a
  const fora = {} as StatBlock
  for (const k of Object.keys(b) as (keyof StatBlock)[]) fora[k] = (a[k] ?? 0) + (b[k] ?? 0)
  return fora
}

/** Raros e importantes: esperam a janela fechar e nunca caem da fila. */
export function esperaAJanelaFechar(c: Celebracao): boolean {
  return c.tipo === 'conquista' || c.tipo === 'capitulo' || c.tipo === 'liberado'
}

/** Quem cai da fila cheia: o mais antigo em espera, e um shiny so se nao houver outro. */
function quemCai(fila: readonly CelebracaoNaFila[]): number {
  const comum = fila.findIndex((f, k) => k > 0 && !esperaAJanelaFechar(f.celebracao) && f.celebracao.tipo !== 'shiny')
  return comum >= 0 ? comum : fila.findIndex((f, k) => k > 0 && !esperaAJanelaFechar(f.celebracao))
}

/** Cabem no mesmo banner, esteja ele na tela ou esperando. */
function podeJuntar(a: Celebracao, b: Celebracao): boolean {
  return a.tipo === b.tipo && (a.tipo === 'treinador' || esperaAJanelaFechar(a))
}

/**
 * Niveis seguidos do MESMO POKE que ainda ESPERAM viram um banner com o
 * intervalo. O que ja esta na tela nao muda: cada um mostra os ganhos dele
 * (PH-398). Com 10s por banner e um abate a cada 6s, um banner por nivel nunca
 * alcancaria o nivel atual. `nivel === nivelInicial` separa dois POKEs iguais.
 */
function continuaONivel(a: Celebracao, b: Celebracao): boolean {
  return a.tipo === 'nivel' && b.tipo === 'nivel'
    && a.especieId === b.especieId && a.nome === b.nome && a.isShiny === b.isShiny && a.nivel === b.nivelInicial
}

/**
 * Quantos podem estar ESPERANDO, alem do que esta na tela. Passando disso cai o
 * mais ANTIGO em espera (o novo tem o nivel mais alto), nunca um dos que esperam
 * a janela fechar.
 */
export const TETO_DA_FILA = 3

function juntar(a: Celebracao, b: Celebracao): Celebracao {
  if (a.tipo === 'conquista' && b.tipo === 'conquista') {
    return { tipo: 'conquista', ids: [...new Set([...a.ids, ...b.ids])] }
  }
  if (a.tipo === 'liberado' && b.tipo === 'liberado') {
    return { tipo: 'liberado', titulos: [...new Set([...a.titulos, ...b.titulos])], skins: [...new Set([...a.skins, ...b.skins])] }
  }
  // O capitulo mais alto conta a historia dos outros: ele diz o que vem a seguir.
  if (a.tipo === 'capitulo' && b.tipo === 'capitulo') {
    // `b` e a mais nova: e ela que sabe o que ainda falta.
    return { ...b, capitulo: Math.max(a.capitulo, b.capitulo) }
  }
  if (a.tipo === 'nivel' && b.tipo === 'nivel') {
    const x = a as CelebNivel
    const y = b as CelebNivel
    return {
      ...y,
      nivelInicial: Math.min(x.nivelInicial, y.nivelInicial),
      nivel: Math.max(x.nivel, y.nivel),
      ganhos: somarGanhos(x.ganhos, y.ganhos),
      golpesNovos: [...new Set([...x.golpesNovos, ...y.golpesNovos])],
    }
  }
  const x = a as CelebTreinador
  const y = b as CelebTreinador
  return { ...y, nivelInicial: Math.min(x.nivelInicial, y.nivelInicial), nivel: Math.max(x.nivel, y.nivel) }
}

/**
 * Fila com UMA celebracao visivel por vez.
 *
 * Juntar com a que JA ESTA NA TELA da a ela um id novo: o banner entra de novo,
 * atualizado e com os 10s inteiros. Mantendo o id, uma conquista que chegasse no
 * segundo 9 apareceria por um segundo.
 */
let proximoId = 1

export const celebracaoStore = createStore<CelebracaoState>()((set) => ({
  fila: [],

  celebrar: (c) =>
    set(({ fila }) => {
      const i = fila.findIndex((f, k) => podeJuntar(f.celebracao, c) || (k > 0 && continuaONivel(f.celebracao, c)))
      if (i >= 0) {
        const junta = { id: i === 0 ? proximoId++ : fila[i].id, celebracao: juntar(fila[i].celebracao, c) }
        return { fila: fila.map((f, k) => (k === i ? junta : f)) }
      }
      const comNova = [...fila, { id: proximoId++, celebracao: c }]
      if (comNova.length > TETO_DA_FILA + 1) {
        const cai = quemCai(comNova)
        return { fila: comNova.filter((_, k) => k !== cai) }
      }
      return { fila: comNova }
    }),

  encerrarAtual: () => set((estado) => ({ fila: estado.fila.slice(1) })),

  adiarAtual: () => set((estado) => (estado.fila.length < 2 ? estado : { fila: [...estado.fila.slice(1), estado.fila[0]] })),

  limpar: () => set({ fila: [] }),
}))
