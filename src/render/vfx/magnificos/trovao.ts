// ZAP CANNON, THUNDER e EARTHQUAKE: o canhao, o ceu e o chao.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, convergeLuz, descarga, detritos, em, entrada, estouro, faiscas, fita, janela, limitar, magnifico, mancha,
  mistura, onda, pe, poeira, polar, rachaduras, ramos, rampa, rampaDoTempo, saida, sobeDesce, sortear, TAU, vala, zigue,
  POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Baforada, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
const poli = (ctx: Ctx, pts: readonly Ponto[]) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath() }

/** Queimado de raio: galhos que se dividem duas vezes, deitados no chao. `sem` >= 40. */
function lichtenberg(p: Ponto, R: number, n: number, sem: readonly number[]): Ponto[][] {
  const out: Ponto[][] = []
  const cresce = (de: Ponto, a: number, L: number, nivel: number, s: number): void => {
    const pts = [de]
    let q = de, ang = a
    for (let j = 0; j < 4; j++) {
      ang += (sem[(s + j * 3) % sem.length] - 0.5) * 0.95
      q = polar(q, ang, L / 4, 0.45); pts.push(q)
      if (nivel < 2 && j < 3) cresce(q, ang + (sem[(s + j) % sem.length] > 0.5 ? 0.75 : -0.75), L * 0.46, nivel + 1, s + j * 5 + 7)
    }
    out.push(pts)
  }
  for (let i = 0; i < n; i++) cresce(p, (i + sem[i] * 0.5) / n * TAU, R * em(sem[i + 9], 0.7, 1), 0, i * 4)
  return out
}

// ---------------------------------------------------------------------------
// ZAP CANNON (single): tres bobinas alinhadas viram cano. A esfera pesada passa
// por dentro delas, bate, e o plasma se abre numa gaiola em volta do alvo.
// ---------------------------------------------------------------------------

const ZC = 360, ZC_SOLTA = 1120
const PLASMA = rampa('#ffffff', '#efff5a', '#7fe03a', '#0f8fb0')
const ACO: Tons = ['#0d1626', '#2a405c', '#56809c', '#c4ecf0']
const PELE_ZAP: Pele = {
  contorno: '#0c2440', base: '#1fa8b8', meio: '#7cf0d0', nucleo: '#ffffff', estrela: '#eaff8a', particula: 'faisca',
  acento: [...ACO, '#c8e83a', '#16648c', '#1a2434'],
}
const BOBINAS = [14, 27, 40] as const

/** Meia bobina: um aro grosso de aco com espiras, visto de lado. `frente` escolhe a metade. */
function bobina(ctx: Ctx, p: Ponto, a: number, R: number, frente: boolean, acesa: boolean): void {
  if (R < 3) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a)
  const [i0, i1] = frente ? [Math.PI / 2, Math.PI * 1.5] : [-Math.PI / 2, Math.PI / 2]
  for (const [cor, w, o] of [[ACO[0], 8, 0], [ACO[1], 5.6, 0], [acesa ? '#eaff8a' : ACO[2], 3, -0.7], [acesa ? '#ffffff' : ACO[3], 1.1, -1.3]] as const) {
    ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.lineCap = 'butt'
    ctx.beginPath(); ctx.ellipse(o, 0, R * 0.36, R, 0, i0, i1); ctx.stroke()
  }
  ctx.strokeStyle = acesa ? '#ffffff' : '#c8e83a'; ctx.lineWidth = 1.7; ctx.beginPath()
  for (let j = 1; j < 8; j++) { const t = i0 + (i1 - i0) * j / 8, c = Math.cos(t), s = Math.sin(t); ctx.moveTo(c * (R * 0.36 - 2.6), s * (R - 2.6)); ctx.lineTo(c * (R * 0.36 + 2.6) + 1, s * (R + 2.6)) }
  ctx.stroke()
  ctx.restore()
}
/** Esfera de plasma: casca escura, faixas que giram, miolo claro fora do centro. */
function esfera(ctx: Ctx, p: Ponto, r: number, ms: number, sem: readonly number[]): void {
  if (r < 2) return
  for (const [cor, k, o] of [['#0c2440', 1.12, 0], ['#16648c', 1, 0], ['#1fa8b8', 0.88, -0.05], ['#7cf0d0', 0.66, -0.12], ['#eaff8a', 0.44, -0.18], ['#ffffff', 0.27, -0.22]] as const) {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x + o * r, p.y + o * r, r * k, 0, TAU); ctx.fill()
  }
  // Correntes que contornam a bola: arcos inclinados, cada um num ritmo.
  for (let i = 0; i < 4; i++) {
    const g = sem[i] * TAU + ms * 0.006 * (i % 2 ? 1 : -1.3), achata = 0.25 + 0.5 * Math.abs(Math.sin(ms * 0.004 + i))
    for (const [cor, w] of [['#0c2440', r * 0.16 + 1], ['#eaff8a', r * 0.08 + 0.4]] as const) { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.95, r * 0.95 * achata, g, 0.3, 2.3); ctx.stroke() }
  }
}
/** Pesada: demora a sair do cano e chega de uma vez. */
const bala = (c: ContextoVfx): Ponto => mistura(polar(c.origem, c.angulo, 12), c.alvo, rampaDoTempo(c.ms, 0, ZC) ** 1.9)
/** Gaiola: meridianos de uma esfera que gira em volta do alvo, abertos na frente e atras. */
function gaiola(p: Ponto, R: number, ms: number, sem: readonly number[], frente: boolean): Ponto[][] {
  const passo = Math.floor(ms / 50), out: Ponto[][] = []
  for (let i = 0; i < 6; i++) {
    const lon = i / 6 * TAU + ms * 0.0036
    if ((Math.cos(lon) > 0) !== frente) continue
    out.push(Array.from({ length: 11 }, (_, j) => {
      const lat = -Math.PI / 2 + Math.PI * j / 10, nervo = j % 10 ? (sem[(passo * 5 + i * 7 + j) % sem.length] - 0.5) * 13 : 0
      return { x: p.x + Math.sin(lon) * Math.cos(lat) * R + nervo, y: p.y + Math.sin(lat) * R * 0.98 + nervo * 0.4 }
    }))
  }
  return out
}
const raioDaGaiola = (ms: number) => 40 * Math.min(1, saida(rampaDoTempo(ms, ZC, ZC + 170))) * (1 - 0.3 * Math.max(batida(ms, 640, 200), batida(ms, 880, 200))) * (1 + 0.95 * saida(rampaDoTempo(ms, ZC_SOLTA, ZC_SOLTA + 200)))

