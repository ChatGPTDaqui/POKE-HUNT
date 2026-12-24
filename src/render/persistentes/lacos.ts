// O que LIGA dois POKES enquanto dura: a semente que suga vida pra quem a
// plantou, e a mira que nao vai errar. So desenho, no chao, debaixo dos corpos.
import type { WorldEntity, WorldState } from '@/engine/types'
import { PELES } from '../vfx/paletas'

type Ctx = CanvasRenderingContext2D
type PosicaoDe = (e: WorldEntity) => { x: number; pe: number }
const fr = (v: number) => v - Math.floor(v)

function ponto(ctx: Ctx, x: number, y: number, n: number, cor: string, contorno: string): void {
  const px = Math.round(x - n / 2), py = Math.round(y - n / 2)
  ctx.fillStyle = contorno; ctx.fillRect(px - 1, py - 1, n + 2, n + 2)
  ctx.fillStyle = cor; ctx.fillRect(px, py, n, n)
}

export function desenharLacos(ctx: Ctx, world: WorldState, posicao: PosicaoDe, agora: number, reduzido: boolean): void {
  const todos = (world.player ? [world.player, ...world.enemies] : world.enemies).filter((e) => e.poke.hp > 0 && !e.nascendo)
  const t = reduzido ? 0.35 : agora / 1000
  for (const e of todos) {
    const dono = e.seeded && todos.find((o) => o.id === e.seeded!.sourceId)
    if (dono) raiz(ctx, posicao(e), posicao(dono), t)
    const alvo = e.miraGarantidaAlvoId && todos.find((o) => o.id === e.miraGarantidaAlvoId)
    if (alvo) mira(ctx, posicao(e), posicao(alvo), t)
  }
}

/** Raiz de Leech Seed: a vida (vermelha) corre dali pra quem plantou e chega verde. */
function raiz(ctx: Ctx, de: { x: number; pe: number }, ate: { x: number; pe: number }, t: number): void {
  const p = PELES.GRASS
  const d = Math.hypot(ate.x - de.x, ate.pe - de.pe)
  if (d < 14 || d > 260) return
  const em = (v: number): [number, number] => {
    const nx = -(ate.pe - de.pe) / d, ny = (ate.x - de.x) / d, onda = Math.sin(v * Math.PI) * Math.sin(v * 9) * 4
    return [de.x + (ate.x - de.x) * v + nx * onda, de.pe + (ate.pe - de.pe) * v + ny * onda + 1]
  }
  const n = Math.max(6, Math.round(d / 3))
  for (const [cor, w] of [[p.contorno, 4], [p.base, 2]] as const) {
    ctx.fillStyle = cor
    for (let i = 0; i <= n; i++) { const [x, y] = em(i / n); ctx.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w) }
  }
  for (let i = 0; i < 3; i++) {
    const v = fr(t * 0.45 + i / 3)
    const [x, y] = em(v)
    ponto(ctx, x, y - 1, 3, v < 0.6 ? '#ff6b6b' : p.nucleo, p.contorno)
  }
}

/** Lock-On: tracos vermelhos correndo pro alvo. */
function mira(ctx: Ctx, de: { x: number; pe: number }, ate: { x: number; pe: number }, t: number): void {
  const d = Math.hypot(ate.x - de.x, ate.pe - de.pe)
  if (d < 14 || d > 260) return
  const n = Math.floor(d / 8)
  for (let i = 0; i < n; i++) {
    const v = (i + fr(t * 1.6)) / n
    ponto(ctx, de.x + (ate.x - de.x) * v, de.pe + (ate.pe - de.pe) * v, 2, '#ff6b6b', '#3a0d14')
  }
}
