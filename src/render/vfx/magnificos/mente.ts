// PSYCHO BOOST, FUTURE SIGHT e PHANTOM FORCE: o espaco dobra, o tempo marca, a
// realidade rasga.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, descarga, em, entrada, faiscas, fita, janela, limitar, magnifico, mistura, onda, pe, polar,
  rampa, rampaDoTempo, recuo, saida, sobeDesce, sortear, TAU, POR_AGULHA, POR_FAISCA, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
const poli = (ctx: Ctx, cor: string, pts: readonly Ponto[]) => { ctx.fillStyle = cor; ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill() }
/** Trecho de um aro inclinado no espaco: `achata` = quanto esta deitado, `giro` = para que lado pende. */
const aro = (p: Ponto, R: number, achata: number, giro: number, a0: number, a1: number, n = 24): Ponto[] => {
  const c = Math.cos(giro), s = Math.sin(giro)
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, x = Math.cos(a) * R, y = Math.sin(a) * R * achata; return { x: p.x + x * c - y * s, y: p.y + x * s + y * c } })
}

// ---------------------------------------------------------------------------
// PSYCHO BOOST: lentes de espaco dobrado se fecham no alvo. A malha do chao
// afunda com elas e, no estouro, devolve a onda.
// ---------------------------------------------------------------------------

const PB = 340
const PSI = rampa('#ffffff', '#ffb0ee', '#d63cff', '#2a1c9c')
const ROSA = [['#2a0a4a', 1.5], ['#c81fa6', 1.08], ['#ff6bd6', 0.72], ['#fff0fc', 0.3]] as const
const CIANO = [['#0c1a52', 1.5], ['#1d7fd6', 1.08], ['#4fe3ff', 0.72], ['#fff0fc', 0.3]] as const
const PELE_PSYCHO: Pele = {
  contorno: '#2a0a4a', base: '#c81fa6', meio: '#ff6bd6', nucleo: '#fff0fc', estrela: '#ffb0ee', particula: 'psi',
  acento: ['#0c1a52', '#1d7fd6', '#4fe3ff'],
}
/** [atraso, raio inicial, achatamento, giro, volta]. Cada lente em um plano, como giroscopio. */
const LENTES = [[0, 76, 0.42, 0.25, 1], [35, 70, 0.5, -0.75, -1], [75, 64, 0.38, 1.2, 1], [115, 60, 0.6, 2.2, -1]] as const
function lentePsi(ms: number, i: number) {
  const [atraso, R0, achata, giro, volta] = LENTES[i], u = rampaDoTempo(ms, atraso, PB)
  // Resiste no comeco e e engolida no fim.
  return { nasce: rampaDoTempo(ms, atraso - 60, atraso + 90), R: R0 * (1 - 0.86 * u ** 2.6), achata, giro: giro + volta * (0.5 * u + 2.6 * u ** 3), volta }
}
/** Anel com cor separada: vermelho para um lado, ciano para o outro, branco onde coincidem. */
function anelPartido(ctx: Ctx, pts: readonly Ponto[], larg: number, abre: number, a: number): void {
  if (a <= 0.01 || larg < 0.3) return
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = larg
  for (const [cor, o] of [['255,30,90', -1], ['40,200,120', 0], ['40,90,255', 1]] as const) {
    ctx.strokeStyle = `rgba(${cor},${limitar(a).toFixed(3)})`; ctx.beginPath()
    for (const p of pts) ctx.lineTo(p.x + o * abre, p.y + o * abre * 0.3)
    ctx.stroke()
  }
  ctx.restore()
}
/** Malha do espaco no chao: afunda ate o contato e depois devolve a onda. */
function malha(ctx: Ctx, p: Ponto, ms: number): void {
  const vida = rampaDoTempo(ms, 0, 180) * (1 - rampaDoTempo(ms, 900, 1500))
  if (vida <= 0) return
  const funda = ms < PB ? rampaDoTempo(ms, 30, PB) ** 1.8 : Math.exp(-(ms - PB) / 170) * Math.cos((ms - PB) / 75), frente = (ms - PB) * 0.16
  const dobra = (x: number, y: number) => {
    const d = Math.hypot(x, y) || 1, puxa = 1 - 0.62 * funda * Math.exp(-((d / 44) ** 2))
    const crista = ms > PB ? 13 * Math.exp(-(((d - frente) / 11) ** 2)) * Math.exp(-(ms - PB) / 420) : 0
    return { x: p.x + x * puxa * (1 + crista * 0.006), y: p.y + y * puxa * 0.45 + 16 * funda * Math.exp(-((d / 30) ** 2)) - crista }
  }
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 84)
  g.addColorStop(0, `rgba(255,190,245,${(0.95 * vida).toFixed(3)})`); g.addColorStop(0.45, `rgba(200,70,255,${(0.75 * vida).toFixed(3)})`); g.addColorStop(1, 'rgba(50,70,255,0)')
  ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.beginPath()
  for (let i = -5; i <= 5; i++) for (const deitada of [true, false]) for (let j = -12; j <= 12; j++) {
    const meia = Math.sqrt(84 * 84 - (i * 15) ** 2), v = j / 12 * meia, q = deitada ? dobra(v, i * 15) : dobra(i * 15, v)
    if (j === -12) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y)
  }
  ctx.stroke()
}