function zapCannon(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 40), semA = sortear(rng, 14 * POR_AGULHA), semD = sortear(rng, 12 * POR_DETRITO)
  const p = bala(c), andou = Math.hypot(p.x - origem.x, p.y - origem.y), desmonta = rampaDoTempo(ms, ZC - 20, ZC + 260)
  const R = 23 * (1 - entrada(desmonta)), aro = (i: number, frente: boolean) => bobina(ctx, polar(origem, angulo, BOBINAS[i] - 10 * Math.sin(Math.PI * limitar((andou - BOBINAS[i] + 14) / 28)) * (ms < ZC ? 0.3 : 0)), angulo, R * (1 - i * 0.09), frente, ms < ZC && Math.abs(andou - BOBINAS[i]) < 9)
  // A esfera corre POR DENTRO do cano: metade de tras, bola, metade da frente.
  if (desmonta < 1) for (const i of [2, 1, 0]) aro(i, false)
  if (ms < ZC) esfera(ctx, p, 13 + 5 * rampaDoTempo(ms, 0, ZC), ms, sem)
  if (desmonta < 1) for (const i of [2, 1, 0]) aro(i, true)
  if (ms < ZC) return
  detritos(ctx, ms, pe(alvo), ZC, semD, { vel: 0.4, tam: 3.6, vida: 900, abre: 2.8, chao: pe(alvo).y + 12, tons: [ACO[0], ACO[1], ACO[2]] })
  const abre = janela(ms, ZC, 150)
  if (abre !== null) esfera(ctx, alvo, 20 + 22 * saida(abre), ms, sem)
  else {
    const some = 1 - rampaDoTempo(ms, ZC_SOLTA, ZC_SOLTA + 220)
    // Quando solta, cada barra se parte em tres arcos que voam pra fora.
    const barras = gaiola(alvo, raioDaGaiola(ms), ms, sem, true)
    if (some > 0) for (const l of some < 1 ? barras.flatMap((b) => [b.slice(0, 4), b.slice(4, 7), b.slice(7)]) : barras) fita(ctx, l, 8 * some, [['#0c2440', 1.25], ['#1fa8b8', 0.95], ['#c8e83a', 0.62], ['#ffffff', 0.26]], (u) => 0.3 + 0.7 * Math.sin(Math.PI * u))
  }
  agulhas(ctx, alvo, (ms - ZC) / 200, semA, 80, ['#0c2440', '#eaff8a'])
}

function zapCannonLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 40), semF = sortear(rng, 28 * POR_FAISCA), semS = sortear(rng, 26 * POR_FAISCA), semR = sortear(rng, 60)
  const passo = Math.floor(ms / 50)
  if (ms < ZC) {
    const p = bala(c)
    clarao(ctx, p, 56, 56, PLASMA, 0.55, 0.55)
    for (let i = 0; i < 2; i++) descarga(ctx, zigue(p, polar(p, semR[(passo + i * 5) % 60] * TAU, 34), 7, 5, semR, passo * 3 + i * 9), 1, PLASMA, 0.9)
    // Descarga da bola de volta pro cano: ela ainda esta presa nele.
    for (const s of [1, -1]) descarga(ctx, zigue(polar(polar(origem, angulo, 27), angulo + Math.PI / 2 * s, 20), p, 9, 6, semR, passo * 7 + s * 5 + 5), 0.9, PLASMA, 0.7)
    return
  }
  const b = janela(ms, ZC, 250)
  if (b !== null) { clarao(ctx, alvo, 84, 84, PLASMA, b * 0.6, 0.95 * (1 - b)); onda(ctx, alvo, 86, b, 14, PLASMA, 0.9, 0.9) }
  const some = 1 - rampaDoTempo(ms, ZC_SOLTA, ZC_SOLTA + 220)
  if (some > 0 && ms > ZC + 120) {
    const R = raioDaGaiola(ms)
    clarao(ctx, alvo, R * 1.5, R * 1.5, PLASMA, 0.6, 0.3 * some)
    if (some === 1) for (const l of gaiola(alvo, R, ms, sem, true)) descarga(ctx, l, 0.7, PLASMA, 0.45 * some)
    for (let i = 0; i < 2; i++) { const a = semR[(passo * 3 + i * 11) % 60] * TAU; descarga(ctx, zigue(polar(alvo, a, R), polar(alvo, a + 0.6 + semR[(passo + i) % 60], R + 26), 7, 5, semR, passo * 5 + i * 7), 1, PLASMA, 0.8 * some) }
  }
  // Os dois apertos da gaiola: sao eles que contam que o alvo esta preso.
  for (const t0 of [640, 880]) { const t = janela(ms, t0, 220); if (t !== null) clarao(ctx, alvo, 46, 46, PLASMA, 0.3 + t * 0.4, 0.55 * (1 - t)) }
  faiscas(ctx, ms, alvo, ZC, semF, angulo, 4.6, 0.42, PLASMA, 620)
  faiscas(ctx, ms, alvo, ZC_SOLTA, semS, 0, TAU, 0.38, PLASMA, 560, { gravidade: 0.0001 })
  const fim = janela(ms, ZC_SOLTA, 320)
  if (fim !== null) onda(ctx, alvo, 88, fim, 8, PLASMA, 0.8, 0.92)
}

