// DYNAMIC PUNCH, CROSS CHOP, JUMP KICK e MEGA KICK: a bomba, a tesoura, a mola e a sola.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, clarao, convergeLuz, detritos, em, entrada, estouro, faiscas, fita, janela, lente, limitar, luzDe, magnifico, mancha, mistura, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sombra, sortear, TAU, vala, velocidade, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA,
  type Familia, type Tons,
} from './kit'
import { forma, noEixo, pts } from './investida'
import { punho, PUNHO_T } from './punho'
import { cenaDe, estrela, peleDe } from './pecas'
type Ctx = CanvasRenderingContext2D

const TERRA: Tons = ['#2a1c18', '#5a4236', '#8c6c54', '#c8a884']

// ---------------------------------------------------------------------------
// DYNAMIC PUNCH: o soco e uma bomba com pavio. Estoura em estrela, e o alvo ve
// estrelas depois.
// ---------------------------------------------------------------------------

const DP = 200
const BUM = rampa('#ffffff', '#fff39a', '#ff8a1e', '#b01430')
const ESTR = ['#3c0c2c', '#d8203c', '#ff8a1e', '#ffdc3c', '#fffdf0'] as const
const FUMO: Tons = ['#2a2434', '#4c4458', '#7c7488', '#b4acbc']
const FOGO: Tons = [ESTR[0], ESTR[1], ESTR[2], ESTR[3]]
const punhoEm = (c: ContextoVfx) => mistura(polar(c.origem, c.angulo, 24), polar(c.alvo, c.angulo, 4), entrada(rampaDoTempo(c.ms, 60, DP)))
/** Pavio: sai de tras do punho e balanca. `resta` 0..1. Devolve a ponta acesa. */
const pavio = (p: Ponto, ang: number, resta: number, ms: number): Ponto[] => Array.from({ length: 9 }, (_, i) => { const u = i / 8 * resta; return polar(polar(p, ang + Math.PI, 32 + 30 * u), ang + Math.PI / 2, -16 * u + 6 * Math.sin(u * 5 + ms * 0.02) * u) })

