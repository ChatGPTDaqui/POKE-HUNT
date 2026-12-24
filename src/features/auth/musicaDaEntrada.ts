// Música das telas de entrada: um tema chiptune ORIGINAL, composto para o jogo
// e tocado por síntese (Web Audio). Não há arquivo de áudio: nada para baixar,
// nenhuma licença de terceiro, e a tela continua leve.
//
// Navegadores só liberam som depois de um gesto do jogador (clique/toque), então
// a música começa no primeiro clique da página — nunca sozinha. A preferência
// (ligada/desligada) fica no navegador; desligada, nada é criado.
import { useSyncExternalStore } from 'react'

const CHAVE = 'poke.musicaDaEntrada'
const BPM = 100
const COLCHEIA = 60 / BPM / 2
const VOLUME = 0.09

// Uma nota por colcheia: [midi, duração em colcheias]; 0 = pausa. 16 compassos.
const MELODIA: readonly (readonly [number, number])[] = [
  [76, 2], [79, 2], [84, 3], [83, 1],
  [81, 2], [76, 2], [81, 2], [84, 2],
  [81, 3], [79, 1], [77, 2], [81, 2],
  [79, 4], [74, 2], [77, 1], [76, 1],
  [76, 2], [79, 2], [84, 2], [88, 2],
  [84, 3], [83, 1], [81, 2], [76, 2],
  [77, 2], [81, 2], [84, 2], [81, 2],
  [83, 4], [86, 2], [83, 2],
  [84, 4], [81, 2], [77, 2],
  [86, 4], [83, 2], [79, 2],
  [88, 3], [86, 1], [83, 2], [79, 2],
  [84, 4], [81, 4],
  [81, 2], [84, 2], [89, 2], [88, 2],
  [86, 3], [84, 1], [83, 2], [79, 2],
  [84, 6], [0, 2],
  [76, 2], [79, 2], [84, 2], [0, 2],
]

// Um acorde por compasso: fundamental do baixo e as notas do arpejo.
const ACORDES: readonly (readonly [number, readonly number[]])[] = (() => {
  const C = [48, [60, 64, 67]] as const
  const Am = [45, [57, 60, 64]] as const
  const F = [41, [57, 60, 65]] as const
  const G = [43, [59, 62, 67]] as const
  const Em = [40, [59, 64, 67]] as const
  return [C, Am, F, G, C, Am, F, G, F, G, Em, Am, F, G, C, C]
})()
const PASSOS_POR_COMPASSO = 8
const PASSOS = ACORDES.length * PASSOS_POR_COMPASSO

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

// Nota da melodia que COMEÇA em cada passo (índice → [midi, duração]).
const MELODIA_POR_PASSO = (() => {
  const m = new Map<number, readonly [number, number]>()
  let p = 0
  for (const n of MELODIA) { if (n[0]) m.set(p, n); p += n[1] }
  return m
})()

class Tocador {
  private ctx: AudioContext | null = null
  private mestre: GainNode | null = null
  private ruido: AudioBuffer | null = null
  private relogio: number | null = null
  private passo = 0
  private proximo = 0

  get tocando() { return this.relogio != null }

