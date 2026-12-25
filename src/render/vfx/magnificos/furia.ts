// THRASH, OUTRAGE e FOUL PLAY: furia sem mira, furia de dragao e furia roubada.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, cratera, descarga, detritos, em, entrada, faiscas, fita, janela, limitar, magnifico,
  mistura, nuvem, onda, pe, polar, rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sombra, sortear, TAU,
  POR_AGULHA, POR_DETRITO, POR_FAISCA, type Baforada, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
const poli = (ctx: Ctx, cor: string, pts: readonly Ponto[]) => { ctx.fillStyle = cor; ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill() }
/** Curva de tres pontos como lista (para `fita`), so do trecho `de`..`ate`. */
const curva = (a: Ponto, m: Ponto, b: Ponto, de = 0, ate = 1, n = 14): Ponto[] => Array.from({ length: n + 1 }, (_, i) => {
  const u = de + (ate - de) * i / n, v = 1 - u
  return { x: a.x * v * v + 2 * m.x * u * v + b.x * u * u, y: a.y * v * v + 2 * m.y * u * v + b.y * u * u }
})
/** Labareda: gota torta com a ponta no angulo `a`. Uma chamada por camada de cor, para as linguas se fundirem. */
function linguas(ctx: Ctx, ls: readonly { p: Ponto; a: number; L: number; w: number; torce: number }[], camadas: readonly (readonly [string, number])[]): void {
  for (const [cor, k] of camadas) {
    ctx.fillStyle = cor; ctx.beginPath()
    for (const { p, a, L, w, torce } of ls) {
      if (L * k < 1.5) continue
      const c = Math.cos(a), s = Math.sin(a), l = L * k, m = w * k, t = torce * k
      const X = (u: number, v: number) => p.x + c * u - s * v, Y = (u: number, v: number) => p.y + s * u + c * v
      ctx.moveTo(X(-m * 0.5, 0), Y(-m * 0.5, 0))
      ctx.bezierCurveTo(X(-m * 0.4, m), Y(-m * 0.4, m), X(l * 0.5, m * 0.9), Y(l * 0.5, m * 0.9), X(l, t), Y(l, t))
      ctx.bezierCurveTo(X(l * 0.55, -m * 0.1 + t * 0.3), Y(l * 0.55, -m * 0.1 + t * 0.3), X(l * 0.3, -m), Y(l * 0.3, -m), X(-m * 0.5, 0), Y(-m * 0.5, 0))
    }
    ctx.fill()
  }
}

// ---------------------------------------------------------------------------
// THRASH: pancadas para todo lado. A primeira acerta em cheio; as outras caem
// onde der, e cada uma deixa um amassado no chao.
// ---------------------------------------------------------------------------