function dynamicPunch(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 12), semB = sortear(rng, 20 * POR_BAFORADA), semV = sortear(rng, 12 * 3), semD = sortear(rng, 10 * POR_DETRITO)
  if (ms < DP) {
    const p = punhoEm(c), l = pavio(p, angulo, 0.45 * (1 - rampaDoTempo(ms, 0, DP)) + 0.02, ms)
    velocidade(ctx, polar(c.origem, angulo, -30), p, 0.2 + 0.6 * rampaDoTempo(ms, 60, DP), semV, 44, [ESTR[1], ESTR[4]])
    fita(ctx, l, 4, [[ESTR[0], 1.6], [ESTR[4], 0.8]], () => 1); noEixo(ctx, p, angulo, () => punho(ctx, ms, 0.2), 0.95)
    return
  }
  estouro(ctx, ms, alvo, DP + 40, semB, { R: 54, tam: 18, vida: 680, sobe: 26, tons: (f) => f < 0.24 ? FOGO : FUMO })
  // O estouro de quadrinho: tres estrelas, uma dentro da outra.
  const t = janela(ms, DP, 420)
  if (t !== null) { const k = recuo(limitar(t * 3.2)) * (1 - entrada(rampaDoTempo(t, 0.5, 1))); [[78, 0], [70, 1], [56, 2], [41, 3], [25, 4]].forEach(([R, i]) => { if (k > 0.05) forma(ctx, ESTR[i], estrela(alvo, R * k, 11, 0.56, 0.2 + t * 0.12, 0.94, sem)) }) }
  detritos(ctx, ms, alvo, DP, semD, { vel: 0.5, tam: 5, vida: 760, abre: TAU, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
  // Tonto: cinco estrelas giram em coroa sobre a cabeca.
  const z = janela(ms, 560, 1150)
  if (z !== null) {
    const k = sobeDesce(z, 0.12, 0.25), o = { x: alvo.x, y: alvo.y - 27 }
    const l = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU + ms * 0.0062; return { p: { x: o.x + Math.cos(a) * 29, y: o.y + Math.sin(a) * 9 }, f: Math.sin(a), g: ms * 0.004 + i } }).sort((a, b) => a.f - b.f)
    for (const s of l) { const r = (8.5 + 2 * s.f) * k; if (r > 1) { forma(ctx, ESTR[0], estrela(s.p, r + 1.8, 5, 0.5, s.g)); forma(ctx, ESTR[s.f < -0.3 ? 2 : 3], estrela(s.p, r, 5, 0.5, s.g)); forma(ctx, ESTR[4], estrela({ x: s.p.x - 0.7, y: s.p.y - 0.8 }, r * 0.45, 5, 0.5, s.g)) } }
  }
}
function dynamicPunchLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA)
  if (ms < DP) { const l = pavio(punhoEm(c), angulo, 0.45 * (1 - rampaDoTempo(ms, 0, DP)) + 0.02, ms), z = l[l.length - 1]; clarao(ctx, z, 24, 24, BUM, 0.1, 1); lente(ctx, z, 24, BUM, 0.9, ms * 0.02) }
  const f = janela(ms, DP, 460)
  if (f !== null) { clarao(ctx, alvo, 104, 96, BUM, 0.2 + 0.7 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 112 * (1 - f), BUM, (1 - f) ** 2) }
  const o = janela(ms, DP, 480)
  if (o !== null) onda(ctx, pe(alvo), 108, o, 15, BUM, 0.9)
  faiscas(ctx, ms, alvo, DP, semF, 0, TAU, 0.56, BUM, 700)
}
const DYNAMIC_PUNCH = magnifico({
  desenhar: dynamicPunch, luz: dynamicPunchLuz, pele: peleDe(ESTR, 'golpe', PUNHO_T, FUMO, TERRA), duracao: 1050, cauda: 680, impactos: [DP],
  margem: { cima: 98, baixo: 88, lados: 98 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao, p = polar(origem, angulo, 24 - 12 * t), k = recuo(limitar(t * 2)); if (k > 0.1) { fita(ctx, pavio(p, angulo, em(t, 1, 0.45) * k, ms), 4, [[ESTR[0], 1.6], [ESTR[4], 0.8]], () => 1); noEixo(ctx, p, angulo, () => punho(ctx, ms, 0.1), 0.85 * k) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 10), t = ms / duracao, l = pavio(polar(origem, angulo, 24 - 12 * t), angulo, em(t, 1, 0.45), ms), z = l[l.length - 1]; clarao(ctx, z, 20, 20, BUM, 0.15, 0.9); lente(ctx, z, 17 + 9 * sem[Math.floor(ms / 50) % 10], BUM, 0.9, ms * 0.02) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1700, 2200)), k = saida(rampaDoTempo(ms, DP, DP + 120)) * some
      if (k <= 0) return
      const e = (R: number) => estrela({ x: p.x, y: p.y + 2 }, R * k, 11, 0.6, 0.3, 0.45, sem.slice(0, 11))
      forma(ctx, FUMO[1], e(70)); forma(ctx, FUMO[0], e(62)); rachaduras(ctx, ramos(p, 78, 7, sem), k, 2.2 * some, FUMO[0]); poeira(ctx, p, 84, rampaDoTempo(ms, DP, DP + 560), sem.slice(0, 30), 9, TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, DP, 800); if (t !== null) clarao(ctx, pe(alvo), 76, 34, BUM, 0.5 + 0.3 * t, 0.7 * (1 - t)) },
    duracaoDoChao: 2210, margemDoChao: { cima: 42, baixo: 54, lados: 92 },
    cena: cenaDe({ tinta: '#180614', escuro: 0.5, bate: [DP], tremor: 5, clarao: 0.5, cor: '#fff0a8', solta: 520, fim: 1100 }),
  },
})

