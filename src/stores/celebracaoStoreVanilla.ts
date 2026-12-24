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
 * O id NAO muda na coalescencia, e isso e proposital: juntar niveis atualiza o
 * cartao que ja esta na tela, e reiniciar a animacao ali faria o cartao piscar
 * a cada abate de uma sequencia.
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
   * Manda a da frente pro fim da fila, sem perder. So o capitulo usa: ele fecha
   * com a janela Missoes ABERTA (e la que se coleta), acontece cinco vezes na
   * conta inteira e nao pode sumir escondido como um cartao de nivel.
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

/**
 * LEVEL-UP DE POKE NAO COALESCE MAIS (PH-398).
 *
 * Pedido explicito do usuario: um splash POR NIVEL, com os ganhos daquele nivel.
 * A coalescencia era o oposto disso — ela juntava a rajada num cartao so, somando
 * os ganhos e esticando o intervalo (`nivelInicial`..`nivel`).
 *
 * O que ela protegia continua protegido, por outro mecanismo: era ela que
 * impedia a fila de virar uma parede de cartoes num jogo que faz 612 abates/hora.
 * Quem faz isso agora e `TETO_DA_FILA` — e o teto descarta o mais ANTIGO em
 * espera, nao o mais novo, porque o mais novo carrega o nivel mais alto.
 *
 * O TREINADOR CONTINUA COALESCENDO. O pedido era sobre "splash de lvlup" com
 * stats por nivel, e o cartao do treinador nao tem stats — ele so diz o nivel. E
 * ele sobe muito mais devagar (mesma EXP por abate, curva mais longa), entao a
 * rajada dele e rara e juntar nao esconde nada.
 */
function podeJuntar(a: Celebracao | undefined, b: Celebracao): boolean {
  if (!a) return false
  if (a.tipo === 'treinador' && b.tipo === 'treinador') return true
  if (a.tipo === 'conquista' && b.tipo === 'conquista') return true
  if (a.tipo === 'capitulo' && b.tipo === 'capitulo') return true
  // Evolucao, shiny e nivel de POKE NAO coalescem: cada um e um evento unico.
  return false
}

/**
 * Quantos cartoes podem estar ESPERANDO, alem do que esta na tela.
 *
 * A VALVULA QUE A COALESCENCIA ERA. Com um cartao por nivel a 4 segundos cada,
 * uma rajada de dez niveis (POKE muito acima do teto da hunt sobe vario nivel por
 * abate) daria 40 segundos de cartao — mais tempo de splash que de jogo, e
 * tapando o combate que o jogador tenta ler.
 *
 * Tres em espera = no maximo 16s de fila. Passando disso, o mais ANTIGO em espera
 * cai: o jogador ve o primeiro nivel da rajada (que ja esta na tela) e os tres
 * ultimos, e o ultimo e o que tem o nivel mais alto — a informacao que ele quer
 * conferir. Descartar o mais novo faria o cartao final mostrar um nivel que o
 * POKE ja passou.
 */
export const TETO_DA_FILA = 3

function juntar(a: Celebracao, b: Celebracao): Celebracao {
  if (a.tipo === 'conquista' && b.tipo === 'conquista') {
    return { tipo: 'conquista', ids: [...new Set([...a.ids, ...b.ids])] }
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
 * Fila com UMA celebracao visivel por vez e level-up COALESCIDO.
 *
 * Sem coalescencia, dois abates seguidos que dao nivel enfileiram dois cartoes
 * e travam a tela por 2x a duracao — e o segundo diz quase a mesma coisa que o
 * primeiro.
 *
 * A juncao entra na celebracao QUE JA ESTA NA TELA (indice 0), e nao so na fila
 * de tras: mesclar so o que espera deixaria o cartao dizendo "Nv 33" enquanto o
 * POKE ja esta em 35, e informacao desatualizada na tela e pior que cartao
 * repetido.
 */
let proximoId = 1

export const celebracaoStore = createStore<CelebracaoState>()((set) => ({
  fila: [],

  celebrar: (c) =>
    set((estado) => {
      const fila = estado.fila
      if (podeJuntar(fila[0]?.celebracao, c)) {
        // MANTEM o `id`: a coalescencia atualiza o cartao que ja esta na tela, e
        // trocar o id reiniciaria a animacao a cada abate de uma sequencia.
        const junta = { id: fila[0].id, celebracao: juntar(fila[0].celebracao, c) }
        return { fila: [junta, ...fila.slice(1)] }
      }
      // Nao juntou com a da frente: tenta com a ULTIMA da espera, pra dois
      // niveis que cheguem enquanto uma evolucao esta na tela nao virarem dois
      // cartoes atras dela.
      const ultima = fila.length > 1 ? fila[fila.length - 1] : undefined
      if (ultima && podeJuntar(ultima.celebracao, c)) {
        const junta = { id: ultima.id, celebracao: juntar(ultima.celebracao, c) }
        return { fila: [...fila.slice(0, -1), junta] }
      }
      const comNova = [...fila, { id: proximoId++, celebracao: c }]
      // PH-398: teto de fila. O indice 0 e o que esta NA TELA e nunca e
      // interrompido — quem cai e o mais antigo da ESPERA (indice 1). Ver
      // `TETO_DA_FILA`.
      if (comNova.length > TETO_DA_FILA + 1) {
        // O capitulo nunca e o descartado: ver `adiarAtual`.
        const cai = comNova.findIndex((c, i) => i > 0 && c.celebracao.tipo !== 'capitulo')
        return { fila: comNova.filter((_, i) => i !== cai) }
      }
      return { fila: comNova }
    }),

  encerrarAtual: () => set((estado) => ({ fila: estado.fila.slice(1) })),

  adiarAtual: () => set((estado) => (estado.fila.length < 2 ? estado : { fila: [...estado.fila.slice(1), estado.fila[0]] })),

  limpar: () => set({ fila: [] }),
}))
