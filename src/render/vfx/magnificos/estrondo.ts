// LAST RESORT, SELF DESTRUCT e BOOMBURST: a estrela, o domo e a parede de som.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import { entrada, limitar } from '../primitivas'
import {
  batida, boca, clarao, convergeLuz, em, estouro, fachos, faiscas, janela, lente, luzDe, magnifico, mancha, mistura, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, saida, sortear, TAU, POR_BAFORADA, POR_FAISCA, type Rampa, type Tons, type Familia,
} from './kit'
import { forma, recuado, tracar } from './investida'

type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// LAST RESORT: sete estrelas guardadas em orbita viram uma so, e ela e atirada.
// ---------------------------------------------------------------------------

const LR = 380, LR_FUNDE = 170, LR_QUEBRA = LR + 80
const OURO = rampa('#ffffff', '#fff2b0', '#ffc02e', '#3b4fd0')
const ESTRELA: Tons = ['#141a4a', '#d9860f', '#ffcb3d', '#fff6cf']
const PELE_LR: Pele = { contorno: ESTRELA[0], base: ESTRELA[1], meio: ESTRELA[2], nucleo: ESTRELA[3], estrela: '#ffffff', particula: 'estrela', acento: ['#26307a', '#4c5fd6', '#8a4f0c'] }

/** Vertices de uma estrela de cinco pontas: ponta, reentrancia, ponta... */
const pontasDaEstrela = (p: Ponto, R: number, giro: number, achata = 1) =>
  Array.from({ length: 10 }, (_, i) => polar(p, giro - Math.PI / 2 + i * TAU / 10, i % 2 ? R * 0.47 : R, achata))

/** Um braco em piramide: a face virada pra luz (alto-esquerda) clareia sozinha quando gira. */
function braco(ctx: Ctx, p: Ponto, a: number, R: number, tons: Tons): void {
  const o = polar(p, a, R), e = polar(p, a - TAU / 10, R * 0.47), d = polar(p, a + TAU / 10, R * 0.47)
  for (const [q, n] of [[e, a - 1.1], [d, a + 1.1]] as const) {
    const l = Math.cos(n + Math.PI * 0.75)
    forma(ctx, l > 0.35 ? tons[3] : l > -0.45 ? tons[2] : tons[1], [p, o, q])
  }
}
function estrela(ctx: Ctx, p: Ponto, R: number, giro: number, tons: Tons): void {
  if (R < 1) return
  forma(ctx, tons[0], pontasDaEstrela(p, R, giro), 3)
  for (let i = 0; i < 5; i++) braco(ctx, p, giro - Math.PI / 2 + i * TAU / 5, R, tons)
}

/** A estrela i na orbita de quem usa; `aperta` 1 = orbita cheia, 0 = fundidas. */
function naOrbita(o: Ponto, i: number, giro: number, aperta: number, centro: Ponto) {
  const a = giro + i / 7 * TAU, q = { x: o.x + Math.cos(a) * 38, y: o.y - 6 + Math.sin(a) * 25 }
  return { ...mistura(centro, q, aperta), frente: Math.sin(a) }
}
/** Giro em que a estrela trava no alvo: a quebra e a onda partem dele. */
const GIRO_FINAL = LR * 0.006 + 2.2
const vooDaEstrela = (c: ContextoVfx) => {
  const u = entrada(rampaDoTempo(c.ms, 215, LR)), p = mistura(boca(c, 16), c.alvo, u)
  return { p: { x: p.x, y: p.y - 14 * Math.sin(Math.PI * u) }, R: 8 + 20 * saida(rampaDoTempo(c.ms, LR_FUNDE - 50, 260)) + 20 * u, giro: Math.min(c.ms, LR) * 0.006 + u * 2.2 }
}

