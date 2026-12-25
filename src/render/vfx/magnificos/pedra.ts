// HEAD SMASH, STONE EDGE e PRECIPICE BLADES: a pedra como capacete, como
// lanca e como coroa. Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, detritos, em, entrada, estouro, faiscas, fita, janela, limitar, luzDe, magnifico, mancha, mistura, onda, pe,
  poeira, polar, rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sortear, TAU, vala,
  POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Rampa, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
/** A luz da cena vem de cima e da esquerda, em toda pedra. */
const SOL = -2.3
const poli = (ctx: Ctx, pts: readonly Ponto[]) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath() }

// ---------------------------------------------------------------------------
// HEAD SMASH (single): uma carapaca de rocha se monta em volta de quem usa, vira
// ariete e estilhaca no alvo. Metade dos pedacos volta em cima de quem bateu.
// ---------------------------------------------------------------------------

const HS = 320, HS_VOLTA = 660
const GIZ = rampa('#ffffff', '#ffe9c0', '#ffb25a', '#8a4a1c')
/** contorno, sombra funda, sombra, meio, luz, quina acesa. */
const ROCHA = ['#22160f', '#4a3222', '#6f4c30', '#9a6e42', '#c69a60', '#f0d49a'] as const
const PO_OCRE: Tons = ['#3a291c', '#8a6a48', '#b8966a', '#e0c698']
const PELE_HEAD: Pele = {
  contorno: ROCHA[0], base: ROCHA[3], meio: ROCHA[4], nucleo: '#fff8e6', estrela: ROCHA[5], particula: 'pedra',
  acento: [...ROCHA, ...PO_OCRE, '#ffb25a'],
}

interface Faceta { pts: Ponto[]; c: Ponto; a: number; tom: number }
/** Penedo em facetas ao redor de (0,0), com bico no rumo `rumo`: lados em volta e um topo claro. */
function facetas(r: number, sem: readonly number[], rumo: number, bico: number, n = 9): Faceta[] {
  const ang = (i: number) => rumo + (i % n + (i % n ? (sem[i % n] - 0.5) * 0.45 : 0)) / n * TAU
  const fora = (i: number) => polar({ x: 0, y: 0 }, ang(i), r * em(sem[(i % n) + 9], 0.86, 1.06) * (1 + bico * Math.max(0, Math.cos(ang(i) - rumo)) ** 6))
  const dentro = (i: number) => polar({ x: -r * 0.1, y: -r * 0.14 }, ang(i) + 0.2, r * em(sem[(i * 5) % 18], 0.4, 0.56) * (1 + bico * 0.8 * Math.max(0, Math.cos(ang(i) - rumo)) ** 6))
  const fs: Faceta[] = Array.from({ length: n }, (_, i) => {
    const pts = [fora(i), fora(i + 1), dentro(i + 1), dentro(i)], a = Math.atan2(pts[0].y + pts[1].y, pts[0].x + pts[1].x)
    return { pts, a, tom: limitar(Math.round(2.5 + 1.7 * Math.cos(a - SOL) + (sem[i] - 0.5) * 0.8), 1, 4), c: { x: (pts[0].x + pts[2].x) / 2, y: (pts[0].y + pts[2].y) / 2 } }
  })
  const topo = Array.from({ length: n }, (_, i) => dentro(i)), meio = Math.floor(n / 2)
  fs.push({ pts: topo.slice(0, meio + 1), a: rumo + 0.8, tom: 4, c: polar({ x: 0, y: 0 }, rumo + 0.8, r * 0.2) }, { pts: [...topo.slice(meio), topo[0]], a: rumo - 2, tom: 5, c: polar({ x: 0, y: 0 }, rumo - 2, r * 0.2) })
  return fs
}
/** Desenha as facetas, cada uma onde `lugar` mandar: montada, solta ou voando. */
function pintarFacetas(ctx: Ctx, p: Ponto, fs: readonly Faceta[], lugar: (f: Faceta, i: number) => { x: number; y: number; g: number; k: number } | null, grossa = 0): void {
  const postas = fs.flatMap((f, i) => {
    const l = lugar(f, i)
    if (!l || l.k < 0.06) return []
    const c = Math.cos(l.g) * l.k, s = Math.sin(l.g) * l.k
    return [{ tom: f.tom, pts: f.pts.map((q) => { const x = q.x - f.c.x, y = q.y - f.c.y; return { x: p.x + f.c.x + l.x + x * c - y * s, y: p.y + f.c.y + l.y + x * s + y * c } }) }]
  })
  ctx.lineJoin = 'round'
  const fundo = (f: { pts: Ponto[] }) => poli(ctx, f.pts.map((q) => ({ x: q.x + 0.6, y: q.y + grossa })))
  ctx.strokeStyle = ROCHA[0]; ctx.lineWidth = 3
  for (const f of postas) { poli(ctx, f.pts); ctx.stroke(); if (grossa) { fundo(f); ctx.stroke() } }
  if (grossa) for (const f of postas) { fundo(f); ctx.fillStyle = ROCHA[1]; ctx.fill() }
  for (const f of postas) {
    poli(ctx, f.pts); ctx.fillStyle = ROCHA[f.tom]; ctx.fill()
    // Cada placa tem um lascado: meia face um tom abaixo.
    if (f.pts.length === 4) { poli(ctx, [f.pts[1], mistura(f.pts[0], f.pts[3], 0.45), f.pts[2]]); ctx.fillStyle = ROCHA[Math.max(1, f.tom - 1)]; ctx.fill() }
    // Junta escura embaixo, quina clara em cima: e o que da espessura a cada placa.
    ctx.lineWidth = 0.9; ctx.strokeStyle = ROCHA[Math.max(0, f.tom - 2)]; ctx.stroke()
    ctx.strokeStyle = ROCHA[Math.min(5, f.tom + 1)]; ctx.beginPath(); ctx.moveTo(f.pts[0].x, f.pts[0].y); ctx.lineTo(f.pts[1].x, f.pts[1].y); ctx.stroke()
  }
}
/** Onde esta o ariete: puxa pra tras, depois arranca. */
const ariete = (c: ContextoVfx): Ponto => {
  const u = rampaDoTempo(c.ms, 0, HS), d = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y)
  const s = u < 0.35 ? -0.16 * Math.sin(u / 0.35 * Math.PI / 2) : -0.16 + 1.16 * ((u - 0.35) / 0.65) ** 2.2
  return polar(c.origem, c.angulo, s * Math.max(0, d - 12))
}