const TH = 120
/** Instante de cada pancada. So a primeira e dano: o resto e furia. */
const PANCADAS = [TH, 205, 280, 350, 425, 490, 570, 655] as const
const BARRO: Tons = ['#2b1310', '#6e3a26', '#a8643f', '#dba873']
const SANGUE = rampa('#fff3d6', '#ffb469', '#e8432a', '#6b1414')
const PELE_THRASH: Pele = {
  contorno: '#2b0d0d', base: '#d8321f', meio: '#ff8a3c', nucleo: '#fff3d6', estrela: '#ffd39a', particula: 'golpe',
  acento: [...BARRO, '#8a1712'],
}
/** Onde e de que lado vem cada pancada. `sem` >= 4 por pancada. */
function pancadas({ alvo, angulo }: ContextoVfx, sem: readonly number[]) {
  return PANCADAS.map((t0, i) => {
    if (i === 0) return { t0, p: alvo, dir: angulo, tam: 32, lado: 1 }
    const a = angulo + 0.6 + i * 2.4 + sem[i * 4] * 0.7
    return { t0, p: polar(alvo, a, em(sem[i * 4 + 1], 20, 38), 0.8), dir: a + Math.PI + (sem[i * 4 + 2] - 0.5) * 2.2, tam: em(sem[i * 4 + 3], 15, 24), lado: i % 2 ? 1 : -1 }
  })
}
/** Estouro de quadrinho: estrela gorda e torta que estala e abre um furo no meio. */
function pow(ctx: Ctx, p: Ponto, r: number, t: number, giro: number, sem: readonly number[]): void {
  if (t < 0 || t >= 1) return
  const R = r * recuo(Math.min(1, t * 3.2)) * (1 - entrada(limitar((t - 0.45) / 0.55)))
  if (R < 1.5) return
  const forma = (k: number, o: number) => Array.from({ length: 18 }, (_, i) => polar(p, giro + o + i / 18 * TAU, R * k * (i % 2 ? 0.52 : em(sem[(i * 3 + 1) % sem.length], 0.75, 1.25)), 0.9))
  for (const [cor, k, o] of [['#2b0d0d', 1.18, 0], ['#d8321f', 1.02, 0], ['#ff8a3c', 0.76, 0.06], ['#fff3d6', 0.5, 0.12]] as const) poli(ctx, cor, forma(k, o))
}
/** A nuvem de briga gira em volta do alvo: metade da frente aqui, a de tras no chao (por baixo dos corpos). */
function poeiraDeBriga({ ctx, ms, alvo }: ContextoVfx, sem: readonly number[], frente: boolean): void {
  const t = janela(ms, TH - 20, 1150)
  if (t === null) return
  const p = pe(alvo), bs: Baforada[] = []
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * TAU + sem[i] * 0.5 + ms * 0.0042, s = Math.sin(a)
    if (s > 0 !== frente) continue
    const d = em(sem[i + 15], 28, 38) * saida(Math.min(1, t * 4)) + 26 * t * t
    const r = em(sem[i + 30], 7, 12) * saida(Math.min(1, t * 6)) * (1 - limitar((t - 0.4) / 0.6)) ** 0.8
    // A de tras sobe mais: e a "parede" da nuvem; a da frente fica no joelho.
    const y = p.y + s * d * 0.42 - Math.abs(Math.sin(ms * 0.011 + i * 2)) * (frente ? 5 : 16) - 10 * t
    bs.push({ x: p.x + Math.cos(a) * d, y, r, f: t }, { x: p.x + Math.cos(a) * d + r * 0.9, y: y + r * 0.35, r: r * 0.6, f: t })
  }
  nuvem(ctx, bs.sort((a, b) => a.y - b.y), BARRO)
}

function thrash(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const sem = sortear(rng, 40), semP = sortear(rng, 45), semD = sortear(rng, 24 * POR_DETRITO), semA = sortear(rng, 13 * POR_AGULHA)
  const chao = pe(alvo)
  poeiraDeBriga(c, semP, true)
  ;[TH, 350, 570].forEach((t0, i) => detritos(ctx, ms, chao, t0, semD.slice(i * 8 * POR_DETRITO, (i + 1) * 8 * POR_DETRITO), { vel: 0.36, tam: 4.4, vida: 900, abre: 2.8, chao: chao.y + 8, tons: [BARRO[0], BARRO[1], BARRO[3]] }))
  const gs = pancadas(c, sem)
  for (const g of gs) {
    const t = (ms - (g.t0 - 75)) / 330
    if (t < 0 || t >= 1) continue
    // O braco inteiro do golpe: uma foice gorda que chega curvando e e comida pela cauda.
    const a = polar(g.p, g.dir + Math.PI, g.tam * 2.1), meio = polar(mistura(a, g.p, 0.45), g.dir + Math.PI / 2 * g.lado, g.tam * 0.95)
    const cab = limitar(t / 0.23) ** 1.6, cauda = limitar((t - 0.2) / 0.6) ** 1.3
    if (cab - cauda > 0.06) fita(ctx, curva(a, meio, g.p, cauda, cab), g.tam * 0.85 * Math.min(1, (cab - cauda) * 2.2), [['#2b0d0d', 1.2], ['#d8321f', 1], ['#ff8a3c', 0.66], ['#fff3d6', 0.3]], (u) => u ** 0.9 * Math.min(1, Math.sqrt((1 - u) * 6)))
  }
  gs.forEach((g, i) => pow(ctx, g.p, g.tam * (i ? 0.72 : 0.95), (ms - g.t0) / (i ? 210 : 250), g.dir, sem.slice(i)))
  agulhas(ctx, alvo, (ms - TH) / 200, semA, 58, ['#8a1712', '#fff3d6'], 0, TAU, 0.9)
}

