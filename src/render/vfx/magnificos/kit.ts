// KIT dos golpes magnificos (24/12/2026): as pecas que todos usam, para os 35
// golpes parecerem do mesmo jogo sem parecerem o mesmo golpe.
//
// Duas familias, e nao da pra trocar uma pela outra:
//   LUZ    usa degrade e transparencia. So em `luz`, `antecipaLuz`, `chaoLuz`.
//   CORPO  usa cor chapada da pele, sem degrade nem alpha: o pixelizador encaixa
//          cada pixel na paleta. So em `desenhar`, `antecipa`, `chao`.
//
// Tudo e funcao pura do tempo. Sorteio sai sempre de uma lista feita com
// `sortear(rng, n)` no TOPO da coreografia, antes de qualquer `if` de tempo.
import { limitar, saida } from '../primitivas'
import type { ContextoVfx, Coreografia, EntradaDeCoreografia, Palco, Pele, Ponto, Tier } from '../tipos'

export { entrada, entre, limitar, recuo, saida } from '../primitivas'
export { ANGULO_DOURADO, CIMA, em, escalaDaArea, interior, noChao, pe, sortear, TAU } from '../coreografias/comum'
import { em, TAU } from '../coreografias/comum'
type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// Registro
// ---------------------------------------------------------------------------

export interface GolpeMagnifico {
  desenhar: Coreografia
  luz?: Coreografia
  palco?: Palco
  pele: Pele
  duracao: number
  /** ms de desenho alem da `duracao`. Total (duracao + cauda) ate 2600. */
  cauda?: number
  impactos: readonly number[]
  /** Folga do retangulo pintado, em volta de origem e alvo (single) ou da elipse (area). */
  margem: { cima: number; baixo: number; lados: number }
  /** Area: quanto sobe acima do peito. */
  alcance?: number
}

/** O que cada arquivo de familia entrega, por id do golpe. */
type PorGolpe = Record<string, EntradaDeCoreografia>
export interface Familia { single: PorGolpe; area: PorGolpe }

const TIERS = [1, 2, 3, 4] as const
export function magnifico(g: GolpeMagnifico): EntradaDeCoreografia {
  const porTier = <T>(v: T) => Object.fromEntries(TIERS.map((t) => [t, v])) as Record<Tier, T>
  return {
    desenhar: g.desenhar, luz: g.luz, palco: g.palco, pele: g.pele, cauda: g.cauda, margem: g.margem,
    alcance: g.alcance ?? g.margem.cima, duracao: porTier(g.duracao), impactos: porTier(g.impactos),
  }
}

// ---------------------------------------------------------------------------
// Tempo
// ---------------------------------------------------------------------------

/** Progresso 0..1 de quem vive de `t0` por `dura` ms; `null` fora disso. */
export function janela(ms: number, t0: number, dura: number): number | null {
  const t = (ms - t0) / dura
  return t < 0 || t >= 1 ? null : t
}
/** 0 antes de `a`, 1 depois de `b`, reto no meio. */
export const rampaDoTempo = (ms: number, a: number, b: number) => limitar((ms - a) / (b - a))
/** Sobe em `sobe`, segura, desce em `desce` (fracoes da vida). */
export const sobeDesce = (t: number, sobe = 0.15, desce = 0.5) =>
  t < sobe ? t / sobe : t > 1 - desce ? Math.max(0, (1 - t) / desce) : 1
/** Batida que nasce cheia e some: para tremor e clarao. */
export const batida = (ms: number, em0: number, dura: number) => (ms < em0 || ms > em0 + dura ? 0 : (1 - (ms - em0) / dura) ** 2)
/** Ponto na reta a -> b. */
export const mistura = (a: Ponto, b: Ponto, u: number): Ponto => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u })
/** Ponto a `d` de `p` no angulo `a`. */
export const polar = (p: Ponto, a: number, d: number, achata = 1): Ponto => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * achata })
/** De onde o golpe sai: na frente do corpo de quem usa. */
export const boca = (c: ContextoVfx, d = 10): Ponto => polar(c.origem, c.angulo, d)