function headSmash(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 18), semQ = sortear(rng, 11 * 4), semP = sortear(rng, 14 * POR_BAFORADA), semD = sortear(rng, 18 * POR_DETRITO), semA = sortear(rng, 13 * POR_AGULHA), semR = sortear(rng, 12 * 3), semT = sortear(rng, 11 * 3)
  const fs = facetas(25, sem, angulo, 0.62), chao = pe(alvo), chaoO = pe(origem)
  if (ms < HS) {
    const p = ariete(c), u = rampaDoTempo(ms, HS * 0.35, HS)
    // Po que ele levanta ao arrancar, preso no chao de onde saiu.
    poeira(ctx, polar(chaoO, angulo + Math.PI, 6), 42, (ms - HS * 0.35) / 460, semT, 7, PO_OCRE)
    for (const o of [-16, 0, 15]) {
      const a = polar(polar(p, angulo + Math.PI / 2, o), angulo, -18), b = polar(a, angulo, -(o ? 34 : 50) * u)
      if (u > 0.05) fita(ctx, [a, mistura(a, b, 0.33), mistura(a, b, 0.66), b], 8 * u, [[ROCHA[0], 1.5], [ROCHA[4], 1], [ROCHA[5], 0.5]], (q) => 1 - q)
    }
    pintarFacetas(ctx, p, fs, () => ({ x: 0, y: 0, g: 0, k: 1 }))
    return
  }
  poeira(ctx, polar(chaoO, angulo + Math.PI, 6), 42, (ms - HS * 0.35) / 460, semT, 7, PO_OCRE)
  poeira(ctx, chao, 84, (ms - HS) / 900, semR, 9, PO_OCRE)
  estouro(ctx, ms, polar(alvo, angulo, 12), HS, semP, { R: 62, tam: 9.5, vida: 640, sobe: 22, dir: angulo, abre: 2.8, tons: () => PO_OCRE })
  // A casca: as placas da frente furam o alvo, as de tras voltam no dono.
  const t = ms - HS, bate = polar(alvo, angulo, -12)
  pintarFacetas(ctx, bate, fs, (_, i) => {
    const [a, b, d, e] = semQ.slice(i * 4, i * 4 + 4), volta = i % 2 === 0, vida = em(b, 820, 1050)
    if (t > vida) return null
    const rumo = (volta ? angulo + Math.PI : angulo) + (a - 0.5) * 2.5, v = em(d, 0.2, 0.42) * (1 - Math.exp(-t * 0.006)) / 0.006
    const x = Math.cos(rumo) * v, base = Math.sin(rumo) * v * 0.55 + 14, alto = em(e, 28, 58), T = em(b, 340, 520)
    const q = t / T, salto = q < 1 ? 4 * q * (1 - q) * alto : q < 1.5 ? 4 * (q - 1) * (1.5 - q) * alto * 0.7 : 0
    const k = saida(Math.min(1, t / 90))
    return { x: x * k, y: (Math.min(1, q * 1.4) * base - salto), g: (a - 0.5) * 11 * Math.min(1.5, q), k: 1 - entrada(limitar((t - vida * 0.68) / (vida * 0.32))) }
  }, 4)
  detritos(ctx, ms, alvo, HS, semD, { vel: 0.44, tam: 5, vida: 1300, abre: 5, chao: chao.y + 10, tons: [ROCHA[0], ROCHA[2], ROCHA[4]] })
  // O recuo: pedregulhos desabam em cima de quem usou.
  for (let i = 0; i < 5; i++) {
    const [a, b, d] = semQ.slice(i * 3 + 20, i * 3 + 23), cai = HS_VOLTA - 60 + i * 34, u = rampaDoTempo(ms, cai - 240, cai)
    if (u <= 0 || ms > cai + 700) continue
    const r = em(b, 5, 9), quica = Math.abs(Math.sin(limitar((ms - cai) / 260) * Math.PI)) * 11, rola = limitar((ms - cai) / 520)
    const q = { x: chaoO.x + (a - 0.5) * 46 * (1 + rola * 0.6), y: chaoO.y + (d - 0.5) * 12 - (1 - u * u) * 74 - quica }
    pintarFacetas(ctx, q, facetas(r, sem.slice(i).concat(sem), a * 6, 0, 6), () => ({ x: 0, y: 0, g: 0, k: 1 - entrada(limitar((ms - cai - 420) / 280)) }))
  }
  agulhas(ctx, polar(alvo, angulo, -6), (ms - HS) / 190, semA, 88, [ROCHA[0], '#fff8e6'])
}

function headSmashLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 18), semF = sortear(rng, 26 * POR_FAISCA)
  const u = janela(ms, HS * 0.45, HS * 0.55)
  if (u !== null) { const p = polar(ariete(c), angulo, 30); rastro(ctx, p, origem, 26 * u, GIZ, 0.55 * u); clarao(ctx, p, 30 * u + 1, 30 * u + 1, GIZ, 0.2, 0.7 * u)
    // As juntas acendem: a pedra ja vai rachando antes de bater.
    const q = ariete(c)
    ctx.strokeStyle = `rgba(255,196,110,${(0.9 * u).toFixed(3)})`; ctx.lineWidth = 1.5; ctx.beginPath()
    for (const f of facetas(25, sem, angulo, 0.62).slice(0, 9)) { ctx.moveTo(q.x + f.pts[0].x, q.y + f.pts[0].y); ctx.lineTo(q.x + f.pts[3].x, q.y + f.pts[3].y); ctx.lineTo(q.x + f.pts[2].x, q.y + f.pts[2].y) }
    ctx.stroke()
  }
  const b = janela(ms, HS, 240)
  if (b !== null) clarao(ctx, alvo, 78, 72, GIZ, b * 0.6, (1 - b) ** 1.4)
  // Meia-lua de pressao: a testada empurra o ar pra frente dela, e so pra frente.
  const r = janela(ms, HS, 340)
  if (r !== null) for (const [R, w, al] of [[92, 11, 0.8], [66, 6, 0.6]] as const) {
    const q = R * saida(r) + 4, volta = polar(alvo, angulo, 2 * (q * 0.773 - w * (1.6 - r))), fim = polar(alvo, angulo - 1.1, q)
    ctx.fillStyle = `rgba(255,236,196,${(al * (1 - r) ** 1.4).toFixed(3)})`
    ctx.beginPath(); ctx.arc(alvo.x, alvo.y, q, angulo - 1.1, angulo + 1.1); ctx.quadraticCurveTo(volta.x, volta.y, fim.x, fim.y); ctx.fill()
  }
  faiscas(ctx, ms, alvo, HS, semF, angulo, 5.2, 0.42, GIZ, 560, { chao: alvo.y + 26 })
  const v = janela(ms, HS_VOLTA, 240)
  if (v !== null) clarao(ctx, pe(origem), 44, 24, GIZ, 0.5, 0.5 * (1 - v))
}

const HEAD_SMASH = magnifico({
  desenhar: headSmash, luz: headSmashLuz, pele: PELE_HEAD, duracao: 1400, cauda: 500, impactos: [HS],
  margem: { cima: 90, baixo: 72, lados: 92 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 18), semL = sortear(rng, 11 * 2), t = ms / duracao
      // Cada placa sai do chao, sobe em volta do corpo e fecha com um tranco.
      pintarFacetas(ctx, origem, facetas(25, sem, angulo, 0.62), (f, i) => {
        const u = limitar((t - semL[i * 2] * 0.3) / 0.62), longe = (1 - entrada(u)) * em(semL[i * 2 + 1], 26, 40) + (u < 1 ? 5 : 0)
        const a = f.a + (1 - u) * 1.6
        return u <= 0 ? null : { x: Math.cos(a) * longe, y: Math.sin(a) * longe * 0.7 + (1 - saida(u)) * 16, g: (1 - u) * 2.4 * (i % 2 ? 1 : -1), k: Math.min(1, u * 3) * (0.72 + 0.28 * u) }
      }, t < 0.9 ? 3 : 0)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 40), t = ms / duracao
      clarao(ctx, pe(origem), 50 * t + 1, 24 * t + 1, GIZ, 0.6, 0.5 * t)
      const fecha = janela(t, 0.86, 0.14)
      if (fecha !== null) onda(ctx, origem, 46, fecha, 7, GIZ, 0.8, 0.9)
      if (t > 0.5) { ctx.globalAlpha = (t - 0.5) * 1.4; rachaduras(ctx, ramos(origem, 24, 5, sem).map((l) => l.map((q) => ({ x: q.x, y: origem.y + (q.y - origem.y) * 1.9 }))), 1, 1.4, '#ffb25a'); ctx.globalAlpha = 1 }
    },
    // O chao tambem racha dos dois lados: uma vala atravessada e as duas crateras.
    chao: (c) => {
      const { ctx, ms, alvo, origem, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), o = pe(origem)
      const k = saida(rampaDoTempo(ms, HS, HS + 170)), v = saida(rampaDoTempo(ms, HS_VOLTA, HS_VOLTA + 170)), some = 1 - rampaDoTempo(ms, 2150, 2550) ** 2
      if (k <= 0) return
      mancha(ctx, p, 60, k * some, sem, ROCHA[1]); mancha(ctx, p, 50, k * some, sem.slice(4), ROCHA[2])
      rachaduras(ctx, ramos(p, 96, 9, sem), k * some, 5, ROCHA[0]); rachaduras(ctx, ramos(p, 62, 9, sem.slice(3)), k * some, 2, ROCHA[3])
      for (const s of [1, -1]) vala(ctx, polar(p, angulo + Math.PI / 2 * s, -4), polar(p, angulo + Math.PI / 2 * s + 0.2, 74, 0.7), k, 15 * some, sem.slice(s + 1), [ROCHA[0], ROCHA[1], ROCHA[4]])
      if (v > 0) { mancha(ctx, o, 32, v * some, sem.slice(8), ROCHA[1]); rachaduras(ctx, ramos(o, 46, 7, sem.slice(8)), v * some, 3, ROCHA[0]) }
    },
    chaoLuz: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), t = janela(ms, HS, 700)
      if (t === null) return
      ctx.globalAlpha = 1 - t; rachaduras(ctx, ramos(pe(alvo), 96, 9, sem), saida(Math.min(1, t * 6)), 2, '#ffc070'); ctx.globalAlpha = 1
    },
    duracaoDoChao: 2550, margemDoChao: { cima: 70, baixo: 66, lados: 90 },
    cena: (ms) => ms < 0
      ? { escuro: 0.42 * rampaDoTempo(ms, -500, -60), tinta: '#170f0a' }
      : { escuro: 0.42 * (1 - rampaDoTempo(ms, HS + 300, 1200)), tinta: '#170f0a', tremor: Math.max(5 * batida(ms, HS, 520), 2.6 * batida(ms, HS_VOLTA, 260)), clarao: 0.45 * batida(ms, HS, 170), corDoClarao: '#fff0d0' },
  },
})

// ---------------------------------------------------------------------------
// STONE EDGE (single): a pedra nasce do chao e corre: cada lasca maior que a
// anterior, ate a maior de todas subir debaixo do alvo.
// ---------------------------------------------------------------------------