const THRASH = magnifico({
  desenhar: thrash, pele: PELE_THRASH, duracao: 800, cauda: 900, impactos: [TH],
  margem: { cima: 94, baixo: 84, lados: 94 },
  luz: (c) => {
    const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 40), semF = sortear(rng, 30 * POR_FAISCA)
    pancadas(c, sem).forEach((g, i) => {
      const t = janela(ms, g.t0, i ? 170 : 240)
      if (t !== null) clarao(ctx, g.p, g.tam * (i ? 1.3 : 1.7), g.tam * (i ? 1.3 : 1.7), SANGUE, 0.25 + t * 0.6, (i ? 0.55 : 0.85) * (1 - t))
      if (i % 3 === 0) faiscas(ctx, ms, g.p, g.t0, semF.slice(i / 3 * 10 * POR_FAISCA, (i / 3 + 1) * 10 * POR_FAISCA), g.dir, 3, 0.34, SANGUE, 420)
    })
    const o = janela(ms, TH, 380)
    if (o !== null) onda(ctx, pe(alvo), 74, o, 12, SANGUE, 0.8)
  },
  palco: {
    // Quem ataca perde a cabeca: vapor saindo pelos lados em golfadas cada vez mais curtas.
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 16), t = ms / duracao
      // Tres jatos: os dois lados sopram juntos e o ultimo e o maior.
      const jato = Math.abs(Math.sin(Math.PI * 3 * t ** 1.5)) ** 0.7
      linguas(ctx, Array.from({ length: 8 }, (_, i) => {
        const s = i % 2 ? 1 : -1, j = i >> 1, a = -0.55 + j * 0.34
        return { p: { x: origem.x + s * 13, y: origem.y - 7 + j * 4 }, a: s > 0 ? a : Math.PI - a, L: (12 + 24 * t) * jato * em(sem[i], 0.55, 1.1), w: (3.4 + 2.6 * t) * jato, torce: Math.sin(ms * 0.02 + i) * 7 - 5 * s }
      }), [['#2b0d0d', 1.24], ['#d8321f', 1], ['#ff8a3c', 0.72], ['#fff3d6', 0.36]])
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => {
      const t = ms / duracao, pulso = Math.abs(Math.sin(Math.PI * 4 * t ** 1.6))
      clarao(ctx, origem, 24 + 14 * t, 26 + 14 * t, SANGUE, 0.62, (0.3 + 0.5 * pulso) * Math.sqrt(t))
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 40), semP = sortear(rng, 45), sm = sortear(rng, 60), some = 1 - rampaDoTempo(ms, 1700, 2250)
      if (some <= 0) return
      pancadas(c, sem).forEach((g, i) => {
        const k = recuo(rampaDoTempo(ms, g.t0, g.t0 + 90)) * some, p = pe(g.p)
        if (ms < g.t0 || k <= 0.02) return
        rachaduras(ctx, ramos(p, i ? g.tam * 1.25 : 46, i ? 4 : 7, sm.slice(i)), k, i ? 1.7 : 2.6, BARRO[0])
        cratera(ctx, p, i ? g.tam * 0.62 : 24, k, sm.slice(i * 3), BARRO)
      })
      poeiraDeBriga(c, semP, false)
    },
    duracaoDoChao: 2250, margemDoChao: { cima: 66, baixo: 62, lados: 74 },
    cena: (ms) => ms < 0
      ? { escuro: 0.42 * rampaDoTempo(ms, -400, -60), tinta: '#2a0808' }
      : { escuro: 0.42 * (1 - rampaDoTempo(ms, 700, 1150)), tinta: '#2a0808', tremor: Math.max(...PANCADAS.map((t, i) => (i ? 2.6 : 4.6) * batida(ms, t, i ? 170 : 300))), clarao: 0.3 * batida(ms, TH, 140), corDoClarao: '#ffcf9a' },
  },
})

// ---------------------------------------------------------------------------
// OUTRAGE: tres garras de fogo de dragao, cada uma maior que a anterior. A
// cada golpe uma serpente de chama sobe em espiral pelo alvo.
// ---------------------------------------------------------------------------

