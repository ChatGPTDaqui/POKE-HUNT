// Aprendizes do Mentor (29/12/2026): os POKEs que assistem andam em fila atras do
// treinador. So desenho, como o proprio treinador: nao lutam, nao colidem e nao
// entram no `WorldState`.
import { resolveBattleAnim } from '@/data/battleSprites'
import type { PokeInstance } from '@/data/pokes'
import { createPlayerEntity } from '@/engine/entity'
import type { PlayerEntity } from '@/engine/types'
import { DO_CENTRO_AO_CHAO, TreinadorEmCampo } from './treinadorEmCampo'
import { drawEntity } from './sprites'

/** Encurta a distancia de conforto do seguidor (3 quadrados) para um passo do treinador. */
const RAIO_QUE_ENCURTA = -42

interface Aluno { passos: TreinadorEmCampo; corpo: PlayerEntity }

export class AprendizesEmCampo {
  private alunos = new Map<string, Aluno>()

  /** `guia` e o centro de quem eles seguem (o treinador); `null` esvazia a fila. */
  atualizar(pokes: readonly PokeInstance[], guia: { x: number; y: number; facing: { x: number; y: number } } | null, dt: number,
    bloqueado: (x: number, y: number) => boolean): void {
    if (!guia || pokes.length === 0) { this.alunos.clear(); return }
    for (const uid of this.alunos.keys()) if (!pokes.some((p) => p.uid === uid)) this.alunos.delete(uid)
    let frente = guia
    for (const poke of pokes) {
      let a = this.alunos.get(poke.uid)
      if (!a) {
        a = { passos: new TreinadorEmCampo(), corpo: createPlayerEntity({ entity: 0, effect: 0, pendingHit: 0 }, { poke, x: 0, y: 0 }) }
        a.corpo.id = `aprendiz-${poke.uid}`
        this.alunos.set(poke.uid, a)
      }
      a.passos.atualizar({ ...frente, radius: RAIO_QUE_ENCURTA }, dt, bloqueado)
      const pe = a.passos.pe!
      // Assistir nao gasta HP: quem desmaiou antes tambem aprende em pe.
      Object.assign(a.corpo, { poke: { ...poke, hp: poke.stats.hp, status: null }, x: pe.x, y: pe.y - DO_CENTRO_AO_CHAO, facing: a.passos.olhando })
      const arte = resolveBattleAnim(poke.speciesId, a.passos.animacao, poke.isShiny)
      if (arte?.url !== a.corpo.battleAnim?.url) { a.corpo.animFrame = 0; a.corpo.animElapsed = 0 }
      a.corpo.battleAnim = arte
      if (arte) {
        a.corpo.animElapsed += dt
        const dura = arte.durations[a.corpo.animFrame] / 60
        if (a.corpo.animElapsed >= dura) { a.corpo.animElapsed -= dura; a.corpo.animFrame = (a.corpo.animFrame + 1) % arte.durations.length }
      }
      frente = { x: a.corpo.x, y: a.corpo.y, facing: a.corpo.facing }
    }
  }

  /** Do mais longe para o mais perto da camera. */
  desenhar(ctx: CanvasRenderingContext2D): void {
    for (const { corpo } of [...this.alunos.values()].sort((a, b) => a.corpo.y - b.corpo.y)) drawEntity(ctx, corpo)
  }

  get posicoes(): { x: number; y: number }[] {
    return [...this.alunos.values()].map(({ corpo }) => ({ x: corpo.x, y: corpo.y }))
  }
}
