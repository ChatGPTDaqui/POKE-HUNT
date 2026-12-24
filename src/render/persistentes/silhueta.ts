// O que se pinta no RECORTE do POKE: o contorno de quem esta fortalecido e as
// setas que correm por dentro do corpo quando um atributo muda.
//
// Contorno em vez de aura: a aura de fogo da 9.50 cobria o POKE e se confundia
// com queimadura (24/12/2026). Uma linha de 1 px diz "este esta forte" sem
// tapar nada.
import type { WorldEntity } from '@/engine/types'
import { quadroDoCorpo } from '../sprites'

let tela: HTMLCanvasElement | null = null

/** Recorte do corpo cheio de uma cor so, na escala da folha. `null` sem canvas ou sem arte. */
function recorte(e: WorldEntity, pintar: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  if (typeof document === 'undefined') return null
  const q = quadroDoCorpo(e)
  if (!q) return null
  const { frame: f, caixa } = q
  tela ??= document.createElement('canvas')
  if (tela.width < f.sw) tela.width = f.sw
  if (tela.height < f.sh) tela.height = f.sh
  const off = tela.getContext('2d')
  if (!off) return null
  off.globalCompositeOperation = 'source-over'
  off.clearRect(0, 0, tela.width, tela.height)
  off.imageSmoothingEnabled = false
  off.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh)
  off.globalCompositeOperation = 'source-in'
  pintar(off, f.sw, f.sh)
  return { tela, w: f.sw, h: f.sh, caixa }
}

const VOLTA = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const
const VOLTA_LARGA = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const

/** Linha em volta do corpo. Chamar ANTES de desenhar o corpo: ele cobre o miolo. */
export function desenharContorno(ctx: CanvasRenderingContext2D, e: WorldEntity, cor: string, alfa: number, largo: boolean): void {
  const r = recorte(e, (off, w, h) => { off.fillStyle = cor; off.fillRect(0, 0, w, h) })
  if (!r) return
  const { x, y, w, h } = r.caixa
  ctx.save()
  ctx.imageSmoothingEnabled = false
  const base = ctx.globalAlpha
  if (largo) {
    ctx.globalAlpha = base * alfa * 0.35
    for (const [dx, dy] of VOLTA_LARGA) ctx.drawImage(r.tela, 0, 0, r.w, r.h, x + dx, y + dy, w, h)
  }
  ctx.globalAlpha = base * alfa
  for (const [dx, dy] of VOLTA) ctx.drawImage(r.tela, 0, 0, r.w, r.h, x + dx, y + dy, w, h)
  ctx.restore()
}

/** Setas largas correndo por DENTRO do corpo: pra cima quando sobe, pra baixo quando desce. */
export function desenharCorrente(ctx: CanvasRenderingContext2D, e: WorldEntity, cor: string, clara: string, t: number, sobe: boolean): void {
  const r = recorte(e, (off, w, h) => {
    const passo = 13, anda = (t * 34) % passo, dir = sobe ? 1 : -1
    off.globalAlpha = 0.4
    off.fillStyle = cor
    off.fillRect(0, 0, w, h)
    off.globalCompositeOperation = 'source-atop'
    off.globalAlpha = 1
    off.fillStyle = clara
    for (let y = -passo * 2; y < h + passo * 2; y += passo) {
      // Degraus de 2 px: a seta e pixel art, como o corpo que ela atravessa.
      for (let dx = 0; dx < w / 2 + 2; dx += 2) {
        const yy = Math.round(y - dir * anda + dir * dx * 0.7)
        off.fillRect(Math.round(w / 2) + dx, yy, 2, 4)
        off.fillRect(Math.round(w / 2) - dx - 2, yy, 2, 4)
      }
    }
    off.globalAlpha = 1
  })
  if (!r) return
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha *= 0.7 * Math.min(1, t * 6, (DURA_A_CORRENTE_S - t) * 4)
  ctx.drawImage(r.tela, 0, 0, r.w, r.h, r.caixa.x, r.caixa.y, r.caixa.w, r.caixa.h)
  ctx.restore()
}

export const DURA_A_CORRENTE_S = 0.9