const ZAP_CANNON = magnifico({
  desenhar: zapCannon, luz: zapCannonLuz, pele: PELE_ZAP, duracao: 1350, cauda: 700, impactos: [ZC],
  margem: { cima: 92, baixo: 92, lados: 94 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 40), t = ms / duracao
      const aro = (i: number, frente: boolean) => { const k = saida(limitar(t * 2.6 - i * 0.45)); if (k > 0.05) bobina(ctx, polar(origem, angulo, em(k, -14, BOBINAS[i])), angulo, 23 * (1 - i * 0.09) * (1.7 - 0.7 * k), frente, k >= 1 && Math.floor(t * 14) % 3 === i) }
      for (const i of [2, 1, 0]) aro(i, false)
      esfera(ctx, polar(origem, angulo, 12), 13 * saida(limitar(t * 1.5 - 0.4)) + Math.sin(ms * 0.05) * t * 0.8, ms, sem)
      for (const i of [2, 1, 0]) aro(i, true)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 24 * 3), semR = sortear(rng, 60), t = ms / duracao, p = polar(origem, angulo, 12), passo = Math.floor(ms / 60)
      convergeLuz(ctx, p, 74, t, sem, PLASMA, 2.6)
      clarao(ctx, p, 20 + 32 * t, 20 + 32 * t, PLASMA, 0.55, 0.2 + 0.3 * t)
      if (t > 0.35) for (let i = 0; i < 4; i += passo % 2 + 1) descarga(ctx, zigue(p, polar(polar(origem, angulo, BOBINAS[i % 3]), angulo + (i < 2 ? 1 : -1) * Math.PI / 2, 21), 7, 5, semR, passo * 3 + i * 9), 0.7, PLASMA, 0.8 * t)
    },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 44), p = pe(alvo), k = saida(rampaDoTempo(ms, ZC, ZC + 220)), some = 1 - rampaDoTempo(ms, 1950, 2300) ** 2
      if (k <= 0) return
      mancha(ctx, p, 40, k * some, sem, '#1a2434')
      rachaduras(ctx, lichtenberg(p, 84, 7, sem), k, 4 * some, '#0c2440'); rachaduras(ctx, lichtenberg(p, 84, 7, sem), k, 1.8 * some, '#16648c')
      for (const l of ms > ZC + 150 && ms < ZC_SOLTA ? gaiola(alvo, raioDaGaiola(ms), ms, sem, false) : []) fita(ctx, l, 5, [['#0c2440', 1.3], ['#16648c', 0.9], ['#7cf0d0', 0.4]], (u) => 0.45 + 0.55 * Math.sin(Math.PI * u))
    },
    chaoLuz: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 44), p = pe(alvo), t = janela(ms, ZC, 1700)
      if (t === null) return
      const pisca = 0.55 + 0.45 * sem[Math.floor(ms / 70) % 44]
      clarao(ctx, p, 78, 36, PLASMA, 0.5, 0.65 * (1 - t))
      ctx.globalAlpha = (1 - t) * pisca; rachaduras(ctx, lichtenberg(p, 84, 7, sem), saida(Math.min(1, t * 8)), 1.5, '#d8ff70'); ctx.globalAlpha = 1
    },
    duracaoDoChao: 2300, margemDoChao: { cima: 70, baixo: 58, lados: 92 },
    cena: (ms) => ms < 0
      ? { escuro: 0.56 * rampaDoTempo(ms, -600, -60), tinta: '#06121f' }
      : { escuro: 0.56 * (1 - rampaDoTempo(ms, ZC_SOLTA, 1700)), tinta: '#06121f', tremor: ms < ZC ? 0.9 : Math.max(4.6 * batida(ms, ZC, 460), 1.8 * batida(ms, 640, 160), 1.8 * batida(ms, 880, 160), 2.4 * batida(ms, ZC_SOLTA, 260)), clarao: 0.38 * batida(ms, ZC, 170), corDoClarao: '#d8fff0' },
  },
})

// ---------------------------------------------------------------------------
// THUNDER (single): a nuvem fecha, um fio procura o chao, e o tronco desce por
// ele. Depois tres replicas, cada uma num lugar.
// ---------------------------------------------------------------------------

const TH = 620, REPLICAS = [[790, -34, 9], [930, 31, 14], [1080, -9, 3]] as const
const TH_CEU = 80
const RAIO = rampa('#ffffff', '#fff6a8', '#ffd21f', '#3a55c8')
const TEMPESTADE: Tons = ['#0f1230', '#262c5a', '#414a86', '#6c78b8']
const CORES_DO_RAIO = [['#141a48', 1.5], ['#ffc414', 1], ['#fff07a', 0.66], ['#ffffff', 0.34]] as const
const PELE_THUNDER: Pele = {
  contorno: '#141a48', base: '#ffc414', meio: '#fff07a', nucleo: '#ffffff', estrela: '#fff07a', particula: 'faisca',
  acento: [...TEMPESTADE, '#1a1f45', '#5a4a1c'],
}