  iniciar() {
    if (this.tocando) return
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    this.ctx ??= new Ctx()
    const ctx = this.ctx
    void ctx.resume()
    this.mestre = ctx.createGain()
    this.mestre.gain.setValueAtTime(0, ctx.currentTime)
    this.mestre.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 2)
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = 3200
    this.mestre.connect(filtro).connect(ctx.destination)
    if (!this.ruido) {
      this.ruido = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate)
      const d = this.ruido.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    this.passo = 0
    this.proximo = ctx.currentTime + 0.1
    this.relogio = window.setInterval(() => this.agendar(), 25)
  }

  parar() {
    if (!this.ctx || !this.mestre || this.relogio == null) return
    window.clearInterval(this.relogio)
    this.relogio = null
    const mestre = this.mestre
    const t = this.ctx.currentTime
    mestre.gain.cancelScheduledValues(t)
    mestre.gain.setValueAtTime(mestre.gain.value, t)
    mestre.gain.linearRampToValueAtTime(0, t + 0.6)
    window.setTimeout(() => mestre.disconnect(), 800)
    this.mestre = null
  }

  /** Aba escondida: suspende o contexto (sem tocar para ninguém). */
  pausar(escondida: boolean) {
    if (!this.ctx) return
    void (escondida ? this.ctx.suspend() : this.ctx.resume())
  }

  private agendar() {
    const ctx = this.ctx!
    while (this.proximo < ctx.currentTime + 0.12) {
      this.tocarPasso(this.passo, this.proximo)
      this.passo = (this.passo + 1) % PASSOS
      this.proximo += COLCHEIA
    }
  }

  private tocarPasso(p: number, t: number) {
    const [baixo, arpejo] = ACORDES[Math.floor(p / PASSOS_POR_COMPASSO)]
    const noCompasso = p % PASSOS_POR_COMPASSO
    const nota = MELODIA_POR_PASSO.get(p)
    if (nota) this.voz('square', hz(nota[0]), t, nota[1] * COLCHEIA * 0.92, 0.32)
    if (noCompasso % 2 === 0) this.voz('triangle', hz(noCompasso % 4 === 0 ? baixo : baixo + 12), t, COLCHEIA * 1.8, 0.7)
    this.voz('square', hz(arpejo[noCompasso % 3]), t, COLCHEIA * 0.5, 0.09)
    if (noCompasso % 2 === 1) this.chiado(t)
  }

  private voz(tipo: OscillatorType, freq: number, t: number, dur: number, vol: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = tipo
    o.frequency.value = freq
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.01)
    g.gain.setTargetAtTime(vol * 0.6, t + 0.03, 0.08)
    g.gain.setTargetAtTime(0, t + dur, 0.04)
    o.connect(g).connect(this.mestre!)
    o.start(t)
    o.stop(t + dur + 0.25)
  }

  private chiado(t: number) {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = this.ruido
    const f = ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 7000
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.12, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
    s.connect(f).connect(g).connect(this.mestre!)
    s.start(t)
  }
}

const tocador = new Tocador()

function lerPreferencia(): boolean {
  try { return localStorage.getItem(CHAVE) !== 'off' } catch { return true }
}

let ligada = lerPreferencia()
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

/** A preferencia agora, fora do React (efeitos sonoros da demo). */
export function musicaLigada(): boolean {
  return ligada
}

export function useMusicaLigada(): boolean {
  return useSyncExternalStore(
    (f) => { ouvintes.add(f); return () => ouvintes.delete(f) },
    () => ligada,
    () => ligada,
  )
}

/** Chamado por um clique: dentro do gesto, o navegador libera o som. */
export function alternarMusica() {
  ligada = !ligada
  try { localStorage.setItem(CHAVE, ligada ? 'on' : 'off') } catch { /* só nesta aba */ }
  if (ligada) tocador.iniciar()
  else tocador.parar()
  avisar()
}

let paradaAgendada: number | null = null
let montagens = 0

function primeiroGesto(e: PointerEvent) {
  // O próprio botão de música decide no clique dele (senão ligaria aqui e
  // desligaria logo em seguida).
  if ((e.target as Element | null)?.closest?.('[data-musica]')) return
  if (ligada && montagens > 0) tocador.iniciar()
}
function aoMudarVisibilidade() {
  tocador.pausar(document.hidden)
}

/**
 * Liga a música enquanto alguma tela de entrada estiver montada. Trocar de
 * Login para Registro desmonta uma e monta a outra: a parada espera um pouco,
 * para a música não recomeçar a cada troca.
 */
export function montarMusicaDaEntrada(): () => void {
  montagens++
  if (paradaAgendada != null) { window.clearTimeout(paradaAgendada); paradaAgendada = null }
  if (montagens === 1) {
    window.addEventListener('pointerdown', primeiroGesto)
    document.addEventListener('visibilitychange', aoMudarVisibilidade)
  }
  return () => {
    montagens--
    if (montagens > 0) return
    paradaAgendada = window.setTimeout(() => {
      paradaAgendada = null
      if (montagens > 0) return
      window.removeEventListener('pointerdown', primeiroGesto)
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
      tocador.parar()
    }, 400)
  }
}
