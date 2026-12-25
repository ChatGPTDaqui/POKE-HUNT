// OVERHEAT, BURN UP e ERUPTION: tres jeitos de o fogo acabar com alguem.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  ANGULO_DOURADO, batida, clarao, convergeLuz, detritos, em, entrada, estouro, faiscas, fita, janela, limitar, magnifico, mancha,
  mistura, nuvem, onda, pe, polar, rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sortear, TAU,
  POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Baforada, type Rampa, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
type Camadas = readonly (readonly [string, number])[]

/** Uma lingua de fogo: nasce redonda em (x, y), aponta pra `a` e entorta `s` na ponta. */
interface Lingua { x: number; y: number; w: number; h: number; a: number; s: number }
/** Todas as linguas num corpo so: contorno de todas, depois cada camada de cor. */
function linguas(ctx: Ctx, ls: readonly Lingua[], camadas: Camadas): void {
  camadas.forEach(([cor, k], c) => {
    ctx.fillStyle = cor; ctx.beginPath()
    for (const l of ls) {
      if (l.w < 0.8 || l.h < 2) continue
      const w = l.w * k + (c === 0 ? 1.4 : 0), h = l.h * (0.25 + 0.75 * k) + (c === 0 ? 2.5 : 0), cs = Math.cos(l.a), sn = Math.sin(l.a)
      const P = (u: number, v: number): [number, number] => [l.x + cs * u - sn * v, l.y + sn * u + cs * v]
      // O miolo nasce acima do pe: fogo tem a base mais fria.
      const b0 = (1 - k) * l.w * 1.5
      ctx.moveTo(...P(b0, -w))
      ctx.bezierCurveTo(...P(b0 + h * 0.32, -w * 1.25), ...P(h * 0.55, l.s * 0.9 - w * 0.55), ...P(h, l.s))
      ctx.bezierCurveTo(...P(h * 0.62, l.s * 0.35 + w * 0.35), ...P(b0 + h * 0.3, w * 1.3), ...P(b0, w))
      ctx.bezierCurveTo(...P(b0 - w * 0.8, w * 0.8), ...P(b0 - w * 0.8, -w * 0.8), ...P(b0, -w))
    }
    ctx.fill()
  })
}

/** Poca de coisa derretida: beira lisa e gorda, sem as pontas da `mancha`. */
function poca(ctx: Ctx, p: Ponto, R: number, k: number, fase: number, cor: string): void {
  if (k <= 0.02 || R < 1) return
  ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU, q = polar(p, a, R * k * (0.93 + 0.08 * Math.sin(a * 3 + fase) + 0.06 * Math.sin(a * 5 - fase * 2) + 0.035 * Math.sin(a * 11 + fase * 3)), 0.46)
    ctx.lineTo(q.x, q.y)
  }
  ctx.closePath(); ctx.fill()
}