function psychoBoost({ ctx, ms, alvo, rng }: ContextoVfx): void {
  const sem = sortear(rng, 60), semA = sortear(rng, 16 * POR_AGULHA)
  if (ms < PB + 20) LENTES.forEach((_, i) => {
    const l = lentePsi(ms, i), cam = i % 2 ? CIANO : ROSA
    if (l.nasce <= 0) return
    // Grossa na frente e fina no fundo: o aro tem perto e longe.
    const pts = aro(alvo, l.R, l.achata, l.giro, -Math.PI / 2, -Math.PI / 2 + TAU * l.nasce, 40)
    fita(ctx, pts, 8.5 * (0.45 + 0.55 * l.R / 70), cam, (u) => 0.42 + 0.58 * Math.sin(Math.PI * u))
  })
  // Depois do estouro cada lente vira pedacos de arco que giram para fora.
  LENTES.forEach((_, i) => {
    const l = LENTES[i], t = janela(ms, PB + i * 22, 640 + i * 60)
    if (t === null) return
    const R = 14 + (64 + i * 8) * saida(t), giro = l[3] + l[4] * (2 + 1.5 * t)
    for (let k = 0; k < 3; k++) {
      const a = (k + sem[i * 5 + k] * 0.5) / 3 * TAU + l[4] * t * 1.8, abre = em(sem[i * 5 + k + 20], 1.1, 1.7) * (1 - t * 0.7)
      if (t < 0.84) fita(ctx, aro(alvo, R * em(sem[i * 5 + k + 40], 0.86, 1.1), l[2] + 0.2, giro, a, a + abre, 14), 8.5 * (1 - t) ** 0.7, i % 2 ? CIANO : ROSA)
    }
  })
  agulhas(ctx, alvo, (ms - PB) / 230, semA, 76, ['#1d7fd6', '#fff0fc'], 0, TAU, 0.85)
}