// ---------------------------------------------------------------------------
// LUZ
// ---------------------------------------------------------------------------

/** Cor pela idade: 0 = recem-nascida (clara), 1 = apagando. */
export type Rampa = readonly (readonly [number, number, number])[]
export const rampa = (...hex: string[]): Rampa =>
  hex.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const)

/** Cor da rampa em `f` (0..1) com alpha `a`. */
export function luzDe(r: Rampa, f: number, a: number): string {
  const x = limitar(f) * (r.length - 1), i = Math.min(r.length - 2, Math.floor(x)), u = x - i
  const c = r[Math.max(0, i)], d = r[Math.max(0, i) + 1] ?? c
  return `rgba(${(c[0] + (d[0] - c[0]) * u) | 0},${(c[1] + (d[1] - c[1]) * u) | 0},${(c[2] + (d[2] - c[2]) * u) | 0},${limitar(a).toFixed(3)})`
}

/** Clarao redondo (ou deitado no chao, com `ry` = 0.45 `rx`). */
export function clarao(ctx: Ctx, p: Ponto, rx: number, ry: number, r: Rampa, f: number, a: number): void {
  if (a <= 0.01 || rx < 1 || ry < 0.5) return
  ctx.save()
  ctx.translate(p.x, p.y); ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, luzDe(r, f, a)); g.addColorStop(0.4, luzDe(r, f + 0.25, a * 0.55)); g.addColorStop(1, luzDe(r, f + 0.5, 0))
  ctx.fillStyle = g
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2)
  ctx.restore()
}

/** Onda de choque: anel que abre rapido e afina. `achata` 0.45 = no chao, 1 = no ar. */
export function onda(ctx: Ctx, p: Ponto, R: number, t: number, grosso: number, r: Rampa, a = 1, achata = 0.45): void {
  const raio = R * saida(limitar(t))
  const brilho = a * (1 - t) ** 1.5
  if (raio < 1.5 || brilho < 0.01) return
  ctx.save()
  ctx.translate(p.x, p.y); ctx.scale(1, achata)
  for (const [k, al, f] of [[1, 0.35, 0.6], [0.35, 1, 0.15]] as const) {
    ctx.strokeStyle = luzDe(r, f + t * 0.5, brilho * al)
    ctx.lineWidth = Math.max(1, grosso * k * (1 - t * 0.7))
    ctx.beginPath(); ctx.arc(0, 0, raio, 0, TAU); ctx.stroke()
  }
  ctx.restore()
}

/** Coluna de luz vertical, da base pra cima. */
export function pilar(ctx: Ctx, base: Ponto, altura: number, largura: number, r: Rampa, a: number): void {
  if (a <= 0.01 || largura < 0.5 || altura < 1) return
  const g = ctx.createLinearGradient(base.x - largura, 0, base.x + largura, 0)
  g.addColorStop(0, luzDe(r, 0.8, 0)); g.addColorStop(0.35, luzDe(r, 0.45, a * 0.6)); g.addColorStop(0.5, luzDe(r, 0, a))
  g.addColorStop(0.65, luzDe(r, 0.45, a * 0.6)); g.addColorStop(1, luzDe(r, 0.8, 0))
  ctx.fillStyle = g
  ctx.fillRect(base.x - largura, base.y - altura, largura * 2, altura)
}

/** Fachos que saem de um ponto (luz vazando). `n` fachos, cada um com largura propria. */
export function fachos(ctx: Ctx, p: Ponto, n: number, R: number, giro: number, sem: readonly number[], r: Rampa, a: number, achata = 1): void {
  if (a <= 0.01 || R < 2) return
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R)
  g.addColorStop(0, luzDe(r, 0, a)); g.addColorStop(0.5, luzDe(r, 0.4, a * 0.4)); g.addColorStop(1, luzDe(r, 0.9, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  for (let i = 0; i < n; i++) {
    const s = sem[i % sem.length], ang = giro + (i + s * 0.7) / n * TAU, meia = 0.05 + 0.13 * sem[(i * 3 + 1) % sem.length]
    const L = R * (0.6 + 0.4 * s)
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x + Math.cos(ang - meia) * L, p.y + Math.sin(ang - meia) * L * achata)
    ctx.lineTo(p.x + Math.cos(ang + meia) * L, p.y + Math.sin(ang + meia) * L * achata)
    ctx.closePath()
  }
  ctx.fill()
}