const OUT = [200, 480, 760] as const
const TAM_GARRA = [52, 68, 90] as const
const DRAGAO = rampa('#e8fffb', '#45f0dc', '#4a4cf0', '#a01246')
const FOGO_DRAGAO = [['#140c3d', 1.22], ['#3a35c9', 1], ['#1fc9c4', 0.7], ['#dcfff6', 0.36]] as const
const FOGO_RUBI = [['#3d0820', 1.24], ['#d91e4e', 1], ['#ff7a6b', 0.62]] as const
const SULCO: Tons = ['#0f0a2b', '#2b2350', '#4d4480', '#7d76ad']
const PELE_OUTRAGE: Pele = {
  contorno: '#140c3d', base: '#3a35c9', meio: '#1fc9c4', nucleo: '#dcfff6', estrela: '#8ff5e6', particula: 'escama',
  acento: ['#3d0820', '#d91e4e', '#ff7a6b', ...SULCO],
}
/** As tres unhas da garra `i`, como curvas inteiras (a mesma conta serve o corpo, a luz e o chao). */
function unhas(alvo: Ponto, angulo: number, i: number) {
  const L = TAM_GARRA[i], s = i % 2 ? -1 : 1, dir = i === 2 ? Math.PI / 2 + (Math.cos(angulo) >= 0 ? 0.25 : -0.25) : angulo + s * 1.05
  return [-1, 0, 1].map((k) => {
    const c = polar(alvo, dir + Math.PI / 2, k * L * 0.25), comp = L * (k ? 0.82 : 1)
    const a = polar(c, dir + Math.PI, comp * 0.56), b = polar(c, dir, comp * 0.56)
    return { a, m: polar(c, dir + Math.PI / 2 * s, L * 0.3), b, atraso: Math.abs(k) * 22, dir }
  })
}
/** Serpente de fogo que da volta e meia subindo pelo alvo. `frente`: so a metade que passa na frente do corpo. */
function serpente({ ctx, ms, alvo }: ContextoVfx, i: number, frente: boolean): void {
  const t = janela(ms, OUT[i] - 20, 520)
  if (t === null) return
  const p = pe(alvo), R = 24 + i * 9, H = 38 + i * 11, cab = saida(Math.min(1, t * 1.5)), cauda = limitar((t - 0.3) / 0.7) ** 1.4
  const mingua = 1 - rampaDoTempo(t, 0.62, 1), N = 34, giro = i * 2.1, trecho: Ponto[] = [], us: number[] = []
  // A largura segue a serpente inteira: o trecho da frente emenda com o de tras sem ponta falsa.
  const perfil = (u: number) => { const g = us[0] + (us[us.length - 1] - us[0]) * u; return Math.min(1, g * 2.2, (1 - g) * 5) ** 0.8 }
  const solta = () => {
    if (trecho.length > 3) {
      fita(ctx, trecho, (10 + i * 2.5) * mingua, FOGO_DRAGAO, perfil)
      linguas(ctx, trecho.filter((_, j) => j % 3 === 1).map((q, j) => ({ p: q, a: -Math.PI / 2 + Math.sin(ms * 0.02 + j * 2) * 0.5, L: (11 + i * 2) * mingua * (0.6 + 0.4 * Math.sin(j * 2.3 + ms * 0.015)), w: 4 * mingua, torce: Math.sin(ms * 0.03 + j) * 4 })), FOGO_DRAGAO)
    }
    trecho.length = 0; us.length = 0
  }
  for (let j = 0; j <= N; j++) {
    const u = cauda + (cab - cauda) * j / N, a = giro + u * TAU * 1.6, s = Math.sin(a)
    if (cab - cauda < 0.05) break
    if (s > -0.08 === frente || (!frente && s < 0.08)) { us.push(j / N); trecho.push({ x: p.x + Math.cos(a) * R * (0.65 + 0.45 * u), y: p.y + 2 + s * R * 0.36 - u * H }) } else solta()
  }
  solta()
}
/** O rugido: coroa de labaredas rubi arrancada para fora no contato. */
function rugido(ctx: Ctx, p: Ponto, R: number, t: number, sem: readonly number[]): void {
  if (t < 0 || t >= 1) return
  // Raiz presa embaixo da garra: a labareda estica e volta, nunca se solta como dardo.
  const vai = Math.sin(Math.PI * t ** 0.5)
  linguas(ctx, Array.from({ length: 12 }, (_, i) => {
    const a = (i + sem[i] * 0.7) / 12 * TAU
    return { p: polar(p, a, R * 0.34, 0.8), a, L: R * em(sem[i + 13], 0.4, 0.8) * vai, w: R * 0.12 * (0.4 + 0.6 * vai) * (1 - t * 0.5), torce: (sem[i + 20] - 0.5) * 34 }
  }), FOGO_RUBI)
}