/** Raio em corpo: quebras duras, ombros largos e ponta fina. Contorno unico no tronco e nos galhos. */
interface Raio { pts: Ponto[]; larg: number }
function pintarRaio(ctx: Ctx, rs: readonly Raio[], cores: readonly (readonly [string, number])[]): void {
  cores.forEach(([cor, k], c) => {
    ctx.fillStyle = cor
    for (const { pts, larg } of rs) {
      const n = pts.length - 1, lado = (s: number) => pts.map((p, i) => {
        const w = i === n ? 0 : larg / 2 * (1 - 0.45 * i / n) * k + (c === 0 ? 1 : 0)
        // Sempre na horizontal: os degraus viram dentes de raio, e nao uma fita dobrada.
        return { x: p.x + s * w, y: p.y + s * w * 0.25 * (i % 2 ? 1 : -1) }
      })
      poli(ctx, [...lado(1), ...lado(-1).reverse()]); ctx.fill()
    }
  })
}
/** Tronco do ceu ao chao com `galhos` que saem dele pra baixo. */
function tronco(de: Ponto, ate: Ponto, larg: number, galhos: number, sem: readonly number[], s: number, desvio = 15): Raio[] {
  const n = 8, pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, o = i === 0 || i === n ? 0 : ((i % 2 ? 1 : -1) * em(sem[(s + i) % sem.length], 0.3, 1)) * desvio
    return { x: de.x + (ate.x - de.x) * u + o, y: de.y + (ate.y - de.y) * em(sem[(s + i * 3) % sem.length], u - 0.03, u + 0.03) }
  })
  pts[n] = ate; pts[0] = de
  const rs: Raio[] = [{ pts, larg }]
  for (let g = 0; g < galhos; g++) {
    const i = 1 + (g * 2 + Math.floor(sem[(s + g) % sem.length] * 2)) % (n - 1), lado = pts[i].x > (pts[i - 1].x + pts[i].x) / 2 ? 1 : -1, L = em(sem[(s + g * 5) % sem.length], 22, 44)
    const b = [pts[i]]
    for (let j = 1; j <= 4; j++) b.push({ x: pts[i].x + lado * (L * j / 4 + (j % 2 ? 5 : -3)), y: pts[i].y + L * 0.72 * j / 4 + (j % 2 ? -2 : 4) })
    rs.push({ pts: b, larg: larg * 0.42 })
  }
  return rs
}
/** Quando o tronco esta aceso: nasce cheio, falha, volta, e some. */
const aceso = (ms: number, t0: number, dura: number) => { const t = janela(ms, t0, dura); return t === null || (t > 0.42 && t < 0.54) ? 0 : t < 0.42 ? 1 : 0.7 * (1 - t) / 0.46 + 0.1 }

/** A nuvem: base chata e escura, topo em couve-flor. `k` = quanto ja fechou; `abre` = quanto ja foi embora. */
function tempestade(ctx: Ctx, p: Ponto, k: number, abre: number, ms: number, sem: readonly number[]): void {
  const bs: Baforada[] = []
  for (let i = 0; i < 15; i++) {
    const topo = i >= 8, u = topo ? (i - 11) / 3.6 : i / 3.5 - 1, s = sem[i], chega = saida(limitar(k * 1.7 - Math.abs(u) * 0.35 - s * 0.3))
    const x = p.x + u * 52 * (1.6 - 0.6 * chega) + u * 50 * abre + Math.sin(ms * 0.002 + s * 9) * 2, y = p.y - (topo ? em(s, 15, 25) * (1 - u * u * 0.6) : em(s, 0, 5)) - 26 * abre * s
    bs.push({ x, y, r: (topo ? em(s, 14, 21) : em(s, 12, 15)) * (1.08 - 0.3 * Math.abs(u)) * chega * (1 - abre) ** 0.7, f: topo ? 1 : 0 })
  }
  // Camadas largas que se fundem numa massa so; a luz so pega nos bojos de cima.
  const camada = (cor: string, f: number, dx: number, dy: number, quais: (b: Baforada, i: number) => boolean) => {
    ctx.fillStyle = cor; ctx.beginPath()
    bs.forEach((b, i) => { const r = b.r * f; if (b.r < 0.8 || !quais(b, i)) return; const x = b.x + dx * b.r, y = b.y + dy * b.r; ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.86, 0, 0, TAU) })
    ctx.fill()
  }
  camada(TEMPESTADE[0], 1.14, 0, 0, () => true)
  camada('#1a1f45', 1, 0, 0, () => true)
  camada(TEMPESTADE[1], 0.95, -0.06, -0.2, () => true)
  camada(TEMPESTADE[2], 0.76, -0.14, -0.3, (b) => b.f > 0)
  // Meia-lua de luz no ombro de cada bojo, e nao uma bola clara.
  camada(TEMPESTADE[3], 0.6, -0.2, -0.42, (b) => b.f > 0)
  camada(TEMPESTADE[2], 0.6, -0.08, -0.28, (b) => b.f > 0)
}
const ceu = (alvo: Ponto): Ponto => ({ x: alvo.x, y: alvo.y - TH_CEU })

function raiosDoMomento(alvo: Ponto, ms: number, sem: readonly number[]): { rs: Raio[]; a: number }[] {
  const c = ceu(alvo), p = pe(alvo), out: { rs: Raio[]; a: number }[] = []
  const principal = aceso(ms, TH, 330)
  if (principal > 0) out.push({ rs: tronco({ x: c.x + 4, y: c.y + 6 }, p, 25 * principal, 5, sem, ms < TH + 170 ? 0 : 13), a: principal })
  REPLICAS.forEach(([t0, dx, dy], i) => { const a = aceso(ms, t0, 210); if (a > 0) out.push({ rs: tronco({ x: c.x + dx * 0.9, y: c.y + 4 }, { x: p.x + dx, y: p.y + dy }, 13 * a, 2, sem, 21 + i * 7, 11), a }) })
  return out
}