/** Quantos numeros cada faisca gasta de `sem`. */
export const POR_FAISCA = 4
/**
 * Faiscas esticadas pela propria velocidade, com gravidade. `dir`/`abre` em rad;
 * `vel` px/ms (0.15 a 0.4); `chao` = y onde apagam.
 */
export function faiscas(
  ctx: Ctx, ms: number, p: Ponto, t0: number, sem: readonly number[], dir: number, abre: number, vel: number,
  r: Rampa, vida = 450, o: { gravidade?: number; chao?: number; largura?: number } = {},
): void {
  if (ms < t0 || ms > t0 + vida + 60) return
  const g = o.gravidade ?? 0.00045
  ctx.lineCap = 'round'
  for (let i = 0; i + POR_FAISCA <= sem.length; i += POR_FAISCA) {
    const idade = ms - t0 - sem[i + 3] * 60
    if (idade < 0 || idade > vida) continue
    const f = idade / vida, a = dir + (sem[i] - 0.5) * abre, v = vel * em(sem[i + 1], 0.4, 1)
    // Arrasto: sai rapido e freia, em vez de correr reto.
    const andou = v * (1 - Math.exp(-idade * 0.004)) / 0.004, agora = v * Math.exp(-idade * 0.004)
    const vx = Math.cos(a), vy = Math.sin(a)
    const x = p.x + vx * andou, y = p.y + vy * andou + g * idade * idade
    if (o.chao !== undefined && y > o.chao) continue
    const L = 24 + 12 * (1 - f)
    ctx.strokeStyle = luzDe(r, f, 1 - f ** 3)
    ctx.lineWidth = (o.largura ?? 1) * em(sem[i + 2], 0.9, 1.9) * (1 - f * 0.5)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * agora * L, y - (vy * agora + 2 * g * idade) * L); ctx.stroke()
  }
}

/** Rastro que afina e apaga da cabeca pra cauda (cometa, lamina, projetil). */
export function rastro(ctx: Ctx, cabeca: Ponto, cauda: Ponto, largura: number, r: Rampa, a: number): void {
  const d = Math.hypot(cabeca.x - cauda.x, cabeca.y - cauda.y)
  if (a <= 0.01 || d < 1) return
  const nx = -(cabeca.y - cauda.y) / d, ny = (cabeca.x - cauda.x) / d
  const g = ctx.createLinearGradient(cabeca.x, cabeca.y, cauda.x, cauda.y)
  g.addColorStop(0, luzDe(r, 0, a)); g.addColorStop(0.35, luzDe(r, 0.4, a * 0.7)); g.addColorStop(1, luzDe(r, 0.9, 0))
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(cabeca.x, cabeca.y, largura / 2, 0, TAU); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(cabeca.x + nx * largura / 2, cabeca.y + ny * largura / 2); ctx.lineTo(cauda.x, cauda.y)
  ctx.lineTo(cabeca.x - nx * largura / 2, cabeca.y - ny * largura / 2); ctx.closePath(); ctx.fill()
}

/** Brilho de lente: cruz fina com a horizontal mais longa. O "ponto mais quente" da cena. */
export function lente(ctx: Ctx, p: Ponto, R: number, r: Rampa, a: number, giro = 0): void {
  if (a <= 0.01 || R < 2) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(giro)
  for (const [w, h] of [[R, R * 0.07], [R * 0.06, R * 0.62]] as const) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h))
    g.addColorStop(0, luzDe(r, 0, a)); g.addColorStop(0.3, luzDe(r, 0.3, a * 0.6)); g.addColorStop(1, luzDe(r, 0.8, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.ellipse(0, 0, w, Math.max(0.8, h), 0, 0, TAU); ctx.fill()
  }
  ctx.restore()
  clarao(ctx, p, R * 0.28, R * 0.28, r, 0, a)
}