// ---------------------------------------------------------------------------
// CROSS CHOP: duas laminas de ar descem cruzadas, como tesoura, e o corte fica
// aberto no chao, aceso por dentro.
// ---------------------------------------------------------------------------

const XC = 150, XIS = [0.9, Math.PI - 0.9] as const
const JADE = rampa('#ffffff', '#d4ffe8', '#2ce0a0', '#0a5c58')
const LAM = ['#06302e', '#0c8070', '#2cd8a0', '#9cf8cc', '#f8fffa'] as const
/** Lamina curva que passa por `p` no rumo `a`; `de`..`ate` em -1..1 do caminho. */
const corteX = (p: Ponto, a: number, L: number, de: number, ate: number, curva: number) => Array.from({ length: 17 }, (_, i) => { const u = em(i / 16, de, ate); return polar(polar(p, a, u * L), a + Math.PI / 2, curva * (1 - u * u)) })

function crossChop(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semAg = sortear(rng, 16 * POR_AGULHA), semD = sortear(rng, 12 * POR_DETRITO), semP = sortear(rng, 12 * 3), t = rampaDoTempo(ms, 20, XC), some = rampaDoTempo(ms, XC + 90, XC + 420)
  XIS.forEach((a, i) => {
    const s = i ? -1 : 1, ate = -1.15 + 2.3 * entrada(t), de = Math.max(-1.15, ate - 1.25 - 1.05 * rampaDoTempo(ms, XC, XC + 60)) + 2.3 * some ** 2
    if (t > 0 && ate - de > 0.05) fita(ctx, corteX(alvo, a, 72, de, ate, 9 * s), 27 * (1 - some * 0.6), [[LAM[0], 1.22], [LAM[1], 1], [LAM[2], 0.76], [LAM[3], 0.46], [LAM[4], 0.2]], (u) => Math.sin(Math.PI * u ** 1.3) ** 0.8)
  })
  // Quatro cunhas de ar empurradas para fora do X.
  const e = janela(ms, XC, 330)
  if (e !== null) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, d = 14 + 58 * saida(e), w = [30, 22][i % 2] * (1 - e), p = polar(alvo, a, d); forma(ctx, LAM[0], [polar(p, a, 15 * (1 - e)), polar(p, a + 1.9, w), polar(p, a - 1.9, w)], 2); forma(ctx, LAM[3], [polar(p, a, 13 * (1 - e)), polar(p, a + 1.9, w), p, polar(p, a - 1.9, w)]) }
  agulhas(ctx, alvo, (ms - XC) / 200, semAg, 90, [LAM[2], LAM[4]])
  detritos(ctx, ms, pe(alvo), XC, semD, { vel: 0.44, tam: 5, vida: 760, abre: 2.8, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
  // Fiapos de ar que ainda descem pelos dois cortes.
  for (let i = 0; i < 12; i++) { const u = janela(ms, XC + 180 + semP[i * 3] * 420, 420), a = XIS[i % 2]; if (u !== null) { const q = polar(alvo, a, em(semP[i * 3 + 1], -58, 58)), z = polar(q, a, 24 * u); fita(ctx, [polar(z, a, -9), polar(z, a, -3), polar(z, a, 3), polar(z, a, 9)], 5 * Math.sin(Math.PI * u), [[LAM[1], 1.4], [LAM[4], 0.7]]) } }
}
function crossChopLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA), f = janela(ms, XC, 380)
  if (f !== null) { clarao(ctx, alvo, 80, 74, JADE, 0.25 + 0.6 * f, 0.7 * (1 - f) ** 1.6); for (const a of XIS) for (const s of [0, Math.PI]) rastro(ctx, alvo, polar(alvo, a + s, 104), 12 * (1 - f), JADE, 1 - f) }
  const o = janela(ms, XC, 440)
  if (o !== null) onda(ctx, pe(alvo), 94, o, 11, JADE, 0.8)
  XIS.forEach((a, i) => faiscas(ctx, ms, alvo, XC, semF.slice(i * 72, i * 72 + 72), a, 0.7, 0.62, JADE, 560))
}
const CROSS_CHOP = magnifico({
  desenhar: crossChop, luz: crossChopLuz, pele: peleDe(LAM, 'golpe', TERRA), duracao: 800, cauda: 500, impactos: [XC],
  margem: { cima: 96, baixo: 92, lados: 96 },
  palco: {
    // As duas laminas nascem cruzadas acima de quem usa e se afiam.
    antecipa: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao, k = saida(rampaDoTempo(t, 0.05, 0.6)), p = { x: origem.x, y: origem.y - 32 - 12 * t }; XIS.forEach((a, i) => fita(ctx, corteX(p, a, 32 * k, -1, 1, (i ? -1 : 1) * (9 - 3 * t)), 13 * k, [[LAM[0], 1.25], [LAM[1], 1], [LAM[2], 0.74], [LAM[4], 0.3]])) },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 18 * 3), t = ms / duracao, p = { x: origem.x, y: origem.y - 32 - 12 * t }; convergeLuz(ctx, p, 56, t, sem, JADE, 0.3); lente(ctx, p, 50 * t ** 2, JADE, t); clarao(ctx, p, 36, 36, JADE, 0.5, 0.6 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1700, 2200)), k = saida(rampaDoTempo(ms, XC - 20, XC + 70)), quente = ms < 1150
      if (k <= 0 || some <= 0) return
      XIS.forEach((a, i) => vala(ctx, polar(p, a, -80, 0.5), polar(p, a, 80, 0.5), k, 21 * some, sem.slice(i * 12), [quente ? LAM[2] : TERRA[0], TERRA[0], TERRA[2]]))
      poeira(ctx, p, 70, rampaDoTempo(ms, XC, XC + 520), sem.slice(0, 27), 8, TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, XC, 1200), p = pe(alvo); if (t !== null) for (const a of XIS) for (const s of [0, Math.PI]) rastro(ctx, p, polar(p, a + s, 78, 0.5), 7, JADE, 0.8 * (1 - t)) },
    duracaoDoChao: 2210, margemDoChao: { cima: 44, baixo: 56, lados: 74 },
    cena: cenaDe({ tinta: '#04140f', escuro: 0.5, bate: [XC], tremor: 4.4, clarao: 0.4, cor: '#d0ffe8', solta: 520, fim: 1000 }),
  },
})