function thunder({ ctx, ms, alvo, rng }: ContextoVfx): void {
  const sem = sortear(rng, 50), semD = sortear(rng, 16 * POR_DETRITO), semA = sortear(rng, 16 * POR_AGULHA)
  const p = pe(alvo)
  for (const { rs } of raiosDoMomento(alvo, ms, sem)) pintarRaio(ctx, rs, CORES_DO_RAIO)
  detritos(ctx, ms, p, TH, semD, { vel: 0.46, tam: 4, vida: 1000, abre: 2.6, chao: p.y + 12, tons: ['#141a48', '#5a4a1c', '#ffc414'] })
  agulhas(ctx, p, (ms - TH) / 220, semA, 82, ['#141a48', '#fff07a'], 0, TAU, 0.5)
  tempestade(ctx, ceu(alvo), 0.62 + 0.38 * rampaDoTempo(ms, 0, 420), entrada(rampaDoTempo(ms, 1160, 1750)), ms, sem)
}

function thunderLuz({ ctx, ms, alvo, rng }: ContextoVfx): void {
  const sem = sortear(rng, 50), semF = sortear(rng, 30 * POR_FAISCA), semG = sortear(rng, 27 * POR_FAISCA)
  const c = ceu(alvo), p = pe(alvo), passo = Math.floor(ms / 45)
  // Trovoada por dentro da nuvem.
  for (let i = 0; i < 3; i++) { const t = janela(ms, 60 + i * 150, 130); if (t !== null) clarao(ctx, { x: c.x + (sem[i] - 0.5) * 80, y: c.y - 6 }, 40, 24, RAIO, 0.5, (1 - t) * (0.5 + i * 0.2)) }
  // O fio guia: desce aos trancos, procurando o alvo.
  const guia = janela(ms, 330, TH - 330)
  if (guia !== null) {
    const pts = zigue(c, p, 13, 14, sem, 3), n = 2 + Math.floor(guia * 5) * 2.4, vivo = pts.slice(0, Math.min(14, Math.ceil(n)))
    descarga(ctx, vivo, 0.9, RAIO, 0.55 + 0.4 * sem[passo % 50])
    const ponta = vivo[vivo.length - 1]
    if (ponta) { clarao(ctx, ponta, 13, 13, RAIO, 0.2, 0.9); for (const s of [1, -1]) descarga(ctx, zigue(ponta, { x: ponta.x + s * 17, y: ponta.y + 13 }, 4, 4, sem, passo + s * 5), 0.6, RAIO, 0.6) }
    clarao(ctx, p, 34 * guia + 1, 15 * guia + 1, RAIO, 0.5, 0.7 * guia)
  }
  const b = janela(ms, TH, 250)
  if (b !== null) { clarao(ctx, alvo, 74, 96, RAIO, b * 0.6, 0.8 * (1 - b)); clarao(ctx, c, 96, 44, RAIO, 0.35, 0.9 * (1 - b)) }
  for (const { rs, a } of raiosDoMomento(alvo, ms, sem)) { const pts = rs[0].pts; descarga(ctx, pts, rs[0].larg * 0.3, RAIO, 0.6 * a); clarao(ctx, pts[0], 44, 22, RAIO, 0.4, 0.6 * a) }
  const o = janela(ms, TH, 480)
  if (o !== null) onda(ctx, p, 84, o, 15, RAIO, 0.9)
  REPLICAS.forEach(([t0, dx, dy]) => { const t = janela(ms, t0, 230); if (t !== null) clarao(ctx, { x: p.x + dx, y: p.y + dy }, 42, 24, RAIO, 0.2 + t * 0.5, 1 - t) })
  faiscas(ctx, ms, p, TH, semF, -Math.PI / 2, 3, 0.5, RAIO, 700, { chao: p.y + 20 })
  REPLICAS.forEach(([t0, dx, dy], i) => faiscas(ctx, ms, { x: p.x + dx, y: p.y + dy }, t0, semG.slice(i * 36, i * 36 + 36), -Math.PI / 2, 2.6, 0.28, RAIO, 460, { chao: p.y + dy + 14 }))
  // Resto de carga correndo pelo corpo e pelo chao.
  const resto = janela(ms, TH + 200, 900)
  if (resto !== null && passo % 3) for (let i = 0; i < 3; i++) { const a = sem[(passo + i * 7) % 50] * TAU, q = polar(p, a, 26 + 24 * sem[(passo * 3 + i) % 50], 0.45); descarga(ctx, zigue(q, polar(q, a + 1.4, 22, 0.6), 5, 5, sem, passo * 3 + i * 5), 0.8, RAIO, 0.9 * (1 - resto)) }
}