/** Feixe continuo de `a` a `b`: halo largo, corpo e miolo, com pulso que corre pra frente. */
export function feixe(ctx: Ctx, a: Ponto, b: Ponto, largura: number, ms: number, r: Rampa, alfa: number): void {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (alfa <= 0.01 || d < 2 || largura < 0.6) return
  ctx.save()
  ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  const N = 14
  for (const [k, al, f] of [[1.9, 0.22, 0.85], [1.15, 0.5, 0.5], [0.5, 1, 0]] as const) {
    ctx.fillStyle = luzDe(r, f, alfa * al)
    ctx.beginPath()
    for (const lado of [1, -1]) {
      for (let j = 0; j <= N; j++) {
        const i = lado === 1 ? j : N - j, u = i / N
        const pulso = 1 + 0.16 * Math.sin(u * 13 - ms * 0.045 + (lado === 1 ? 0 : 1.7)) + 0.08 * Math.sin(u * 29 - ms * 0.08)
        ctx.lineTo(u * d, lado * largura / 2 * k * pulso * Math.min(1, 0.45 + u * 5))
      }
    }
    ctx.closePath(); ctx.fill()
  }
  ctx.restore()
}

/** Pontos de um raio eletrico: `sem` com pelo menos `n` numeros. */
export function zigue(a: Ponto, b: Ponto, desvio: number, n: number, sem: readonly number[], de = 0): Ponto[] {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, o = i === 0 || i === n ? 0 : (sem[(de + i) % sem.length] - 0.5) * 2 * desvio
    return { x: a.x + (b.x - a.x) * u + nx * o, y: a.y + (b.y - a.y) * u + ny * o }
  })
}
/** Linha quebrada em luz: halo, corpo e miolo. */
export function descarga(ctx: Ctx, pts: readonly Ponto[], largura: number, r: Rampa, a: number): void {
  if (a <= 0.01 || pts.length < 2 || largura <= 0) return
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round'
  for (const [k, al, f] of [[4, 0.18, 0.8], [1.8, 0.5, 0.45], [0.8, 1, 0]] as const) {
    ctx.strokeStyle = luzDe(r, f, a * al); ctx.lineWidth = largura * k
    ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y)
    ctx.stroke()
  }
}

/** Energia que CONVERGE pra `p` (antecipacao). `t` 0..1 da carga inteira. */
export function convergeLuz(ctx: Ctx, p: Ponto, R: number, t: number, sem: readonly number[], r: Rampa, giro = 1.2, achata = 0.8): void {
  ctx.lineCap = 'round'
  const n = Math.floor(sem.length / 3)
  for (let i = 0; i < n; i++) {
    const u = (t * 1.9 - sem[i * 3 + 1] * 0.9)
    if (u <= 0 || u >= 1) continue
    const a0 = sem[i * 3] * TAU, d = R * (1 - u * u) * em(sem[i * 3 + 2], 0.6, 1), d2 = d + 5 + 9 * u
    const a = polar(p, a0 + giro * u, d, achata), b = polar(p, a0 + giro * (u - 0.12), d2, achata)
    ctx.strokeStyle = luzDe(r, 0.7 - 0.7 * u, Math.min(1, u * 3)); ctx.lineWidth = 0.8 + u * 1.2
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
  }
}

// ---------------------------------------------------------------------------
// CORPO (cor chapada)
// ---------------------------------------------------------------------------

export interface Baforada { x: number; y: number; r: number; /** 0..1 da vida: escolhe os tons. */ f: number }
/** [contorno, sombra, meio, luz] de uma nuvem. */
export type Tons = readonly [string, string, string, string]

/** Nuvem volumosa: contorno de todas, depois sombra, meio e luz deslocados pra cima-esquerda. */
export function nuvem(ctx: Ctx, bs: readonly Baforada[], tons: Tons): void {
  for (const [cor, k, o] of [[tons[0], 1.14, 0], [tons[1], 1, 0], [tons[2], 0.74, -0.2], [tons[3], 0.4, -0.38]] as const) {
    ctx.fillStyle = cor
    ctx.beginPath()
    for (const b of bs) {
      const r = k > 1 ? b.r + 1.2 : b.r * k
      if (b.r < 0.7) continue
      const x = b.x + o * b.r, y = b.y + o * b.r
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU)
    }
    ctx.fill()
  }
}