// ---------------------------------------------------------------------------
// JUMP KICK: o chao vira mola. Comprime, solta, e o chute sai rasante e reto.
// ---------------------------------------------------------------------------

const JK = 170, JK_SAI = 60
const SOL = rampa('#ffffff', '#fff7a0', '#ffc81c', '#c0480c')
const SETA = ['#1c2068', '#3c50d8', '#ffc21c', '#ffe97a', '#fffef0'] as const
const ACO: Tons = ['#1c2068', '#3c50d8', '#8ca8ff', '#eef4ff']
/** Mola em pe: helice de `n` voltas, de `p` pra cima. As voltas de tras saem escuras, as da frente claras. */
function mola(ctx: Ctx, p: Ponto, alto: number, r: number): void {
  if (r < 2) return
  const n = 4, w = Math.min(4.2, 1.6 + alto / n * 0.4)
  const meia = (i: number, a0: number) => Array.from({ length: 11 }, (_, j) => { const u = j / 10, a = a0 + u * Math.PI; return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.34 - alto * (i + (a0 ? 0.5 : 0) + u * 0.5) / n } })
  for (let i = 0; i < n; i++) fita(ctx, meia(i, Math.PI), w, [[ACO[0], 1.7], [ACO[1], 1]], () => 1)
  for (let i = 0; i < n; i++) fita(ctx, meia(i, 0), w + 0.8, [[ACO[0], 1.7], [ACO[2], 1], [ACO[3], 0.45]], () => 1)
}
const setaEm = (c: ContextoVfx) => mistura(polar(c.origem, c.angulo, 6), polar(c.alvo, c.angulo, 66), entrada(rampaDoTempo(c.ms, JK_SAI, JK + 60)) ** 0.8)