function outrage(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 48)
  OUT.forEach((t0, i) => {
    serpente(c, i, true)
    rugido(ctx, alvo, 48 + i * 11, (ms - t0) / 300, sem.slice(i * 5))
    if (ms < t0 - 90 || ms > t0 + 420) return
    const ls: { p: Ponto; a: number; L: number; w: number; torce: number }[] = [], larg = 11 + i * 3.5
    const vivas = unhas(alvo, angulo, i).map((u, k) => {
      const cab = rampaDoTempo(ms, t0 - 85 + u.atraso, t0 + 20 + u.atraso) ** 1.5, cauda = rampaDoTempo(ms, t0 + 70 + u.atraso, t0 + 370) ** 1.5
      if (cab - cauda < 0.06) return null
      const pts = curva(u.a, u.m, u.b, cauda, cab)
      // As linguas nascem no fio e sao puxadas para cima e para tras.
      const fogo = rampaDoTempo(ms, t0 - 40, t0 + 90) * (1 - cauda)
      for (let j = 2; j < 13; j += 3) ls.push({ p: pts[j], a: u.dir + Math.PI + (sem[(i * 9 + k * 4 + j) % 48] - 0.5) * 1.5, L: (10 + 8 * sem[(k * 7 + j) % 48]) * (0.8 + i * 0.25) * fogo * (1 + 0.25 * Math.sin(ms * 0.03 + j * 3 + k)), w: 4.5 + i, torce: Math.sin(ms * 0.02 + j + k * 2) * 6 })
      return pts
    })
    linguas(ctx, ls, FOGO_RUBI)
    const forma = (u: number) => Math.min(1, u * 1.7) ** 0.8 * Math.min(1, (1 - u) * 3.2)
    for (const cam of [FOGO_DRAGAO.slice(0, 2), FOGO_DRAGAO.slice(2)]) for (const pts of vivas) if (pts) fita(ctx, pts, larg * Math.min(1, pts.length ? Math.hypot(pts[14].x - pts[0].x, pts[14].y - pts[0].y) / 30 : 0), cam, forma)
  })
}

const OUTRAGE = magnifico({
  desenhar: outrage, pele: PELE_OUTRAGE, duracao: 1150, cauda: 850, impactos: OUT,
  margem: { cima: 92, baixo: 72, lados: 82 },
  luz: ({ ctx, ms, alvo, angulo, rng }) => {
    const semF = sortear(rng, 48 * POR_FAISCA), semB = sortear(rng, 24 * 3)
    OUT.forEach((t0, i) => {
      const t = janela(ms, t0, 260 + i * 40)
      if (t !== null) {
        clarao(ctx, alvo, 38 + i * 12, 34 + i * 12, DRAGAO, 0.12 + t * 0.7, 0.8 * (1 - t))
        for (const u of unhas(alvo, angulo, i)) descarga(ctx, curva(u.a, u.m, u.b, t ** 2, 1, 8), 1.4 + i * 0.5, DRAGAO, (1 - t) * 0.85)
      }
      faiscas(ctx, ms, alvo, t0, semF.slice(i * 16 * POR_FAISCA, (i + 1) * 16 * POR_FAISCA), -Math.PI / 2, 5, 0.32 + i * 0.07, DRAGAO, 520 + i * 90)
    })
    // Brasa de dragao que sobra subindo.
    for (let i = 0; i < 24; i++) {
      const t = janela(ms, 780 + semB[i * 3] * 500, 650)
      if (t === null) continue
      const x = alvo.x + (semB[i * 3 + 1] - 0.5) * 84 + Math.sin(ms * 0.006 + i) * 5, y = alvo.y + 16 - 62 * t * em(semB[i * 3 + 2], 0.6, 1.1), r = 2.6 * sobeDesce(t)
      clarao(ctx, { x, y }, r * 1.6, r * 1.6, DRAGAO, 0.2 + t * 0.6, 0.9 * (1 - t))
    }
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 20), t = ms / duracao, p = pe(origem)
      // Aura de chama: cresce em volta do corpo, mais alta nas laterais, nunca na frente do rosto.
      const ls = Array.from({ length: 12 }, (_, i) => {
        const x = (i / 11 - 0.5) * 2, viva = 0.6 + 0.4 * Math.sin(ms * 0.022 + sem[i] * 9)
        return { p: { x: p.x + x * 21, y: p.y + 4 - Math.abs(x) * 5 }, a: -Math.PI / 2 + x * 0.35, L: (6 + 26 * Math.abs(x) ** 1.2 * t + 7 * t) * viva * saida(Math.min(1, t * 3)), w: 5, torce: Math.sin(ms * 0.018 + i * 2) * 5 }
      })
      linguas(ctx, ls, FOGO_DRAGAO)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 20 + 26 * t, 24 + 26 * t, DRAGAO, 0.62, 0.65 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 40), p = pe(alvo), some = 1 - rampaDoTempo(ms, 1750, 2250)
      if (some > 0) OUT.forEach((t0, i) => {
        const k = saida(rampaDoTempo(ms, t0 - 20, t0 + 90))
        if (k <= 0) return
        if (i === 0) rachaduras(ctx, ramos(p, 52, 6, sem), k * some, 2, SULCO[0])
        // No chao a garra e a mesma, deitada: tres sulcos com beira levantada.
        for (const u of unhas(p, angulo, i)) { const q = (z: Ponto) => ({ x: z.x, y: p.y + (z.y - p.y) * 0.5 }); fita(ctx, curva(q(u.a), q(u.m), q(u.b), 0, k), (9 + i * 2) * some, [[SULCO[3], 1.25], [SULCO[1], 0.95], [SULCO[0], 0.55]]) }
      })
      OUT.forEach((_, i) => serpente(c, i, false))
    },
    chaoLuz: ({ ctx, ms, alvo, angulo }) => {
      const p = pe(alvo)
      OUT.forEach((t0, i) => {
        const t = janela(ms, t0, 1250)
        if (t === null) return
        for (const u of unhas(p, angulo, i)) { const q = (z: Ponto) => ({ x: z.x, y: p.y + (z.y - p.y) * 0.5 }); descarga(ctx, curva(q(u.a), q(u.m), q(u.b), 0.08, 0.92, 8), 1 * (1 - t) + 0.3, DRAGAO, 0.7 * (1 - t) ** 1.3) }
      })
      const t = janela(ms, OUT[2], 700)
      if (t !== null) onda(ctx, p, 78, t, 14, DRAGAO, 0.7)
    },
    duracaoDoChao: 2250, margemDoChao: { cima: 92, baixo: 46, lados: 72 },
    cena: (ms) => ms < 0
      ? { escuro: 0.58 * rampaDoTempo(ms, -500, -60), tinta: '#0b0630' }
      : { escuro: 0.58 * (1 - rampaDoTempo(ms, 1000, 1500)), tinta: '#0b0630', tremor: Math.max(...OUT.map((t, i) => (2.6 + i * 1.2) * batida(ms, t, 260 + i * 80))), clarao: Math.max(...OUT.map((t, i) => (0.12 + i * 0.1) * batida(ms, t, 140))), corDoClarao: '#9ff5ec' },
  },
})

