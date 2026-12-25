// PSYSTRIKE: o pensamento vira materia. Esferas orbitam o alvo, param todas ao
// mesmo tempo, viram pontas e cravam juntas.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, convergeLuz, cristal, em, entrada, faiscas, janela, lente, magnifico, onda, pe, polar, rampa,
  rampaDoTempo, rastro, saida, sortear, TAU, POR_AGULHA, POR_FAISCA, type Familia, type Tons,
} from './kit'
type Ctx = CanvasRenderingContext2D

const PS = 840, PARA = 560, PONTA = 640, SAI = 775, SOLTA = 1180, N = 8, R0 = 64
const MENTE = rampa('#ffffff', '#ffd0fa', '#d85cf4', '#4a1c9c')
const VIOLA: Tons = ['#1d0c40', '#6a30c4', '#b46cf6', '#fbe4ff']
const PELE: Pele = { contorno: VIOLA[0], base: VIOLA[1], meio: VIOLA[2], nucleo: '#ffffff', estrela: '#ff8ae8', particula: 'psi', acento: [VIOLA[3], '#3a1a7a'] }

/** Giro da roda: comeca rapido e freia ate parar em cheio nos oito rumos. */
const giro = (ms: number) => { const u = 1 - rampaDoTempo(ms, 0, PARA); return -4.6 * u * u + Math.PI / 8 }
const peca = (c: ContextoVfx, i: number) => {
  const a = i / N * TAU + giro(c.ms), nasce = saida(rampaDoTempo(c.ms, i * 34, i * 34 + 150)), vira = saida(rampaDoTempo(c.ms, PONTA, PONTA + 90))
  // Recua um tico antes de cravar.
  const recua = 7 * saida(rampaDoTempo(c.ms, SAI - 70, SAI)), vai = entrada(rampaDoTempo(c.ms, SAI, PS)) , r = (R0 + recua) * (1 - vai) + 27 * vai + 13 * saida(rampaDoTempo(c.ms, PS + 60, PS + 260))
  return { a, nasce, vira, vai, p: polar(c.alvo, a, r, 0.86) }
}

/** Esfera lapidada: seis facetas e um brilho. */
function orbe(ctx: Ctx, p: Ponto, r: number, fase: number): void {
  if (r < 1) return
  ctx.fillStyle = VIOLA[0]; ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.5, 0, TAU); ctx.fill()
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + fase, l = Math.cos(a + TAU / 12 + 2.3)
    ctx.fillStyle = l > 0.4 ? VIOLA[2] : l > -0.4 ? VIOLA[1] : '#3a1a7a'
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, r, a, a + TAU / 6 + 0.03); ctx.closePath(); ctx.fill()
  }
  ctx.fillStyle = VIOLA[3]; ctx.beginPath(); ctx.arc(p.x - r * 0.32, p.y - r * 0.36, r * 0.34, 0, TAU); ctx.fill()
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x - r * 0.38, p.y - r * 0.42, r * 0.16, 0, TAU); ctx.fill()
}
/** Ponta de duas pontas, virada pro alvo. */
function ponta(ctx: Ctx, p: Ponto, a: number, comp: number, larg: number): void {
  cristal(ctx, p, a, comp * 0.42, larg, VIOLA); cristal(ctx, p, a + Math.PI, comp * 0.58, larg, VIOLA)
}

function psystrike(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semAg = sortear(rng, 16 * POR_AGULHA), semC = sortear(rng, 34 * 4)
  if (ms < SOLTA) {
    const ps = Array.from({ length: N }, (_, i) => peca(c, i)).sort((x, y) => x.p.y - y.p.y)
    for (const q of ps) {
      const olha = Math.atan2(alvo.y - q.p.y, alvo.x - q.p.x), treme = ms > PS ? 1.2 * Math.sin(ms * 0.2) * (1 - rampaDoTempo(ms, PS, PS + 160)) : 0
      if (q.vira < 1) orbe(ctx, q.p, 10.5 * q.nasce * (1 - q.vira), ms * 0.004 + q.a)
      if (q.vira > 0) ponta(ctx, polar(q.p, olha, treme), olha, em(q.vira, 14, 48), em(q.vira, 14, 13))
    }
  }
  // Desfaz em cubos que sobem em fila: materia volta a ser pensamento.
  for (let i = 0; i < 34; i++) {
    const s = semC.slice(i * 4, i * 4 + 4), t = janela(ms, SOLTA - 60 + s[0] * 260, 560 + 340 * s[1])
    if (t === null) continue
    const a = i % N / N * TAU + Math.PI / 8, o = polar(alvo, a, em(s[2], 22, 56), 0.86), r = em(s[3], 2.4, 5.4) * (1 - t) , x = Math.round(o.x), y = o.y - 58 * t * t - 6 * t
    ctx.fillStyle = VIOLA[0]; ctx.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); ctx.fillStyle = i % 3 ? VIOLA[2] : VIOLA[1]; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.fillStyle = VIOLA[3]; ctx.fillRect(x - r, y - r, r, r)
  }
  agulhas(ctx, alvo, (ms - PS) / 220, semAg, 96, [VIOLA[2], '#ffffff'])
}

/** Estrela de oito pontas em linhas retas, na pose exata das pontas. */
const estrela = (p: Ponto, R: number, pula: number, achata: number) => Array.from({ length: N + 1 }, (_, i) => polar(p, i * pula / N * TAU + Math.PI / 8, R, achata))
function risca(ctx: Ctx, pts: readonly Ponto[], larg: number, cor: string): void {
  if (larg < 0.3) return
  ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineJoin = 'miter'; ctx.beginPath(); for (const q of pts) ctx.lineTo(q.x, q.y); ctx.stroke()
}

function psystrikeLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 32 * POR_FAISCA)
  if (ms < PS) {
    for (let i = 0; i < N; i++) {
      const q = peca(c, i)
      clarao(ctx, q.p, 19, 19, MENTE, 0.5, 0.6 * q.nasce)
      if (ms < PARA) rastro(ctx, q.p, peca({ ...c, ms: Math.max(0, ms - 55) }, i).p, 9 * q.nasce, MENTE, 0.55 * (1 - rampaDoTempo(ms, PARA - 180, PARA)))
      if (q.vai > 0) rastro(ctx, q.p, polar(alvo, q.a, R0 + 22, 0.86), 12, MENTE, 0.9)
    }
    // Silencio: uma linha fina liga as oito, e so.
    const s = rampaDoTempo(ms, PARA, PARA + 80) * (1 - rampaDoTempo(ms, SAI, PS))
    if (s > 0) for (const pula of [1, 3]) risca(ctx, estrela(alvo, R0, pula, 0.86), 1.1, `rgba(236,170,255,${(0.6 * s).toFixed(3)})`)
    return
  }
  const f = janela(ms, PS, 420)
  if (f !== null) {
    clarao(ctx, alvo, 88, 82, MENTE, 0.2 + f * 0.6, 0.85 * (1 - f) ** 1.8); lente(ctx, alvo, 110 * (1 - f), MENTE, (1 - f) ** 2)
    for (const pula of [1, 3]) risca(ctx, estrela(alvo, 40 + 62 * saida(f), pula, 0.86), 5 * (1 - f), `rgba(255,190,255,${(0.75 * (1 - f)).toFixed(3)})`)
  }
  const o = janela(ms, PS, 520)
  if (o !== null) onda(ctx, pe(alvo), 104, o, 12, MENTE, 0.85)
  faiscas(ctx, ms, alvo, PS, semF.slice(0, 20 * POR_FAISCA), 0, TAU, 0.46, MENTE, 600)
  faiscas(ctx, ms, alvo, SOLTA, semF.slice(20 * POR_FAISCA), -Math.PI / 2, 2.4, 0.16, MENTE, 700, { gravidade: -0.00004 })
}

const PSYSTRIKE = magnifico({
  desenhar: psystrike, luz: psystrikeLuz, pele: PELE, duracao: 1500, cauda: 700, impactos: [PS],
  margem: { cima: 106, baixo: 98, lados: 108 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => {
      const t = ms / duracao
      // Uma so esfera se forma acima de quem usa, faceta por faceta.
      const p = { x: origem.x, y: origem.y - 42 }, r = 13 * saida(rampaDoTempo(t, 0.2, 0.8)) * (1 - entrada(rampaDoTempo(t, 0.88, 1)))
      orbe(ctx, p, r, ms * 0.004)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 22 * 3), t = ms / duracao, p = { x: origem.x, y: origem.y - 42 }
      convergeLuz(ctx, p, 58, t, sem, MENTE, 0.6); clarao(ctx, p, 38, 38, MENTE, 0.45, 0.8 * t); clarao(ctx, origem, 34, 40, MENTE, 0.65, 0.4 * t)
    },
    // Marca gravada com regua: octogono, estrela e rumos.
    chao: ({ ctx, ms, alvo }) => {
      const p = pe(alvo), k = saida(rampaDoTempo(ms, PS, PS + 130)), some = 1 - entrada(rampaDoTempo(ms, 1650, 2350))
      if (k <= 0 || some <= 0) return
      const quente = ms < PS + 620
      for (const [cor, w] of [[VIOLA[0], 3.6], [quente ? VIOLA[2] : VIOLA[1], 1.8]] as const) {
        risca(ctx, estrela(p, 70 * k, 1, 0.45), w * some, cor); risca(ctx, estrela(p, 70 * k, 3, 0.45), w * some, cor); risca(ctx, estrela(p, 34 * k, 1, 0.45), w * some, cor)
        for (let i = 0; i < N; i++) { const a = i / N * TAU + Math.PI / 8; risca(ctx, [polar(p, a, 74 * k, 0.45), polar(p, a, 84 * k, 0.45)], w * some, cor) }
      }
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const p = pe(alvo), f = rampaDoTempo(ms, PS, 2000)
      if (ms < PS) { const u = rampaDoTempo(ms, 0, PARA); clarao(ctx, p, 78, 35, MENTE, 0.7, 0.35 * u); return }
      if (f < 1) { clarao(ctx, p, 86, 39, MENTE, 0.45 + 0.4 * f, 0.6 * (1 - f)); risca(ctx, estrela(p, 70, 3, 0.45), 2.4, `rgba(240,170,255,${(0.7 * (1 - f)).toFixed(3)})`) }
    },
    duracaoDoChao: 2380, margemDoChao: { cima: 34, baixo: 54, lados: 94 },
    cena: (ms) => ms < 0 ? { escuro: 0.45 * rampaDoTempo(ms, -420, -60), tinta: '#10062a' }
      // No silencio o campo quase apaga; volta com a pancada.
      : { escuro: em(rampaDoTempo(ms, PARA, PONTA), 0.45, 0.7) * (1 - rampaDoTempo(ms, PS + 180, 1500)), tinta: '#10062a', tremor: 5 * batida(ms, PS, 480), clarao: 0.5 * batida(ms, PS, 160), corDoClarao: '#f6d8ff' },
  },
})

export const MATERIA: Familia = { single: { psystrike: PSYSTRIKE }, area: {} }