function jumpKick(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semV = sortear(rng, 14 * 3), semAg = sortear(rng, 14 * POR_AGULHA), semD = sortear(rng, 10 * POR_DETRITO)
  // A mola solta, estica demais e balanca ate parar.
  const m = 1 - rampaDoTempo(ms, 520, 700)
  if (m > 0) { const b = ms - JK_SAI; mola(ctx, pe(origem), Math.max(9, 38 + (b < 0 ? -29 : 26 * Math.exp(-b * 0.006) * Math.cos(b * 0.03))) * m, 16 * m) }
  const some = rampaDoTempo(ms, JK + 40, JK + 260)
  if (ms > JK_SAI && some < 1) {
    const q = setaEm(c), d = Math.hypot(q.x - origem.x, q.y - origem.y)
    velocidade(ctx, origem, q, rampaDoTempo(ms, JK_SAI, JK + 140), semV, 46, [SETA[1], SETA[4]])
    // Uma flecha: ponta, haste que afina e duas penas.
    noEixo(ctx, q, angulo, () => {
      const L = d * (1 - some), w = 1 - some
      for (const [i, k] of [[0, 1.25], [1, 1], [2, 0.76], [3, 0.5], [4, 0.26]] as const) forma(ctx, SETA[i], pts(4 * k, 0, -26, -21 * k * w, -20, -8 * k * w, -L, -2.4 * k * w, -L, 2.4 * k * w, -20, 8 * k * w, -26, 21 * k * w), i ? 0 : 2)
    })
  }
  agulhas(ctx, alvo, (ms - JK) / 200, semAg, 84, [SETA[2], SETA[4]], angulo, 3.4)
  detritos(ctx, ms, pe(alvo), JK, semD, { vel: 0.46, tam: 5, vida: 700, dir: angulo, abre: 1.8, chao: pe(alvo).y + 12 + 40 * Math.max(0, Math.sin(angulo)), tons: [TERRA[0], TERRA[1], TERRA[3]] })
}
function jumpKickLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 30 * POR_FAISCA)
  if (ms > JK_SAI) {
    if (ms < JK + 160) { const q = setaEm(c); rastro(ctx, q, origem, 24, SOL, 0.6 * (1 - rampaDoTempo(ms, JK, JK + 160))); clarao(ctx, q, 40, 40, SOL, 0.3, 0.7 * (1 - rampaDoTempo(ms, JK, JK + 160))) }
    // Aros de ar furados pela flecha, em pe na linha do golpe.
    for (let i = 0; i < 4; i++) {
      const t = janela(ms, JK_SAI + 25 + i * 34, 420)
      if (t === null) continue
      const p = mistura(origem, polar(alvo, angulo, 40), (i + 0.6) / 3.6), R = (12 + 9 * i) * (0.5 + 0.8 * saida(t))
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(angulo); ctx.strokeStyle = luzDe(SOL, 0.1 + 0.6 * t, (1 - t) ** 1.4); ctx.lineWidth = 3 * (1 - t) + 0.8; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.32, R, 0, 0, TAU); ctx.stroke(); ctx.restore()
    }
  }
  const f = janela(ms, JK, 340)
  if (f !== null) { clarao(ctx, alvo, 78, 72, SOL, 0.25 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 104 * (1 - f), SOL, (1 - f) ** 2, angulo) }
  faiscas(ctx, ms, alvo, JK, semF, angulo, 1.6, 0.64, SOL, 600)
}
const JUMP_KICK = magnifico({
  desenhar: jumpKick, luz: jumpKickLuz, pele: peleDe(SETA, 'golpe', ACO, TERRA), duracao: 780, cauda: 420, impactos: [JK],
  margem: { cima: 86, baixo: 86, lados: 90 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao, k = recuo(limitar(t * 3)); mola(ctx, pe(origem), em(saida(rampaDoTempo(t, 0.3, 1)), 44, 9) * k, em(t, 14, 18) * k) },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, pe(origem), 32 + 18 * t, 15 + 8 * t, SOL, 0.4, 0.75 * t) },
    chao: (c) => {
      const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1500, 2000))
      if (some <= 0) return
      const k = rampaDoTempo(ms, JK_SAI, JK + 90)
      // Risco reto e limpo: o chute nunca saiu do chao.
      if (k > 0) vala(ctx, polar(pe(origem), angulo, 10), polar(p, angulo, 62), k, 11 * some, sem, [TERRA[0], TERRA[1], TERRA[2]])
      rachaduras(ctx, ramos(p, 52, 6, sem), saida(rampaDoTempo(ms, JK, JK + 120)) * some, 2.4, TERRA[0]); poeira(ctx, pe(origem), 44, rampaDoTempo(ms, JK_SAI, JK_SAI + 420), sem.slice(0, 21), 7, TERRA); poeira(ctx, p, 56, rampaDoTempo(ms, JK, JK + 480), sem.slice(20, 41), 7, TERRA)
    },
    duracaoDoChao: 2010, margemDoChao: { cima: 60, baixo: 62, lados: 74 },
    cena: cenaDe({ tinta: '#070a24', escuro: 0.45, bate: [JK], tremor: 4, clarao: 0.35, cor: '#fff4b0', solta: 460, fim: 900 }),
  },
})

