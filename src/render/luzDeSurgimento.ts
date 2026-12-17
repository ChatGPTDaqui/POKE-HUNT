// Luz de surgimento (08/12/2026): quando um POKE aparece no mapa, um clarão na
// cor da raridade dele sobe do chão. Só desenho: o motor não sabe disso, e a
// simulação (e o determinismo com o servidor) fica intocada. O renderer marca o
// primeiro quadro em que vê cada inimigo e desenha a luz por DURACAO_MS.
import { RARITIES, type RarityKey, corNoCanvas } from '@/data/rarity'
import type { WorldEntity } from '@/engine/types'

// Nova coreografia (17/12/2026, pedido do dono: "mais longa e mais legal"):
//   0.00-0.30  circulo magico gira no chao, feixes e faiscas sobem
//   0.22-0.50  o POKE se materializa: cresce de 30% a 112% e assenta em 100%
//   0.45       clarao + onda de choque que se abre no chao
//   0.50-1.00  faiscas caem e o brilho se apaga
// Movimento reduzido: so o anel no chao e um fade do corpo, sem escala.
export const DURACAO_DA_LUZ_MS = 1800

const FAISCAS = 14

/** Hash pequeno e estavel do id: cada POKE ganha faiscas proprias, sem Math.random por quadro. */
function semente(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h >>> 0
}

const suave = (t: number) => t * t * (3 - 2 * t)
const entre = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

/** Escala e opacidade do corpo enquanto ele surge (1/1 fora da animacao). */
export function corpoNoSurgimento(t: number | null, reduzido: boolean): { escala: number; alfa: number } {
  if (t == null) return { escala: 1, alfa: 1 }
  const m = entre(t, 0.22, 0.5)
  if (reduzido) return { escala: 1, alfa: m }
  if (m <= 0) return { escala: 0, alfa: 0 }
  // Sobe ate 1.12 e volta: o "pop" de quem acabou de chegar.
  const escala = m < 0.75 ? 0.3 + 0.82 * suave(m / 0.75) : 1.12 - 0.12 * suave((m - 0.75) / 0.25)
  return { escala, alfa: Math.min(1, m * 1.6) }
}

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

  /** Luz ATRAS do corpo: circulo, feixes, onda. */
  desenhar(ctx: CanvasRenderingContext2D, e: WorldEntity, agora: number, movimentoReduzido: boolean): void {
    const t = this.fase(e.id, agora)
    if (t == null) return
    desenharLuz(ctx, e.x, e.y, corNoCanvas(corDaRaridade(e.poke.rarity), agora), t, movimentoReduzido, semente(e.id), agora)
  }

  /** Luz NA FRENTE do corpo: clarao e faiscas. */
  desenharFrente(ctx: CanvasRenderingContext2D, e: WorldEntity, agora: number, movimentoReduzido: boolean): void {
    const t = this.fase(e.id, agora)
    if (t == null || movimentoReduzido) return
    desenharFrente(ctx, e.x, e.y, corNoCanvas(corDaRaridade(e.poke.rarity), agora), t, semente(e.id))
  }

  corpo(id: string, agora: number, movimentoReduzido: boolean) {
    return corpoNoSurgimento(this.fase(id, agora), movimentoReduzido)
  }
}

export function corDaRaridade(raridade: RarityKey | undefined): string {
  return RARITIES[raridade ?? 'comum']?.color ?? RARITIES.comum.color
}

/** `cor` com opacidade `a` (0..1); aceita #rrggbb e hsl(...). */
function comAlfa(cor: string, a: number): string {
  const v = Math.max(0, Math.min(1, a))
  if (cor.startsWith('hsl(')) return cor.replace(')', ` / ${v.toFixed(3)})`)
  return cor + Math.round(v * 255).toString(16).padStart(2, '0')
}