// ---------------------------------------------------------------------------
// FOUL PLAY: a sombra do proprio alvo cresce embaixo dele, levanta cinco dedos
// e fecha a mao.
// ---------------------------------------------------------------------------

const FP = 280
const BREU = ['#0a0512', '#24123d', '#4a2470', '#8a2f8f'] as const
const MAGENTA = rampa('#ffe6fb', '#ff5fd0', '#a01fa8', '#2c0a4a')
const PELE_FOUL: Pele = {
  contorno: '#0a0512', base: '#24123d', meio: '#ff3fbf', nucleo: '#ffd9f6', estrela: '#ff8fe0', particula: 'sombra',
  acento: ['#4a2470', '#8a2f8f'],
}
/** Raio do dedo na poca e lado em que nasce. Os dois ultimos passam por tras do corpo. */
const DEDOS = [[0.3, true, 1], [0.7, true, 1.02], [0.03, true, 0.92], [1.24, false, 1.1], [1.76, false, 1.1]] as const
function dedo(alvo: Ponto, ms: number, ang: number, comp: number, i: number, ate = 1): Ponto[] {
  const p = pe(alvo), c = Math.cos(ang), s = Math.sin(ang)
  const fecha = entrada(rampaDoTempo(ms, 175, FP)) * (1 - 0.55 * saida(rampaDoTempo(ms, 430, 900))), aberto = 1 - fecha
  const sobe = saida(rampaDoTempo(ms, i * 14, 150 + i * 14)) * (1 - entrada(rampaDoTempo(ms, 440 + i * 18, 850 + i * 18))) * ate
  if (sobe < 0.04) return []
  const treme = ms < 200 ? Math.sin(ms * 0.05 + i * 2) * 1.6 : 0
  const P0 = { x: p.x + c * 27, y: p.y + 3 + s * 12 }
  const P1 = { x: p.x + c * (31 + 20 * aberto), y: P0.y - 26 * comp }
  const P2 = { x: p.x + c * (16 + 34 * aberto) + treme, y: P0.y - (48 + 8 * aberto) * comp }
  const P3 = { x: p.x + c * (3 + 26 * aberto) + treme * 2, y: alvo.y - 8 - 38 * aberto * comp + s * 5 }
  return Array.from({ length: 17 }, (_, j) => {
    const u = j / 16 * sobe, v = 1 - u, a = v * v * v, b = 3 * v * v * u, d = 3 * v * u * u, e = u * u * u
    return { x: P0.x * a + P1.x * b + P2.x * d + P3.x * e, y: P0.y * a + P1.y * b + P2.y * d + P3.y * e }
  })
}
const perfilDoDedo = (u: number) => (1 - u * 0.5 + 0.24 * Math.exp(-(((u - 0.38) * 9) ** 2)) + 0.2 * Math.exp(-(((u - 0.7) * 10) ** 2))) * Math.min(1, (1 - u) * 4.2)
function dedos(c: ContextoVfx, frente: boolean): void {
  DEDOS.forEach(([a, f, comp], i) => {
    if (f !== frente) return
    const pts = dedo(c.alvo, c.ms, a * Math.PI, comp, i)
    // Largo na base, com dois nos, e garra em ponta: mao, e nao tentaculo.
    fita(c.ctx, pts, 15, [['#ff3fbf', 1.16], [BREU[0], 1], [BREU[1], 0.7]], perfilDoDedo)
    // Luz so de um lado: volume de dedo, e nao listra de cano.
    if (pts.length) fita(c.ctx, pts.map((q) => ({ x: q.x - 2.4, y: q.y })), 15, [[BREU[2], 0.24]], perfilDoDedo)
    if (pts.length) fita(c.ctx, pts.slice(12), 6, [['#ff3fbf', 1], ['#ffd9f6', 0.45]], (u) => Math.min(1, u * 4) * (1 - u) ** 0.8)
  })
}