function lastResort(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 18 * 4)
  if (ms < LR_FUNDE) {
    const ap = 1 - entrada(ms / LR_FUNDE)
    for (let i = 0; i < 7; i++) { const q = naOrbita(recuado(c), i, 7 + ms * 0.013, ap, boca(c, 16)); estrela(ctx, q, 7 + q.frente * 1.5, ms * 0.01 + i, ESTRELA) }
  }
  const v = vooDaEstrela(c)
  if (ms >= LR_FUNDE - 50 && ms < LR_QUEBRA) {
    const bate = rampaDoTempo(ms, LR, LR_QUEBRA)
    estrela(ctx, ms < LR ? v.p : alvo, v.R + 9 * Math.sin(Math.PI * bate), v.giro, ESTRELA)
  }
  // A estrela gasta-se inteira: cada ponta sai voando pro seu lado.
  const q = janela(ms, LR_QUEBRA, 620)
  if (q !== null) {
    for (let i = 0; i < 5; i++) {
      const a = GIRO_FINAL - Math.PI / 2 + i * TAU / 5, R = 48 * (1 - q ** 2.2), p = polar(alvo, a, 72 * saida(q), 0.85), gira = a + q * (i % 2 ? 3 : -3)
      const o = polar(p, gira, R)
      forma(ctx, ESTRELA[0], [p, polar(p, gira - TAU / 10, R * 0.47), o, polar(p, gira + TAU / 10, R * 0.47)], 3)
      braco(ctx, p, gira, R, ESTRELA)
    }
  }
  // Poeira de estrela que sobe e abre: quatro pontas, piscando.
  for (let i = 0; i < 18; i++) {
    const t = janela(ms, LR + 60 + sem[i * 4 + 2] * 320, 1250)
    if (t === null) continue
    const a = sem[i * 4] * TAU, p = polar(alvo, a, em(sem[i * 4 + 1], 24, 74) * saida(Math.min(1, t * 2.2)), 0.8)
    const s = em(sem[i * 4 + 3], 2.6, 5.5) * (1 - t) * (0.75 + 0.25 * Math.sin(ms * 0.02 + i * 2))
    p.y -= 34 * t * t
    const pts = Array.from({ length: 8 }, (_, k) => polar(p, k * TAU / 8, k % 2 ? s * 0.36 : s * 1.3))
    forma(ctx, ESTRELA[0], pts, 2); forma(ctx, i % 3 ? ESTRELA[2] : ESTRELA[3], pts)
  }
}

function lastResortLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 26 * POR_FAISCA)
  const v = vooDaEstrela(c)
  if (ms > LR_FUNDE - 50 && ms < LR) { rastro(ctx, v.p, polar(v.p, angulo + Math.PI, 26 + 44 * rampaDoTempo(ms, 215, LR)), v.R * 1.1, OURO, 0.32); clarao(ctx, v.p, v.R * 2.1, v.R * 2.1, OURO, 0.6, 0.3) }
  const f = janela(ms, LR, 230)
  if (f !== null) clarao(ctx, alvo, 88, 80, OURO, 0.25 + f * 0.6, 0.65 * (1 - f) ** 1.5)
  // A onda de choque tem a forma da estrela.
  for (const [t0, R, l] of [[LR, 112, 11], [LR + 90, 84, 6]] as const) {
    const t = janela(ms, t0, 520)
    if (t === null) continue
    const pts = pontasDaEstrela(alvo, R * saida(t) + 8, GIRO_FINAL + t * 0.35)
    for (const [k, a, cor] of [[1, 0.3, 0.7], [0.32, 1, 0.1]] as const) tracar(ctx, pts, luzDe(OURO, cor + t * 0.5, a * (1 - t) ** 1.4), Math.max(1, l * k * (1 - t * 0.7)), true)
  }
  faiscas(ctx, ms, alvo, LR, sem, angulo, TAU, 0.4, OURO, 800)
}