const SE = 440, SE_QUEBRA = 930
const GELO = rampa('#ffffff', '#c4ecff', '#6fb4e8', '#24406e')
/** contorno, sombra, meio, luz, fio. */
const ARDOSIA = ['#0e1424', '#243450', '#42608c', '#7ea4cc', '#d8f4ff'] as const
const PO_FRIO: Tons = ['#1c2230', '#4f5a6c', '#808c9e', '#b6c2d0']
const PELE_STONE: Pele = {
  contorno: ARDOSIA[0], base: ARDOSIA[2], meio: ARDOSIA[3], nucleo: '#ffffff', estrela: ARDOSIA[4], particula: 'pedra',
  acento: [...ARDOSIA, ...PO_FRIO, '#3a4a66'],
}
type Tons5 = readonly [string, string, string, string, string]

/** Lasca de pedra: face clara a esquerda, face escura a direita, ombro quebrado e fio aceso. */
function lasca(ctx: Ctx, b: Ponto, h: number, w: number, inclina: number, sem: number, tons: Tons5): void {
  if (h < 3 || w < 1) return
  const c = Math.cos(inclina), s = Math.sin(inclina), P = (x: number, y: number): Ponto => ({ x: b.x + x * c + y * s, y: b.y + x * s - y * c })
  const eL = P(-w, 0), oL = P(-w * 0.82, h * em(sem, 0.5, 0.66)), pt = P(w * em(sem, -0.25, 0.3), h), oR = P(w * 0.72, h * em(sem, 0.7, 0.46)), eR = P(w, 0)
  const qB = P(w * em(sem, 0.28, 0), -w * 0.42), qM = P(w * em(sem, 0.05, -0.2), h * 0.6), dR = P(w * 0.95, h * 0.26)
  ctx.lineJoin = 'round'
  poli(ctx, [eL, oL, pt, oR, dR, eR, qB]); ctx.strokeStyle = tons[0]; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = tons[1]; ctx.fill()
  poli(ctx, [eL, oL, qM, qB]); ctx.fillStyle = tons[2]; ctx.fill()
  poli(ctx, [oL, pt, qM]); ctx.fillStyle = tons[3]; ctx.fill()
  poli(ctx, [P(-w * 0.9, h * 0.12), oL, P(-w * 0.45, h * 0.44)]); ctx.fill()
  // Fio: so na aresta que a luz pega, mais grosso perto da ponta.
  ctx.strokeStyle = tons[4]; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, w * 0.13)
  ctx.beginPath(); ctx.moveTo(oL.x, oL.y); ctx.lineTo(pt.x, pt.y); ctx.lineTo(qM.x, qM.y); ctx.stroke()
}
/** Luz que corre a lamina do pe a ponta. */
function lampejo(ctx: Ctx, b: Ponto, ponta: Ponto, w: number, r: Rampa, a: number): void {
  if (a <= 0.01) return
  const g = ctx.createLinearGradient(b.x, b.y, ponta.x, ponta.y)
  g.addColorStop(0, luzDe(r, 0.7, 0)); g.addColorStop(0.75, luzDe(r, 0.25, a)); g.addColorStop(1, luzDe(r, 0, a))
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(b.x - w, b.y); ctx.lineTo(ponta.x, ponta.y); ctx.lineTo(b.x + w, b.y); ctx.closePath(); ctx.fill()
}
/** Entulho em volta do pe de uma lasca. */
function entulho(ctx: Ctx, b: Ponto, w: number, sem: readonly number[], de: number, tons: Tons5): void {
  for (const passe of [0, 1, 2]) {
    ctx.fillStyle = tons[[0, 2, 3][passe]]; ctx.beginPath()
    for (let i = 0; i < 5; i++) {
      const x = b.x + (i / 4 * 2 - 1) * w * 1.25, y = b.y + 2 + sem[(de + i) % sem.length] * 3, r = w * em(sem[(de + i * 3) % sem.length], 0.24, 0.46) + (passe ? 0 : 1.3), o = passe === 2 ? -r * 0.25 : 0, k = passe === 2 ? 0.5 : 1
      if (r < 0.8) continue
      ctx.moveTo(x - r * k + o, y + r * 0.5 * k + o); ctx.lineTo(x - r * 0.4 * k + o, y - r * 0.8 * k + o); ctx.lineTo(x + r * 0.7 * k + o, y - r * 0.6 * k + o); ctx.lineTo(x + r * k + o, y + r * 0.5 * k + o); ctx.closePath()
    }
    ctx.fill()
  }
}
interface Espeto { p: Ponto; h: number; w: number; inc: number; t0: number; some: number; s: number }
/** Altura no tempo: rasga o chao em 90 ms, passa do ponto e assenta; no fim racha e afunda. */
const altura = (e: Espeto, ms: number) => ms < e.t0 ? 0 : recuo(rampaDoTempo(ms, e.t0, e.t0 + 130)) * (1 - entrada(rampaDoTempo(ms, e.some, e.some + 300)))

/** A fila que corre e a coroa do fim. `fundo` = as que ficam atras do alvo. */
function fileira(c: ContextoVfx, sem: readonly number[], fundo: boolean): Espeto[] {
  const a = pe(c.origem), z = pe(c.alvo), es: Espeto[] = []
  if (!fundo) for (let i = 0; i < 7; i++) {
    const u = em(i / 6, 0.2, 0.74), lado = (i % 2 ? 1 : -1) * em(sem[i], 4, 9)
    es.push({ p: polar(mistura(a, z, u), c.angulo + Math.PI / 2, lado, 0.7), h: em(u, 12, 46) * em(sem[i + 7], 0.85, 1.12), w: em(u, 4.5, 10), inc: Math.cos(c.angulo) * 0.35 + (sem[i + 3] - 0.5) * 0.35, t0: 60 + (SE - 130) * Math.sqrt((u - 0.2) / 0.54), some: 740 + i * 30, s: sem[i + 9] })
  }
  // A coroa abre em leque; a do meio e a maior e sobe por tras do corpo.
  const coroa = fundo ? [[-23, -5, 58, 10], [22, -6, 64, 11], [-2, -9, 98, 17]] : [[-33, 5, 40, 9], [33, 6, 44, 9], [-17, 13, 27, 8], [18, 14, 30, 8]]
  coroa.forEach(([x, y, h, w], i) => es.push({ p: { x: z.x + x, y: z.y + y }, h: h * em(sem[i + 14], 0.92, 1.08), w, inc: x * 0.0125 + (sem[i + 2] - 0.5) * 0.12, t0: SE - 12 + (fundo && i === 2 ? 0 : Math.abs(x)), some: SE_QUEBRA + i * 30 + (fundo ? 60 : 0), s: sem[i + 11] }))
  return es.sort((p, q) => p.p.y - q.p.y)
}
function pintarFileira(c: ContextoVfx, es: readonly Espeto[], sem: readonly number[]): void {
  es.forEach((e, i) => {
    const k = altura(e, c.ms)
    if (k <= 0.03) return
    lasca(c.ctx, e.p, e.h * k, e.w * Math.min(1, 0.5 + k * 0.5), e.inc, e.s, ARDOSIA)
    entulho(c.ctx, e.p, e.w * Math.min(1, k), sem, i * 2, ARDOSIA)
  })
}

