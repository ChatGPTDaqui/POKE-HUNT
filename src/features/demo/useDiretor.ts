// O diretor: le o jogo algumas vezes por segundo, decide se o passo terminou e
// mexe no que o roteiro precisa (proteger o POKE, chamar o rival, tocar o som).
//
// Le por `getState()` num intervalo, e nao por seletores: o mundo muda a 60 Hz e
// re-renderizar a arvore da demo nesse ritmo custaria mais que o jogo.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ITEMS } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { CENA_HOSPITAL } from '@/data/hospital'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useUiStore } from '@/stores/uiStore'
import { useRendererStore } from '@/stores/rendererStore'
import {
  ALVO_ENFERMEIRA, ALVO_PROFESSOR, NIVEL_MAXIMO_DA_DEMO, NIVEL_MAXIMO_DO_TREINADOR, ROTEIRO, alvosDoPasso, foraDoLugar, proximoPasso, tarefaNaJanela,
  type IdDoPasso, type Retrato,
} from './roteiro'
import { guardarCopia, useDemoStore } from './demoStore'
import {
  RIVAL, apressarRival, chamarRival, copiaDoJogo, depoisDaCura, entregarKit, esvaziarBolsos, facilitarCaptura,
  garantirOuroDaCompra, protegerPoke,
} from './jogoLocal'
import { medirNoDom, type Caixa } from './medir'
import { marcarPasso } from './funil'
import { tocar } from './somDaDemo'

/** Onde o Prof. Carvalho espera no saguao, em fracao da arte (chao livre). */
const LUGAR_DO_PROFESSOR = { x: 0.64, y: 0.735 }
/** Perto o bastante para conversar, em px da arte. */
const PERTO = 150
const LEITURA_MS = 150

export function medirAlvo(alvo: string): Caixa | null {
  if (!alvo.startsWith('@')) return medirNoDom(alvo)
  const renderer = useRendererStore.getState().renderer
  if (!renderer || useWorldStore.getState().mapDef) return null
  if (alvo === ALVO_ENFERMEIRA) return renderer.hospitalNaPagina(CENA_HOSPITAL.alvo)
  if (alvo === ALVO_PROFESSOR) {
    const { x, y } = LUGAR_DO_PROFESSOR
    const altura = CENA_HOSPITAL.alturaTreinador / CENA_HOSPITAL.altura
    return renderer.hospitalNaPagina({ x1: x - altura * 0.45, x2: x + altura * 0.45, y1: y - altura, y2: y + 0.012 })
  }
  return null
}

export interface Cena {
  alvos: string[]
  /** O jogador saiu da hunt no meio de um passo que e la. */
  fora: boolean
  /** A tarefa se faz na janela aberta (mapa, Loja, Auto). */
  naJanela: boolean
  bolas: number
  /** O POKE em campo esta caido (o jogo livre tambem passa por isso). */
  caido: boolean
  emHunt: boolean
}