const LAST_RESORT = magnifico({
  desenhar: lastResort, luz: lastResortLuz, pele: PELE_LR, duracao: 1100, cauda: 900, impactos: [LR],
  margem: { cima: 112, baixo: 104, lados: 116 },
  palco: {
    antecipa: (c) => {
      const { ctx, ms, duracao } = c, t = ms / duracao, origem = recuado(c)
      for (let i = 0; i < 7; i++) {
        const n = rampaDoTempo(t, i * 0.115, i * 0.115 + 0.12)
        if (n <= 0) continue
        const q = naOrbita(origem, i, 7 - (1 - t) ** 1.6 * 4.2, 1, origem)
        estrela(ctx, q, (7 + q.frente * 1.5) * (n + 0.7 * Math.sin(Math.PI * n)), (1 - n) * 3 + ms * 0.004 + i, ESTRELA)
      }
    },
    antecipaLuz: (c) => {
      const { ctx, ms, duracao } = c, t = ms / duracao, origem = recuado(c), q = Array.from({ length: 7 }, (_, i) => naOrbita(origem, i, 7 - (1 - t) ** 1.6 * 4.2, 1, origem)), n = Math.min(7, Math.floor(t / 0.115) + 1)
      for (let i = 0; i < n; i++) clarao(ctx, q[i], 15, 15, OURO, 0.4, 0.5 + 0.5 * batida(t, i * 0.115, 0.25))
      const linha = q.slice(0, n)
      tracar(ctx, linha, luzDe(OURO, 0.8, 0.5), 3, n === 7); tracar(ctx, linha, luzDe(OURO, 0.1, 0.8), 1, n === 7)
    },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, LR, LR + 140)) * (1 - rampaDoTempo(ms, 1750, 2300) ** 2)
      if (k <= 0) return
      rachaduras(ctx, ramos(p, 82, 5, sem), k, 2.6, ESTRELA[0])
      forma(ctx, '#8a4f0c', pontasDaEstrela({ x: p.x, y: p.y + 2 }, 57 * k, 0, 0.45), 3)
      forma(ctx, ESTRELA[0], pontasDaEstrela(p, 55 * k, 0, 0.45))
      forma(ctx, '#26307a', pontasDaEstrela({ x: p.x, y: p.y + 1.5 }, 38 * k, 0, 0.45))
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const t = janela(ms, LR, 1700), p = pe(alvo)
      if (t === null) return
      tracar(ctx, pontasDaEstrela(p, 55 * saida(Math.min(1, t * 12)), 0, 0.45), luzDe(OURO, 0.2 + t * 0.7, (1 - t) ** 1.2), 2, true)
      clarao(ctx, p, 60, 26, OURO, 0.5, 0.5 * (1 - t))
    },
    duracaoDoChao: 2450, margemDoChao: { cima: 50, baixo: 62, lados: 90 },
    cena: (ms) => ms < 0 ? { escuro: 0.6 * rampaDoTempo(ms, -700, -100), tinta: '#080c30' }
      : { escuro: 0.6 * (1 - rampaDoTempo(ms, LR + 260, 1300)), tinta: '#080c30', tremor: 4.5 * batida(ms, LR, 480), clarao: 0.4 * batida(ms, LR, 170), corDoClarao: '#fff3bf' },
  },
})

// ---------------------------------------------------------------------------
// SELF DESTRUCT (area): suga, cala, e um domo macico empurra tudo. A casca do
// domo racha e se solta em placas.
// ---------------------------------------------------------------------------

const SD = 260, SD_CALA = 195, SD_RACHA = SD + 230
const ALARME = rampa('#ffffff', '#ffd9c2', '#ff4a35', '#8a0f22')
const DOMO: Tons = ['#2b0711', '#a3152b', '#f04a3c', '#ffb8a0']
const CARVAO: Tons = ['#17131a', '#332c35', '#544a54', '#7d717a']
const PELE_SD: Pele = { contorno: DOMO[0], base: DOMO[2], meio: DOMO[3], nucleo: '#fff6ee', estrela: '#fff6ee', particula: 'impacto', acento: [...CARVAO, DOMO[1], '#5c0c1c'] }
const LINHAS = [0, 0.36, 0.72, 1.08, 1.4, Math.PI / 2] as const