const THUNDER = magnifico({
  desenhar: thunder, luz: thunderLuz, pele: PELE_THUNDER, duracao: 1500, cauda: 700, impactos: [TH],
  margem: { cima: 122, baixo: 54, lados: 96 },
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => { const sem = sortear(rng, 50); tempestade(ctx, ceu(alvo), 0.62 * (ms / duracao), 0, ms, sem) },
    antecipaLuz: ({ ctx, ms, duracao, origem, alvo, rng }) => {
      const sem = sortear(rng, 50), t = ms / duracao, c = ceu(alvo), passo = Math.floor(ms / 60)
      // Quem chama o raio: fagulhas sobem do corpo dele ate a nuvem.
      clarao(ctx, origem, 26 + 16 * t, 26 + 16 * t, RAIO, 0.5, 0.55 * t)
      for (let i = 0; i < 3; i++) { const a = sem[(passo + i * 9) % 50] * TAU; descarga(ctx, zigue(polar(origem, a, 12), polar(origem, a, 30), 6, 4, sem, passo * 3 + i * 5), 0.8, RAIO, 0.8 * t) }
      const u = janela(t, 0.55, 0.45)
      if (u !== null) clarao(ctx, { x: c.x + (sem[passo % 50] - 0.5) * 70, y: c.y - 4 }, 34, 20, RAIO, 0.5, sem[(passo * 7) % 50] * u)
    },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 44), p = pe(alvo), some = 1 - rampaDoTempo(ms, 2150, 2550) ** 2
      const k = saida(rampaDoTempo(ms, TH, TH + 160))
      if (k <= 0) return
      mancha(ctx, p, 33, k * some, sem, '#0f1230'); mancha(ctx, p, 21, k * some, sem.slice(4), '#5a4a1c')
      rachaduras(ctx, lichtenberg(p, 92, 8, sem), k, 2.8 * some, '#0f1230')
      REPLICAS.forEach(([t0, dx, dy], i) => { const q = saida(rampaDoTempo(ms, t0, t0 + 120)) * some, o = { x: p.x + dx, y: p.y + dy }; if (q > 0) { mancha(ctx, o, 10, q, sem.slice(i * 5), '#0f1230'); rachaduras(ctx, lichtenberg(o, 26, 4, sem.slice(i * 2)), q, 1.6, '#0f1230') } })
    },
    chaoLuz: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 44), p = pe(alvo), t = janela(ms, TH, 1300)
      if (t === null) return
      clarao(ctx, p, 88, 40, RAIO, 0.4 + t * 0.4, 0.8 * (1 - t))
      ctx.globalAlpha = (1 - t) ** 1.2; rachaduras(ctx, lichtenberg(p, 92, 8, sem), saida(Math.min(1, t * 9)), 1.8, '#ffe066'); ctx.globalAlpha = 1
    },
    duracaoDoChao: 2550, margemDoChao: { cima: 40, baixo: 60, lados: 96 },
    cena: (ms) => {
      const estalo = Math.max(...REPLICAS.map(([t0]) => batida(ms, t0, 150)))
      return ms < 0
        ? { escuro: 0.42 * rampaDoTempo(ms, -500, -40), tinta: '#070a24' }
        : { escuro: em(rampaDoTempo(ms, 0, 450), 0.42, 0.7) * (1 - rampaDoTempo(ms, 1250, 1900)), tinta: '#070a24', tremor: Math.max(5 * batida(ms, TH, 520), 2.6 * estalo), clarao: Math.max(0.6 * batida(ms, TH, 220), 0.2 * estalo), corDoClarao: '#eef2ff' }
    },
  },
})

// ---------------------------------------------------------------------------
// EARTHQUAKE (area): o piso quebra em placas. Tres ondas passam por elas: solta,
// vira, e na terceira o chao abre ao meio.
// ---------------------------------------------------------------------------