function stoneEdge(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const sem = sortear(rng, 24), semD = sortear(rng, 16 * POR_DETRITO), semE = sortear(rng, 18 * POR_DETRITO), semP = sortear(rng, 12 * POR_BAFORADA), semA = sortear(rng, 12 * POR_AGULHA), semR = sortear(rng, 11 * 3), semM = sortear(rng, 7 * 3 * POR_DETRITO)
  const p = pe(alvo), es = fileira(c, sem, false)
  estouro(ctx, ms, p, SE, semP, { R: 56, tam: 8.5, vida: 480, sobe: 12, achata: 0.5, tons: () => PO_FRIO })
  es.filter((e) => e.t0 < SE - 40).forEach((e, i) => detritos(ctx, ms, e.p, e.t0, semM.slice(i * 15, i * 15 + 15), { vel: 0.24, tam: 3, vida: 480, abre: 2.2, chao: e.p.y + 6, tons: [ARDOSIA[0], ARDOSIA[2], ARDOSIA[3]] }))
  pintarFileira(c, es, sem)
  detritos(ctx, ms, p, SE, semD, { vel: 0.5, tam: 4.6, vida: 1100, abre: 2.2, chao: p.y + 14, tons: [ARDOSIA[0], ARDOSIA[2], ARDOSIA[4]] })
  // No fim a pedra nao some: estilhaca pra fora e abre a vista do alvo.
  detritos(ctx, ms, { x: alvo.x, y: alvo.y - 26 }, SE_QUEBRA + 70, semE, { vel: 0.26, tam: 7, vida: 950, abre: 4.4, chao: p.y + 12, tons: [ARDOSIA[0], ARDOSIA[2], ARDOSIA[3]] })
  poeira(ctx, p, 66, (ms - SE_QUEBRA - 60) / 800, semR, 7.5, PO_FRIO)
  // As agulhas sobem com a lamina, em leque, e nao em roda.
  agulhas(ctx, { x: alvo.x, y: alvo.y + 4 }, (ms - SE) / 230, semA, 82, [ARDOSIA[0], '#ffffff'], -Math.PI / 2, 2.1, 1)
}

function stoneEdgeLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const sem = sortear(rng, 24), semF = sortear(rng, 24 * POR_FAISCA), semG = sortear(rng, 16 * POR_FAISCA)
  const es = [...fileira(c, sem, false), ...fileira(c, sem, true)]
  // Um lampejo corre o fio de cada lasca no instante em que ela rasga o chao.
  for (const e of es) {
    const t = janela(ms, e.t0, 210)
    if (t === null) continue
    const ponta = { x: e.p.x + Math.sin(e.inc) * e.h, y: e.p.y - Math.cos(e.inc) * e.h }
    lampejo(ctx, e.p, mistura(e.p, ponta, saida(Math.min(1, t * 2.5))), e.w * 0.7, GELO, 0.85 * (1 - t))
    clarao(ctx, e.p, e.w * 2.4, e.w * 1.2, GELO, 0.3, 0.55 * (1 - t))
  }
  const b = janela(ms, SE, 260)
  if (b !== null) { clarao(ctx, { x: alvo.x, y: alvo.y - 12 }, 58, 82, GELO, b * 0.6, 0.85 * (1 - b)) }
  faiscas(ctx, ms, alvo, SE, semF, -Math.PI / 2, 2.4, 0.46, GELO, 620)
  const g = janela(ms, 780, 240)
  if (g !== null) { const e = fileira(c, sem, true).find((q) => q.w === 17); if (e) { const q = { x: e.p.x + Math.sin(e.inc) * e.h, y: e.p.y - Math.cos(e.inc) * e.h }; clarao(ctx, q, 20, 20, GELO, 0.1, Math.sin(Math.PI * g)) } }
  faiscas(ctx, ms, { x: alvo.x, y: alvo.y - 24 }, SE_QUEBRA + 70, semG, -Math.PI / 2, 5, 0.22, GELO, 600)
}

