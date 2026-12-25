// WOOD HAMMER: uma arvore inteira nasce de quem usa, tomba sobre o alvo e racha.
// A lasca que volta e o recuo do golpe.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, detritos, em, entrada, faiscas, fita, janela, lente, magnifico, mistura, nuvem, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, saida, sombra, sortear, TAU, vala, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { folha } from './mata'
type Ctx = CanvasRenderingContext2D

const WH = 290, WH_RACHA = 430, WH_VOLTA = 560
const SEIVA = rampa('#ffffff', '#fff2a8', '#c8d84a', '#3a7a28')
const CASCA = ['#24130c', '#5a3218', '#8a5426', '#bd8242'] as const
const CERNE = ['#d9a860', '#f6dfa4'] as const
const COPA: Tons = ['#0c3318', '#1f7a34', '#55c23c', '#d6f76a']
const VERSO: Tons = ['#0c3318', '#4a9a48', '#8fd46a', '#e6f7a8']
const TERRA = ['#2a1c14', '#4d3524', '#7a583a', '#a8845c'] as const
const PELE: Pele = { contorno: CASCA[0], base: CASCA[2], meio: CASCA[3], nucleo: CERNE[1], estrela: COPA[3], particula: 'folha', acento: [CASCA[1], CERNE[0], ...COPA, ...VERSO, ...TERRA] }

/** Abertura do golpe, em rad: a arvore em pe, joga pra tras, desce de uma vez e quica. */
const abertura = (ms: number, armada: number) => ms < WH
  ? em(entrada(rampaDoTempo(ms, 130, WH)), armada + 0.45 * saida(rampaDoTempo(ms, 0, 130)), 0)
  : 0.1 * Math.sin(Math.PI * rampaDoTempo(ms, WH, WH + 150))
/** O balanco e no plano da tela, pelo lado que deixa a arvore mais em pe: le igual em qualquer direcao. */
const rumo = (angulo: number, abre: number) => angulo + (Math.cos(angulo) > -0.01 ? -1 : 1) * abre
/** Quanto falta pra arvore ficar a prumo, entre 0.95 e 1.9 rad. */
const armada = (angulo: number) => Math.min(1.9, Math.max(0.95, Math.acos(Math.max(-1, Math.min(1, -Math.sin(angulo))))))
const base = (c: ContextoVfx) => polar(pe(c.origem), c.angulo, 6)
const alcance = (c: ContextoVfx) => Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y) + 20
const noTronco = (b: Ponto, ang: number, L: number, u: number): Ponto => polar(b, ang, L * u)