const EQ = [230, 570, 910] as const, EQ_CORRE = 150
const OCRE = rampa('#fff4d0', '#ffd48a', '#d8883a', '#7a3a14')
/** contorno, parede escura, parede clara, tampa, beira acesa. */
const CHAO = ['#1e130d', '#4c2f1e', '#714628', '#a8753f', '#d8a866', '#8f6035'] as const
const POEIRA: Tons = ['#3c281a', '#87623f', '#b8905e', '#dfc08c']
const PELE_QUAKE: Pele = {
  contorno: CHAO[0], base: CHAO[3], meio: CHAO[4], nucleo: '#fff4d0', estrela: '#ffd48a', particula: 'poeira', acento: [...CHAO, ...POEIRA],
}
interface Placa { pts: Ponto[]; c: Ponto; d: number; s: number; s2: number }
/** Calcamento em volta de `p`: aneis de placas tortas, com fresta entre elas. */
function calcamento(p: Ponto, R: number, sem: readonly number[]): Placa[] {
  const raios = [0.02, 0.27, 0.52, 0.77, 1], quantas = [5, 8, 12, 15]
  return quantas.flatMap((n, j) => Array.from({ length: n }, (_, i) => {
    const g = j * 0.37, S = (k: number) => sem[(k + j * 13) % sem.length], quina = (k: number) => (k + (S(k % n) - 0.5) * 0.45) / n * TAU + g
    const a0 = quina(i), a1 = i === n - 1 ? quina(0) + TAU : quina(i + 1), am = (a0 + a1) / 2
    const r0 = R * raios[j], r1 = R * raios[j + 1], fora = (k: number) => r1 * em(S(k + 5), 0.93, 1.07)
    const cru = [polar(p, a0, r0, 0.45), polar(p, a0, fora(i), 0.45), polar(p, am, fora(i + 3), 0.45), polar(p, a1, fora((i + 1) % n), 0.45), polar(p, a1, r0, 0.45)]
    const c = { x: cru.reduce((s, q) => s + q.x, 0) / 5, y: cru.reduce((s, q) => s + q.y, 0) / 5 }
    return { pts: cru, c, d: (raios[j] + raios[j + 1]) / 2, s: S(i * 2 + 1), s2: S(i * 3 + 4) }
  })).sort((a, b) => a.c.y - b.c.y)
}
/** Altura do centro e inclinacao de uma placa: soma das tres ondas mais o desnivel que elas deixam. */
function estado(q: Placa, ms: number): { h: number; vira: number } {
  let h = 0, vira = 0
  EQ.forEach((T, i) => {
    const t = ms - T - q.d * EQ_CORRE + 12
    if (t < 0) return
    const forca = [11, 16, 23][i], t1 = t / [250, 270, 330][i]
    h += t1 < 1 ? forca * Math.sin(Math.PI * t1 ** 0.55) * em(q.s, 0.55, 1.15) : 0
    h += [1, 2, 4][i] * q.s2 * Math.min(1, t1)
    vira += (t1 < 1 ? Math.sin(Math.PI * t1 ** 0.55) * [4, 8, 11][i] : 0) + [0.6, 1.4, 2.6][i] * Math.min(1, t1)
  })
  return { h, vira: vira * (q.s2 > 0.5 ? 1 : -1) }
}
function pintarPlaca(ctx: Ctx, q: Placa, ms: number, sobra: number): void {
  const { h, vira } = estado(q, ms), k = 0.93 * sobra
  if (k < 0.08) return
  const eixo = q.s * TAU, ex = Math.cos(eixo), ey = Math.sin(eixo), tam = 26
  const base = q.pts.map((p) => ({ x: q.c.x + (p.x - q.c.x) * k, y: q.c.y + (p.y - q.c.y) * k }))
  const topo = base.map((p) => ({ x: p.x, y: p.y - Math.max(0.6, h + vira * limitar(((p.x - q.c.x) * ex + (p.y - q.c.y) * 2.2 * ey) / tam, -1, 1)) }))
  // Paredes: so as que olham pra camera; clara a esquerda, escura a direita.
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5, nx = base[j].y - base[i].y, ny = -(base[j].x - base[i].x)
    if (ny * (q.c.y - base[i].y) + nx * (q.c.x - base[i].x) > 0 ? ny > 0 : ny < 0) continue
    poli(ctx, [topo[i], topo[j], { x: base[j].x, y: base[j].y + 3 }, { x: base[i].x, y: base[i].y + 3 }])
    ctx.fillStyle = Math.abs(nx) > Math.abs(ny) * 0.5 && base[i].x + base[j].x > q.c.x * 2 ? CHAO[1] : CHAO[2]; ctx.fill()
    ctx.strokeStyle = CHAO[0]; ctx.lineWidth = 1.2; ctx.stroke()
  }
  poli(ctx, topo); ctx.fillStyle = vira * ey > 2 ? CHAO[5] : CHAO[3]; ctx.fill(); ctx.strokeStyle = CHAO[0]; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.stroke()
  // Beira de cima pega a luz; uma trinca corta a tampa.
  const m = topo.map((p) => mistura(p, { x: q.c.x, y: q.c.y - h }, 0.1))
  ctx.strokeStyle = CHAO[4]; ctx.lineWidth = 1.6; ctx.beginPath()
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; if ((m[i].y + m[j].y) / 2 < q.c.y - h - 1) { ctx.moveTo(m[i].x, m[i].y); ctx.lineTo(m[j].x, m[j].y) } }
  ctx.stroke()
  if (q.s > 0.35) { ctx.strokeStyle = CHAO[2]; ctx.lineWidth = 1.2; ctx.beginPath(); const a = mistura(topo[0], topo[1], q.s), b = mistura(topo[3], topo[4], q.s2); ctx.moveTo(a.x, a.y); ctx.lineTo(q.c.x + (q.s2 - 0.5) * 8, q.c.y - h); ctx.lineTo(b.x, b.y); ctx.stroke() }
}

function earthquake({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const semS = sortear(rng, 90).slice(60), semP = sortear(rng, 3 * 22 * 3), semD = sortear(rng, 3 * 16 * POR_DETRITO), semJ = sortear(rng, 3 * 7 * 2), semE = sortear(rng, 40 * POR_BAFORADA)
  const p = pe(alvo)
  EQ.forEach((T, i) => {
    poeira(ctx, p, R * [0.72, 0.88, 1][i], (ms - T) / 780, semP.slice(i * 66, i * 66 + 66), [8, 10, 13][i], POEIRA)
    // Pedras do piso pulam em tufos pela area, cada onda mais longe e mais alto.
    for (let j = 0; j < 7; j++) {
      const d = R * em(semJ[i * 14 + j * 2 + 1], 0.25, 0.9), q = polar(p, (j + semJ[i * 14 + j * 2]) / 7 * TAU, d, 0.45), quando = T + d / R * EQ_CORRE - 12
      detritos(ctx, ms, q, quando, semD.slice((i * 7 + j) * 10, (i * 7 + j) * 10 + 15), { vel: [0.24, 0.32, 0.42][i], tam: [4, 5, 6.5][i], vida: 720, abre: 1.4, chao: q.y + 4, tons: [CHAO[0], CHAO[2], CHAO[4]] })
    }
  })
  // Terceira onda: a fenda sopra terra pra cima.
  for (let i = 0; i < 5; i++) estouro(ctx, ms, fendaDoMeio(p, R, semS[0], [-0.8, -0.5, -0.24, 0.38, 0.7][i]), EQ[2] + 15 * i, semE.slice(i * 32, i * 32 + 32), { R: 20, tam: 7.5, vida: 620, sobe: 40, dir: -Math.PI / 2, abre: 2.2, tons: () => POEIRA })
}
/** Ponto na fenda central; `u` de -1 a 1. Sempre rasa, pra ler deitada no chao. */
const fendaDoMeio = (p: Ponto, R: number, s: number, u: number): Ponto => ({ x: p.x + u * R * 0.95, y: p.y + u * R * (s - 0.5) * 0.4 + 7 })

function earthquakeLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const semF = sortear(rng, 3 * 14 * POR_FAISCA), p = pe(alvo)
  EQ.forEach((T, i) => {
    const t = janela(ms, T, 420), b = janela(ms, T, 170)
    if (t !== null) onda(ctx, p, R * [0.7, 0.86, 1][i], t, [14, 18, 26][i], OCRE, [0.6, 0.7, 0.95][i])
    if (b !== null) clarao(ctx, p, R * 0.5, R * 0.24, OCRE, b * 0.6, [0.5, 0.6, 0.85][i] * (1 - b))
    faiscas(ctx, ms, p, T, semF.slice(i * 56, i * 56 + 56), -Math.PI / 2, 2.8, [0.3, 0.4, 0.52][i], OCRE, 560, { chao: p.y + 20 })
  })
}

