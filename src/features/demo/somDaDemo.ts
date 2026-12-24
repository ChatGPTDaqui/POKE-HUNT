// Efeitos sonoros da demo, sintetizados (Web Audio), no mesmo espirito da
// musica das telas de entrada: nenhum arquivo para baixar, nenhuma licenca.
//
// Respeitam o MESMO botao da musica (`poke.musicaDaEntrada`): um mudo so. O
// contexto nasce no primeiro gesto, que e quando o navegador libera som.
import { musicaLigada } from '@/features/auth/musicaDaEntrada'

type Nota = readonly [hz: number, inicio: number, duracao: number]
interface Efeito { onda: OscillatorType; volume: number; notas: readonly Nota[] }

const EFEITOS = {
  letra: { onda: 'square', volume: 0.018, notas: [[880, 0, 0.018]] },
  avancar: { onda: 'square', volume: 0.05, notas: [[988, 0, 0.04], [1319, 0.04, 0.05]] },
  escolher: { onda: 'square', volume: 0.05, notas: [[659, 0, 0.05], [988, 0.06, 0.09]] },
  passo: { onda: 'square', volume: 0.06, notas: [[784, 0, 0.07], [988, 0.08, 0.07], [1175, 0.16, 0.14]] },
  moeda: { onda: 'square', volume: 0.05, notas: [[988, 0, 0.06], [1319, 0.07, 0.2]] },
  captura: {
    onda: 'square', volume: 0.075,
    notas: [[523, 0, 0.1], [523, 0.12, 0.05], [523, 0.18, 0.05], [698, 0.25, 0.14], [880, 0.4, 0.14], [1047, 0.56, 0.4]],
  },
  nivel: {
    onda: 'square', volume: 0.06,
    notas: [[659, 0, 0.08], [784, 0.09, 0.08], [1047, 0.18, 0.08], [1319, 0.27, 0.26]],
  },
  alerta: {
    onda: 'sawtooth', volume: 0.06,
    notas: [[220, 0, 0.12], [185, 0.14, 0.12], [220, 0.28, 0.12], [165, 0.42, 0.35]],
  },
  desmaio: { onda: 'triangle', volume: 0.12, notas: [[440, 0, 0.14], [370, 0.15, 0.14], [311, 0.3, 0.14], [220, 0.45, 0.45]] },
  cura: {
    onda: 'triangle', volume: 0.12,
    notas: [[494, 0, 0.2], [494, 0.22, 0.2], [494, 0.44, 0.1], [415, 0.55, 0.12], [659, 0.7, 0.5]],
  },
} as const satisfies Record<string, Efeito>
export type NomeDoSom = keyof typeof EFEITOS

let ctx: AudioContext | null = null

export function tocar(nome: NomeDoSom): void {
  if (!musicaLigada()) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const { onda, volume, notas } = EFEITOS[nome] as Efeito
    const agora = ctx.currentTime
    for (const [hz, inicio, duracao] of notas) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = onda
      o.frequency.value = hz
      g.gain.setValueAtTime(volume, agora + inicio)
      g.gain.exponentialRampToValueAtTime(0.0001, agora + inicio + duracao)
      o.connect(g).connect(ctx.destination)
      o.start(agora + inicio)
      o.stop(agora + inicio + duracao + 0.02)
    }
  } catch { /* sem Web Audio: a demo segue muda */ }
}