/** Tora de `a` a `b`: casca com sulcos, no e luz de um lado so. `corte` pinta os aneis na ponta `b`. */
function tora(ctx: Ctx, a: Ponto, b: Ponto, wa: number, wb: number, sem: readonly number[], corte: number): void {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (d < 4 || wa < 1) return
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  // A luz vem de cima na tela, para qualquer lado que o tronco aponte.
  if (b.x < a.x) ctx.scale(1, -1)
  const w = (u: number) => em(u, wa, wb) / 2 * (1 + 0.05 * Math.sin(u * 9 + sem[0] * 6))
  const faixa = (cor: string, y0: number, y1: number, e = 0) => {
    ctx.fillStyle = cor; ctx.beginPath()
    for (let i = 0; i <= 10; i++) ctx.lineTo(em(i / 10, -e, d + e), w(i / 10) * y0 - e)
    for (let i = 10; i >= 0; i--) ctx.lineTo(em(i / 10, -e, d + e), w(i / 10) * y1 + e)
    ctx.closePath(); ctx.fill()
  }
  faixa(CASCA[0], -1, 1, 1.6); faixa(CASCA[1], -1, 1); faixa(CASCA[2], -1, 0.35); faixa(CASCA[3], -0.82, -0.42)
  ctx.strokeStyle = CASCA[0]; ctx.lineCap = 'round'; ctx.lineWidth = 1.3
  for (let i = 0; i < 9; i++) { const u = (i + sem[i]) / 9, y = em(sem[i + 9], -0.75, 0.8) * w(u), L = 7 + 9 * sem[i + 4]; if (u * d + L < d) { ctx.beginPath(); ctx.moveTo(u * d, y); ctx.quadraticCurveTo(u * d + L / 2, y + 1.6, u * d + L, y); ctx.stroke() } }
  const no = d * 0.34
  ctx.fillStyle = CASCA[0]; ctx.beginPath(); ctx.ellipse(no, 0, 5, 3.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = CASCA[2]; ctx.beginPath(); ctx.ellipse(no, 0, 2.6, 1.7, 0, 0, TAU); ctx.fill()
  if (corte > 0) {
    // Ponta quebrada: cerne claro em lascas, com os aneis de idade.
    const h = wb / 2
    ctx.fillStyle = CASCA[0]; ctx.beginPath(); ctx.moveTo(d - 2, -h - 1.5)
    for (let i = 0; i <= 6; i++) ctx.lineTo(d + (i % 2 ? 11 : 3) * corte + 2, em(i / 6, -h - 1, h + 1))
    ctx.lineTo(d - 2, h + 1.5); ctx.closePath(); ctx.fill()
    ctx.fillStyle = CERNE[0]; ctx.beginPath(); ctx.moveTo(d - 1, -h)
    for (let i = 0; i <= 6; i++) ctx.lineTo(d + (i % 2 ? 9 : 2) * corte, em(i / 6, -h * 0.9, h * 0.9))
    ctx.lineTo(d - 1, h); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = CERNE[1]; ctx.lineWidth = 1.2
    for (const k of [0.75, 0.42]) { ctx.beginPath(); ctx.ellipse(d + 0.5, 0, h * 0.42 * k, h * k, 0, 0, TAU); ctx.stroke() }
  }
  ctx.restore()
}

/** Copa: tufos fofos com folhas soltas na beira. */
function copa(ctx: Ctx, p: Ponto, r: number, sem: readonly number[], ms: number): void {
  if (r < 3) return
  const bs = Array.from({ length: 9 }, (_, i) => { const q = i ? polar(p, i / 8 * TAU + sem[i], r * em(sem[i + 9], 0.5, 0.78), 0.86) : p; return { ...q, r: r * (i ? em(sem[i + 5], 0.42, 0.58) : 0.72), f: 0 } })
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + sem[i], q = polar(p, a, r * 1.1, 0.88); folha(ctx, q, a + 0.3 * Math.sin(ms * 0.02 + i), r * 0.5, 0.8, COPA, VERSO) }
  nuvem(ctx, bs.sort((a, b) => a.y - b.y), COPA)
}