function foulPlay(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 16 * 4), semA = sortear(rng, 14 * POR_AGULHA), p = pe(alvo)
  dedos(c, true)
  // Tinta espirrada pelo aperto: gotas com cauda, que caem e somem no chao.
  for (let i = 0; i < 16; i++) {
    const idade = ms - FP - sem[i * 4] * 50, vida = 620
    if (idade < 0 || idade > vida) continue
    const a = -Math.PI / 2 + (i / 15 - 0.5) * 4.4, v = em(sem[i * 4 + 1], 0.13, 0.27), vy = Math.sin(a) * v + 0.0014 * idade, vx = Math.cos(a) * v
    const x = alvo.x + vx * idade, y = alvo.y - 4 + Math.sin(a) * v * idade + 0.0007 * idade * idade
    const r = em(sem[i * 4 + 2], 2.4, 5) * (1 - (idade / vida) ** 2)
    linguas(ctx, [{ p: { x, y }, a: Math.atan2(-vy, -vx), L: r * 3.4, w: r, torce: 0 }], [['#ff3fbf', 1.3], [BREU[0], 1], [BREU[2], 0.5]])
  }
  agulhas(ctx, alvo, (ms - FP) / 210, semA, 66, ['#8a2f8f', '#ffd9f6'], 0, TAU, 0.85)
  // O que sobra da sombra escorre de volta em anel baixo.
  const t = janela(ms, FP + 30, 520)
  if (t !== null) for (let i = 0; i < 9; i++) { const a = (i + sem[i]) / 9 * TAU, q = polar(p, a, 26 + 30 * saida(t), 0.42); linguas(ctx, [{ p: q, a: -Math.PI / 2 + Math.cos(a) * 0.9, L: 15 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)), w: 4.4, torce: Math.cos(a) * 5 }], [['#8a2f8f', 1.25], [BREU[0], 1], [BREU[1], 0.55]]) }
}