export const POR_BAFORADA = 4
/**
 * Estouro em couve-flor: baforadas que saem de `p`, crescem, freiam e sobem.
 * Consome `POR_BAFORADA` por peca. `quente(f)` diz os tons pela idade: bola de
 * fogo que vira fumaca = tons claros em f baixo, escuros em f alto.
 */
export function estouro(
  ctx: Ctx, ms: number, p: Ponto, t0: number, sem: readonly number[],
  o: { R: number; tam: number; vida: number; sobe?: number; achata?: number; tons: (f: number) => Tons; dir?: number; abre?: number },
): void {
  if (ms < t0) return
  const grupos = new Map<Tons, Baforada[]>()
  for (let i = 0; i + POR_BAFORADA <= sem.length; i += POR_BAFORADA) {
    const vida = o.vida * em(sem[i + 3], 0.7, 1), idade = ms - t0 - sem[i + 2] * 70
    if (idade < 0 || idade > vida) continue
    const f = idade / vida, a = o.dir === undefined ? sem[i] * TAU : o.dir + (sem[i] - 0.5) * (o.abre ?? 1)
    const d = o.R * Math.sqrt(em(sem[i + 1], 0.05, 1)) * saida(Math.min(1, f * 1.8))
    const cresce = saida(Math.min(1, f * 4)), some = 1 - limitar((f - 0.6) / 0.4) ** 2
    const b = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * (o.achata ?? 0.8) - (o.sobe ?? 0) * f * f, r: o.tam * em(sem[i + 2], 0.65, 1.15) * cresce * some, f }
    const tons = o.tons(f)
    const g = grupos.get(tons)
    if (g) g.push(b); else grupos.set(tons, [b])
  }
  // Os mais velhos (frios) atras, os quentes na frente.
  for (const [tons, bs] of [...grupos].sort((x, y) => y[1][0].f - x[1][0].f)) nuvem(ctx, bs, tons)
}

export const POR_DETRITO = 5
/** Pedacos facetados que voam, giram, caem e quicam uma vez. `tons` = [contorno, sombra, luz]. */
export function detritos(
  ctx: Ctx, ms: number, p: Ponto, t0: number, sem: readonly number[],
  o: { vel: number; tam: number; vida: number; dir?: number; abre?: number; chao: number; tons: readonly [string, string, string] },
): void {
  if (ms < t0 || ms > t0 + o.vida) return
  const G = 0.0011
  for (let i = 0; i + POR_DETRITO <= sem.length; i += POR_DETRITO) {
    const idade = ms - t0, f = idade / o.vida
    const a = (o.dir ?? -Math.PI / 2) + (sem[i] - 0.5) * (o.abre ?? 2.4), v = o.vel * em(sem[i + 1], 0.45, 1)
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v, chao = o.chao + em(sem[i + 4], -20, 16)
    const toca = (-vy + Math.sqrt(Math.max(0, vy * vy + 4 * G * Math.max(0, chao - p.y)))) / (2 * G)
    let x = p.x + vx * idade, y = p.y + vy * idade + G * idade * idade, gira = idade
    if (idade > toca) {
      const d = idade - toca, v2 = v * 0.35, pulo = v2 / G
      x = p.x + vx * toca + vx * 0.4 * Math.min(d, pulo)
      y = d < pulo ? chao - v2 * d + G * d * d : chao
      gira = toca + Math.min(d, pulo) * 0.5
    }
    const s = o.tam * em(sem[i + 2], 0.5, 1.2) * (1 - limitar((f - 0.75) / 0.25))
    if (s < 0.5) continue
    ctx.save(); ctx.translate(x, y); ctx.rotate(sem[i + 3] * TAU + gira * 0.008 * (sem[i] - 0.5) * 3)
    const lasca = (k: number) => { ctx.beginPath(); ctx.moveTo(-s * k, -s * 0.5 * k); ctx.lineTo(s * 0.1 * k, -s * k); ctx.lineTo(s * k, -s * 0.1 * k); ctx.lineTo(s * 0.4 * k, s * 0.9 * k); ctx.lineTo(-s * 0.8 * k, s * 0.5 * k); ctx.closePath() }
    lasca(1 + 1.2 / s); ctx.fillStyle = o.tons[0]; ctx.fill()
    lasca(1); ctx.fillStyle = o.tons[1]; ctx.fill()
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.5); ctx.lineTo(s * 0.1, -s); ctx.lineTo(s, -s * 0.1); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = o.tons[2]; ctx.fill()
    ctx.restore()
  }
}