interface Placa { pts: Ponto[]; c: Ponto; luz: number; nx: number; ny: number; cosT: number; id: number }
/** As placas da casca, de tras pra frente. */
function placasDoDomo(p: Ponto, Rx: number, H: number): Placa[] {
  const em3 = (th: number, fi: number): Ponto => ({ x: p.x + Rx * Math.cos(fi) * Math.sin(th), y: p.y + Rx * Math.cos(fi) * Math.cos(th) * 0.45 - H * Math.sin(fi) })
  const out: Placa[] = []
  for (let l = 0; l < LINHAS.length - 1; l++) {
    const n = [11, 10, 8, 5, 1][l], a = LINHAS[l], b = LINHAS[l + 1], fm = (a + b) / 2
    for (let i = 0; i < n; i++) {
      const t0 = (i + l * 0.5) / n * TAU, t1 = t0 + TAU / n, tm = (t0 + t1) / 2
      const pts = l === 4 ? Array.from({ length: 8 }, (_, k) => em3(k / 8 * TAU, a)) : [em3(t0, a), em3(tm, a), em3(t1, a), em3(t1, b), em3(tm, b), em3(t0, b)]
      const nx = Math.cos(fm) * Math.sin(tm), nz = l === 4 ? 1 : Math.sin(fm), ny = Math.cos(fm) * Math.cos(tm)
      out.push({ pts, c: l === 4 ? em3(0, 1.57) : em3(tm, fm), luz: -0.55 * nx + 0.35 * ny + 0.72 * nz, nx, ny: ny * 0.45 - nz * 0.8, cosT: l === 4 ? 2 : Math.cos(tm) + l * 0.1, id: l * 11 + i })
    }
  }
  return out.sort((x, y) => x.cosT - y.cosT)
}
const domo = (ms: number, R: number) => { const k = saida(rampaDoTempo(ms, SD - 16, SD + 190)); return [R * 0.66 * k, R * 0.56 * k] as const }