function woodHammer(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 24), semD = sortear(rng, 18 * POR_DETRITO), semV = sortear(rng, 6 * POR_DETRITO), semF = sortear(rng, 22 * 5), semAg = sortear(rng, 14 * POR_AGULHA)
  const b = base(c), L = alcance(c), a0 = rumo(angulo, abertura(ms, armada(angulo)))
  if (ms < WH_RACHA) {
    const amassa = 1 - 0.3 * rampaDoTempo(ms, WH, WH + 60)
    // Vento da copa: a pancada deixa um arco verde no ar.
    const t = rampaDoTempo(ms, 150, WH + 110)
    if (t > 0 && t < 1) { const de = rumo(angulo, abertura(Math.max(130, ms - 75), armada(angulo))); for (const [k, w] of [[1.02, 26], [0.72, 13]] as const) fita(ctx, Array.from({ length: 13 }, (_, i) => polar(b, em(i / 12, de, a0), L * k)), w * (1 - t * 0.5), [[COPA[1], 1], [COPA[2], 0.66], [COPA[3], 0.28]], (u) => u ** 0.8) }
    tora(ctx, b, noTronco(b, a0, L, 0.93), 24, 17, sem, 0); copa(ctx, noTronco(b, a0, L, 1), 27 * amassa, sem, ms)
  } else {
    // Rachou no meio: as duas metades pulam, tombam e se desfazem.
    const t = rampaDoTempo(ms, WH_RACHA, WH_RACHA + 440), pulo = 15 * Math.sin(Math.PI * Math.min(1, t * 1.5)), some = 1 - entrada(rampaDoTempo(t, 0.55, 1)), n = angulo + Math.PI / 2
    if (some > 0) for (const [u0, u1, lado] of [[0, 0.46, 1], [0.9, 0.54, -1]] as const) {
      const abre = 34 * saida(t) * lado, p0 = polar(noTronco(b, angulo, L, u0), n, abre * 0.5), p1 = polar(noTronco(b, angulo, L, u1), n, abre)
      const meio = mistura(p0, p1, 0.5), q = (p: Ponto) => { const m = mistura(meio, p, some); return { x: m.x, y: m.y - pulo } }
      tora(ctx, q(p0), q(p1), 21 * some, 19 * some, sem, some)
    }
  }
  // Folhas da copa: estouram no impacto e caem planando.
  for (let i = 0; i < 22; i++) {
    const s = semF.slice(i * 5, i * 5 + 5), idade = ms - WH - s[4] * 70, vida = 900 + 600 * s[0], f = idade / vida
    if (idade < 0 || f >= 1) continue
    const a = s[1] * TAU, d = em(s[2], 26, 84) * (1 - Math.exp(-idade * 0.006)), o = noTronco(b, angulo, L, 0.95)
    folha(ctx, { x: o.x + Math.cos(a) * d + Math.sin(idade * 0.007 + i) * 8 * f, y: o.y + Math.sin(a) * d * 0.55 - 34 * Math.sin(Math.PI * Math.min(1, f * 1.3)) * s[3] + 14 * f }, a + Math.sin(idade * 0.007 + i), em(s[3], 11, 18) * (1 - f ** 5), Math.cos(idade * 0.009 + i), i % 3 ? COPA : VERSO, VERSO)
  }
  detritos(ctx, ms, pe(alvo), WH, semD.slice(0, 9 * POR_DETRITO), { vel: 0.44, tam: 6, vida: 760, abre: 3, chao: pe(alvo).y + 10, tons: [CASCA[0], CASCA[2], CERNE[0]] })
  detritos(ctx, ms, mistura(pe(origem), pe(alvo), 0.5), WH_RACHA, semD.slice(9 * POR_DETRITO), { vel: 0.4, tam: 5, vida: 560, abre: 3, chao: pe(alvo).y + 8, tons: [CASCA[0], CERNE[0], CERNE[1]] })
  // O recuo: um pedaco de tronco volta e acerta quem bateu.
  const r = janela(ms, WH_RACHA, WH_VOLTA - WH_RACHA)
  if (r !== null) { const m = mistura(mistura(pe(origem), pe(alvo), 0.5), origem, r), p = { x: m.x, y: m.y - 24 * Math.sin(Math.PI * r) }, a = ms * 0.03; tora(ctx, polar(p, a, -8), polar(p, a, 8), 10, 9, sem, 0.6) }
  detritos(ctx, ms, origem, WH_VOLTA, semV, { vel: 0.3, tam: 4, vida: 700, abre: 3, chao: pe(origem).y + 8, tons: [CASCA[0], CERNE[0], CERNE[1]] })
  agulhas(ctx, alvo, (ms - WH) / 210, semAg, 86, [CASCA[2], CERNE[1]], angulo, 5)
}

function woodHammerLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c, semF = sortear(rng, 24 * POR_FAISCA), semV = sortear(rng, 10 * POR_FAISCA), f = janela(ms, WH, 260)
  if (f !== null) { clarao(ctx, alvo, 82, 66, SEIVA, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, pe(alvo), 88 * (1 - f), SEIVA, 0.8 * (1 - f)) }
  const o = janela(ms, WH, 480)
  if (o !== null) onda(ctx, pe(alvo), 100, o, 13, SEIVA, 0.8)
  faiscas(ctx, ms, alvo, WH, semF, -Math.PI / 2, 4, 0.44, SEIVA, 620)
  const v = janela(ms, WH_VOLTA, 200)
  if (v !== null) clarao(ctx, origem, 38, 36, SEIVA, 0.3 + v * 0.4, 0.55 * (1 - v))
  faiscas(ctx, ms, origem, WH_VOLTA, semV, -Math.PI / 2, 4, 0.26, SEIVA, 380)
}