const EARTHQUAKE = magnifico({
  desenhar: earthquake, luz: earthquakeLuz, pele: PELE_QUAKE, duracao: 1700, cauda: 700, impactos: [...EQ],
  margem: { cima: 36, baixo: 26, lados: 26 }, alcance: 84,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 13 * POR_DETRITO), semP = sortear(rng, 16 * 3), t = ms / duracao, p = pe(alvo)
      // O chao ronca: pedrinhas quicam no lugar, em volta dos pes.
      for (let i = 0; i < 13; i++) {
        const q = polar(p, sem[i * 5] * TAU, em(sem[i * 5 + 1], 24, 62), 0.45), pulo = Math.abs(Math.sin(ms * em(sem[i * 5 + 2], 0.011, 0.018) + i)) * 11 * t, r = em(sem[i * 5 + 3], 1.6, 3.6) * Math.min(1, t * 3)
        if (r < 0.6) continue
        for (const [cor, k, o] of [[CHAO[0], r + 1.2, 0], [CHAO[2], r, 0], [CHAO[4], r * 0.55, -r * 0.3]] as const) { ctx.fillStyle = cor; poli(ctx, [0, 1, 2, 3, 4].map((j) => polar({ x: q.x + o, y: q.y - pulo + o }, j / 5 * TAU + i, k))); ctx.fill() }
      }
      poeira(ctx, p, 56, (t * 2) % 1, semP, 5 * t, POEIRA)
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo }) => { const t = ms / duracao, p = pe(alvo); for (const f of [0, 0.5]) { const u = (t * 2.5 + f) % 1; onda(ctx, p, 78 * (1 - u) + 2, 0.3, 7, OCRE, 0.6 * t * u) } },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), semS = sortear(rng, 30), p = pe(alvo), k = saida(rampaDoTempo(ms, EQ[0] - 30, EQ[0] + 170))
      if (k <= 0) return
      const some = (d: number) => 1 - entrada(rampaDoTempo(ms, 1950 + (1 - d) * 320, 2320 + (1 - d) * 320))
      mancha(ctx, p, R * 1.02 * some(0.4), k, sem, CHAO[0])
      for (const q of calcamento(p, R * 0.97, sem)) pintarPlaca(ctx, q, ms, some(q.d) * saida(rampaDoTempo(ms, EQ[0] - 30 + q.d * 110, EQ[0] + 50 + q.d * 110)))
      rachaduras(ctx, ramos(p, R * 0.9, 7, sem), k * some(0.3), 3, CHAO[0])
      // A fenda abre na terceira pancada, por cima do calcamento.
      const abre = saida(rampaDoTempo(ms, EQ[2], EQ[2] + 180)) * some(0.6)
      if (abre > 0) for (const s of [-1, 1]) {
        const meio = fendaDoMeio(p, R, semS[0], s * 0.4)
        vala(ctx, fendaDoMeio(p, R, semS[0], s * -0.04), { x: meio.x, y: meio.y + s * 7 }, 1, 26 * abre, semS, [CHAO[0], CHAO[1], CHAO[4]])
        vala(ctx, { x: meio.x - s * 8, y: meio.y + s * 7 }, fendaDoMeio(p, R, semS[0], s * 0.98), 1, 19 * abre, semS.slice(2), [CHAO[0], CHAO[1], CHAO[4]])
      }
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R, rng }) => {
      const semS = sortear(rng, 90).slice(60), p = pe(alvo), t = janela(ms, EQ[2], 700)
      if (t !== null) for (const u of [-0.6, -0.2, 0.2, 0.6]) { const q = fendaDoMeio(p, R, semS[0], u); clarao(ctx, q, 44, 15, OCRE, 0.5 + t * 0.4, 0.75 * (1 - t)) }
    },
    duracaoDoChao: 2700, margemDoChao: { cima: 26, baixo: 18, lados: 18 },
    cena: (ms) => ms < 0
      ? { escuro: 0.32 * rampaDoTempo(ms, -500, -60), tinta: '#1a0f08', tremor: 1.1 * sobeDesce(rampaDoTempo(ms, -700, 0), 0.6, 0.1) }
      : { escuro: 0.32 * (1 - rampaDoTempo(ms, 1200, 1800)), tinta: '#1a0f08', tremor: Math.max(3.4 * batida(ms, EQ[0], 340), 4.2 * batida(ms, EQ[1], 360), 5 * batida(ms, EQ[2], 700), ms < 1300 ? 0.8 : 0), clarao: 0.3 * batida(ms, EQ[2], 180), corDoClarao: '#ffe6b8' },
  },
})

export const TROVAO: Familia = {
  single: { zap_cannon: ZAP_CANNON, thunder: THUNDER }, area: { earthquake: EARTHQUAKE },
}