function selfDestruct({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 90), semAnel = sortear(rng, 24 * 3), semFumo = sortear(rng, 14 * POR_BAFORADA)
  const p = pe(alvo)
  // Antes: tudo corre pra dentro de um ponto preto.
  if (ms < SD) {
    const t = ms / SD_CALA
    for (let i = 0; i < 26 && t < 1; i++) {
      const u = t * 1.5 - sem[i] * 0.5
      if (u <= 0 || u >= 1) continue
      const a = sem[i + 26] * TAU + u * 1.1, d = R * 0.62 * (1 - u * u), q = polar(alvo, a, d, 0.6), z = polar(alvo, a - 0.1, d + 7 + 12 * u, 0.6)
      const s = em(sem[i + 52], 3, 5.6) * (1 - u * 0.5)
      forma(ctx, CARVAO[0], [polar(q, a + 1.9, s), polar(q, a - 1.9, s), z], 2); forma(ctx, i % 3 ? CARVAO[2] : DOMO[2], [polar(q, a + 1.9, s), polar(q, a - 1.9, s), z])
    }
    const r = ms < SD_CALA ? 7 + 13 * saida(t) + Math.sin(ms * 0.09) : 20 * (1 - rampaDoTempo(ms, SD_CALA, SD - 20)) ** 2
    if (r > 0.8) for (const [cor, k] of [[DOMO[2], 1.24], [DOMO[1], 1.12], [CARVAO[0], 1]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(alvo.x, alvo.y, r * k, 0, TAU); ctx.fill() }
    return
  }
  poeira(ctx, p, R * 0.98, (ms - SD) / 1250, semAnel, 10, CARVAO)
  estouro(ctx, ms, { x: p.x, y: p.y - 12 }, SD_RACHA - 40, semFumo, { R: R * 0.34, tam: 15, vida: 900, sobe: 74, achata: 0.55, tons: () => CARVAO })
  const [Rx, H] = domo(ms, R)
  if (Rx < 3) return
  for (const c of placasDoDomo(p, Rx, H)) {
    const s1 = sem[c.id], s2 = sem[(c.id * 7 + 3) % 90], t = limitar((ms - SD_RACHA - s1 * 110) / em(s2, 430, 640))
    if (t >= 1 || (t <= 0 && c.cosT < -0.55)) continue
    const v = saida(t) * em(s2, 34, 78), dx = c.nx * v, dy = c.ny * v * 0.7 + 60 * t * t, g = (s1 - 0.5) * 5 * t, k = (1 - 0.09 * rampaDoTempo(ms, SD + 130, SD_RACHA)) * (1 - t ** 1.6)
    const cs = Math.cos(g) * k, sn = Math.sin(g) * k, mapa = (q: Ponto, z = 1, o = 0) => ({ x: c.c.x + dx + o + ((q.x - c.c.x) * cs - (q.y - c.c.y) * sn) * z, y: c.c.y + dy + o + ((q.x - c.c.x) * sn + (q.y - c.c.y) * cs) * z })
    const l = c.luz + (s2 - 0.5) * 0.34 + (1 - rampaDoTempo(ms, SD, SD + 160)) * 0.6
    const tom = l > 0.93 ? 3 : l > 0.36 ? 2 : 1
    // Espessura: a mesma placa deslocada por baixo, depois a face e o brilho da quina.
    forma(ctx, DOMO[0], c.pts.map((q) => mapa(q)), 2.6)
    forma(ctx, tom === 1 ? '#5c0c1c' : DOMO[tom - 1], c.pts.map((q) => mapa(q)))
    forma(ctx, l > 1.15 ? '#fff6ee' : DOMO[tom], c.pts.map((q) => mapa(q, 0.84, -0.8)))
  }
}

function selfDestructLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 34 * POR_FAISCA), semS = sortear(rng, 30 * 3), p = pe(alvo)
  if (ms < SD_CALA) {
    const t = ms / SD_CALA
    convergeLuz(ctx, alvo, R * 0.75, 0.25 + t * 0.7, semS, ALARME, 1, 0.6)
    for (const o of [0, 0.4]) { const u = limitar(t * 1.4 - o); if (u > 0 && u < 1) { ctx.strokeStyle = luzDe(ALARME, 0.6 - u * 0.5, u); ctx.lineWidth = 1 + 3 * u; ctx.beginPath(); ctx.ellipse(alvo.x, alvo.y, R * 0.6 * (1 - u) + 2, R * 0.38 * (1 - u) + 2, 0, 0, TAU); ctx.stroke() } }
  }
  const pt = janela(ms, SD - 40, 60)
  if (pt !== null) lente(ctx, alvo, 54, ALARME, 0.9)
  const f = janela(ms, SD, 200)
  if (f !== null) clarao(ctx, { x: p.x, y: p.y - R * 0.2 }, R * 0.95, R * 0.75, ALARME, f * 0.7, 0.9 * (1 - f))
  const [Rx, H] = domo(ms, R)
  // Luz vazando pelas juntas pouco antes de a casca ceder.
  const j = rampaDoTempo(ms, SD + 90, SD_RACHA) * (1 - rampaDoTempo(ms, SD_RACHA, SD_RACHA + 130))
  if (j > 0.02) for (const c of placasDoDomo(p, Rx, H)) if (c.cosT > -0.1) tracar(ctx, c.pts, luzDe(ALARME, 0.15, j * 0.6), 0.7 + 1.2 * j, true)
  const b = janela(ms, SD_RACHA, 420)
  if (b !== null) clarao(ctx, { x: p.x, y: p.y - 24 }, R * 0.62, R * 0.45, ALARME, 0.25 + b * 0.6, 0.8 * (1 - b) ** 1.4)
  const o = janela(ms, SD, 560)
  if (o !== null) for (const [l, a] of [[20, 0.3], [6, 1]] as const) { ctx.strokeStyle = luzDe(ALARME, 0.2 + o * 0.5, a * (1 - o) ** 1.3); ctx.lineWidth = l * (1 - o * 0.6); ctx.beginPath(); ctx.ellipse(p.x, p.y, R * saida(o), R * 0.45 * saida(o), 0, 0, TAU); ctx.stroke() }
  faiscas(ctx, ms, { x: p.x, y: p.y - 40 }, SD_RACHA, sem, -Math.PI / 2, 4.4, 0.5, ALARME, 850, { chao: p.y + 40 })
}