export function useDiretor(nomeDoProfessor: string): {
  cena: Cena
  /** Especie da primeira captura, enquanto a festa dela esta na tela. */
  festa: string | null
  fecharFesta: () => void
} {
  const [cena, setCena] = useState<Cena>({ alvos: [], fora: false, naJanela: false, bolas: 0, caido: false, emHunt: false })
  const [festa, setFesta] = useState<string | null>(null)
  const festaAberta = useRef(false)
  const compradas = useRef({ poke_ball: 0, potion: 0 })

  // Compras e subidas de nivel saem da propria mudanca do save: contar pelo
  // estoque nao serve, porque o Bot gasta bola enquanto a Loja esta aberta.
  useEffect(() => useGameStateStore.subscribe((s, antes) => {
    if (useUiStore.getState().currentScreen === 'loja') {
      for (const item of ['poke_ball', 'potion'] as const) {
        const veio = (s.items[item] ?? 0) - (antes.items[item] ?? 0)
        if (veio > 0) { compradas.current[item] += veio; tocar('moeda') }
      }
    }
    const nivel = (e: typeof s) => (e.team[0]?.level ?? 0) + e.trainer.level
    if (antes.team.length > 0 && nivel(s) > nivel(antes)) tocar('nivel')
    const pokes = (e: typeof s) => e.team.length + e.bagPokes.length
    if (antes.team.length > 0 && pokes(s) > pokes(antes)) {
      tocar('captura')
      if (pokes(antes) === 1) {
        festaAberta.current = true
        setFesta((s.bagPokes[0] ?? s.team[1]).speciesId)
      }
    }
  }), [])

  useEffect(() => {
    let explorou = false
    let passoAtual: IdDoPasso | null = null
    let tarefaDesde = 0
    let ultimaCopia = 0
    let ultimaCena = ''

    const aoComecarTarefa = (passo: IdDoPasso) => {
      tarefaDesde = performance.now()
      explorou = false
      if (passo === 'rival') { chamarRival(); tocar('alerta') }
    }
    const aoTerminar = (passo: IdDoPasso) => {
      marcarPasso(passo)
      if (passo === 'kit') { entregarKit(); tocar('moeda') } else if (passo === 'enfermeira') { depoisDaCura(); tocar('cura') } else if (passo === 'rival') tocar('desmaio')
      else tocar('passo')
      if (passo === 'cacar') esvaziarBolsos()
      // A janela que o passo mandou abrir some sozinha: a proxima fala e no campo.
      if (passo === 'ligar-bot') useUiStore.getState().setAutoOpen(false)
      if (passo === 'comprar') useUiStore.getState().closeScreen()
    }

    const id = window.setInterval(() => {
      const demo = useDemoStore.getState()
      const jogo = useGameStateStore.getState()
      const mundo = useWorldStore.getState()
      const ui = useUiStore.getState()
      const renderer = useRendererStore.getState().renderer
      const agora = performance.now()

      if (renderer) {
        renderer.visitanteEm = LUGAR_DO_PROFESSOR
        renderer.visitante.skin = 'carvalho'
        renderer.visitante.nome = nomeDoProfessor
        if (renderer.explorandoAHunt) explorou = true
      }

      // So conta o tempo de tarefa com a caixa fechada.
      if (demo.falando) passoAtual = null
      else if (passoAtual !== demo.passo) { passoAtual = demo.passo; aoComecarTarefa(demo.passo) }

      const pokes = jogo.team.length + jogo.bagPokes.length
      const retrato: Retrato = {
        emHunt: mundo.mapDef != null,
        tela: ui.currentScreen,
        autoAberto: ui.autoOpen,
        abates: Object.values(jogo.pokedexKills).reduce((n, k) => n + (k?.normal ?? 0) + (k?.shiny ?? 0), 0),
        pokes,
        pokeBolas: jogo.items.poke_ball ?? 0,
        pocoes: jogo.items.potion ?? 0,
        compradas: compradas.current,
        autoCatch: jogo.autoToggles.autoCatch,
        caido: mundo.player?.fainted ?? false,
        pertoDoProfessor: (renderer?.distanciaDoVisitante ?? Infinity) < PERTO,
        explorou,
        confirmado: demo.confirmado,
        segundos: passoAtual ? (agora - tarefaDesde) / 1000 : 0,
      }

      facilitarCaptura(pokes)
      if (demo.passo === 'rival' && !demo.falando) {
        // Voltou de um F5, ou saiu e entrou de novo: o rival nao esta mais la.
        if (retrato.emHunt && !retrato.caido && !mundo.enemies.some((e) => e.poke.speciesId === RIVAL.especie)) chamarRival()
        if (!retrato.emHunt) tarefaDesde = agora
        else apressarRival(retrato.segundos)
      } else if (demo.passo !== 'livre' && demo.passo !== 'voltar') protegerPoke()
      if (demo.passo === 'comprar') garantirOuroDaCompra(compradas.current, (item) => (ITEMS[item] as { buyPrice?: number }).buyPrice ?? 60)

      if (!demo.falando && !festaAberta.current && ROTEIRO[demo.passo].feito(retrato)) {
        aoTerminar(demo.passo)
        demo.irPara(proximoPasso(demo.passo), true)
        guardarCopia(copiaDoJogo())
        ultimaCopia = agora
      } else if (agora - ultimaCopia > 4000) {
        ultimaCopia = agora
        guardarCopia(copiaDoJogo())
      }

      const nova: Cena = {
        alvos: demo.falando || festaAberta.current ? [] : alvosDoPasso(demo.passo, retrato),
        fora: foraDoLugar(demo.passo, retrato),
        naJanela: tarefaNaJanela(demo.passo, retrato),
        bolas: retrato.pokeBolas,
        caido: retrato.caido,
        emHunt: retrato.emHunt,
      }
      const chave = JSON.stringify(nova)
      if (chave !== ultimaCena) { ultimaCena = chave; setCena(nova) }
    }, LEITURA_MS)

    const aoSair = () => guardarCopia(copiaDoJogo())
    window.addEventListener('pagehide', aoSair)
    return () => { window.clearInterval(id); window.removeEventListener('pagehide', aoSair) }
  }, [nomeDoProfessor])

  const fecharFesta = useCallback(() => { festaAberta.current = false; setFesta(null) }, [])
  return { cena, festa, fecharFesta }
}

/** O jogo livre depois da demo chegou no teto do que o servidor guarda? */
export function bateuNoTeto(): boolean {
  const s = useGameStateStore.getState()
  return (s.team[0]?.level ?? 0) >= NIVEL_MAXIMO_DA_DEMO || s.trainer.level >= NIVEL_MAXIMO_DO_TREINADOR
}

/** Nomes que as falas citam. */
export function nomesDaCena(inicial: string | null): { poke: string; capturado: string; rival: string } {
  const s = useGameStateStore.getState()
  const nome = (id: string | undefined) => (id ? SPECIES[id]?.name ?? id : '')
  return { poke: nome(s.team[0]?.speciesId ?? inicial ?? undefined), capturado: nome(s.bagPokes[0]?.speciesId ?? s.team[1]?.speciesId), rival: nome(RIVAL.especie) }
}