/** Lamina/cristal facetado que nasce em `base` e aponta pra `ang`. `tons` = [contorno, sombra, meio, luz]. */
export function cristal(ctx: Ctx, base: Ponto, ang: number, comp: number, larg: number, tons: Tons): void {
  if (comp < 1.5 || larg < 0.6) return
  ctx.save(); ctx.translate(base.x, base.y); ctx.rotate(ang)
  const w = larg / 2
  const f = (cor: string, ...pts: number[]) => { ctx.fillStyle = cor; ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill() }
  f(tons[0], -1.2, -w - 1, comp * 0.7, -w * 0.9 - 1.2, comp + 2.4, 0, comp * 0.62, w + 1.2, -1.2, w + 1)
  f(tons[1], 0, -w, comp * 0.7, -w * 0.9, comp, 0, comp * 0.62, w, 0, w)
  f(tons[2], 0, -w, comp * 0.7, -w * 0.9, comp, 0, 0, w * 0.15)
  f(tons[3], comp * 0.08, -w * 0.72, comp * 0.68, -w * 0.72, comp * 0.94, -w * 0.05, comp * 0.12, -w * 0.3)
  ctx.restore()
}

/** Fita que engrossa no meio e afina nas pontas, ao longo de `pts` (vento, corte, jorro, chicote). */
export function fita(ctx: Ctx, pts: readonly Ponto[], larg: number, camadas: readonly (readonly [string, number])[], perfil: (u: number) => number = (u) => Math.sin(Math.PI * u)): void {
  const n = pts.length - 1
  if (n < 2 || larg < 0.4) return
  const lado = (s: number, k: number, extra: number) => pts.map((p, i) => {
    const q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)]
    const d = Math.hypot(q.x - o.x, q.y - o.y) || 1, w = perfil(i / n) * larg / 2 * k + extra
    return { x: p.x - (q.y - o.y) / d * w * s, y: p.y + (q.x - o.x) / d * w * s }
  })
  camadas.forEach(([cor, k], c) => {
    const extra = c === 0 && k > 1 ? 1 : 0
    ctx.fillStyle = cor; ctx.beginPath()
    for (const p of lado(1, k, extra)) ctx.lineTo(p.x, p.y)
    for (const p of lado(-1, k, extra).reverse()) ctx.lineTo(p.x, p.y)
    ctx.closePath(); ctx.fill()
  })
}
/** Arco de elipse como lista de pontos (para `fita`). */
export const arco = (p: Ponto, rx: number, ry: number, a0: number, a1: number, n = 18): Ponto[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return { x: p.x + Math.cos(a) * rx, y: p.y + Math.sin(a) * ry } })

export const POR_AGULHA = 2
/** Agulhas de impacto: riscos afinados que estalam pra fora. `t` 0..1, curto (120 a 220 ms). */
export function agulhas(ctx: Ctx, p: Ponto, t: number, sem: readonly number[], R: number, cores: readonly [string, string], dir = 0, abre = TAU, achata = 0.85): void {
  if (t < 0 || t >= 1) return
  for (const [cor, k] of [[cores[0], 1.7], [cores[1], 1]] as const) {
    ctx.fillStyle = cor; ctx.beginPath()
    for (let i = 0; i + POR_AGULHA <= sem.length; i += POR_AGULHA) {
      const a = dir + ((i / sem.length) - 0.5 + (sem[i] - 0.5) * 0.12) * abre, L = R * em(sem[i + 1], 0.55, 1)
      const de = L * (0.22 + 0.78 * t ** 1.6), ate = L * saida(Math.min(1, t * 2.4)), w = 2.4 * k * (1 - t)
      if (ate - de < 1) continue
      const c = Math.cos(a), s = Math.sin(a) * achata
      ctx.moveTo(p.x + c * de - s * w, p.y + s * de + c * w); ctx.lineTo(p.x + c * ate, p.y + s * ate); ctx.lineTo(p.x + c * de + s * w, p.y + s * de - c * w); ctx.closePath()
    }
    ctx.fill()
  }
}