const SELF_DESTRUCT = magnifico({
  desenhar: selfDestruct, luz: selfDestructLuz, pele: PELE_SD, duracao: 1500, cauda: 700, impactos: [SD],
  margem: { cima: 90, baixo: 34, lados: 22 }, alcance: 135,
  palco: {
    // A sirene: dois fachos que giram cada vez mais rapido, com o vermelho piscando.
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 26 * 3), t = ms / duracao, g = TAU * 2.2 * t ** 1.7, pisca = 0.5 + 0.5 * Math.cos(TAU * 4 * t ** 1.8)
      for (const m of [0, Math.PI]) for (const [ab, a] of [[0.42, 0.3], [0.2, 0.5]] as const) {
        const L = 60 + 44 * t, gr = ctx.createRadialGradient(alvo.x, alvo.y, 0, alvo.x, alvo.y, L)
        gr.addColorStop(0, luzDe(ALARME, 0.35, a * saida(t))); gr.addColorStop(1, luzDe(ALARME, 0.9, 0))
        forma(ctx, gr, [alvo, polar(alvo, g + m - ab, L, 0.6), polar(alvo, g + m, L * 1.06, 0.6), polar(alvo, g + m + ab, L, 0.6)])
      }
      clarao(ctx, alvo, 34 + 14 * pisca, 34 + 14 * pisca, ALARME, 0.55, (0.3 + 0.6 * pisca) * saida(t))
      convergeLuz(ctx, alvo, 96, t, sem, ALARME, 0.6, 0.6)
    },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, SD, SD + 190)) * (1 - rampaDoTempo(ms, 2300, 2700) ** 2)
      if (k <= 0) return
      // Riscos de sopro: tudo aponta pra longe do centro.
      const some = 1 - rampaDoTempo(ms, 1900, 2600)
      for (let i = 0; i < 30; i++) {
        const a = (i + sem[i] * 0.8) / 30 * TAU, de = R * em(sem[i + 28], 0.5, 0.62) * k, m = de + 9, w = em(sem[(i * 7) % 60], 0.015, 0.05)
        forma(ctx, i % 3 ? CARVAO[1] : CARVAO[2], [polar(p, a, de, 0.45), polar(p, a - w, m, 0.45), polar(p, a, m + R * em(sem[(i * 3) % 60], 0.08, 0.3) * k * some, 0.45), polar(p, a + w, m, 0.45)])
      }
      mancha(ctx, p, R * 0.5, k, sem, CARVAO[1]); mancha(ctx, p, R * 0.45, k, sem, '#5c0c1c'); mancha(ctx, { x: p.x, y: p.y + 2 }, R * 0.43, k, sem, CARVAO[0]); mancha(ctx, p, R * 0.2, k, sem.slice(20), CARVAO[1])
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), t = janela(ms, SD, 1900)
      if (t === null) return
      ctx.globalAlpha = (1 - t) ** 1.5; rachaduras(ctx, ramos(p, R * 0.52, 8, sem), saida(Math.min(1, t * 9)), 1.8, '#ff4a35'); ctx.globalAlpha = 1
      clarao(ctx, p, R * 0.5, R * 0.23, ALARME, 0.55 + t * 0.3, 0.7 * (1 - t))
    },
    duracaoDoChao: 2700, margemDoChao: { cima: 10, baixo: 14, lados: 10 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -500, -60), tinta: '#2a0510' }
      : { escuro: ms < SD ? 0.5 + 0.22 * rampaDoTempo(ms, 60, SD_CALA) : 0.62 * (1 - rampaDoTempo(ms, SD_RACHA, 1400)), tinta: ms < SD ? '#16020a' : '#2a0510', tremor: ms < SD_CALA ? 1.2 * ms / SD_CALA : ms < SD ? 0 : Math.max(5 * batida(ms, SD, 420), 3.4 * batida(ms, SD_RACHA, 420)), clarao: 0.55 * batida(ms, SD, 200), corDoClarao: '#ffe3d6' },
  },
})

