// Qual tutorial esta aberto agora, e quais o jogador ja viu.
//
// "Ja viu" mora no localStorage, NAO no gameStateStore — pelo mesmo motivo que
// `hudScale`: aquele estado e propriedade do servidor de autoridade (ele
// responde com o objeto inteiro e o cliente sobrescreve o local), entao uma
// marca gravada la seria apagada no primeiro flush. E tambem e a semantica
// certa: "ja vi a explicacao" e por aparelho/pessoa, nao por save.
import { create } from 'zustand'
import {
  TUTORIAL_BOAS_VINDAS, TUTORIAL_BOT, TUTORIAL_CAPTURA, TUTORIAL_ESTAGIOS,
  tutorialPorId, type Tutorial,
} from '@/data/tutoriais'

const CHAVE_VISTOS = 'novo-poke-idle:tutoriais-vistos'

function lerVistos(): Set<string> {
  try {
    const bruto = localStorage.getItem(CHAVE_VISTOS)
    if (!bruto) return new Set()
    const lista = JSON.parse(bruto)
    return Array.isArray(lista) ? new Set(lista.filter((x): x is string => typeof x === 'string')) : new Set()
  } catch {
    // Safari em navegacao privada lanca no acesso ao localStorage, e JSON
    // corrompido lanca no parse. Nenhum dos dois vale derrubar o jogo — no
    // pior caso o tutorial aparece de novo.
    return new Set()
  }
}

function gravarVistos(vistos: Set<string>): void {
  try {
    localStorage.setItem(CHAVE_VISTOS, JSON.stringify([...vistos]))
  } catch {
    // idem
  }
}

interface TutorialState {
  aberto: Tutorial | null
  passo: number
  vistos: Set<string>
  /** Disparo automatico: mostra so `curto`, com "Ver tudo" para as paginas. */
  compacto: boolean
  expandir: () => void

  abrir: (id: string) => void
  fechar: () => void
  proximo: () => void
  anterior: () => void
  /** Abre o tutorial so se ele ainda nao foi visto. Usado no primeiro boot. */
  abrirSeInedito: (id: string) => void
  marcarTodosComoNaoVistos: () => void
  /** O que a demo ja ensinou na pratica: sem isto, a segunda visita explicava de novo. */
  marcarOsDaDemoComoVistos: () => void
}

export const useTutorialStore = create<TutorialState>((set, get) => ({
  aberto: null,
  passo: 0,
  vistos: lerVistos(),
  compacto: false,
  expandir: () => set({ compacto: false, passo: 0 }),

  abrir: (id) => {
    const tutorial = tutorialPorId(id)
    if (!tutorial) return
    set({ aberto: tutorial, passo: 0, compacto: false })
  },

  // Fechar (por qualquer caminho: X, "Entendi", clique fora) conta como visto.
  // Marcar so no fim faria o tutorial reaparecer em todo boot pra quem fechou
  // no meio — mais irritante que util.
  fechar: () => {
    const { aberto, vistos } = get()
    if (aberto) {
      const novos = new Set(vistos).add(aberto.id)
      gravarVistos(novos)
      set({ vistos: novos })
    }
    set({ aberto: null, passo: 0 })
  },

  marcarOsDaDemoComoVistos: () => {
    const novos = new Set([...get().vistos, TUTORIAL_BOAS_VINDAS, TUTORIAL_BOT, TUTORIAL_CAPTURA])
    gravarVistos(novos)
    set({ vistos: novos })
  },

  proximo: () => {
    const { aberto, passo } = get()
    if (!aberto) return
    if (passo >= aberto.passos.length - 1) get().fechar()
    else set({ passo: passo + 1 })
  },

  anterior: () => set((s) => ({ passo: Math.max(0, s.passo - 1) })),

  // NAO SUBSTITUI UM TUTORIAL JA ABERTO, e este `return` e conserto de bug, nao
  // preferencia (PH-507).
  //
  // `abrir` troca `aberto` sem marcar nada como visto, e quem marca e `fechar`.
  // Entao dois disparos automaticos na mesma volta do boot — o que acontece com
  // quem chega com a mochila ja cheia e nunca viu nenhum dos dois — faziam o
  // segundo APAGAR o primeiro da tela sem registrar que ele passou. O primeiro
  // ficava inedito pra sempre e reaparecia em todo boot, com o mesmo par
  // brigando de novo.
  //
  // "O primeiro a chegar ganha" e a semantica certa aqui, e nao uma fila: e a
  // mesma escolha de `celebracaoStore` ("celebracao e do momento"). Uma fila
  // entregaria dois ou tres modais em sequencia no minuto 1, que e exatamente o
  // excesso que a reformulacao de 04/09 foi feita pra cortar. O tutorial
  // preterido continua inedito e dispara no proximo gesto ou no proximo boot.
  //
  // `abrir` (o caminho do menu "Repetir Tutoriais") NAO tem essa guarda: ali o
  // jogador pediu, e pedido explicito manda sobre disparo automatico.
  abrirSeInedito: (id) => {
    const { vistos, aberto } = get()
    if (aberto || vistos.has(id)) return
    get().abrir(id)
    if (get().aberto) set({ compacto: true })
  },

  marcarTodosComoNaoVistos: () => {
    gravarVistos(new Set())
    set({ vistos: new Set() })
  },
}))

export { TUTORIAL_BOAS_VINDAS, TUTORIAL_BOT, TUTORIAL_CAPTURA, TUTORIAL_ESTAGIOS }