/** Linhas de velocidade paralelas ao golpe, entre `a` e `b`. `sem`: 3 por linha. */
export function velocidade(ctx: Ctx, a: Ponto, b: Ponto, t: number, sem: readonly number[], larguraDaFaixa: number, cores: readonly [string, string]): void {
  if (t < 0 || t >= 1) return
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d
  for (const [cor, w] of [[cores[0], 2.6], [cores[1], 1.2]] as const) {
    ctx.strokeStyle = cor; ctx.lineWidth = w * (1 - t * 0.6); ctx.lineCap = 'round'; ctx.beginPath()
    for (let i = 0; i + 3 <= sem.length; i += 3) {
      const o = (sem[i] - 0.5) * larguraDaFaixa, u = limitar(t * 1.6 - sem[i + 1] * 0.5)
      if (u <= 0 || u >= 1) continue
      const L = d * em(sem[i + 2], 0.25, 0.55) * Math.sin(Math.PI * u), c = d * u
      const x = a.x + ux * c - uy * o, y = a.y + uy * c + ux * o
      ctx.moveTo(x, y); ctx.lineTo(x - ux * L, y - uy * L)
    }
    ctx.stroke()
  }
}

// ---------------------------------------------------------------------------
// CHAO (use em `chao`; `p` e o PE, ver `pe()`)
// ---------------------------------------------------------------------------

/** Ramos de uma rachadura que se abre de `p`. Mesma lista no corpo (`chao`) e na luz (`chaoLuz`). `sem` >= 40. */
export function ramos(p: Ponto, R: number, n: number, sem: readonly number[]): Ponto[][] {
  const out: Ponto[][] = []
  for (let i = 0; i < n; i++) {
    let a = (i + sem[i % sem.length] * 0.6) / n * TAU, q = p
    const pts = [p], passos = 5, L = R * em(sem[(i * 5 + 2) % sem.length], 0.6, 1) / passos
    for (let j = 0; j < passos; j++) {
      a += (sem[(i * 7 + j * 3) % sem.length] - 0.5) * 1.1
      q = polar(q, a, L, 0.45); pts.push(q)
      if (j === 2) {
        const b = a + (sem[(i + j) % sem.length] > 0.5 ? 0.9 : -0.9), m = polar(q, b, L, 0.45)
        out.push([q, m, polar(m, b + 0.3, L * 0.7, 0.45)])
      }
    }
    out.push(pts)
  }
  return out
}
/** Desenha os ramos ate a fracao `t`, afinando pra ponta. */
export function rachaduras(ctx: Ctx, rs: readonly (readonly Ponto[])[], t: number, larg: number, cor: string): void {
  if (t <= 0 || larg < 0.3) return
  ctx.strokeStyle = cor; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const r of rs) {
    const ate = limitar(t) * (r.length - 1)
    for (let i = 0; i < ate; i++) {
      const u = Math.min(1, ate - i), a = r[i], b = mistura(a, r[i + 1], u)
      ctx.lineWidth = Math.max(0.6, larg * (1 - i / r.length)); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    }
  }
}