const STONE_EDGE = magnifico({
  desenhar: stoneEdge, luz: stoneEdgeLuz, pele: PELE_STONE, duracao: 1500, cauda: 600, impactos: [SE],
  margem: { cima: 120, baixo: 48, lados: 78 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 24), t = ms / duracao, p = pe(origem)
      // Lascas pequenas brotam em volta dos pes, tremendo, e apontam pro alvo.
      for (let i = 0; i < 8; i++) {
        const a = angulo + (i / 7 - 0.5) * 4.2, k = saida(limitar(t * 1.7 - sem[i] * 0.7)), b = polar(p, a, em(sem[i + 8], 19, 27), 0.5)
        const treme = Math.sin(ms * 0.09 + i * 2) * t * 0.7
        if (k > 0.05) { lasca(ctx, { x: b.x + treme, y: b.y }, em(sem[i + 8], 9, 17) * k, 4 * k, Math.cos(a) * 0.4, sem[i + 3], ARDOSIA); entulho(ctx, b, 4 * k, sem, i, ARDOSIA) }
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, alvo, rng }) => {
      const sem = sortear(rng, 40), t = ms / duracao, a = pe(origem)
      clarao(ctx, a, 40 * t + 1, 19 * t + 1, GELO, 0.5, 0.65 * t)
      // A fenda que ja aponta o caminho.
      const z = mistura(a, pe(alvo), 0.75), pts = Array.from({ length: 9 }, (_, i) => polar(mistura(a, z, i / 8), sem[i] * TAU, i % 8 ? 4 : 0, 0.6))
      ctx.globalAlpha = 0.4 + 0.5 * t; rachaduras(ctx, [pts], entrada(t), 4, '#3a7ab8'); rachaduras(ctx, [pts], entrada(t), 1.6, '#e4f8ff'); ctx.globalAlpha = 1
    },
    chao: (c) => {
      const { ctx, ms, alvo, origem, rng } = c, sem = sortear(rng, 24), semQ = sortear(rng, 50), p = pe(alvo), some = 1 - rampaDoTempo(ms, 2200, 2600) ** 2
      const corre = rampaDoTempo(ms, 20, SE - 60), k = saida(rampaDoTempo(ms, SE - 10, SE + 150))
      vala(ctx, pe(origem), p, corre, 20 * some, semQ, [ARDOSIA[0], ARDOSIA[1], ARDOSIA[2]])
      if (k > 0) {
        mancha(ctx, p, 62, k * some, semQ, ARDOSIA[0]); mancha(ctx, p, 53, k * some, semQ.slice(5), ARDOSIA[1]); mancha(ctx, { x: p.x, y: p.y - 1 }, 38, k * some, semQ.slice(9), '#3a4a66')
        rachaduras(ctx, ramos(p, 88, 8, semQ), k * some, 3.6, ARDOSIA[0])
      }
      pintarFileira(c, fileira(c, sem, true), sem)
    },
    chaoLuz: (c) => {
      const { ctx, ms, alvo, origem } = c, t = janela(ms, 40, 1300)
      if (t === null) return
      const u = rampaDoTempo(ms, 20, SE - 60), a = pe(origem), z = mistura(a, pe(alvo), u)
      if (ms < SE + 200) { const some = 0.8 * (1 - rampaDoTempo(ms, SE - 60, SE + 200)); lampejo(ctx, a, z, 6, GELO, some); clarao(ctx, z, 22, 12, GELO, 0.2, some) }
      if (ms > SE) clarao(ctx, pe(alvo), 66, 32, GELO, 0.5, 0.6 * (1 - t))
    },
    duracaoDoChao: 2600, margemDoChao: { cima: 128, baixo: 44, lados: 90 },
    cena: (ms) => ms < 0
      ? { escuro: 0.46 * rampaDoTempo(ms, -500, -60), tinta: '#080d1a', tremor: 0.6 }
      : { escuro: 0.46 * (1 - rampaDoTempo(ms, SE + 420, 1500)), tinta: '#080d1a', tremor: ms < SE ? 0.6 + ms / SE : Math.max(5 * batida(ms, SE, 480), 2 * batida(ms, SE_QUEBRA + 70, 260)), clarao: 0.35 * batida(ms, SE, 170), corDoClarao: '#d8f0ff' },
  },
})

// ---------------------------------------------------------------------------
// PRECIPICE BLADES (area): o chao inteiro vira uma coroa de laminas curvas,
// anel atras de anel, com o magma aceso no pe de cada uma.
// ---------------------------------------------------------------------------

const PB = 300, PB_CAI = 900
const MAGMA = rampa('#fff6cc', '#ffcf4a', '#ff6420', '#9a1410')
const TERRACOTA: Tons5 = ['#2a0c0c', '#6a1f18', '#a83a22', '#dc6a34', '#ffc27a']
const PO_BARRO: Tons = ['#2e1410', '#6e3a28', '#a4603e', '#d49a68']
const PELE_PRECIPICE: Pele = {
  contorno: TERRACOTA[0], base: TERRACOTA[2], meio: TERRACOTA[3], nucleo: '#fff6cc', estrela: '#ffcf4a', particula: 'pedra',
  acento: [...TERRACOTA, ...PO_BARRO, '#ff6420', '#c8240e', '#431310'],
}
/** [raio, quantas, altura, meia-largura]: a coroa cresce ate o segundo anel e abre no terceiro. */
const ANEIS = [[0.3, 7, 50, 10], [0.58, 10, 80, 15], [0.88, 13, 62, 13]] as const