/** Ar quente: fios ondulados que sobem de uma faixa do chao. `sem`: 3 por fio. */
function arQuente(ctx: Ctx, ms: number, p: Ponto, larg: number, altura: number, sem: readonly number[], r: Rampa, a: number): void {
  if (a <= 0.02) return
  ctx.lineCap = 'round'
  for (let i = 0; i + 3 <= sem.length; i += 3) {
    const u = (ms / em(sem[i + 1], 700, 1100) + sem[i + 2]) % 1, x0 = p.x + (sem[i] - 0.5) * 2 * larg, y0 = p.y + (sem[i + 1] - 0.5) * larg * 0.6 - u * altura
    const c = r[Math.min(2, r.length - 1)]
    ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(a * Math.sin(Math.PI * u)).toFixed(3)})`
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (let j = 0; j <= 8; j++) ctx.lineTo(x0 + Math.sin(j * 0.95 + ms * 0.009 + sem[i] * 9) * 3.2, y0 - j * 3.4)
    ctx.stroke()
  }
}

/** Fumaca que sai do corpo de quem gastou o fogo, em fiapos que sobem. `sem`: 3 por baforada. */
function fumega(ctx: Ctx, ms: number, p: Ponto, t0: number, vida: number, sem: readonly number[], tons: Tons): void {
  const bs: Baforada[] = []
  for (let i = 0; i + 3 <= sem.length; i += 3) {
    const t = janela(ms, t0 + sem[i + 1] * vida * 0.45, vida * 0.55)
    if (t === null) continue
    bs.push({ x: p.x + (sem[i] - 0.5) * 26 + Math.sin(t * 5 + sem[i + 2] * 6) * 5, y: p.y - 8 - t * 46, r: em(sem[i + 2], 4, 7.5) * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)), f: t })
  }
  nuvem(ctx, bs.filter((b) => b.r > 0), tons)
}

// ---------------------------------------------------------------------------
// OVERHEAT (single): um sol do tamanho do alvo. Ele bate, incha, e a coroa se
// solta em anel. O chao vira vidro; quem lancou sobra fumegando.
// ---------------------------------------------------------------------------

const OH = 300
const SOLAR = rampa('#ffffff', '#ffe98a', '#ff8a1e', '#c81414')
const SOL: Camadas = [['#4a0a10', 1], ['#d62a16', 1], ['#ff7d1a', 0.78], ['#ffd23f', 0.54]]
const VAPOR: Tons = ['#241a20', '#5a4a52', '#8a7780', '#c4b2b4']
const PELE_OVERHEAT: Pele = {
  contorno: '#4a0a10', base: '#ff7d1a', meio: '#ffd23f', nucleo: '#fffbe6', estrela: '#ffe98a', particula: 'chama',
  acento: ['#d62a16', '#8c1512', '#2a0d14', '#6e2a20', ...VAPOR],
}

/** O sol: coroa de linguas girando, disco com casca, e celulas que fervem na superficie. */
function sol(ctx: Ctx, p: Ponto, r: number, ms: number, sem: readonly number[], coroa: number): void {
  if (r < 2) return
  const n = 15
  linguas(ctx, Array.from({ length: n }, (_, i) => {
    const a = (i + sem[i] * 0.5) / n * TAU + ms * 0.0011, pulsa = 0.6 + 0.4 * Math.sin(ms * 0.013 + sem[i + 1] * 9)
    return { ...polar(p, a, r * 0.8), w: r * 0.24, h: r * (0.32 + coroa * em(sem[(i * 7) % 24], 0.3, 1) * pulsa), a: a + 0.5, s: r * 0.16 }
  }), SOL)
  for (const [cor, k, o] of [['#d62a16', 1, 0], ['#ff7d1a', 0.93, -0.03], ['#ffd23f', 0.78, -0.08], ['#fffbe6', 0.52, -0.15]] as const) {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x + o * r, p.y + o * r, r * k, 0, TAU); ctx.fill()
  }
  // Manchas que atravessam o disco: e o que faz a bola girar em vez de brilhar parada.
  for (const [cor, k] of [['#ff7d1a', 1], ['#d62a16', 0.5]] as const) {
    ctx.fillStyle = cor; ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const lon = (sem[i * 2] * TAU + ms * 0.004) % TAU, lat = (sem[i * 2 + 1] - 0.5) * 1.9
      if (Math.cos(lon) < 0.1) continue
      const x = p.x + Math.sin(lon) * Math.cos(lat) * r * 0.86, y = p.y + Math.sin(lat) * r * 0.86, w = r * 0.17 * k
      ctx.moveTo(x + w, y); ctx.ellipse(x, y, Math.max(0.3, w * Math.cos(lon)), w * 0.6, 0, 0, TAU)
    }
    ctx.fill()
  }
}
const solDe = (c: ContextoVfx): Ponto => mistura(polar(c.origem, c.angulo, 17), c.alvo, rampaDoTempo(c.ms, 40, OH) ** 2)

function overheat(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c
  const sem = sortear(rng, 30), semAnel = sortear(rng, 52), semV = sortear(rng, 13 * 3)
  fumega(ctx, ms, origem, 260, 1900, semV, VAPOR)
  if (ms < OH) {
    const p = solDe(c), u = rampaDoTempo(ms, 0, OH)
    // Cauda de fogo do lado oposto ao voo.
    if (u > 0.25) linguas(ctx, [-0.32, 0, 0.32].map((o, i) => ({ ...polar(p, c.angulo + Math.PI + o * 2, 8), w: 11 - Math.abs(o) * 9, h: 52 * u * (i === 1 ? 1 : 0.72), a: c.angulo + Math.PI + o * 0.5, s: Math.sin(ms * 0.04 + i * 2) * 7 })), SOL)
    sol(ctx, p, 17 + 6 * u, ms, sem, 0.5)
    return
  }
  const incha = rampaDoTempo(ms, OH, OH + 260)
  if (incha < 1) sol(ctx, alvo, 23 + 23 * saida(incha), ms, sem, 0.9 + 0.5 * incha)
  // A coroa se solta: um anel de linguas que abre e deixa o alvo a vista.
  const anel = janela(ms, OH + 200, 560)
  if (anel !== null) {
    const n = 26, R = 38 + 46 * saida(anel), w = 14 * (1 - anel) ** 0.4
    linguas(ctx, Array.from({ length: n }, (_, i) => {
      const a = (i + semAnel[i] * 0.4) / n * TAU + anel * 0.9
      return { ...polar(alvo, a, R, 0.86), w: w * em(semAnel[i + 26], 0.7, 1.1), h: (26 + 24 * semAnel[i + 26]) * (1 - anel * 0.35), a: a + 0.95, s: 5 }
    }), SOL)
  }
}

function overheatLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c
  const semF = sortear(rng, 30 * POR_FAISCA), semAr = sortear(rng, 30), semAr2 = sortear(rng, 24)
  if (ms < OH) { const p = solDe(c); clarao(ctx, p, 62, 62, SOLAR, 0.35, 0.75); return void rastro(ctx, p, origem, 30, SOLAR, 0.5) }
  const b = janela(ms, OH, 260)
  if (b !== null) clarao(ctx, alvo, 88, 82, SOLAR, b * 0.5, 0.95 * (1 - b) ** 1.3)
  const quente = janela(ms, OH, 1300)
  if (quente !== null) clarao(ctx, pe(alvo), 96, 54, SOLAR, 0.45 + quente * 0.4, 0.75 * (1 - quente))
  for (const [t0, R] of [[OH, 112], [OH + 150, 96]] as const) { const t = janela(ms, t0, 560); if (t !== null) onda(ctx, alvo, R, t, 12, SOLAR, 0.8, 0.86) }
  faiscas(ctx, ms, alvo, OH, semF, 0, TAU, 0.4, SOLAR, 900, { gravidade: -0.00006 })
  arQuente(ctx, ms, pe(alvo), 52, 62, semAr, SOLAR, 0.8 * sobeDesce(rampaDoTempo(ms, OH + 60, 2350), 0.1, 0.5))
  arQuente(ctx, ms, pe(origem), 20, 46, semAr2, SOLAR, 0.5 * (1 - rampaDoTempo(ms, 1200, 2100)))
}

const OVERHEAT = magnifico({
  desenhar: overheat, luz: overheatLuz, pele: PELE_OVERHEAT, duracao: 1400, cauda: 1000, impactos: [OH],
  margem: { cima: 112, baixo: 112, lados: 116 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 30), t = ms / duracao
      sol(ctx, polar(origem, angulo, 17), 3 + 14 * saida(t) + Math.sin(ms * 0.03) * t, ms, sem, 0.5)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 26 * 3), semAr = sortear(rng, 36), t = ms / duracao, p = polar(origem, angulo, 17)
      convergeLuz(ctx, p, 70, t, sem, SOLAR, 2.2)
      clarao(ctx, p, 26 + 36 * t, 26 + 36 * t, SOLAR, 0.45, 0.3 + 0.5 * t)
      clarao(ctx, pe(origem), 60 * t + 2, 26 * t + 1, SOLAR, 0.6, 0.6 * t)
      arQuente(ctx, ms, pe(origem), 34, 50, semAr, SOLAR, t)
    },
    // Vidro derretido: poca com beira escura que esfria de amarelo a vinho, com reflexo.
    chao: ({ ctx, ms, alvo, origem, rng }) => {
      const sem = sortear(rng, 40), p = pe(alvo), k = saida(rampaDoTempo(ms, OH, OH + 320)), some = 1 - rampaDoTempo(ms, 2250, 2650) ** 2, frio = rampaDoTempo(ms, OH + 450, 2000)
      mancha(ctx, pe(origem), 20, saida(rampaDoTempo(ms, 0, 200)) * (1 - rampaDoTempo(ms, 1300, 1900)), sem.slice(6), '#2a0d14')
      if (k <= 0) return
      const fase = sem[3] * TAU
      poca(ctx, p, 74, k * some, fase, '#2a0d14')
      poca(ctx, p, 67, k * some, fase + 0.3, '#6e2a20')
      const tons = frio < 0.35 ? ['#d62a16', '#ff7d1a', '#ffd23f'] : frio < 0.65 ? ['#8c1512', '#d62a16', '#ff7d1a'] : ['#4a0a10', '#8c1512', '#d62a16']
      for (let i = 0; i < 3; i++) poca(ctx, { x: p.x - i * 2, y: p.y - i }, [60, 48, 31][i] * (1 - frio * 0.22 * i), k * some, fase + i * 0.9, tons[i])
      // Reflexos de vidro: meias-luas claras, sempre no mesmo lado.
      ctx.strokeStyle = frio < 0.6 ? '#fffbe6' : '#c4b2b4'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
      for (const [rx, a0, a1] of [[50, 3.35, 3.95], [50, 4.1, 4.25], [33, 3.6, 4.2]] as const) { ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * k * some + 0.1, rx * 0.42 * k * some + 0.1, 0, a0, a1); ctx.stroke() }
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, OH, 2000); if (t !== null) clarao(ctx, pe(alvo), 78, 36, SOLAR, 0.4 + t * 0.4, 0.85 * (1 - t)) },
    duracaoDoChao: 2650, margemDoChao: { cima: 34, baixo: 54, lados: 88 },
    cena: (ms) => ms < 0
      ? { escuro: 0.5 * rampaDoTempo(ms, -600, -80), tinta: '#2a0508' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, OH + 500, 1700)), tinta: '#2a0508', tremor: 4.5 * batida(ms, OH, 620), clarao: 0.45 * batida(ms, OH, 200), corDoClarao: '#ffe0a0' },
  },
})

// ---------------------------------------------------------------------------
// BURN UP (single): o corpo entrega TODO o fogo. A labareda engole o alvo,
// esquenta de vermelho a azul de dentro pra fora, e apaga de uma vez em cinza.
// ---------------------------------------------------------------------------

const BU = 300, BU_AZUL = 540, BU_APAGA = 900
const RUBRO = rampa('#fff6d8', '#ffc94a', '#ff5a1f', '#a8121c')
const ANIL = rampa('#ffffff', '#a8e6ff', '#3f8cff', '#1c2ea8')
const CINZA: Tons = ['#1d1c24', '#4a4854', '#77747f', '#b3afb6']
const PELE_BURN: Pele = {
  contorno: '#3d0a12', base: '#ff5a1f', meio: '#ffc94a', nucleo: '#fff6d8', estrela: '#ffffff', particula: 'chama',
  acento: ['#c81e1e', '#0d1440', '#2340c8', '#3f8cff', '#a8e6ff', ...CINZA],
}
/** O calor vence de dentro pra fora: o miolo fica azul antes da casca. */
function coresDoFogo(ms: number): Camadas {
  const k = [1, 1, 0.76, 0.5, 0.26]
  const c = ms < BU + 110 ? ['#3d0a12', '#c81e1e', '#ff5a1f', '#ffc94a', '#fff6d8']
    : ms < BU_AZUL - 60 ? ['#3d0a12', '#c81e1e', '#ff5a1f', '#a8e6ff', '#ffffff']
      : ms < BU_AZUL ? ['#3d0a12', '#c81e1e', '#3f8cff', '#a8e6ff', '#ffffff']
        : ms < BU_APAGA ? ['#0d1440', '#2340c8', '#3f8cff', '#a8e6ff', '#ffffff'] : [CINZA[0], CINZA[1], CINZA[2], CINZA[3], CINZA[3]]
  return c.map((cor, i) => [cor, k[i]] as const)
}
/** A labareda em volta de `p`. `frente` decide a metade: a de tras vai no chao, por baixo do corpo. */
function labareda(ctx: Ctx, ms: number, p: Ponto, sem: readonly number[], frente: boolean): void {
  const nasce = rampaDoTempo(ms, BU - 30, BU + 130), morre = 1 - rampaDoTempo(ms, BU_APAGA - 60, BU_APAGA + 260) ** 2
  if (nasce <= 0 || morre <= 0) return
  const azul = rampaDoTempo(ms, BU_AZUL - 80, BU_AZUL + 80), n = frente ? 11 : 9, engole = 1 - rampaDoTempo(ms, BU + 200, BU + 420) * 0.5
  linguas(ctx, Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n * 2 - 1, s = sem[(i + (frente ? 0 : 12)) % sem.length], danca = Math.sin(ms * 0.017 + s * 20 + i)
    const alto = (1 - u * u * 0.72) * (frente ? 62 * engole : 104) * em(s, frente ? 0.4 : 0.72, 1.1) * (0.88 + 0.14 * danca)
    return {
      x: p.x + u * (frente ? 40 : 34), y: p.y + (frente ? 11 : -7) * Math.sqrt(1 - u * u * 0.94) + (s - 0.5) * 9,
      w: (frente ? 9.5 : 14) * (0.8 + 0.4 * s) * morre * recuo(nasce), h: alto * recuo(nasce) * (1 + 0.16 * azul) * morre, a: -Math.PI / 2 + u * 0.12, s: danca * 8 - u * 11,
    }
  }), coresDoFogo(ms))
}

function burnUp(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c
  const sem = sortear(rng, 26), semC = sortear(rng, 34 * 4), semV = sortear(rng, 10 * 3), semL = sortear(rng, 14 * 3)
  const p = pe(alvo)
  // Sai do corpo inteiro: a cabeca corre e a raiz larga quem usou so no fim.
  if (ms < BU + 90) {
    const cab = rampaDoTempo(ms, 20, BU) ** 1.7, raiz = rampaDoTempo(ms, 150, BU + 90) ** 1.4
    const ls: Lingua[] = []
    for (let i = 0; i < 13; i++) {
      const u = i / 12, q = mistura(origem, alvo, em(u, raiz, Math.max(raiz, cab))), grosso = em(u, 10, 21) * (1 - 0.4 * raiz)
      const lado = Math.sin(i * 2.1 + ms * 0.03) * 7
      ls.push({ ...polar(q, angulo + Math.PI / 2, lado), w: grosso * em(sem[i], 0.7, 1), h: grosso * (0.9 + 1.7 * cab), a: angulo + Math.PI + (sem[i + 6] - 0.5) * 1.5, s: lado })
    }
    // Labios de fogo que mordem pra frente: a cabeca avanca, nao escorrega.
    const cabeca = mistura(origem, alvo, cab)
    for (const o of [-0.9, -0.35, 0.3, 0.85]) ls.push({ ...polar(cabeca, angulo + o * 1.5, 10), w: 9 * (1 - raiz), h: 27 * Math.min(1, cab * 3) * (1 - Math.abs(o) * 0.4), a: angulo + o * 0.6, s: Math.sin(ms * 0.05 + o * 9) * 7 })
    linguas(ctx, ls, coresDoFogo(ms))
  }
  labareda(ctx, ms, p, sem, true)
  // Pontas que se soltam e sobem.
  if (ms > BU + 40 && ms < BU_APAGA + 120) linguas(ctx, Array.from({ length: 14 }, (_, i) => {
    const u = (ms / 420 + semL[i * 3]) % 1
    return { x: alvo.x + (semL[i * 3 + 1] - 0.5) * 84 + Math.sin(u * 7 + i) * 5, y: alvo.y - 20 - u * 86, w: em(semL[i * 3 + 2], 3, 6.5) * (1 - u), h: 17 * (1 - u), a: -Math.PI / 2, s: Math.sin(ms * 0.02 + i) * 4 }
  }), coresDoFogo(ms))
  fumega(ctx, ms, origem, 420, 1700, semV, CINZA)
  // Cinza: flocos que balancam. Metade sobe com o ultimo calor, metade cai em volta.
  for (let i = 0; i < 34; i++) {
    const [a, b, d, e] = semC.slice(i * 4, i * 4 + 4), t = janela(ms, BU_APAGA - 80 + b * 260, em(d, 900, 1400))
    if (t === null) continue
    const x = alvo.x + (a - 0.5) * 78 * (1 + t * 0.9) + Math.sin(t * 8 + e * 9) * 7, y = alvo.y - em(b, -14, 78) + (i % 2 ? -46 * saida(t) : 30 * t)
    const w = em(e, 2, 4.6) * (1 - t ** 3), gira = Math.sin(t * 9 + e * 7)
    if (w < 0.7) continue
    ctx.save(); ctx.translate(x, y); ctx.rotate(gira * 0.8)
    for (const [cor, k] of [[CINZA[0], 1.1], [i % 3 ? CINZA[2] : CINZA[3], 0]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-w - k, 0); ctx.lineTo(-w * 0.2, -w * 0.7 * Math.abs(gira) - 0.6 - k); ctx.lineTo(w + k, -0.4); ctx.lineTo(w * 0.3, w * 0.6 * Math.abs(gira) + 0.6 + k); ctx.closePath(); ctx.fill() }
    ctx.restore()
  }
}

function burnUpLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c
  const semF = sortear(rng, 26 * POR_FAISCA), semB = sortear(rng, 22 * POR_FAISCA)
  const cor = ms < BU_AZUL - 40 ? RUBRO : ANIL
  if (ms < BU) { const u = rampaDoTempo(ms, 20, BU) ** 1.7; clarao(ctx, mistura(origem, alvo, u), 64, 64, RUBRO, 0.35, 0.75); clarao(ctx, origem, 50, 50, RUBRO, 0.5, 0.7 * (1 - u)) }
  const b = janela(ms, BU, 230)
  if (b !== null) clarao(ctx, alvo, 82, 82, RUBRO, b * 0.6, 0.9 * (1 - b))
  // O estalo azul: a virada de cor tem o proprio acontecimento.
  const z = janela(ms, BU_AZUL - 40, 420)
  if (z !== null) { clarao(ctx, { x: alvo.x, y: alvo.y - 10 }, 80, 92, ANIL, 0.2 + z * 0.5, 0.7 * (1 - z)); onda(ctx, pe(alvo), 76, z, 14, ANIL, 0.9) }
  if (ms > BU && ms < BU_APAGA) clarao(ctx, { x: alvo.x, y: alvo.y - 14 }, 74 + 4 * Math.sin(ms * 0.04), 84, cor, 0.55, 0.42)
  faiscas(ctx, ms, alvo, BU, semF, -Math.PI / 2, 4, 0.36, RUBRO, 800, { gravidade: -0.00012 })
  faiscas(ctx, ms, { x: alvo.x, y: alvo.y - 16 }, BU_APAGA - 30, semB, -Math.PI / 2, 3.6, 0.13, RUBRO, 1050, { gravidade: -0.00002, largura: 0.8 })
}

const BURN_UP = magnifico({
  desenhar: burnUp, luz: burnUpLuz, pele: PELE_BURN, duracao: 1500, cauda: 950, impactos: [BU],
  margem: { cima: 118, baixo: 66, lados: 80 },
  palco: {
    // O corpo inteiro pega fogo, e o fogo cresce ate nao caber nele.
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 20), t = ms / duracao, p = pe(origem)
      linguas(ctx, Array.from({ length: 9 }, (_, i) => {
        const u = (i + 0.5) / 9 * 2 - 1, d = Math.sin(ms * 0.018 + sem[i] * 20)
        return { x: p.x + u * 24, y: p.y + 4 * Math.sqrt(1 - u * u), w: 7.5 * saida(Math.min(1, t * 2)), h: (16 + 22 * t) * (0.55 + 0.6 * Math.abs(u)) * em(sem[i + 9], 0.7, 1.15) * (0.85 + 0.2 * d), a: -Math.PI / 2, s: d * 6 - u * 9 }
      }), coresDoFogo(0))
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 24 * 3), t = ms / duracao
      convergeLuz(ctx, origem, 60, t, sem, RUBRO, 0.8)
      clarao(ctx, origem, 34 + 34 * t, 34 + 34 * t, RUBRO, 0.5, 0.25 + 0.5 * t)
    },
    chao: ({ ctx, ms, alvo, origem, rng }) => {
      const sem = sortear(rng, 26), semQ = sortear(rng, 40), p = pe(alvo), k = saida(rampaDoTempo(ms, BU - 40, BU + 240)), some = 1 - rampaDoTempo(ms, 2200, 2550) ** 2
      const o = pe(origem), corre = rampaDoTempo(ms, 40, BU)
      // Rastro queimado de quem gastou ate a vitima, em manchas que se emendam.
      for (let i = 0; i <= 5; i++) if (corre * 5 >= i) mancha(ctx, mistura(o, p, i / 5), em(i / 5, 22, 32), 1 - rampaDoTempo(ms, 1500 + i * 90, 2050 + i * 90), semQ.slice(i * 4), CINZA[0])
      mancha(ctx, p, 60, k * some, semQ, CINZA[0])
      if (ms > BU_APAGA) { mancha(ctx, p, 50, some * rampaDoTempo(ms, BU_APAGA, BU_APAGA + 300), semQ.slice(5), CINZA[1]); mancha(ctx, { x: p.x - 3, y: p.y - 2 }, 34, some * rampaDoTempo(ms, BU_APAGA + 80, BU_APAGA + 500), semQ.slice(9), CINZA[2]) }
      labareda(ctx, ms, p, sem, false)
    },
    chaoLuz: ({ ctx, ms, alvo, origem, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), t = janela(ms, 60, 2200)
      if (t === null) return
      const cor = ms > BU_AZUL && ms < BU_APAGA ? ANIL : RUBRO, some = (1 - t) ** 1.3
      if (ms < BU_APAGA) clarao(ctx, p, 72, 40, cor, 0.5, 0.7 * rampaDoTempo(ms, BU - 60, BU))
      ctx.globalAlpha = some
      rachaduras(ctx, ramos(p, 52, 7, sem), rampaDoTempo(ms, BU, BU + 300), 1.6, ms > BU_AZUL && ms < BU_APAGA ? '#6fc4ff' : '#ff6a2a')
      ctx.globalAlpha = 1
      rastro(ctx, mistura(pe(origem), p, rampaDoTempo(ms, 40, BU)), pe(origem), 16, cor, 0.5 * some)
    },
    duracaoDoChao: 2550, margemDoChao: { cima: 128, baixo: 40, lados: 72 },
    cena: (ms) => ms < 0
      ? { escuro: 0.52 * rampaDoTempo(ms, -500, -60), tinta: '#22060a' }
      : { escuro: 0.52 * (1 - rampaDoTempo(ms, BU_APAGA, 1700)), tinta: ms < BU_AZUL ? '#22060a' : '#060a2a', tremor: Math.max(4 * batida(ms, BU, 420), 2.6 * batida(ms, BU_AZUL - 40, 380)), clarao: 0.35 * batida(ms, BU, 180), corDoClarao: '#ffc890' },
  },
})

// ---------------------------------------------------------------------------
// ERUPTION (area): um vulcao nasce debaixo de quem usa e cospe dez bombas.
// Cada impacto e uma bomba que chega, com cratera, coroa de lava e poca.
// ---------------------------------------------------------------------------

const ER = [500, 560, 620, 680, 740, 800, 860, 920, 980, 1040] as const
const ER_ABRE = 90, ER_VOO = 430, ER_H = 66
const LAVA = rampa('#fff8d0', '#ffd23f', '#ff6a1a', '#a81810')
const MAGMA: Camadas = [['#3a0c12', 1], ['#c42414', 1], ['#ff6a1a', 0.74], ['#ffd23f', 0.44]]
const BASALTO = ['#17131c', '#2d2833', '#463e4b', '#665b68', '#8f8087'] as const
const PELE_ERUPTION: Pele = {
  contorno: '#17131c', base: '#ff6a1a', meio: '#ffd23f', nucleo: '#fff8d0', estrela: '#ffd23f', particula: 'chama',
  acento: [...BASALTO, '#3a0c12', '#c42414', '#7a1812'],
}
const crateraDoVulcao = (alvo: Ponto): Ponto => ({ x: alvo.x, y: alvo.y + 6 - ER_H })
/** Quanto do cone esta de pe. */
const erguido = (ms: number) => recuo(rampaDoTempo(ms, 0, 260)) * (1 - entrada(rampaDoTempo(ms, 1750, 2350)))
/** Onde cai cada bomba: espiral, sem fila nem simetria. */
const queda = (c: Ponto, R: number, i: number, giro: number): Ponto => polar(pe(c), giro + i * ANGULO_DOURADO, R * (0.3 + 0.6 * ((i * 7 + 2) % 10) / 9), 0.45)

/** Cone facetado: arestas da boca ate a base, cada face no tom do lado em que a luz bate. */
function vulcao(ctx: Ctx, base: Ponto, k: number, ms: number, sem: readonly number[]): void {
  if (k <= 0.03) return
  const n = 13, H = ER_H * k, topo = { x: base.x, y: base.y - H }
  const ang = (i: number) => (i % n + (sem[i % n] - 0.5) * 0.5) / n * TAU
  const pto = (i: number, u: number): Ponto => {
    const r = em(u ** 1.5, 17, 84 * em(sem[(i % n) + 13], 0.8, 1.1)) * (0.35 + 0.65 * Math.min(1, k))
    return { x: base.x + Math.cos(ang(i)) * r, y: topo.y + H * u + Math.sin(ang(i)) * r * 0.42 }
  }
  const faces = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.sin(ang(a) + 0.24) - Math.sin(ang(b) + 0.24))
  const niveis = [0, 0.3, 0.64, 1]
  for (const passe of [0, 1]) for (const i of faces) {
    const m = ang(i) + 0.24, luz = Math.cos(m - 3.9)
    for (let j = 0; j < 3; j++) {
      const q = [pto(i, niveis[j]), pto(i + 1, niveis[j]), pto(i + 1, niveis[j + 1]), pto(i, niveis[j + 1])]
      ctx.beginPath(); for (const v of q) ctx.lineTo(v.x, v.y); ctx.closePath()
      if (passe === 0) { ctx.strokeStyle = BASALTO[0]; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); continue }
      ctx.fillStyle = BASALTO[limitar(Math.round(1.9 + luz * 0.9 + (i % 2 ? 0.55 : -0.45) + (j === 0 ? 0.6 : 0) + (sem[(i * 3 + j) % 26] - 0.5) * 1.1), 1, 4)]; ctx.fill()
    }
  }
  // Rios de lava pelas arestas da frente, descendo com o tempo.
  const desce = rampaDoTempo(ms, ER_ABRE + 60, 700), frio = rampaDoTempo(ms, 1300, 2100)
  const quente = frio < 0.6 ? ['#3a0c12', '#c42414', '#ff6a1a', '#ffd23f'] : ['#3a0c12', '#7a1812', '#c42414', '#ff6a1a']
  for (const i of [6, 0, 4, 2]) {
    const rio = Array.from({ length: 10 }, (_, j) => { const u = j / 9 * desce * em(sem[i], 0.7, 0.98), a = pto(i, u); return { x: a.x + Math.sin(u * 11 + i * 2) * 8 * u, y: a.y } })
    fita(ctx, rio, 7 + 7 * sem[i + 5], quente.map((cor, j) => [cor, [1.35, 1, 0.62, 0.24][j]] as const), (u) => (0.35 + 0.65 * u) * Math.min(1, (1 - u) * 7 + 0.25))
  }
  // A boca: beira clara, garganta e o lago aceso.
  for (const [cor, r, dy] of [[BASALTO[0], 19.5, 0], [BASALTO[4], 18, -0.6], [BASALTO[1], 15.5, 0.8], ['#c42414', 13.5, 1.6], ['#ff6a1a', 11, 2], ['#ffd23f', 6.5, 2.2]] as const) {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(topo.x, topo.y + dy, r * Math.min(1.1, k), r * 0.42 * Math.min(1.1, k), 0, 0, TAU); ctx.fill()
  }
}

/** Bomba de lava: pedra rachada com fogo nas fendas, girando. */
function bomba(ctx: Ctx, p: Ponto, r: number, giro: number, sem: readonly number[], de: number): void {
  const pts = Array.from({ length: 8 }, (_, i) => polar(p, giro + i / 8 * TAU, r * em(sem[(de + i) % sem.length], 0.8, 1.15)))
  const face = (cor: string, k: number, o: number) => { ctx.fillStyle = cor; ctx.beginPath(); for (const q of pts) ctx.lineTo(p.x + (q.x - p.x) * k + o * r, p.y + (q.y - p.y) * k + o * r); ctx.closePath(); ctx.fill() }
  face('#3a0c12', 1 + 1.6 / r, 0); face(BASALTO[2], 1, 0); face(BASALTO[3], 0.66, -0.2); face(BASALTO[4], 0.32, -0.34)
  for (const [cor, w] of [['#ff6a1a', 0.26], ['#ffd23f', 0.1]] as const) {
    ctx.strokeStyle = cor; ctx.lineWidth = r * w; ctx.beginPath()
    for (const j of [0, 3, 5]) { const q = pts[j], m = polar(p, giro + j / 8 * TAU + 0.5, r * 0.45); ctx.moveTo(q.x, q.y); ctx.lineTo(m.x, m.y); ctx.lineTo(p.x + r * 0.1, p.y + r * 0.1) }
    ctx.stroke()
  }
}
/** Voo da bomba: arco alto, que acelera na descida. */
function voo(alvo: Ponto, fim: Ponto, u: number, altura: number): Ponto {
  const q = mistura(crateraDoVulcao(alvo), fim, u)
  return { x: q.x, y: q.y - altura * 4 * u * (1 - u) }
}

function eruption({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const giro = rng() * TAU, sem = sortear(rng, 40), semFumo = sortear(rng, 15 * POR_BAFORADA), semDet = sortear(rng, 16 * POR_DETRITO), semG = sortear(rng, 26 * 3)
  const boca = crateraDoVulcao(alvo), forca = sobeDesce(rampaDoTempo(ms, ER_ABRE, 1240), 0.08, 0.35)
  estouro(ctx, ms, { x: boca.x, y: boca.y - 26 }, ER_ABRE + 40, semFumo, { R: 34, tam: 17, vida: 1500, sobe: 66, achata: 0.6, tons: () => [BASALTO[0], BASALTO[1], BASALTO[2], BASALTO[3]] })
  detritos(ctx, ms, boca, ER_ABRE, semDet, { vel: 0.42, tam: 5, vida: 1500, abre: 2.4, chao: pe(alvo).y + 24, tons: [BASALTO[0], BASALTO[2], BASALTO[4]] })
  if (forca > 0 && ms >= ER_ABRE) {
    // A fonte pulsa a cada bomba que sai.
    const pulso = 1 + 0.28 * Math.abs(Math.sin((ms - ER_ABRE) / 60 * Math.PI))
    linguas(ctx, Array.from({ length: 9 }, (_, i) => {
      const u = i / 8 * 2 - 1, d = Math.sin(ms * 0.02 + sem[i] * 20)
      return { x: boca.x + u * 10, y: boca.y + 2, w: 7 * forca, h: (1 - u * u * 0.62) * 66 * pulso * forca * em(sem[i + 9], 0.75, 1.05), a: -Math.PI / 2 + u * 0.55, s: d * 5 + u * 9 }
    }), MAGMA)
    // Gotas grossas de lava em arco curto.
    const gotas: Lingua[] = []
    for (let i = 0; i < 26; i++) {
      const u = (ms / em(semG[i * 3], 420, 620) + semG[i * 3 + 1]) % 1, a = (semG[i * 3 + 2] - 0.5) * 2, vx = a * 70, y = boca.y - 6 - (230 * u - 300 * u * u) * em(semG[i * 3], 0.7, 1.1)
      const vy = -(230 - 600 * u)
      if (y < pe(alvo).y + 10) gotas.push({ x: boca.x + vx * u, y, w: em(semG[i * 3], 2, 4.4) * forca * (1 - u * 0.4), h: 11 * forca, a: Math.atan2(-vy, -vx), s: 0 })
    }
    linguas(ctx, gotas, MAGMA)
  }
  ER.forEach((T, i) => {
    const fim = queda(alvo, R, i, giro), u = janela(ms, T - ER_VOO, ER_VOO), alto = 62 + 26 * sem[i], r = 8.5 + 4 * sem[i + 10]
    if (u !== null) {
      const p = voo(alvo, fim, u, alto), a = voo(alvo, fim, Math.max(0, u - 0.05), alto), v = Math.atan2(a.y - p.y, a.x - p.x)
      if (u > 0.04) linguas(ctx, [-0.35, 0.35, 0].map((o) => ({ ...p, w: r * 0.8, h: r * (o ? 2.7 : 4), a: v + o * 0.5, s: Math.sin(ms * 0.03 + i + o * 4) * 4 })), MAGMA)
      bomba(ctx, p, r, ms * 0.009 * (i % 2 ? 1 : -1), sem, i * 3)
    }
    // Coroa: a lava salta pra fora em petalas e cai.
    const t = janela(ms, T, 380)
    if (t !== null) {
      const sobe = Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.12))
      linguas(ctx, Array.from({ length: 9 }, (_, j) => {
        const a = (j + sem[(i + j) % 40] * 0.6) / 9 * TAU, q = polar(fim, a, 7 + 26 * saida(t), 0.45)
        return { x: q.x, y: q.y - sobe * 9, w: 5.6 * (1 - t), h: (12 + 18 * sem[(i * 2 + j) % 40]) * sobe, a: Math.atan2(Math.sin(a) * 0.45 - 1.5 + t * 2, Math.cos(a)), s: 0 }
      }), MAGMA)
      detritos(ctx, ms, fim, T, sem.slice(i, i + 5 * POR_DETRITO), { vel: 0.26, tam: 3.4, vida: 520, abre: 2.6, chao: fim.y + 10, tons: [BASALTO[0], BASALTO[2], BASALTO[4]] })
    }
  })
}

function eruptionLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const giro = rng() * TAU, sem = sortear(rng, 40), semF = sortear(rng, 40 * POR_FAISCA)
  const boca = crateraDoVulcao(alvo), abre = janela(ms, ER_ABRE, 380), forca = sobeDesce(rampaDoTempo(ms, ER_ABRE, 1400), 0.05, 0.5)
  if (abre !== null) { clarao(ctx, boca, 92, 84, LAVA, abre * 0.6, 1 - abre); onda(ctx, pe(alvo), R * 0.9, abre, 18, LAVA, 0.8) }
  if (forca > 0 && ms >= ER_ABRE) clarao(ctx, { x: boca.x, y: boca.y - 22 }, 62 + 5 * Math.sin(ms * 0.05), 74, LAVA, 0.45, 0.6 * forca)
  faiscas(ctx, ms, boca, ER_ABRE, semF.slice(0, 80), -Math.PI / 2, 2, 0.5, LAVA, 1000)
  faiscas(ctx, ms, boca, 620, semF.slice(80), -Math.PI / 2, 2.4, 0.45, LAVA, 1000)
  ER.forEach((T, i) => {
    const fim = queda(alvo, R, i, giro), u = janela(ms, T - ER_VOO, ER_VOO), alto = 62 + 26 * sem[i], t = janela(ms, T, 300)
    if (u !== null) clarao(ctx, voo(alvo, fim, u, alto), 26, 26, LAVA, 0.5, 0.6)
    if (t !== null) { clarao(ctx, { x: fim.x, y: fim.y - 6 }, 46, 34, LAVA, t * 0.7, 1 - t); onda(ctx, fim, 48, t, 8, LAVA, 0.8) }
  })
}

const ERUPTION = magnifico({
  desenhar: eruption, luz: eruptionLuz, pele: PELE_ERUPTION, duracao: 1500, cauda: 1000, impactos: [...ER],
  margem: { cima: 70, baixo: 22, lados: 26 }, alcance: 168,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 12 * 4), t = ms / duracao, p = pe(alvo)
      // Pedras se soltam do chao em volta e tremem, cada vez mais alto.
      for (let i = 0; i < 12; i++) {
        const k = limitar(t * 1.6 - sem[i * 4] * 0.6), q = polar(p, sem[i * 4 + 1] * TAU, em(sem[i * 4 + 2], 26, 52), 0.45)
        if (k > 0) bomba(ctx, { x: q.x + Math.sin(ms * 0.08 + i) * t, y: q.y - Math.abs(Math.sin(ms * 0.012 + i)) * 12 * k }, em(sem[i * 4 + 3], 2.6, 5) * saida(k), i, sem, i)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 60), t = ms / duracao, p = pe(alvo)
      ctx.globalAlpha = t; rachaduras(ctx, ramos(p, 86, 8, sem), t * 1.2, 4, '#8a1c0c'); rachaduras(ctx, ramos(p, 86, 8, sem), t * 1.1, 1.8, '#ffb03a'); ctx.globalAlpha = 1
      clarao(ctx, p, 30 + 60 * t, 14 + 28 * t, LAVA, 0.6 - 0.3 * t, (0.3 + 0.5 * t) * (0.8 + 0.2 * Math.sin(ms * 0.03)))
    },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const giro = rng() * TAU, sem = sortear(rng, 60), p = pe(alvo), k = erguido(ms), some = 1 - rampaDoTempo(ms, 2300, 2700) ** 2, abre = saida(rampaDoTempo(ms, 0, 320))
      mancha(ctx, p, 118, abre * some, sem, BASALTO[0])
      mancha(ctx, p, 106, abre * some, sem.slice(7), BASALTO[1])
      rachaduras(ctx, ramos(p, R * 0.95, 9, sem), abre * some, 4, BASALTO[0])
      ER.forEach((T, i) => {
        const fim = queda(alvo, R, i, giro), vem = janela(ms, T - ER_VOO, ER_VOO), c = saida(rampaDoTempo(ms, T, T + 160)) * some, frio = rampaDoTempo(ms, T + 300, T + 1300)
        if (vem !== null) { ctx.fillStyle = BASALTO[0]; ctx.beginPath(); ctx.ellipse(fim.x, fim.y, 3 + 11 * vem, (3 + 11 * vem) * 0.42, 0, 0, TAU); ctx.fill() }
        if (c <= 0) return
        const s = sem.slice(i * 3)
        mancha(ctx, fim, 28, c, s, BASALTO[0]); mancha(ctx, { x: fim.x, y: fim.y - 1 }, 23, c, s, BASALTO[3])
        mancha(ctx, fim, 19, c, s, frio > 0.7 ? '#3a0c12' : '#c42414'); mancha(ctx, fim, 14 * (1 - frio * 0.5), c, s, frio > 0.7 ? '#c42414' : '#ff6a1a')
        if (frio < 0.5) mancha(ctx, { x: fim.x - 2, y: fim.y - 1 }, 7.5, c, s, '#ffd23f')
      })
      // Depois que o cone afunda sobra o lago dele.
      if (ms > 1800) { mancha(ctx, p, 40, some, sem, BASALTO[3]); mancha(ctx, p, 33, some, sem, '#3a0c12'); mancha(ctx, p, 24, some, sem, '#c42414') }
      vulcao(ctx, { x: p.x, y: p.y - 6 }, k, ms, sem)
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R, rng }) => {
      const giro = rng() * TAU, sem = sortear(rng, 60), p = pe(alvo), t = janela(ms, 40, 2500)
      if (t === null) return
      const a = (1 - t) ** 1.2
      ctx.globalAlpha = a; rachaduras(ctx, ramos(p, R * 0.95, 9, sem), saida(Math.min(1, t * 8)), 1.7, '#ff7a22'); ctx.globalAlpha = 1
      clarao(ctx, p, 110, 50, LAVA, 0.6, 0.5 * a)
      ER.forEach((T, i) => { const q = janela(ms, T, 1300); if (q !== null) clarao(ctx, queda(alvo, R, i, giro), 34, 17, LAVA, 0.35 + q * 0.4, 0.8 * (1 - q)) })
    },
    duracaoDoChao: 2700, margemDoChao: { cima: 22, baixo: 20, lados: 16 },
    cena: (ms) => ms < 0
      ? { escuro: 0.5 * rampaDoTempo(ms, -500, -60), tinta: '#1f0a0c', tremor: 0.7 }
      : {
        escuro: 0.5 * (1 - rampaDoTempo(ms, 1150, 2000)), tinta: '#1f0a0c', clarao: 0.4 * batida(ms, ER_ABRE, 240), corDoClarao: '#ffc070',
        tremor: Math.max(4.5 * batida(ms, ER_ABRE, 420), ...ER.map((T, i) => (i === 9 ? 5 : 3.2) * batida(ms, T, i === 9 ? 520 : 200))),
      },
  },
})

export const BRASA: Familia = {
  single: { overheat: OVERHEAT, burn_up: BURN_UP }, area: { eruption: ERUPTION },
}
