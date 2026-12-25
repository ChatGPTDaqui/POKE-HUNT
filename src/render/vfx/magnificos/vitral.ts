// INFERNO e SACRED FIRE: a jaula escura e o fogo de vitral.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, arco, clarao, convergeLuz, detritos, em, entrada, faiscas, janela, lente, limitar, luzDe, magnifico, mancha, mistura, onda, pe, pilar, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sortear, TAU, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { forma, tracar } from './investida'
import { cenaDe, peleDe } from './pecas'
import { petala } from './rosa'
type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// INFERNO: um poco se abre e colunas quase pretas fecham em volta do alvo, como
// jaula. O fogo so e vermelho por dentro.
// ---------------------------------------------------------------------------

const IN = 260, IN_FIM = 1080, BARRAS = 11
const POCO = rampa('#fff4d8', '#ff9a4c', '#e01c28', '#4a0420')
const TREVA = ['#0c060c', '#2a0a1c', '#7c0c20', '#e02c24', '#ff9a4c'] as const
const PEDRA_Q: Tons = ['#0c060c', '#2a1420', '#4c2830', '#7c4440']
const barra = (c: ContextoVfx, i: number, sem: readonly number[]) => {
  const a = i / BARRAS * TAU + 0.28, aperta = entrada(rampaDoTempo(c.ms, 80, IN)), R = em(aperta, 58, 35) + 1.5 * Math.sin(c.ms * 0.02 + i) - 6 * entrada(rampaDoTempo(c.ms, IN_FIM - 160, IN_FIM))
  return { p: polar(pe(c.alvo), a, R, 0.44), a, h: em(sem[i], 74, 104) * recuo(limitar((c.ms - sem[i + BARRAS] * 60) / 190)) * (1 - entrada(rampaDoTempo(c.ms, IN_FIM - 220, IN_FIM))) * (0.94 + 0.06 * Math.sin(c.ms * 0.03 + i * 2)) }
}
function inferno(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, BARRAS * 2), semAg = sortear(rng, 14 * POR_AGULHA), semD = sortear(rng, 10 * POR_DETRITO), semP = sortear(rng, 12 * 3)
  const bs = Array.from({ length: BARRAS }, (_, i) => ({ ...barra(c, i, sem), i })).sort((x, y) => x.p.y - y.p.y)
  // As da frente sao mais baixas e finas: a jaula nao tapa quem esta dentro.
  for (const b of bs) { const f = Math.sin(b.a) > 0.2, h = b.h * (f ? 0.42 : 0.92); petala(ctx, b.p, -Math.PI / 2 + (alvo.x - b.p.x) * 0.006, h, Math.min(h * 0.3, f ? 15 : 21), 0.05 * Math.sin(ms * 0.012 + b.i), ms * 0.024 + b.i * 1.3, TREVA) }
  agulhas(ctx, alvo, (ms - IN) / 200, semAg, 82, [TREVA[2], TREVA[4]])
  detritos(ctx, ms, pe(alvo), IN, semD, { vel: 0.42, tam: 5, vida: 760, abre: 2.6, chao: pe(alvo).y + 16, tons: [PEDRA_Q[0], PEDRA_Q[1], TREVA[3]] })
  for (let i = 0; i < 12; i++) { const t = janela(ms, 300 + semP[i * 3] * 760, 620); if (t !== null) petala(ctx, { x: alvo.x + (semP[i * 3 + 1] - 0.5) * 74 + 5 * Math.sin(t * 8 + i), y: alvo.y + 6 - 78 * t }, -Math.PI / 2, 14 * (1 - t), 9 * (1 - t), 0.2, ms * 0.02 + i, TREVA.slice(0, 4)) }
}
function infernoLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA), p = pe(alvo), g = janela(ms, 60, IN_FIM)
  if (g !== null) { clarao(ctx, alvo, 46, 60, POCO, 0.65, 0.55 * sobeDesce(g, 0.15, 0.2) * (0.88 + 0.12 * Math.sin(ms * 0.04))); pilar(ctx, p, 96, 24, POCO, 0.34 * sobeDesce(g, 0.15, 0.25)) }
  const f = janela(ms, IN, 400)
  if (f !== null) { clarao(ctx, alvo, 82, 82, POCO, 0.25 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, alvo, 90 * (1 - f), POCO, (1 - f) ** 2) }
  const o = janela(ms, IN, 500)
  if (o !== null) onda(ctx, p, 98, o, 13, POCO, 0.85)
  faiscas(ctx, ms, alvo, IN, semF.slice(0, 88), -Math.PI / 2, 3.4, 0.42, POCO, 700); faiscas(ctx, ms, p, IN_FIM - 140, semF.slice(88), -Math.PI / 2, 1.2, 0.36, POCO, 720, { gravidade: -0.00003 })
}
const INFERNO = magnifico({
  desenhar: inferno, luz: infernoLuz, pele: peleDe(TREVA, 'chama', PEDRA_Q), duracao: 1250, cauda: 450, impactos: [IN],
  margem: { cima: 116, baixo: 66, lados: 88 },
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => { const sem = sortear(rng, BARRAS), t = ms / duracao; for (let i = 0; i < BARRAS; i++) { const a = i / BARRAS * TAU + 0.28, h = 20 * recuo(limitar(t * 1.8 - sem[i] * 0.6)); petala(ctx, polar(pe(alvo), a, 58, 0.44), -Math.PI / 2, h, 12, 0.1, ms * 0.02 + i, TREVA.slice(0, 4)) } },
    antecipaLuz: ({ ctx, ms, duracao, alvo, origem }) => { const t = ms / duracao; clarao(ctx, pe(alvo), 66 * t, 30 * t, POCO, 0.6, 0.8 * t); clarao(ctx, origem, 44, 44, POCO, 0.6, 0.5 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), fecha = entrada(rampaDoTempo(ms, 1500, 2350)), k = saida(rampaDoTempo(ms, 0, 160)) * (1 - fecha)
      if (k <= 0.02) return
      rachaduras(ctx, ramos(p, 84, 8, sem), k, 2.8, PEDRA_Q[0]); mancha(ctx, p, 64, k, sem, PEDRA_Q[2]); mancha(ctx, { x: p.x, y: p.y + 1 }, 59, k, sem, PEDRA_Q[0]); mancha(ctx, { x: p.x, y: p.y + 4 }, 51, k, sem, TREVA[2])
      mancha(ctx, { x: p.x, y: p.y + 6 }, 40 + 2 * Math.sin(ms * 0.02), k, sem, TREVA[3]); mancha(ctx, { x: p.x, y: p.y + 7 }, 24 + 3 * Math.sin(ms * 0.025), k, sem, TREVA[4])
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, 0, 1900); if (t !== null) clarao(ctx, pe(alvo), 78, 36, POCO, 0.6, 0.6 * sobeDesce(t, 0.1, 0.5)) },
    duracaoDoChao: 2360, margemDoChao: { cima: 44, baixo: 52, lados: 92 },
    cena: cenaDe({ tinta: '#14020c', escuro: 0.62, bate: [IN], tremor: 4.4, clarao: 0.35, cor: '#ffb890', solta: 980, fim: 1600 }),
  },
})

