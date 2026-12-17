// Luz de surgimento (08/12/2026): quando um POKE aparece no mapa, um clarão na
// cor da raridade dele sobe do chão. Só desenho: o motor não sabe disso, e a
// simulação (e o determinismo com o servidor) fica intocada. O renderer marca o
// primeiro quadro em que vê cada inimigo e desenha a luz por DURACAO_MS.
import { RARITIES, type RarityKey, corNoCanvas } from '@/data/rarity'
import type { WorldEntity } from '@/engine/types'

export const DURACAO_DA_LUZ_MS = 900

export class LuzDeSurgimento {
  private vistos = new Map<string, number>()

  /** Registra quem apareceu agora e esquece quem saiu do mapa. */
  atualizar(inimigos: readonly WorldEntity[], agora: number): void {
    const presentes = new Set<string>()
    for (const e of inimigos) {
      if (e.nascendo) continue
      presentes.add(e.id)
      if (!this.vistos.has(e.id)) this.vistos.set(e.id, agora)
    }
    for (const id of this.vistos.keys()) if (!presentes.has(id)) this.vistos.delete(id)
  }

  /** 0..1 enquanto a luz dura; null depois. */
  fase(id: string, agora: number): number | null {
    const inicio = this.vistos.get(id)
    if (inicio == null) return null
    const t = (agora - inicio) / DURACAO_DA_LUZ_MS
    return t >= 0 && t < 1 ? t : null
  }

  desenhar(ctx: CanvasRenderingContext2D, e: WorldEntity, agora: number, movimentoReduzido: boolean): void {
    const t = this.fase(e.id, agora)
    if (t == null) return
    desenharLuz(ctx, e.x, e.y, corNoCanvas(corDaRaridade(e.poke.rarity), agora), t, movimentoReduzido)
  }
}

export function corDaRaridade(raridade: RarityKey | undefined): string {
  return RARITIES[raridade ?? 'comum']?.color ?? RARITIES.comum.color
}

function desenharLuz(ctx: CanvasRenderingContext2D, x: number, y: number, cor: string, t: number, reduzido: boolean): void {
  const alfa = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.max(0, alfa) * 0.85
  // Anel no chão que se abre.
  const raio = 10 + (reduzido ? 14 : 30 * t)
  const chao = ctx.createRadialGradient(x, y, 0, x, y, raio)
  chao.addColorStop(0, cor)
  chao.addColorStop(0.55, cor + '88')
  chao.addColorStop(1, cor + '00')
  ctx.fillStyle = chao
  ctx.beginPath()
  ctx.ellipse(x, y, raio, raio * 0.45, 0, 0, Math.PI * 2)
  ctx.fill()
  if (!reduzido) {
    // Coluna de luz que sobe e se estreita.
    const altura = 46 * (0.4 + t)
    const largura = 14 * (1 - t * 0.6)
    const coluna = ctx.createLinearGradient(x, y, x, y - altura)
    coluna.addColorStop(0, cor + 'cc')
    coluna.addColorStop(1, cor + '00')
    ctx.fillStyle = coluna
    ctx.fillRect(x - largura / 2, y - altura, largura, altura)
  }
  ctx.restore()
}