const PSYCHO_BOOST = magnifico({
  desenhar: psychoBoost, pele: PELE_PSYCHO, duracao: 1000, cauda: 750, impactos: [PB],
  margem: { cima: 92, baixo: 84, lados: 92 },
  luz: ({ ctx, ms, alvo, rng }) => {
    const semF = sortear(rng, 26 * POR_FAISCA)
    if (ms < PB) LENTES.forEach((_, i) => { const l = lentePsi(ms, i); anelPartido(ctx, aro(alvo, l.R * 1.08, l.achata, l.giro, 0, TAU, 40), 1.8, 2.2 + 2.5 * (l.R / 70), 0.55 * l.nasce) })
    const ponto = rampaDoTempo(ms, 150, PB)
    if (ms < PB) clarao(ctx, alvo, 10 + 20 * ponto, 10 + 20 * ponto, PSI, 0.35 - 0.3 * ponto, 0.85 * ponto)
    const t = janela(ms, PB, 280)
    if (t !== null) clarao(ctx, alvo, 34 + 40 * saida(t), 32 + 34 * saida(t), PSI, 0.05 + t * 0.7, 0.95 * (1 - t))
    // Tres dobras de ar com a cor partida: quanto mais longe, mais separada.
    for (const [t0, R] of [[PB, 86], [PB + 90, 70], [PB + 200, 54]] as const) {
      const o = janela(ms, t0, 560)
      if (o !== null) anelPartido(ctx, aro(alvo, R * saida(o), 0.86, 0, 0, TAU, 44), 7 * (1 - o) ** 1.2, 1.5 + 6 * o, (1 - o) ** 1.2)
    }
    faiscas(ctx, ms, alvo, PB, semF, 0, TAU, 0.36, PSI, 620, { gravidade: -0.00012 })
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => {
      const t = ms / duracao
      for (let i = 0; i < 3; i++) {
        const u = limitar(t * 1.5 - i * 0.22)
        if (u <= 0) continue
        const pts = aro({ x: origem.x, y: origem.y - 4 }, (18 + i * 6) * saida(u), 0.36, (i - 1) * 0.6 + ms * 0.0016 * (i % 2 ? -1 : 1), ms * 0.006 * (i % 2 ? -1 : 1), ms * 0.006 * (i % 2 ? -1 : 1) + 4.6 * u, 26)
        fita(ctx, pts, 4.6, i % 2 ? CIANO : ROSA)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => {
      const t = ms / duracao, p = { x: origem.x, y: origem.y - 4 }
      clarao(ctx, p, 18 + 20 * t, 18 + 20 * t, PSI, 0.55, 0.7 * t)
      for (let i = 0; i < 2; i++) { const u = (t * 2 + i / 2) % 1; anelPartido(ctx, aro(p, 54 * (1 - u) + 4, 0.8, 0, 0, TAU, 30), 1.6, 3 * (1 - u) + 1, 0.7 * u * t) }
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const p = pe(alvo)
      malha(ctx, p, ms)
      const t = janela(ms, PB, 900)
      if (t !== null) clarao(ctx, p, 60, 27, PSI, 0.35 + t * 0.4, 0.8 * (1 - t))
    },
    duracaoDoChao: 1550, margemDoChao: { cima: 50, baixo: 50, lados: 86 },
    cena: (ms) => ms < 0
      ? { escuro: 0.62 * rampaDoTempo(ms, -480, -40), tinta: '#12062e' }
      : { escuro: 0.62 * (1 - rampaDoTempo(ms, 700, 1300)), tinta: '#12062e', tremor: ms < PB ? 1.4 * rampaDoTempo(ms, 60, PB) : 4.8 * batida(ms, PB, 520), clarao: 0.38 * batida(ms, PB, 160), corDoClarao: '#f3b8ff' },
  },
})

// ---------------------------------------------------------------------------
// FUTURE SIGHT: um olho-relogio se abre atras do alvo. Os ponteiros disparam,
// deixando copias atrasadas, e batem meia-noite no contato. O mostrador entao
// se parte em fatias.
// ---------------------------------------------------------------------------

const FS = 420
const OURO = rampa('#fffbe6', '#ffd970', '#c98a2a', '#2c2478')
const PELE_FUTURE: Pele = {
  contorno: '#0d0a2e', base: '#c98a2a', meio: '#ffd970', nucleo: '#fffbe6', estrela: '#ffe9a6', particula: 'psi',
  acento: ['#1c1857', '#34309a', '#6a66e0', '#6e4310'],
}
const centroDoOlho = (alvo: Ponto): Ponto => ({ x: alvo.x, y: alvo.y - 5 })
const R_IRIS = 41
/** Angulo do ponteiro grande: acelera ate travar no topo, e o tranco devolve um pouco. */
const ponteiro = (ms: number) => -Math.PI / 2 - (ms < FS ? TAU * 2.4 * (1 - limitar(ms / FS) ** 2.4) : -0.2 * Math.sin((ms - FS) / 26) * Math.exp(-(ms - FS) / 70))
/** Ponteiro ornado: haste, losango vazado e ponta de lanca. */
function desenharPonteiro(ctx: Ctx, c: Ponto, a: number, L: number, w: number, cores: readonly string[]): void {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(a)
  const forma = (cor: string, e: number) => poli(ctx, cor, [[-L * 0.22 - e, 0], [-L * 0.12, w * 0.8 + e], [0, w * 0.45 + e], [L * 0.5, w * 0.35 + e], [L * 0.62, w + e], [L * 0.76, w * 0.35 + e], [L * 0.74, w * 1.1 + e], [L + e * 1.8, 0], [L * 0.74, -w * 1.1 - e], [L * 0.76, -w * 0.35 - e], [L * 0.62, -w - e], [L * 0.5, -w * 0.35 - e], [0, -w * 0.45 - e], [-L * 0.12, -w * 0.8 - e]].map(([x, y]) => ({ x, y })))
  forma(cores[0], 1.4); forma(cores[1], 0)
  if (cores[2]) poli(ctx, cores[2], [{ x: 0, y: -w * 0.4 }, { x: L * 0.6, y: -w * 0.8 }, { x: L * 0.95, y: 0 }, { x: L * 0.5, y: 0 }, { x: 0, y: 0 }])
  ctx.restore()
}
/** Uma fatia do mostrador (setor de 30 graus), com aro de ouro e marca da hora. */
function fatia(ctx: Ctx, c: Ponto, i: number, R: number, escala = 1, gira = 0): void {
  const a = (i - 3) / 12 * TAU, meio = a + gira, r = R * escala
  if (r < 3) return
  const setor = (cor: string, r0: number, r1: number, folga: number) => {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(c.x, c.y, r1, meio - TAU / 24 - folga, meio + TAU / 24 + folga)
    if (r0 > 0) ctx.arc(c.x, c.y, r0, meio + TAU / 24 + folga, meio - TAU / 24 - folga, true); else ctx.lineTo(c.x, c.y)
    ctx.closePath(); ctx.fill()
  }
  setor('#0d0a2e', 0, r + 1.6, 0.03)
  setor('#c98a2a', r * 0.88, r, 0.02); setor('#ffd970', r * 0.92, r * 0.97, 0.02)
  setor(i % 2 ? '#1c1857' : '#34309a', r * 0.2, r * 0.88, 0)
  setor('#6a66e0', r * 0.5, r * 0.55, 0.01)
  const grande = i % 3 === 0, b = polar(c, meio, r * (grande ? 0.6 : 0.69)), z = polar(c, meio, r * 0.84), n = meio + Math.PI / 2, w = (grande ? 2.6 : 1.5) * escala
  poli(ctx, '#ffd970', [polar(b, n, w * 0.5), polar(z, n, w), polar(z, n, -w), polar(b, n, -w * 0.5)])
}
/** O olho inteiro, em volta do alvo e por baixo dele. */
function olho({ ctx, alvo }: ContextoVfx, abre: number): void {
  const c = centroDoOlho(alvo), W = 72, H = 47 * abre
  if (H < 1.5) return
  const amendoa = (e: number) => { ctx.beginPath(); ctx.moveTo(c.x - W - e * 2, c.y); ctx.quadraticCurveTo(c.x, c.y - (H + e) * 2, c.x + W + e * 2, c.y); ctx.quadraticCurveTo(c.x, c.y + (H + e) * 2, c.x - W - e * 2, c.y); ctx.closePath() }
  // Cilios em raio: so em cima, abrindo junto com a palpebra.
  for (let i = -4; i <= 4; i++) {
    const x = i * 12.5, u = (x + W) / (2 * W), y = -4 * H * u * (1 - u), a = -Math.PI / 2 + i * 0.17, L = (15 - Math.abs(i) * 1.6) * abre, p = { x: c.x + x, y: c.y + y }
    for (const [cor, e] of [['#0d0a2e', 1.4], ['#ffd970', 0]] as const) poli(ctx, cor, [polar(p, a + Math.PI / 2, 2.6 + e), polar(p, a, L + e * 2), polar(p, a - Math.PI / 2, 2.6 + e)])
  }
  for (const [cor, e] of [['#0d0a2e', 4.4], ['#c98a2a', 3], ['#ffd970', 1.4], ['#0d0a2e', 0]] as const) { amendoa(e); ctx.fillStyle = cor; ctx.fill() }
  ctx.save(); amendoa(0); ctx.clip()
  for (let i = 0; i < 12; i++) fatia(ctx, c, i, R_IRIS)
  ctx.restore()
}

function futureSight(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 40), semA = sortear(rng, 18 * POR_AGULHA), o = centroDoOlho(alvo)
  // Pre-ecos: o mesmo golpe visto antes de acontecer, cada vez mais perto.
  ;[110, 215, 315].forEach((t0, i) => agulhas(ctx, polar(alvo, sem[i] * TAU, 16 - i * 5), (ms - t0) / 170, semA, 34 + i * 9, ['#34309a', '#6a66e0'], 0, TAU, 0.85))
  const nasce = saida(rampaDoTempo(ms, 40, 170))
  if (ms < FS + 330 && nasce > 0) {
    const enc = nasce * (1 - entrada(rampaDoTempo(ms, FS + 150, FS + 330)))
    if (enc > 0.05) {
      for (let k = 4; k >= 1; k--) if (ms < FS + k * 26) desenharPonteiro(ctx, o, ponteiro(ms - k * 26), 45 * enc, 4 - k * 0.45, ['#1c1857', k > 2 ? '#34309a' : '#6a66e0'])
      desenharPonteiro(ctx, o, -Math.PI / 2 - (ponteiro(ms) + Math.PI / 2) * -0.22, 28 * enc, 4.2, ['#0d0a2e', '#c98a2a', '#ffd970'])
      desenharPonteiro(ctx, o, ponteiro(ms), 48 * enc, 4.6, ['#0d0a2e', '#ffd970', '#fffbe6'])
      ctx.fillStyle = '#0d0a2e'; ctx.beginPath(); ctx.arc(o.x, o.y, 5 * enc, 0, TAU); ctx.fill(); ctx.fillStyle = '#c98a2a'; ctx.beginPath(); ctx.arc(o.x, o.y, 3.4 * enc, 0, TAU); ctx.fill()
    }
  }
  agulhas(ctx, alvo, (ms - FS) / 230, semA, 80, ['#6e4310', '#fffbe6'], 0, TAU, 0.9)
}

const FUTURE_SIGHT = magnifico({
  desenhar: futureSight, pele: PELE_FUTURE, duracao: 1000, cauda: 850, impactos: [FS],
  margem: { cima: 88, baixo: 78, lados: 84 },
  luz: ({ ctx, ms, alvo, rng }) => {
    const semF = sortear(rng, 26 * POR_FAISCA), o = centroDoOlho(alvo)
    // O leque que o ponteiro varre: luz so atras dele.
    if (ms > 120 && ms < FS + 60) {
      const a1 = ponteiro(Math.min(ms, FS)), a0 = ponteiro(Math.min(ms, FS) - 75), f = 0.4 * (1 - rampaDoTempo(ms, FS, FS + 60))
      for (let k = 0; k < 4; k++) { ctx.fillStyle = `rgba(255,205,96,${(f * (k + 1) / 5).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.arc(o.x, o.y, 44, a0 + (a1 - a0) * k / 4, a1); ctx.closePath(); ctx.fill() }
    }
    const t = janela(ms, FS, 290)
    if (t !== null) clarao(ctx, alvo, 60, 54, OURO, 0.1 + t * 0.6, 0.95 * (1 - t))
    // A meia-noite soa em volta: as doze horas acendem uma a uma.
    for (let i = 0; i < 12; i++) {
      const u = janela(ms, FS + 40 + i * 32, 330)
      if (u === null) continue
      const p = polar(o, (i - 3) / 12 * TAU, 54 + 26 * saida(u)), r = 11 * (1 - u)
      clarao(ctx, p, r, r, OURO, 0.05 + u * 0.4, 1 - u)
    }
    faiscas(ctx, ms, alvo, FS, semF, -Math.PI / 2, 5.4, 0.38, OURO, 650)
  },
  palco: {
    antecipaLuz: ({ ctx, ms, duracao, alvo }) => {
      // A marca: a palpebra ainda fechada, um risco de ouro atras do alvo, piscando no tique.
      const t = ms / duracao, o = centroDoOlho(alvo), tique = 0.55 + 0.45 * Math.max(0, Math.cos(t * TAU * 4)), W = 72 * saida(rampaDoTempo(t, 0.15, 0.8))
      if (W < 4) return
      descarga(ctx, Array.from({ length: 13 }, (_, i) => { const u = i / 12; return { x: o.x - W + 2 * W * u, y: o.y + 34 + 14 * u * (1 - u) } }), 1.3, OURO, tique * Math.min(1, t * 2))
      clarao(ctx, { x: o.x, y: o.y + 37 }, W, 9, OURO, 0.55, 0.5 * tique)
    },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 40), o = centroDoOlho(alvo)
      if (ms < FS + 40) { olho(c, recuo(rampaDoTempo(ms, 0, 190))); return }
      // As fatias se soltam da mais nova para a mais velha, no sentido do relogio.
      for (let i = 0; i < 12; i++) {
        const t = limitar((ms - FS - 40 - i * 14) / 1000), a = (i - 3) / 12 * TAU
        if (t >= 1) continue
        const d = 8 * Math.min(1, t * 10) + 40 * saida(t)
        fatia(ctx, { x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d * 0.9 + 26 * t * t }, i, R_IRIS, (1 - t ** 1.7) * 0.95, (sem[i] - 0.5) * 2.4 * t)
      }
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const t = janela(ms, 0, 1300), o = janela(ms, FS, 520)
      if (t !== null) clarao(ctx, pe(alvo), 78, 34, OURO, 0.62, 0.5 * sobeDesce(t, 0.12, 0.5))
      if (o !== null) onda(ctx, pe(alvo), 84, o, 14, OURO, 0.8)
    },
    duracaoDoChao: 1650, margemDoChao: { cima: 98, baixo: 92, lados: 96 },
    cena: (ms) => ms < 0
      ? { escuro: 0.64 * rampaDoTempo(ms, -480, -40), tinta: '#080524' }
      : { escuro: 0.64 * (1 - rampaDoTempo(ms, 800, 1400)), tinta: '#080524', tremor: 4.4 * batida(ms, FS, 480), clarao: 0.32 * batida(ms, FS, 150), corDoClarao: '#ffe9a6' },
  },
})

// ---------------------------------------------------------------------------
// PHANTOM FORCE: quem ataca some por um rasgo, e um rasgo maior se abre atras
// do alvo. A foice de sombra sai por ele e atravessa.
// ---------------------------------------------------------------------------

const PF = 460, PF_FECHA = 1060
const ESPECTRO = rampa('#f0fff4', '#7dffb4', '#1fae86', '#2b1160')
const PELE_PHANTOM: Pele = {
  contorno: '#0a0618', base: '#1fae86', meio: '#7dffb4', nucleo: '#f0fff4', estrela: '#b9ffd6', particula: 'fantasma',
  acento: ['#1d0f3f', '#3b1f74', '#6b3fb8', '#0d4a45'],
}
/** Contorno da fenda em pe: beira quebrada e viva. `k` 0..1 = quanto abriu. */
function fenda(c: Ponto, H: number, W: number, k: number, sem: readonly number[], ms: number, e = 0): Ponto[] {
  const n = 13, lado = (s: number) => Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, eixo = (sem[i] - 0.5) * 9 * Math.sin(Math.PI * u) + (u - 0.5) * 7
    const w = W * k * Math.sin(Math.PI * u) ** 0.65 * (i % 2 ? 1 : 0.66) * em(sem[i + (s > 0 ? 14 : 28)], 0.75, 1.15) + Math.sin(ms * 0.013 + i * 1.9 + s) * 1.2 * k
    return { x: c.x + eixo + s * (Math.max(0, w) + (u === 0 || u === 1 ? 0 : e)), y: c.y + (u - 0.5) * (H + e * 2.6) }
  })
  return [...lado(1), ...lado(-1).reverse()]
}
const lugarDaFenda = (c: ContextoVfx): Ponto => { const q = polar(c.alvo, c.angulo, 14, 0.5); return { x: q.x, y: q.y - 8 } }
const aberturaDaFenda = (ms: number) => recuo(rampaDoTempo(ms, 40, 300)) * (1 - entrada(rampaDoTempo(ms, PF_FECHA - 230, PF_FECHA)))
/** Foice de sombra: lua crescente que corta de lado a lado, com a barriga para `dir`. */
function foice(ctx: Ctx, p: Ponto, dir: number, R: number, camadas: readonly (readonly [string, number])[], larg: number, a0 = -1.25, a1 = 1.25): void {
  if (R < 4 || a1 - a0 < 0.08) return
  const c = polar(p, dir + Math.PI, R * 0.72)
  fita(ctx, Array.from({ length: 23 }, (_, i) => polar(c, dir + a0 + (a1 - a0) * i / 22, R)), larg, camadas, (u) => Math.sin(Math.PI * u) ** 0.75)
}

function phantomForce(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 60), semA = sortear(rng, 14 * POR_AGULHA), f = lugarDaFenda(c), volta = angulo + Math.PI
  // Panos de sombra que a foice arrasta da fenda.
  const corre = rampaDoTempo(ms, PF - 130, PF + 170), de = f, ate = polar(alvo, volta, 46), cab = mistura(de, ate, saida(corre) * 0.55 + corre * 0.45)
  const some = rampaDoTempo(ms, PF + 40, PF + 420)
  if (corre > 0 && some < 1) {
    for (let i = 0; i < 5; i++) {
      const o = (i - 2) * 11, n = volta + Math.PI / 2
      const pts = Array.from({ length: 13 }, (_, j) => { const u = j / 12, q = mistura(mistura(de, cab, some), cab, u), x = o * u + Math.sin(u * 7 + ms * 0.016 + i * 1.7) * 5 * (1 - u * 0.6); return { x: q.x + Math.cos(n) * x, y: q.y + Math.sin(n) * x } })
      fita(ctx, pts, 13 * (1 - some), [['#1fae86', 1.18], ['#0a0618', 1], [i % 2 ? '#1d0f3f' : '#3b1f74', 0.55]], (u) => 0.25 + 0.75 * u)
    }
    const nasce = saida(Math.min(1, corre * 2.2)), R = 40 * nasce, corta = entrada(rampaDoTempo(ms, PF + 110, PF + 330)) * 1.25
    foice(ctx, cab, volta, R, [['#0a0618', 1.3], ['#1fae86', 1.04], ['#7dffb4', 0.7], ['#f0fff4', 0.32]], 25 * nasce, -1.25 + corta, 1.25 - corta * 0.4)
    foice(ctx, polar(cab, dirDaSombra(volta), 7), volta, R * 0.9, [['#0a0618', 1], ['#3b1f74', 0.6]], 13 * nasce, -1.1 + corta, 1.1 - corta * 0.4)
  }
  agulhas(ctx, alvo, (ms - PF) / 210, semA, 68, ['#3b1f74', '#f0fff4'], volta, 4.4, 0.9)
  // Fogo-fatuo: o que sobra da sombra sobe pelos lados, nunca na frente do alvo.
  for (let i = 0; i < 9; i++) {
    const t = janela(ms, PF + 160 + sem[i] * 420, 900)
    if (t === null) continue
    const s = i % 2 ? 1 : -1, x = alvo.x + s * em(((i * 5) % 9) / 8, 22, 58) + Math.sin(ms * 0.005 + i * 2) * 6, y = alvo.y + 18 - 66 * t * em(sem[i + 20], 0.6, 1), r = em(sem[i + 30], 3.4, 6.4) * sobeDesce(t, 0.2, 0.6)
    if (r < 1.6) continue
    const pts = Array.from({ length: 9 }, (_, j) => ({ x: x + Math.sin(ms * 0.012 + i + j * 0.6) * j * 0.55, y: y - j * r * 0.42 }))
    fita(ctx, pts, r * 2, [['#0a0618', 1.4], ['#1fae86', 1], ['#7dffb4', 0.62], ['#f0fff4', 0.28]], (u) => Math.sqrt(Math.max(0, Math.min(1, u * 5))) * (1 - u) ** 0.8)
  }
}
const dirDaSombra = (volta: number) => volta + Math.PI

const PHANTOM_FORCE = magnifico({
  desenhar: phantomForce, pele: PELE_PHANTOM, duracao: 1100, cauda: 950, impactos: [PF],
  margem: { cima: 78, baixo: 68, lados: 82 },
  luz: (c) => {
    const { ctx, ms, alvo, angulo, rng } = c, semF = sortear(rng, 24 * POR_FAISCA), f = lugarDaFenda(c)
    const t = janela(ms, PF, 260)
    if (t !== null) clarao(ctx, alvo, 54, 48, ESPECTRO, 0.1 + t * 0.6, 0.85 * (1 - t))
    faiscas(ctx, ms, alvo, PF, semF, angulo + Math.PI, 2.6, 0.42, ESPECTRO, 620, { gravidade: -0.0001 })
    // A fenda fecha com um estalo: um risco vertical de luz.
    const e = janela(ms, PF_FECHA - 60, 260)
    if (e !== null) { const h = 60 * (1 - e * 0.6); descarga(ctx, [{ x: f.x - 3, y: f.y - h }, { x: f.x + 2, y: f.y }, { x: f.x + 3, y: f.y + h * 0.75 }], 1.8 * (1 - e), ESPECTRO, 1 - e); clarao(ctx, f, 32 * (1 - e), 32 * (1 - e), ESPECTRO, 0.2, 0.8 * (1 - e)) }
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      // Fitas de sombra enrolam quem ataca de baixo para cima.
      const sem = sortear(rng, 12), t = ms / duracao, p = pe(origem)
      for (let i = 0; i < 4; i++) {
        const u = limitar(t * 1.5 - i * 0.14), g = sem[i] * TAU + i * 1.6 + ms * 0.007
        if (u < 0.08) continue
        const pts = Array.from({ length: 17 }, (_, j) => { const v = j / 16, a = g + v * 2.9; return { x: p.x + Math.cos(a) * (25 - 9 * v), y: p.y + 3 + Math.sin(a) * 8 - v * 46 * u } })
        fita(ctx, pts, 8.5 * u, [['#1fae86', 1.2], ['#0a0618', 1], ['#3b1f74', 0.45]])
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, pe(origem), 38, 17, ESPECTRO, 0.55, 0.7 * t) },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 60), f = lugarDaFenda(c), k = aberturaDaFenda(ms)
      if (k <= 0.02) return
      const H = 104 * saida(rampaDoTempo(ms, 20, 190)), W = 25
      for (const [cor, e] of [['#0a0618', 5], ['#0d4a45', 4], ['#1fae86', 2.9], ['#f0fff4', 1.4], ['#0a0618', 0]] as const) poli(ctx, cor, fenda(f, H, W, k, sem, ms, e))
      // O outro lado: camadas de noite que giram para um fundo, cada uma mais funda.
      ctx.save(); ctx.beginPath(); for (const q of fenda(f, H, W, k, sem, ms)) ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.clip()
      for (let i = 0; i < 4; i++) fita(ctx, Array.from({ length: 25 }, (_, j) => { const u = j / 24, a = u * 6.4 + i * TAU / 4 - ms * 0.005; return { x: f.x + Math.cos(a) * 30 * u, y: f.y + Math.sin(a) * 58 * u } }), 11, [['#1d0f3f', 1], ['#3b1f74', 0.55], ['#6b3fb8', 0.18]], (u) => u)
      ctx.restore()
      // Lascas de realidade presas na beira.
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? 1 : -1, y = f.y + (i / 7 - 0.5) * H * 0.8, x = f.x + s * (W * k * 1.1 + 6 + 5 * Math.sin(ms * 0.004 + i * 2)) * Math.sin(Math.PI * (0.15 + i / 10)), g = ms * 0.002 * s + i, r = em(sem[i + 45], 2.6, 5) * Math.min(1, k)
        for (const [cor, e] of [['#0a0618', 1.3], ['#1fae86', 0], ['#7dffb4', -1.4]] as const) poli(ctx, cor, [polar({ x, y }, g, r + e), polar({ x, y }, g + 2.3, (r + e) * 0.8), polar({ x, y }, g + 3.7, (r + e) * 1.1)])
      }
    },
    chaoLuz: (c) => {
      const { ctx, ms } = c, k = Math.min(1, aberturaDaFenda(ms))
      if (k > 0.02) { const f = lugarDaFenda(c); clarao(ctx, f, 58 * k, 74 * k, ESPECTRO, 0.62, 0.6 * k) }
      const o = janela(ms, PF, 480)
      if (o !== null) onda(ctx, pe(c.alvo), 74, o, 12, ESPECTRO, 0.75)
    },
    duracaoDoChao: 1250, margemDoChao: { cima: 86, baixo: 66, lados: 70 },
    cena: (ms) => ms < 0
      ? { escuro: 0.68 * rampaDoTempo(ms, -500, -40), tinta: '#0a0424' }
      : { escuro: 0.68 * (1 - rampaDoTempo(ms, 900, 1450)), tinta: '#0a0424', tremor: Math.max(4.2 * batida(ms, PF, 420), 1.6 * batida(ms, PF_FECHA - 40, 180), 1.2 * batida(ms, 60, 200)), clarao: 0.28 * batida(ms, PF, 140), corDoClarao: '#b9ffd6' },
  },
})

export const MENTE: Familia = { single: { psycho_boost: PSYCHO_BOOST, future_sight: FUTURE_SIGHT, phantom_force: PHANTOM_FORCE }, area: {} }