const WOOD_HAMMER = magnifico({
  desenhar: woodHammer, luz: woodHammerLuz, pele: PELE, duracao: 1100, cauda: 900, impactos: [WH],
  margem: { cima: 118, baixo: 84, lados: 104 },
  palco: {
    // Do broto a arvore: o tronco cresce e a copa abre no fim.
    antecipa: (c) => {
      const { ctx, ms, duracao, angulo, rng } = c, sem = sortear(rng, 24), t = ms / duracao, g = saida(rampaDoTempo(t, 0.12, 0.95)), b = base(c), L = alcance(c)
      const a0 = rumo(angulo, armada(angulo))
      tora(ctx, b, noTronco(b, a0, L * g, 0.93), 24 * g, 17 * g, sem, 0); copa(ctx, noTronco(b, a0, L * g, 1), 27 * saida(rampaDoTempo(t, 0.35, 1)), sem, ms)
    },
    antecipaLuz: (c) => { const t = c.ms / c.duracao; clarao(c.ctx, base(c), 48, 22, SEIVA, 0.55, 0.7 * t) },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 60), some = 1 - entrada(rampaDoTempo(ms, 2050, 2550)), p = pe(c.alvo), b = base(c)
      if (some <= 0) return
      const nasce = saida(rampaDoTempo(ms, 0, 120)) * some
      // Raizes de onde a arvore saiu.
      rachaduras(ctx, ramos(b, 30, 6, sem), nasce, 4.4 * some, CASCA[0]); rachaduras(ctx, ramos(b, 30, 6, sem), nasce, 2.4 * some, CASCA[2])
      if (ms < WH) { sombra(ctx, p, 40 * entrada(rampaDoTempo(ms, 60, WH)), TERRA[0]); return }
      const k = saida(rampaDoTempo(ms, WH, WH + 110))
      rachaduras(ctx, ramos(p, 66, 7, sem), k * some, 2.4, TERRA[0])
      vala(ctx, polar(b, c.angulo, 8), polar(p, c.angulo, 34), k, 32 * some, sem, [TERRA[0], TERRA[1], TERRA[2]])
      poeira(ctx, p, 74, rampaDoTempo(ms, WH, WH + 620), sem.slice(0, 36), 10, [TERRA[0], TERRA[1], TERRA[2], TERRA[3]])
      // Brotos novos na terra revirada: a mata comeca de novo.
      for (let i = 0; i < 9; i++) {
        const g = saida(rampaDoTempo(ms, 1050 + sem[i] * 420, 1350 + sem[i] * 420)) * some, m = mistura(b, polar(p, c.angulo, 26), (i + 0.6) / 9.4), q = polar(m, c.angulo + Math.PI / 2, (sem[i + 20] - 0.5) * 24)
        if (g > 0.05) for (const s of [-1, 1]) folha(ctx, { x: q.x + s * 4.5 * g, y: q.y - 6 * g }, -Math.PI / 2 + s * 0.75, em(sem[i + 30], 11, 16) * g, 0.9, i % 2 ? VERSO : COPA, VERSO, 0.5)
      }
    },
    duracaoDoChao: 2560, margemDoChao: { cima: 44, baixo: 56, lados: 78 },
    cena: (ms) => ms < 0 ? { escuro: 0.4 * rampaDoTempo(ms, -420, -60), tinta: '#081a0c' }
      : { escuro: 0.4 * (1 - rampaDoTempo(ms, 700, 1250)), tinta: '#081a0c', tremor: Math.max(5 * batida(ms, WH, 460), 2 * batida(ms, WH_VOLTA, 200)), clarao: 0.32 * batida(ms, WH, 140), corDoClarao: '#fff2c0' },
  },
})

export const TRONCO: Familia = { single: { wood_hammer: WOOD_HAMMER }, area: {} }