// ---------------------------------------------------------------------------
// BOOMBURST (area): o som como parede. Quatro muralhas de ar onduladas, e a
// areia do chao se arruma em aneis e treme com elas.
// ---------------------------------------------------------------------------

const BB = 160
const PULSOS = [[BB, 1, 1], [BB + 150, 0.94, 0.86], [BB + 300, 0.84, 0.72], [BB + 450, 0.7, 0.58]] as const
const SOM: Rampa = rampa('#ffffff', '#fff1d6', '#9c86ff', '#4a2fc0')
const MURO: Tons = ['#231552', '#5a41c8', '#a08cff', '#fff1d6']
const AREIA = ['#6d5f86', '#b9a8b8', '#efe2cf'] as const
const PELE_BB: Pele = { contorno: MURO[0], base: MURO[1], meio: MURO[2], nucleo: MURO[3], estrela: '#ffffff', particula: 'impacto', acento: [...AREIA, '#3b2890'] }

/** Contorno de uma muralha: elipse no chao cuja beira ondula como corda. */
const crista = (p: Ponto, r: number, amp: number, lobos: number, fase: number, sobe = 0) =>
  Array.from({ length: 96 }, (_, i) => { const a = i / 96 * TAU, d = r * (1 + amp * Math.sin(a * lobos + fase)); return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.5 - sobe - sobe * 0.3 * Math.sin(a * lobos + fase) } })

/** As quatro muralhas vivas agora, de fora pra dentro. */
const muralhas = (ms: number, R: number) => PULSOS.map(([t0, kR, kH], i) => {
  const t = janela(ms, t0, 640)
  return t === null ? null : { t, r: 12 + (R * kR - 12) * (1 - (1 - t) ** 1.8), amp: 0.045 + 0.03 * (1 - t), lobos: 9 + i * 2, fase: i * 1.7 + ms * 0.018 * (i % 2 ? -1 : 1), h: 40 * kH * Math.min(1, t * 7) * (1 - t) ** 0.8 }
}).filter((m) => m !== null)

function faixa(ctx: Ctx, cor: string | CanvasGradient, a: readonly Ponto[], b: readonly Ponto[]): void {
  ctx.fillStyle = cor; ctx.beginPath()
  for (const l of [a, b]) { l.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath() }
  // Duas elipses deslocadas, par-impar: sobra a face de fora na frente e a de dentro atras.
  ctx.fill('evenodd')
}

function boomburst({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 26 * 3), p = pe(alvo)
  poeira(ctx, p, R * 0.96, (ms - BB) / 1200, sem, 8, ['#3b2890', AREIA[0], AREIA[1], AREIA[2]])
  for (const m of muralhas(ms, R)) {
    const em2 = (s: number) => crista(p, m.r, m.amp, m.lobos, m.fase, m.h * s), base = em2(0), topo = em2(1)
    if (m.h < 1.5) continue
    tracar(ctx, base, MURO[0], 2.4, true); tracar(ctx, topo, MURO[0], 5, true)
    faixa(ctx, MURO[1], base, topo); faixa(ctx, MURO[2], em2(0.52), topo)
    tracar(ctx, topo, MURO[3], 2.6 * (1 - m.t * 0.5), true)
  }
}

function boomburstLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 30 * POR_FAISCA), p = pe(alvo)
  for (const m of muralhas(ms, R)) {
    const topo = crista(p, m.r, m.amp, m.lobos, m.fase, m.h)
    tracar(ctx, topo, luzDe(SOM, 0.7, 0.3 * (1 - m.t)), 9, true); tracar(ctx, topo, luzDe(SOM, 0.1, 0.7 * (1 - m.t)), 1.4, true)
  }
  PULSOS.forEach(([t0, , k]) => { const t = janela(ms, t0, 190); if (t !== null) clarao(ctx, alvo, 62 * k, 54 * k, SOM, 0.2 + t * 0.6, 0.85 * k * (1 - t)) })
  faiscas(ctx, ms, p, BB, sem, -Math.PI / 2, 5, 0.42, SOM, 700, { chao: p.y + 50 })
}