/** Lamina curva: gume convexo claro, costas escuras, veio no meio e magma subindo do pe. */
function lamina(ctx: Ctx, b: Ponto, h: number, w: number, inclina: number, curva: number, brasa: number): void {
  if (h < 4) return
  const c = Math.cos(inclina), s = Math.sin(inclina), P = (x: number, y: number): [number, number] => [b.x + x * c + y * s, b.y + x * s - y * c]
  const x1 = curva * h * 0.34
  const forma = (e: number) => { ctx.beginPath(); ctx.moveTo(...P(-w - e, -e)); ctx.quadraticCurveTo(...P(-w * 1.2 - e - x1 * 0.35, h * 0.55), ...P(x1, h + e * 2)); ctx.quadraticCurveTo(...P(w * 0.75 + e - x1 * 0.1, h * 0.55), ...P(w + e, -e)); ctx.quadraticCurveTo(...P(0, -w * 0.7 - e), ...P(-w - e, -e)); ctx.closePath() }
  forma(1.5); ctx.fillStyle = TERRACOTA[0]; ctx.fill()
  forma(0); ctx.fillStyle = TERRACOTA[1]; ctx.fill()
  // Face da luz.
  ctx.beginPath(); ctx.moveTo(...P(-w, 0)); ctx.quadraticCurveTo(...P(-w * 1.2 - x1 * 0.35, h * 0.55), ...P(x1, h)); ctx.quadraticCurveTo(...P(w * 0.1 - x1 * 0.2, h * 0.5), ...P(w * 0.18, -w * 0.3)); ctx.closePath(); ctx.fillStyle = TERRACOTA[2]; ctx.fill()
  ctx.beginPath(); ctx.moveTo(...P(-w * 0.93, h * 0.2)); ctx.quadraticCurveTo(...P(-w * 1.1 - x1 * 0.35, h * 0.58), ...P(x1, h)); ctx.quadraticCurveTo(...P(-w * 0.5 - x1 * 0.25, h * 0.52), ...P(-w * 0.45, h * 0.26)); ctx.closePath(); ctx.fillStyle = TERRACOTA[3]; ctx.fill()
  // Dentes lascados nas costas.
  ctx.fillStyle = TERRACOTA[0]; ctx.beginPath()
  for (const u of [0.3, 0.52]) { ctx.moveTo(...P(w * (0.98 - u * 0.4), h * u)); ctx.lineTo(...P(w * 0.35, h * (u + 0.05))); ctx.lineTo(...P(w * (0.9 - u * 0.4), h * (u + 0.12))); ctx.closePath() }
  ctx.fill()
  ctx.strokeStyle = TERRACOTA[4]; ctx.lineWidth = Math.max(1, w * 0.13); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(...P(-w * 1.02 - x1 * 0.15, h * 0.42)); ctx.quadraticCurveTo(...P(-w * 0.8 - x1 * 0.25, h * 0.72), ...P(x1, h)); ctx.stroke()
  // O pe ainda esta derretido.
  if (brasa > 0.05) for (const [cor, k] of [['#c8240e', 1], ['#ff6420', 0.68], ['#ffcf4a', 0.36]] as const) {
    const a = h * 0.34 * brasa * k
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(...P(-w * 0.96, 0)); ctx.lineTo(...P(-w * 0.62, a * 0.8)); ctx.lineTo(...P(-w * 0.3, a * 0.45)); ctx.lineTo(...P(w * 0.05, a * 1.15)); ctx.lineTo(...P(w * 0.35, a * 0.4)); ctx.lineTo(...P(w * 0.66, a * 0.75)); ctx.lineTo(...P(w * 0.94, 0)); ctx.quadraticCurveTo(...P(0, -w * 0.6), ...P(-w * 0.96, 0)); ctx.fill()
  }
}
interface Lam { p: Ponto; h: number; w: number; inc: number; curva: number; t0: number; some: number }
function coroa(centro: Ponto, R: number, sem: readonly number[]): Lam[] {
  return ANEIS.flatMap(([r, n, h, w], j) => Array.from({ length: n }, (_, i) => {
    const s = sem[(i * 3 + j * 11) % sem.length], s2 = sem[(i * 5 + j * 7 + 2) % sem.length], a = (i + 0.5 * (j % 2) + (s - 0.5) * 0.45) / n * TAU
    const p = polar(centro, a, R * r * em(s2, 0.93, 1.07), 0.45), lado = Math.cos(a)
    return { p, h: h * em(s, 0.72, 1.12) * (Math.sin(a) > 0.5 && Math.abs(lado) < 0.55 && j < 2 ? 0.55 : 1), w: w * em(s2, 0.8, 1.1), inc: lado * 0.42, curva: (lado >= 0 ? 1 : -1) * em(s2, 0.35, 1), t0: PB - 170 + j * 70 + s * 40, some: PB_CAI + (2 - j) * 40 + j * 120 + s * 60 }
  })).sort((a, b) => a.p.y - b.p.y)
}
function pintarCoroa(ctx: Ctx, ms: number, ls: readonly Lam[]): void {
  for (const l of ls) {
    const k = ms < l.t0 ? 0 : recuo(rampaDoTempo(ms, l.t0, l.t0 + 150)) * (1 - entrada(rampaDoTempo(ms, l.some, l.some + 330)))
    if (k > 0.04) lamina(ctx, l.p, l.h * k, l.w * Math.min(1, 0.45 + k * 0.55), l.inc, l.curva, 1 - rampaDoTempo(ms, l.t0 + 350, l.some + 100) * 0.55)
  }
}
/** Fenda acesa que liga o pe das laminas de um anel. */
const fenda = (c: Ponto, r: number, sem: readonly number[]): Ponto[] => Array.from({ length: 29 }, (_, i) => polar(c, i / 28 * TAU, r * (i % 28 ? em(sem[(i * 3) % sem.length], 0.86, 1.12) : 1), 0.45))

function precipice({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 40), semD = sortear(rng, 26 * POR_DETRITO), semR = sortear(rng, 24 * 3), semE = sortear(rng, 24 * 3), semL = sortear(rng, 16 * POR_DETRITO)
  const c = pe(alvo)
  poeira(ctx, c, R, (ms - PB) / 900, semR, 11, PO_BARRO)
  // So as da frente cobrem os corpos; as de tras estao no chao, por baixo deles.
  pintarCoroa(ctx, ms, coroa(c, R, sem).filter((l) => l.p.y > c.y + 9))
  detritos(ctx, ms, c, PB - 60, semD, { vel: 0.55, tam: 5, vida: 1200, abre: 3, chao: c.y + 30, tons: [TERRACOTA[0], TERRACOTA[2], TERRACOTA[3]] })
  coroa(c, R, sem).filter((_, i) => i % 8 === 0).forEach((l, i) => detritos(ctx, ms, { x: l.p.x, y: l.p.y - l.h * 0.5 }, l.some + 60, semL.slice(i * 20, i * 20 + 20), { vel: 0.18, tam: 6, vida: 800, abre: 4, chao: l.p.y + 8, tons: [TERRACOTA[0], TERRACOTA[1], TERRACOTA[3]] }))
  poeira(ctx, c, R * 0.92, (ms - PB_CAI - 120) / 850, semE, 9, PO_BARRO)
}

function precipiceLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 40), semF = sortear(rng, 44 * POR_FAISCA), semB = sortear(rng, 26 * 3), c = pe(alvo)
  // O magma cospe na base no instante em que a lamina passa.
  for (const l of coroa(c, R, sem)) {
    const t = janela(ms, l.t0, 420)
    if (t !== null) { clarao(ctx, l.p, l.w * 2.6, l.w * 1.5, MAGMA, 0.25 + t * 0.5, 0.85 * (1 - t)); if (t < 0.5) lampejo(ctx, l.p, { x: l.p.x + (Math.sin(l.inc) + l.curva * 0.3) * l.h * t * 2, y: l.p.y - l.h * t * 2 }, l.w * 0.6, MAGMA, 0.6 * (1 - t * 2)) }
  }
  const b = janela(ms, PB, 280)
  if (b !== null) clarao(ctx, c, R * 0.95, R * 0.5, MAGMA, b * 0.6 + 0.2, 0.62 * (1 - b))
  const o = janela(ms, PB, 520)
  if (o !== null) onda(ctx, c, R, o, 20, MAGMA, 0.9)
  faiscas(ctx, ms, c, PB - 40, semF, -Math.PI / 2, 3.2, 0.62, MAGMA, 900)
  // Fagulhas que sobem do chao aceso enquanto a coroa esta de pe.
  const vivo = Math.min(rampaDoTempo(ms, PB, PB + 150), 1 - rampaDoTempo(ms, 1100, 1700))
  if (vivo > 0) for (let i = 0; i < 26; i++) {
    const u = (ms / em(semB[i * 3], 700, 1100) + semB[i * 3 + 1]) % 1, q = polar(c, semB[i * 3 + 2] * TAU, R * Math.sqrt(semB[i * 3]) * 0.9, 0.45)
    clarao(ctx, { x: q.x + Math.sin(u * 8 + i) * 4, y: q.y - u * 58 }, 4.5 * (1 - u) + 1, 4.5 * (1 - u) + 1, MAGMA, 0.1 + u * 0.4, vivo * Math.sin(Math.PI * u))
  }
}

const PRECIPICE = magnifico({
  desenhar: precipice, luz: precipiceLuz, pele: PELE_PRECIPICE, duracao: 1500, cauda: 800, impactos: [PB],
  margem: { cima: 74, baixo: 24, lados: 40 }, alcance: 146,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 30), t = ms / duracao, p = pe(alvo)
      for (let i = 0; i < 9; i++) {
        const k = saida(limitar(t * 1.8 - sem[i] * 0.8)), a = (i + sem[i + 9] * 0.6) / 9 * TAU, q = polar(p, a, 32, 0.45)
        if (k > 0.1) lamina(ctx, { x: q.x + Math.sin(ms * 0.09 + i) * t * 0.6, y: q.y }, em(sem[i + 9], 9, 17) * k, 4.5 * k, Math.cos(a) * 0.4, Math.cos(a) >= 0 ? 0.6 : -0.6, 1)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), t = ms / duracao, p = pe(alvo)
      ctx.globalAlpha = t; rachaduras(ctx, ramos(p, R * 0.8, 9, sem), t * 1.1, 4.4, '#8a1a0a'); rachaduras(ctx, ramos(p, R * 0.8, 9, sem), t * 1.1, 1.8, '#ffb040'); ctx.globalAlpha = 1
      clarao(ctx, p, 40 + 80 * t, 18 + 36 * t, MAGMA, 0.7 - 0.3 * t, 0.6 * t * (0.8 + 0.2 * Math.sin(ms * 0.04)))
    },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 40), semQ = sortear(rng, 60), c = pe(alvo), k = saida(rampaDoTempo(ms, 60, PB + 60)), some = 1 - rampaDoTempo(ms, 2250, 2650) ** 2
      mancha(ctx, c, R * 1.0, k * some, semQ, TERRACOTA[0]); mancha(ctx, c, R * 0.93, k * some, semQ.slice(5), '#431310')
      rachaduras(ctx, ramos(c, R * 0.9, 11, semQ), k * some, 4, TERRACOTA[0])
      const frio = rampaDoTempo(ms, 1300, 2200)
      ANEIS.forEach(([r], j) => {
        const abre = rampaDoTempo(ms, 90 + j * 60, 250 + j * 60), f = fenda(c, R * r, semQ.slice(j * 9))
        for (const [cor, w] of [[TERRACOTA[0], 11], [frio > 0.6 ? TERRACOTA[1] : '#c8240e', 7], [frio > 0.6 ? '#c8240e' : '#ff6420', 4], ...(frio < 0.3 ? [['#ffcf4a', 1.6] as const] : [])] as const) {
          ctx.strokeStyle = cor; ctx.lineWidth = w * some * (1 - frio * 0.5) + 0.1; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
          ctx.beginPath(); for (const q of f.slice(0, 1 + Math.ceil(28 * abre))) if (abre > 0) ctx.lineTo(q.x, q.y); ctx.stroke()
        }
      })
      pintarCoroa(ctx, ms, coroa(c, R, sem).filter((l) => l.p.y <= c.y + 9))
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R }) => { const t = janela(ms, 80, 2100); if (t !== null) clarao(ctx, pe(alvo), R, R * 0.45, MAGMA, 0.5 + t * 0.3, 0.6 * Math.min(1, t * 9) * (1 - t)) },
    duracaoDoChao: 2650, margemDoChao: { cima: 78, baixo: 18, lados: 34 },
    cena: (ms) => ms < 0
      ? { escuro: 0.52 * rampaDoTempo(ms, -500, -60), tinta: '#1f0808', tremor: 0.8 }
      : { escuro: 0.52 * (1 - rampaDoTempo(ms, 1000, 1800)), tinta: '#1f0808', tremor: ms < PB ? 1.4 : Math.max(5 * batida(ms, PB, 620), 2.4 * batida(ms, PB_CAI + 130, 500)), clarao: 0.42 * batida(ms, PB, 200), corDoClarao: '#ffb070' },
  },
})

export const PEDRA: Familia = {
  single: { head_smash: HEAD_SMASH, stone_edge: STONE_EDGE }, area: { precipice_blades: PRECIPICE },
}