/** Mancha irregular no chao, com beira recortada (queimado, poca, geada). `sem` >= 14. `k` 0..1 = tamanho. */
export function mancha(ctx: Ctx, p: Ponto, R: number, k: number, sem: readonly number[], cor: string, achata = 0.45): void {
  if (k <= 0.02) return
  // Soma de ondas com fase sorteada: beira lambida, sem bico nas laterais.
  const N = 28, pts = Array.from({ length: N }, (_, i) => polar(p, (i + (sem[(i * 5 + 3) % 14] - 0.5) * 0.7) / N * TAU, R * k * (0.9 + 0.07 * Math.sin(i / N * TAU * 3 + sem[0] * TAU) + 0.05 * Math.sin(i / N * TAU * 5 + sem[1] * TAU) + 0.05 * Math.sin(i / N * TAU * 9 + sem[2] * TAU)), achata))
  ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], m = mistura(a, b, 0.5)
    if (i === 0) { const z = mistura(pts[N - 1], a, 0.5); ctx.moveTo(z.x, z.y) }
    ctx.quadraticCurveTo(a.x, a.y, m.x, m.y)
  }
  ctx.closePath(); ctx.fill()
}

/** Cratera: borda levantada, parede e fundo. `tons` = [fundo, parede, borda, luz]. `sem` >= 14. */
export function cratera(ctx: Ctx, p: Ponto, R: number, k: number, sem: readonly number[], tons: Tons): void {
  mancha(ctx, { x: p.x, y: p.y + 1.5 }, R * 1.12, k, sem, tons[2])
  mancha(ctx, { x: p.x, y: p.y - 1 }, R * 1.05, k, sem, tons[3])
  mancha(ctx, p, R * 0.94, k, sem, tons[1])
  mancha(ctx, { x: p.x, y: p.y + 1.5 }, R * 0.72, k, sem, tons[0])
}

/** Poeira rasteira que rola pra fora em anel. `sem`: 3 por baforada. */
export function poeira(ctx: Ctx, p: Ponto, R: number, t: number, sem: readonly number[], tam: number, tons: Tons): void {
  if (t < 0 || t >= 1) return
  const n = Math.floor(sem.length / 3), bs: Baforada[] = []
  for (let i = 0; i < n; i++) {
    const q = polar(p, (i + sem[i * 3]) / n * TAU, R * saida(t) * em(sem[i * 3 + 1], 0.75, 1), 0.45)
    const r = tam * em(sem[i * 3 + 2], 0.6, 1.1) * saida(Math.min(1, t * 5)) * (1 - t) ** 0.8
    // Tres bolinhas por tufo, a do meio maior: rola como poeira, nao como bola.
    for (const [o, k] of [[-0.85, 0.62], [0, 1], [0.8, 0.7]] as const) bs.push({ x: q.x + o * r, y: q.y - 2 - t * 7 * sem[i * 3 + 2] + Math.abs(o) * r * 0.35, r: r * k * 0.8, f: t })
  }
  nuvem(ctx, bs.sort((a, b) => a.y - b.y), tons)
}

/** Sombra de algo que vem de cima. */
export function sombra(ctx: Ctx, p: Ponto, r: number, cor: string): void {
  if (r < 0.5) return
  ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, TAU); ctx.fill()
}

/** Vala rasgada de `a` a `b` ate a fracao `k`: beira irregular, fundo escuro. `tons` = [fundo, parede, borda]. `sem` >= 26. */
export function vala(ctx: Ctx, a: Ponto, b: Ponto, k: number, larg: number, sem: readonly number[], tons: readonly [string, string, string]): void {
  if (k <= 0.03 || larg < 1) return
  const N = 24, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d
  tons.slice().reverse().forEach((cor, c) => {
    const w = larg / 2 * [1, 0.76, 0.42][c]
    ctx.fillStyle = cor; ctx.beginPath()
    for (const s of [1, -1]) {
      for (let j = 0; j <= N; j++) {
        const i = s === 1 ? j : N - j, u = i / N, torto = (sem[Math.floor(i / 3) % 26] - 0.5) * larg * 0.3
        // Afina nas duas pontas e muda de largura a cada passo: rasgo, nao cano.
        const o = torto + s * w * Math.min(1, u * 5, (1 - u) * 6) * em(sem[(i * 7 + (s === 1 ? 0 : 13)) % 26], 0.6, 1.25)
        const p = mistura(a, b, u * limitar(k)); ctx.lineTo(p.x + nx * o, p.y + ny * o)
      }
    }
    ctx.closePath(); ctx.fill()
  })
}