const BOOMBURST = magnifico({
  desenhar: boomburst, luz: boomburstLuz, pele: PELE_BB, duracao: 1250, cauda: 350, impactos: [BB],
  margem: { cima: 40, baixo: 34, lados: 24 }, alcance: 100,
  palco: {
    // O folego: as ondas correm ao contrario, pra dentro de quem vai gritar.
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 22 * 3), semF = sortear(rng, 20), t = ms / duracao
      for (let i = 0; i < 5; i++) { const u = t * 2 - i * 0.24; if (u > 0 && u < 1) { const pts = crista(pe(alvo), 100 * (1 - u) + 6, 0.06, 9, ms * 0.02 + i); tracar(ctx, pts, luzDe(SOM, 0.75, 0.35 * u), 6 * u, true); tracar(ctx, pts, luzDe(SOM, 0.3, 0.9 * u), 1.4, true) } }
      convergeLuz(ctx, alvo, 84, t, sem, SOM, 0.2, 0.6)
      if (t > 0.6) fachos(ctx, alvo, 9, 46 * t, ms * 0.002, semF, SOM, (t - 0.6) * 1.4)
      clarao(ctx, alvo, 16 + 22 * t, 16 + 22 * t, SOM, 0.5 - 0.3 * t, t * 0.8)
    },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 12), p = pe(alvo), some = 1 - rampaDoTempo(ms, 1100, 1950), forca = 1 - rampaDoTempo(ms, 700, 1700)
      if (ms < BB || some <= 0) return
      ctx.lineCap = 'round'
      for (let i = 0; i < 5; i++) {
        const r = R * (0.24 + 0.17 * i), chega = rampaDoTempo(ms, BB + i * 42, BB + i * 42 + 90)
        if (chega <= 0) continue
        const treme = Math.sin(ms * 0.09 + i * 2) * 0.012 * forca, pts = crista(p, r * (1 + treme), 0.035 + 0.02 * forca, 7 + i * 2, sem[i] * TAU)
        // Areia solta: graos de tres tons em fila dupla, com a sombra por baixo. Ralea ate sumir.
        const grao = (d: number, vao: number, desl: number, y: number, cor: string, l: number) => { ctx.setLineDash([d * some, vao + d * (1 - some)]); ctx.lineDashOffset = desl + Math.round(ms * 0.02 * forca) * 2; tracar(ctx, pts.map((q) => ({ x: q.x, y: q.y + y })), cor, l * chega, true) }
        grao(9, 5, 0, 1.4, MURO[0], 2.6); grao(7, 6, 0, 0, AREIA[0], 2.8); grao(3, 9 + i, 4, -1, AREIA[1], 2.2); grao(2, 14 + sem[i + 6] * 6, 9, -2.4, AREIA[2], 1.8); ctx.setLineDash([])
      }
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R }) => {
      const t = janela(ms, BB, 1300)
      if (t !== null) clarao(ctx, pe(alvo), R * 0.8, R * 0.4, SOM, 0.65, 0.55 * (1 - t) * (0.75 + 0.25 * Math.sin(ms * 0.04)))
    },
    duracaoDoChao: 1950, margemDoChao: { cima: 18, baixo: 24, lados: 16 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -450, -60), tinta: '#120a35' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, 800, 1450)), tinta: '#120a35', tremor: Math.max(...PULSOS.map(([t0, , k]) => 4.8 * k * batida(ms, t0, 260))), clarao: 0.35 * batida(ms, BB, 150), corDoClarao: '#efe6ff' },
  },
})

export const ESTRONDO: Familia = {
  single: { last_resort: LAST_RESORT }, area: { self_destruct: SELF_DESTRUCT, boomburst: BOOMBURST },
}