function desenharLuz(
  ctx: CanvasRenderingContext2D, x: number, y: number, cor: string, t: number, reduzido: boolean, seed: number, agora: number,
): void {
  const apagar = 1 - entre(t, 0.6, 1)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // Brilho no chao, presente o tempo todo.
  const raioChao = 16 + (reduzido ? 8 : 14 * suave(entre(t, 0, 0.45)))
  const chao = ctx.createRadialGradient(x, y, 0, x, y, raioChao)
  chao.addColorStop(0, comAlfa(cor, 0.75 * apagar))
  chao.addColorStop(0.6, comAlfa(cor, 0.3 * apagar))
  chao.addColorStop(1, comAlfa(cor, 0))
  ctx.fillStyle = chao
  ctx.beginPath()
  ctx.ellipse(x, y, raioChao, raioChao * 0.45, 0, 0, Math.PI * 2)
  ctx.fill()
  if (reduzido) { ctx.restore(); return }

  // Circulo magico: anel duplo girando, com oito marcas.
  const abre = suave(entre(t, 0, 0.25))
  const r = 22 * abre
  const giro = agora / 600 + (seed % 628) / 100
  ctx.globalAlpha = 0.9 * apagar
  ctx.strokeStyle = comAlfa(cor, 0.95)
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.72, r * 0.72 * 0.42, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = comAlfa(cor, 1)
  for (let i = 0; i < 8; i++) {
    const a = giro + (i * Math.PI) / 4
    const px = x + Math.cos(a) * r * 0.86
    const py = y + Math.sin(a) * r * 0.86 * 0.42
    ctx.fillRect(px - 1.5, py - 1.5, 3, 3)
  }

  // Feixes que sobem do circulo e se fecham no centro.
  const feixe = entre(t, 0.05, 0.5) * (1 - entre(t, 0.5, 0.85))
  if (feixe > 0) {
    for (let i = 0; i < 3; i++) {
      const largura = (16 - i * 5) * (1 - 0.5 * entre(t, 0.3, 0.5))
      const altura = 70 * suave(entre(t, 0.05, 0.4)) * (1 - i * 0.15)
      const g = ctx.createLinearGradient(x, y, x, y - altura)
      g.addColorStop(0, comAlfa(cor, 0.55 * feixe))
      g.addColorStop(0.7, comAlfa(cor, 0.2 * feixe))
      g.addColorStop(1, comAlfa(cor, 0))
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(x - largura / 2, y - altura, largura, altura)
    }
  }

  // Onda de choque no chao, no momento do clarao.
  const onda = entre(t, 0.45, 0.85)
  if (onda > 0 && onda < 1) {
    const ro = 18 + 34 * suave(onda)
    ctx.globalAlpha = (1 - onda) * 0.9
    ctx.strokeStyle = comAlfa(cor, 1)
    ctx.lineWidth = 2.5 * (1 - onda) + 0.5
    ctx.beginPath(); ctx.ellipse(x, y, ro, ro * 0.42, 0, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
}

function desenharFrente(ctx: CanvasRenderingContext2D, x: number, y: number, cor: string, t: number, seed: number): void {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const meio = y - 14

  // Clarao branco quando o corpo termina de se formar.
  const flash = 1 - Math.abs(t - 0.45) / 0.1
  if (flash > 0) {
    const rf = 10 + 26 * flash
    const g = ctx.createRadialGradient(x, meio, 0, x, meio, rf)
    g.addColorStop(0, `rgba(255,255,255,${(0.9 * flash).toFixed(3)})`)
    g.addColorStop(0.4, comAlfa(cor, 0.6 * flash))
    g.addColorStop(1, comAlfa(cor, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, meio, rf, 0, Math.PI * 2); ctx.fill()
  }

  // Faiscas: sobem em espiral ate o clarao, depois estouram e caem.
  let h = seed
  for (let i = 0; i < FAISCAS; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const ang = (h % 6283) / 1000
    const atraso = ((h >>> 8) % 100) / 100 * 0.15
    const forca = 0.6 + ((h >>> 16) % 100) / 250
    const tt = t - atraso
    if (tt < 0) continue
    let px: number, py: number, alfa: number
    if (tt < 0.42) {
      const u = tt / 0.42
      const raio = 20 * (1 - u)
      px = x + Math.cos(ang + u * 5) * raio
      py = y - 4 - 34 * u + Math.sin(ang + u * 5) * raio * 0.42
      alfa = Math.min(1, u * 3)
    } else {
      const u = (tt - 0.42) / 0.58
      px = x + Math.cos(ang) * 40 * forca * u
      py = meio + Math.sin(ang) * 18 * forca * u + 30 * u * u
      alfa = 1 - u
    }
    if (alfa <= 0) continue
    const tam = i % 3 === 0 ? 3 : 2
    ctx.fillStyle = i % 4 === 0 ? `rgba(255,255,255,${alfa.toFixed(3)})` : comAlfa(cor, alfa)
    ctx.fillRect(px - tam / 2, py - tam / 2, tam, tam)
  }
  ctx.restore()
}