/** Poca de sombra: beira viva em ondas, com bracos curtos. */
function poca(ctx: Ctx, p: Ponto, R: number, ms: number, sem: readonly number[], cor: string): void {
  if (R < 2) return
  poli(ctx, cor, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return polar(p, a, R * (0.86 + 0.09 * Math.sin(a * 5 + sem[0] * 6 + ms * 0.004) + 0.07 * Math.sin(a * 8 - sem[1] * 6 - ms * 0.006)), 0.44) }))
}
const tamanhoDaPoca = (ms: number) => recuo(rampaDoTempo(ms, -60, 170)) * (1 - entrada(rampaDoTempo(ms, 900, 1650)))
const FOUL_PLAY = magnifico({
  desenhar: foulPlay, pele: PELE_FOUL, duracao: 900, cauda: 850, impactos: [FP],
  margem: { cima: 86, baixo: 58, lados: 74 },
  luz: ({ ctx, ms, alvo, rng }) => {
    const semF = sortear(rng, 22 * POR_FAISCA)
    // So as pontas dos dedos acendem antes: e a ameaca.
    DEDOS.forEach(([a, , comp], i) => { const pts = dedo(alvo, ms, a * Math.PI, comp, i), z = pts[pts.length - 1]; if (z && ms < 420) clarao(ctx, z, 11, 11, MAGENTA, 0.35, 0.7) })
    const t = janela(ms, FP, 300)
    if (t !== null) clarao(ctx, alvo, 50, 44, MAGENTA, 0.15 + t * 0.6, 0.9 * (1 - t))
    const o = janela(ms, FP, 460)
    if (o !== null) onda(ctx, pe(alvo), 78, o, 13, MAGENTA, 0.8)
    faiscas(ctx, ms, alvo, FP, semF, -Math.PI / 2, 5, 0.36, MAGENTA, 560)
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, alvo, rng }) => {
      // Um fio de sombra sai de quem usa e vai, colado no chao, tomar posse da sombra do alvo.
      const sem = sortear(rng, 12), t = ms / duracao, a = pe(origem), b = pe(alvo), k = saida(rampaDoTempo(t, 0.05, 0.75))
      const pts = Array.from({ length: 19 }, (_, i) => { const u = i / 18 * k, q = mistura(a, b, u), o = Math.sin(u * 9 + sem[0] * 6 - ms * 0.008) * 7 * Math.sin(Math.PI * u), d = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2; return { x: q.x + Math.cos(d) * o, y: q.y + Math.sin(d) * o } })
      if (k > 0.05) fita(ctx, pts, 8, [['#8a2f8f', 1.3], [BREU[0], 1], [BREU[2], 0.35]], (u) => Math.min(1, (1 - u) * 6, u * 3 + 0.2))
      const n = rampaDoTempo(t, 0.6, 1)
      for (let i = 0; i < 7 && n > 0; i++) { const g = (i + 0.5) / 7 * Math.PI, q = { x: b.x + Math.cos(g) * 26, y: b.y + 2 + Math.sin(g) * 10 }; linguas(ctx, [{ p: q, a: -Math.PI / 2 + Math.cos(g) * 0.5, L: (7 + 5 * Math.sin(ms * 0.03 + i * 2)) * n, w: 3.6, torce: 3 }], [['#8a2f8f', 1.3], [BREU[0], 1]]) }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, alvo }) => { const t = ms / duracao; clarao(ctx, pe(origem), 30, 13, MAGENTA, 0.6, 0.5 * (1 - t)); clarao(ctx, pe(alvo), 34 * t, 15 * t, MAGENTA, 0.55, 0.6 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 30), p = pe(alvo), k = tamanhoDaPoca(ms)
      if (k > 0) {
        poca(ctx, { x: p.x, y: p.y + 3 }, 43 * k + 1.4, ms, sem, '#8a2f8f'); poca(ctx, { x: p.x, y: p.y + 3 }, 43 * k, ms, sem, BREU[0])
        poca(ctx, { x: p.x, y: p.y + 4 }, 27 * k, ms, sem.slice(7), BREU[1]); sombra(ctx, { x: p.x, y: p.y + 4 }, 13 * k, BREU[2])
      }
      dedos(c, false)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, 0, 1500); if (t !== null) clarao(ctx, pe(alvo), 58, 26, MAGENTA, 0.6, 0.55 * sobeDesce(t, 0.1, 0.6)) },
    duracaoDoChao: 1700, margemDoChao: { cima: 86, baixo: 34, lados: 66 },
    cena: (ms) => ms < 0
      ? { escuro: 0.66 * rampaDoTempo(ms, -480, -40), tinta: '#160524' }
      : { escuro: 0.66 * (1 - rampaDoTempo(ms, 560, 1200)), tinta: '#160524', tremor: 4 * batida(ms, FP, 420), clarao: 0.25 * batida(ms, FP, 130), corDoClarao: '#ff8fe0' },
  },
})

export const FURIA: Familia = { single: { thrash: THRASH, outrage: OUTRAGE, foul_play: FOUL_PLAY }, area: {} }