// ---------------------------------------------------------------------------
// SACRED FIRE: fogo de vitral. Sete cores em cacos, montadas em rosacea, como
// luz atravessando uma catedral.
// ---------------------------------------------------------------------------

const SF = 240, SF_QUEBRA = 860
const PRISMA = rampa('#ffffff', '#fff6c8', '#ffb85c', '#d0406c')
const VIDRO = ['#e8385c', '#ff8a2c', '#ffd640', '#4cc864', '#2cb0e4', '#5c62e4', '#b850e0'] as const
const CLARO = ['#ff9cac', '#ffc48c', '#fff2a8', '#a8f0b0', '#a4e4ff', '#b0b4ff', '#e8b0ff'] as const
const CHUMBO = '#1c1430', BRANCO = '#ffffff'
/** Um caco com o friso de chumbo e metade clara. */
function caco(ctx: Ctx, v: readonly Ponto[], cor: number): void { forma(ctx, CHUMBO, v, 2); forma(ctx, VIDRO[cor % 7], v); forma(ctx, CLARO[cor % 7], [v[0], v[1], mistura(v[1], v[2], 0.4), mistura(v[0], v[v.length - 1], 0.35)]) }
/** Rosacea em pe: [raio de dentro, raio de fora, gomos, passo da cor]. */
const ANEIS = [[5, 17, 7, 3], [18, 34, 14, 1], [35, 52, 14, 2]] as const
const gomo = (p: Ponto, k: number, giro: number, r0: number, r1: number, n: number, i: number, achata: number, bico: number): Ponto[] => {
  const a = giro + i / n * TAU, m = TAU / n * 0.46
  return [polar(p, a - m, r0 * k, achata), polar(p, a - m, r1 * k, achata), polar(p, a, (r1 + bico) * k, achata), polar(p, a + m, r1 * k, achata), polar(p, a + m, r0 * k, achata)]
}
/** Chama de vitral: a lingua cortada em cacos, da base larga ate a ponta. */
function chamaDeVitral(ctx: Ctx, p: Ponto, ang: number, L: number, W: number, ms: number, cor: number): void {
  if (L < 5) return
  const n = ang + Math.PI / 2, b = [0, 0.26, 0.55, 0.8].map((u, i) => ({ q: polar(polar(p, ang, L * u), n, Math.sin(ms * 0.012 + u * 4) * 5 * u), w: W * [0.62, 1, 0.72, 0.36][i] })), ponta = polar(polar(p, ang, L), n, Math.sin(ms * 0.012 + 4) * 7)
  for (let i = 0; i < 3; i++) { const x = b[i], y = b[i + 1], d = 0.25 * (i % 2 ? 1 : -1), mx = polar(x.q, n, x.w * d), my = polar(y.q, n, -y.w * d); caco(ctx, [polar(x.q, n, -x.w), polar(y.q, n, -y.w), my, mx], cor + i); caco(ctx, [mx, my, polar(y.q, n, y.w), polar(x.q, n, x.w)], cor + i + 3) }
  caco(ctx, [polar(b[3].q, n, -b[3].w), ponta, polar(b[3].q, n, b[3].w)], cor + 6)
}
function sacredFire(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semG = sortear(rng, 35 * 3), semAg = sortear(rng, 14 * POR_AGULHA)
  if (ms < SF) { const u = entrada(rampaDoTempo(ms, 40, SF)), q = mistura(polar(origem, angulo, 14), alvo, u); for (const [d, w, k] of [[0.5, 15, 0], [-0.5, 15, 2], [0, 19, 4]] as const) chamaDeVitral(ctx, polar(q, angulo, 14), angulo + Math.PI + d, em(u, 44, 66) - Math.abs(d) * 22, w * 0.72, ms, k) }
  const abre = rampaDoTempo(ms, SF, SF + 260), giro = 0.35 * saida(rampaDoTempo(ms, SF, SF_QUEBRA)), quebra = ms - SF_QUEBRA
  let j = 0
  for (const [r0, r1, n, passo] of ANEIS) for (let i = 0; i < n; i++, j++) {
    // O miolo fica vazado sobre o alvo.
    if (r0 < 10 || ms < SF) continue
    const k = recuo(limitar(abre * 1.5 - r0 / 100)), v = gomo(alvo, k, giro * (r0 > 30 ? -1 : 1), r0 + 4, r1 + 4, n, i, 1, 6)
    if (k < 0.1) continue
    if (quebra <= 0) { caco(ctx, v, i * passo); continue }
    const s = semG.slice(j * 3, j * 3 + 3), f = quebra / (420 + 420 * s[0]); if (f >= 1) continue
    const a = giro + i / n * TAU, d = 46 * s[1] * saida(f), g = f * 5 * (s[2] - 0.5), m = polar(alvo, a, (r0 + r1) / 2 + 4)
    caco(ctx, v.map((q) => { const x = (q.x - m.x) * (1 - f), y = (q.y - m.y) * (1 - f); return { x: m.x + Math.cos(a) * d + x * Math.cos(g) - y * Math.sin(g), y: m.y + Math.sin(a) * d - 34 * f + x * Math.sin(g) + y * Math.cos(g) } }), i * passo)
  }
  if (ms > SF && quebra < 0) tracar(ctx, arco(alvo, 63 * recuo(limitar(abre * 1.2)), 63 * recuo(limitar(abre * 1.2)), 0, TAU, 40), CHUMBO, 2.4)
  // Linguas de vitral atras do anel, para continuar sendo fogo.
  if (ms > SF && quebra < 200) for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42, h = 30 * recuo(limitar(abre * 1.6 - 0.3)) * (1 - limitar(quebra / 200)) * (0.85 + 0.15 * Math.sin(ms * 0.02 + i * 2)); chamaDeVitral(ctx, polar(alvo, a, 62), a, h, 8, ms + i * 90, i) }
  agulhas(ctx, alvo, (ms - SF) / 210, semAg, 100, [VIDRO[1], BRANCO])
}
function sacredFireLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA)
  if (ms < SF) { const q = mistura(polar(origem, angulo, 14), alvo, entrada(rampaDoTempo(ms, 40, SF))); clarao(ctx, q, 50, 50, PRISMA, 0.35, 0.8); rastro(ctx, q, origem, 26, PRISMA, 0.4) }
  const f = janela(ms, SF, 420)
  if (f !== null) { clarao(ctx, alvo, 96, 90, PRISMA, 0.2 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 104 * (1 - f), PRISMA, (1 - f) ** 2) }
  const g = janela(ms, SF + 120, SF_QUEBRA - SF)
  if (g !== null) { clarao(ctx, alvo, 34, 34, PRISMA, 0.3, 0.45 * sobeDesce(g, 0.2, 0.2)); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + ms * 0.0005; rastro(ctx, polar(alvo, a, 30), polar(alvo, a, 96), 11, [[255, 255, 255], ...rampa(VIDRO[i], VIDRO[i])], 0.32 * sobeDesce(g, 0.3, 0.3)) } }
  const o = janela(ms, SF, 500)
  if (o !== null) onda(ctx, pe(alvo), 102, o, 12, PRISMA, 0.85)
  faiscas(ctx, ms, alvo, SF, semF.slice(0, 80), 0, TAU, 0.48, PRISMA, 640); faiscas(ctx, ms, alvo, SF_QUEBRA, semF.slice(80), 0, TAU, 0.34, PRISMA, 680)
}
const SACRED_FIRE = magnifico({
  desenhar: sacredFire, luz: sacredFireLuz, pele: { contorno: CHUMBO, base: VIDRO[0], meio: VIDRO[1], estrela: VIDRO[2], nucleo: BRANCO, particula: 'chama', acento: [...VIDRO, ...CLARO] }, duracao: 1250, cauda: 480, impactos: [SF],
  margem: { cima: 106, baixo: 90, lados: 100 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 14), t = ms / duracao, p = { x: origem.x, y: origem.y - 4 }; for (let i = 0; i < 14; i++) { const u = saida(limitar(t * 1.7 - sem[i] * 0.6)); if (u > 0) caco(ctx, gomo(p, 1, (1 - u) * 2 + ms * 0.0012, 26 + 44 * (1 - u), 40 + 44 * (1 - u), 14, i, 1, 5), i) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao; convergeLuz(ctx, origem, 74, t, sem, PRISMA, 0.8); clarao(ctx, origem, 52, 52, PRISMA, 0.4, 0.6 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1950, 2500)), k = saida(rampaDoTempo(ms, SF, SF + 240)) * some
      if (k <= 0.03) return
      rachaduras(ctx, ramos(p, 82, 7, sem), k, 2, CHUMBO); for (const [r0, r1, n, passo] of ANEIS) for (let i = 0; i < n; i++) caco(ctx, gomo(p, k * 1.3, 0.1, r0, r1, n, i, 0.45, 3), i * passo)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, SF, 1900), p = pe(alvo); if (t !== null) { clarao(ctx, p, 76, 35, PRISMA, 0.35, 0.45 * (1 - t)); ctx.strokeStyle = luzDe(PRISMA, 0.1, 0.5 * (1 - t)); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 73, 33, 0, 0, TAU); ctx.stroke() } },
    duracaoDoChao: 2510, margemDoChao: { cima: 44, baixo: 48, lados: 92 },
    cena: cenaDe({ tinta: '#0e0a20', escuro: 0.6, bate: [SF], tremor: 4.2, clarao: 0.42, cor: '#fff4d0', solta: 900, fim: 1500 }),
  },
})

export const VITRAL: Familia = { single: { inferno: INFERNO, sacred_fire: SACRED_FIRE }, area: {} }