// ---------------------------------------------------------------------------
// MEGA KICK: uma sola de luz do tamanho do alvo carimba a pancada, e a pegada
// fica gravada.
// ---------------------------------------------------------------------------

const MK = 220
const CORAL = rampa('#ffffff', '#ffe2c0', '#ff7a5c', '#8a1c5c')
const SOLA = ['#3a0c38', '#a82060', '#ff6c58', '#ffc49a', '#fff8ec'] as const
/** Contorno da sola: calcanhar em x<0, ponta em x>0. */
const contornoDaSola = (e = 0): Ponto[] => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, x = Math.cos(a), w = 15.5 + 6 * x - 6.5 * Math.exp(-(((x + 0.22) / 0.3) ** 2)); return { x: x * (38 + e), y: Math.sin(a) * (w + e) } })
/** As travas da sola: ripas que acompanham a largura. */
function sola(ctx: Ctx, cores: readonly string[]): void {
  forma(ctx, cores[0], contornoDaSola(3)); forma(ctx, cores[1], contornoDaSola()); forma(ctx, cores[2], contornoDaSola(-3))
  for (const x of [-31, -24, 1, 8, 15, 22, 29]) { const w = (x < -10 ? 7.5 : 11.5 - Math.max(0, x - 18) * 0.35); forma(ctx, cores[3], pts(x - 2, -w, x + 1.8, -w + 1, x + 3.6, 0, x + 1.8, w - 1, x - 2, w, x, 0)) }
}
function megaKick(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semAg = sortear(rng, 18 * POR_AGULHA), semD = sortear(rng, 16 * POR_DETRITO), semV = sortear(rng, 12 * 3), u = entrada(rampaDoTempo(ms, 40, MK)), some = rampaDoTempo(ms, MK + 110, MK + 330)
  const alto = { x: alvo.x, y: alvo.y - 74 }
  if (ms > 40 && some < 1) {
    const q = mistura(alto, { x: alvo.x, y: alvo.y + 2 }, u), bate = Math.sin(Math.PI * rampaDoTempo(ms, MK, MK + 110))
    if (ms < MK) velocidade(ctx, { x: alvo.x, y: alvo.y - 150 }, q, 0.3 + 0.5 * u, semV, 56, [SOLA[1], SOLA[4]])
    ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, em(u, 0.55, 0.82)); ctx.rotate(angulo); const k = em(u, 1.5, 1.08) * (1 + 0.1 * bate) * (1 - some * 0.25); ctx.scale(k * (1 - some), k * (1 - some)); sola(ctx, [SOLA[0], SOLA[2], SOLA[3], SOLA[4]]); ctx.restore()
  }
  agulhas(ctx, alvo, (ms - MK) / 230, semAg, 98, [SOLA[2], SOLA[4]]); detritos(ctx, ms, pe(alvo), MK, semD, { vel: 0.48, tam: 6, vida: 820, abre: 3.2, chao: pe(alvo).y + 16, tons: [TERRA[0], TERRA[1], TERRA[3]] })
}
function megaKickLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA)
  if (ms < MK) { const q = mistura({ x: alvo.x, y: alvo.y - 74 }, alvo, entrada(rampaDoTempo(ms, 40, MK))); clarao(ctx, q, 60, 44, CORAL, 0.5, 0.6); rastro(ctx, q, { x: alvo.x, y: alvo.y - 120 }, 46, CORAL, 0.35) }
  const f = janela(ms, MK, 420)
  if (f !== null) { clarao(ctx, alvo, 94, 84, CORAL, 0.25 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 108 * (1 - f), CORAL, (1 - f) ** 2) }
  for (const [t0, R] of [[MK, 112], [MK + 90, 84]] as const) { const o = janela(ms, t0, 500); if (o !== null) onda(ctx, pe(alvo), R, o, 14, CORAL, 0.9) }
  faiscas(ctx, ms, alvo, MK, semF, -Math.PI / 2, 4.6, 0.52, CORAL, 680)
}
const MEGA_KICK = magnifico({
  desenhar: megaKick, luz: megaKickLuz, pele: peleDe(SOLA, 'golpe', TERRA), duracao: 900, cauda: 450, impactos: [MK],
  margem: { cima: 146, baixo: 84, lados: 102 },
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, angulo }) => { const t = ms / duracao, k = recuo(limitar(t * 1.5 - 0.3)); if (k > 0.05) { ctx.save(); ctx.translate(alvo.x, alvo.y - 66 - 8 * t); ctx.scale(1, 0.55); ctx.rotate(angulo); ctx.scale(1.35 * k, 1.35 * k); sola(ctx, [SOLA[0], SOLA[2], SOLA[3], SOLA[4]]); ctx.restore() } },
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao, p = { x: alvo.x, y: alvo.y - 68 }; convergeLuz(ctx, p, 62, t, sem, CORAL, 0.6); clarao(ctx, p, 58, 34, CORAL, 0.5, 0.6 * t) },
    chao: ({ ctx, ms, alvo, angulo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1900, 2450)), k = saida(rampaDoTempo(ms, MK, MK + 80)) * some
      if (ms < MK) { sombra(ctx, p, 40 * entrada(rampaDoTempo(ms, 0, MK)), TERRA[0]); return }
      if (k <= 0) return
      rachaduras(ctx, ramos(p, 80, 8, sem), k, 2.8 * some, TERRA[0]); mancha(ctx, p, 47, k, sem, TERRA[2], 0.56)
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.18 * k, 0.72 * k); ctx.rotate(angulo); sola(ctx, [TERRA[3], TERRA[0], TERRA[1], TERRA[0]]); ctx.restore()
      poeira(ctx, p, 84, rampaDoTempo(ms, MK, MK + 620), sem.slice(0, 36), 10, TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, MK, 900); if (t !== null) clarao(ctx, pe(alvo), 70, 40, CORAL, 0.5, 0.6 * (1 - t)) },
    duracaoDoChao: 2460, margemDoChao: { cima: 56, baixo: 66, lados: 92 },
    cena: cenaDe({ tinta: '#180618', escuro: 0.5, bate: [MK], tremor: 5, clarao: 0.45, cor: '#ffe0d0', solta: 560, fim: 1150 }),
  },
})

export const DOJO: Familia = { single: { dynamic_punch: DYNAMIC_PUNCH, cross_chop: CROSS_CHOP, jump_kick: JUMP_KICK, mega_kick: MEGA_KICK }, area: {} }
