// FOCUS PUNCH, HIGH JUMP KICK e MEGAHORN: o soco, o joelho e o chifre.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import { entrada, limitar } from '../primitivas'
import {
  agulhas, arco, batida, clarao, convergeLuz, detritos, em, faiscas, fita, janela, lente, luzDe, magnifico, mancha, mistura, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, saida, sortear, TAU, vala, velocidade, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Tons, type Familia,
} from './kit'
import { forma, noEixo, recuado, tracar } from './investida'

type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// FOCUS PUNCH: o mundo para, um ponto de luz, e o soco. Quem explode nao e o
// lado que levou: e o outro, atras do alvo, em leque.
// ---------------------------------------------------------------------------

const FP = 240, FP_SAI = 130, FP_SOLTA = FP + 190
const BRASA = rampa('#ffffff', '#fff0c4', '#ffab3d', '#c01838')
export const PUNHO_T = ['#4a0a1e', '#c0243a', '#ff8f36', '#ffd27a', '#fff9e6'] as const
const PISO: Tons = ['#2a1620', '#4f3236', '#7d5a50', '#b48a72']
const PELE_FP: Pele = { contorno: PUNHO_T[0], base: PUNHO_T[2], meio: PUNHO_T[3], nucleo: PUNHO_T[4], estrela: PUNHO_T[4], particula: 'golpe', acento: [PUNHO_T[1], ...PISO] }

const bloco = (ctx: Ctx, cor: string, x: number, y: number, w: number, h: number, r: number) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill() }
/** Punho fechado visto de lado, nos dos dedos em x=0. */
export function punho(ctx: Ctx, ms: number, forca: number): void {
  // Manga de energia, em linguas, atras do pulso.
  for (const [cor, k] of [[0, 1.16], [1, 1], [2, 0.7], [3, 0.4]] as const) {
    const p: Ponto[] = [{ x: -26, y: -13 * k }]
    for (let i = 0; i <= 6; i++) p.push({ x: i % 2 ? -34 : -44 - forca * (26 + 12 * Math.sin(ms * 0.05 + i)) * k * (1 - Math.abs(i - 3) * 0.14), y: (i / 6 * 2 - 1) * 14 * k })
    p.push({ x: -26, y: 13 * k }); forma(ctx, PUNHO_T[cor], p)
  }
  bloco(ctx, PUNHO_T[0], -33, -18, 30, 37, 8); bloco(ctx, PUNHO_T[2], -31, -16, 28, 33, 7); bloco(ctx, PUNHO_T[3], -30, -15, 25, 13, 6)
  for (let i = 0; i < 4; i++) {
    const y = -19 + i * 9.4, x = [-14, -12, -13, -16][i]
    bloco(ctx, PUNHO_T[0], x - 2, y - 1.6, 20, 12.6, 5); bloco(ctx, i === 3 ? PUNHO_T[1] : PUNHO_T[2], x, y, 16.4, 9.4, 4.2); bloco(ctx, PUNHO_T[3], x + 1, y, 14.5, 5.4, 2.7); bloco(ctx, PUNHO_T[4], x + 8, y + 0.8, 6, 2.6, 1.3)
  }
  // Polegar dobrado por cima dos dedos de baixo.
  ctx.save(); ctx.translate(-22, 5); ctx.rotate(-0.22); bloco(ctx, PUNHO_T[0], -2, -2, 25, 13, 6); bloco(ctx, PUNHO_T[2], 0, 0, 21, 9, 4.5); bloco(ctx, PUNHO_T[3], 1, 0, 18, 4.6, 2.3); ctx.restore()
}
const LEQUE = 9
/** Lasca i do leque, saindo de tras do alvo: angulo, inicio e fim ao longo dele. */
function lasca(ms: number, i: number, sem: readonly number[]) {
  const m = (i - (LEQUE - 1) / 2) / ((LEQUE - 1) / 2), t = ms - FP - Math.abs(m) * 26
  const L = em(sem[i], 78, 106) * (1 - 0.34 * m * m), vai = saida(limitar(t / 95)), some = limitar((t - 170) / 330)
  return { a: m * 0.82, de: 10 + (L - 10) * some ** 1.3, ate: 10 + (L - 10) * vai, w: em(sem[i + 9], 7, 11) * (1 - some * 0.7), viva: t > 0 && some < 1 }
}

function focusPunch(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 18), semV = sortear(rng, 12 * 3), semD = sortear(rng, 16 * POR_DETRITO)
  for (let i = 0; i < LEQUE; i++) {
    const l = lasca(ms, i, sem)
    if (!l.viva || l.ate - l.de < 4) continue
    const a = angulo + l.a, b = polar(alvo, a, l.de), z = polar(alvo, a, l.ate), m = mistura(b, z, 0.34), e = polar(m, a - Math.PI / 2, l.w), d = polar(m, a + Math.PI / 2, l.w)
    forma(ctx, PUNHO_T[0], [b, e, z, d], 3)
    const claro = Math.sin(a - Math.PI / 2) < 0
    forma(ctx, PUNHO_T[claro ? 3 : 1], [b, e, z]); forma(ctx, PUNHO_T[claro ? 1 : 3], [b, d, z]); forma(ctx, PUNHO_T[2], [b, polar(m, a - Math.PI / 2, l.w * 0.45), z, polar(m, a + Math.PI / 2, l.w * 0.45)])
    forma(ctx, PUNHO_T[4], [b, polar(m, a - Math.PI / 2, l.w * 0.16), mistura(m, z, 0.6), polar(m, a + Math.PI / 2, l.w * 0.16)])
  }
  detritos(ctx, ms, polar(pe(alvo), angulo, 14), FP, semD, { vel: 0.44, tam: 3.8, vida: 950, dir: angulo, abre: 1.9, chao: pe(alvo).y + 12 + 62 * Math.max(0, Math.sin(angulo)), tons: [PISO[0], PISO[1], PISO[3]] })
  if (ms < FP_SAI || ms > FP_SOLTA + 140) return
  const u = entrada(rampaDoTempo(ms, FP_SAI, FP - 14)), some = rampaDoTempo(ms, FP_SOLTA, FP_SOLTA + 140)
  const q = polar(mistura(polar(origem, angulo, 24), polar(alvo, angulo, 5), u), angulo, -22 * some)
  if (ms < FP) velocidade(ctx, polar(origem, angulo, -30), q, 0.25 + 0.6 * u, semV, 46, [PUNHO_T[1], PUNHO_T[4]])
  const bate = Math.sin(Math.PI * rampaDoTempo(ms, FP, FP + 90))
  noEixo(ctx, q, angulo, () => { ctx.translate(ms > FP ? 1.4 * Math.sin(ms * 0.4) * (1 - some) : 0, 0); ctx.scale(1 - 0.18 * bate, 1 + 0.14 * bate); punho(ctx, ms, (0.3 + u) * (1 - rampaDoTempo(ms, FP, FP_SOLTA) * 0.8)) }, (0.62 + 0.38 * u) * (1 - some ** 2))
}

function focusPunchLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 18), semF = sortear(rng, 34 * POR_FAISCA), m = polar(origem, angulo, 16)
  const cala = janela(ms, 0, FP_SAI + 30)
  if (cala !== null) { lente(ctx, m, 22 + 46 * cala, BRASA, 0.7 + 0.3 * cala); clarao(ctx, m, 14 - 6 * cala, 14 - 6 * cala, BRASA, 0, 1) }
  if (ms > FP_SAI && ms < FP) rastro(ctx, mistura(m, alvo, entrada(rampaDoTempo(ms, FP_SAI, FP))), m, 16, BRASA, 0.4)
  const f = janela(ms, FP, 240)
  if (f !== null) clarao(ctx, polar(alvo, angulo, 20), 74, 74, BRASA, 0.2 + f * 0.7, 0.75 * (1 - f) ** 1.2)
  for (let i = 0; i < LEQUE; i++) { const l = lasca(ms, i, sem); if (l.viva && l.ate > l.de + 2) rastro(ctx, polar(alvo, angulo + l.a, l.de), polar(alvo, angulo + l.a, l.ate + 8), 9, BRASA, 0.45 * (1 - rampaDoTempo(ms, FP, FP_SOLTA + 280))) }
  // Duas frentes de pressao em arco, so do lado de tras.
  for (const [t0, R] of [[FP + 20, 108], [FP + 120, 88]] as const) {
    const t = janela(ms, t0, 420)
    if (t !== null) { const l = arco(alvo, 14 + (R - 14) * saida(t), 14 + (R - 14) * saida(t), angulo - 0.95, angulo + 0.95); tracar(ctx, l, luzDe(BRASA, 0.6, 0.35 * (1 - t)), 10 * (1 - t)); tracar(ctx, l, luzDe(BRASA, 0.1, 0.9 * (1 - t)), 1.6) }
  }
  faiscas(ctx, ms, polar(alvo, angulo, 10), FP, semF, angulo, 1.9, 0.62, BRASA, 760)
}

const FOCUS_PUNCH = magnifico({
  desenhar: focusPunch, luz: focusPunchLuz, pele: PELE_FP, duracao: 950, cauda: 600, impactos: [FP],
  margem: { cima: 114, baixo: 114, lados: 114 },
  palco: {
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 12 * 3), t = ms / duracao, m = polar(origem, angulo, 16)
      // Poucos fios, lentos, e um aro que se fecha: concentracao, nao carga.
      convergeLuz(ctx, m, 64, t * 0.95, sem, BRASA, 0.5)
      for (const o of [0, 0.42]) { const u = limitar((t - o) / 0.56); if (u > 0 && u < 1) { ctx.strokeStyle = luzDe(BRASA, 0.7 - 0.6 * u, Math.sin(Math.PI * u) * 0.9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(m.x, m.y, 52 * (1 - u) ** 1.4 + 3, 0, TAU); ctx.stroke() } }
      clarao(ctx, m, 8 + 14 * t, 8 + 14 * t, BRASA, 0.3, 0.4 + 0.6 * t); lente(ctx, m, 10 + 22 * t * t, BRASA, t)
    },
    chao: ({ ctx, ms, alvo, angulo, rng }) => {
      const sem = sortear(rng, 60), p = polar(pe(alvo), angulo, 4), k = saida(rampaDoTempo(ms, FP, FP + 150)), some = 1 - rampaDoTempo(ms, 1950, 2400)
      if (k <= 0 || some <= 0) return
      const S = (i: number, o: number, w: number, cor: string) => { const a = angulo + (i - 3) / 3 * 0.8, L = em(sem[i], 66, 98) * k, m = polar(p, a, L * 0.4), n = a + Math.PI / 2; forma(ctx, cor, [p, polar(m, n, w * some), polar(p, a, L), polar(m, n, -w * some)].map((q) => ({ x: q.x, y: p.y + (q.y - p.y) * 0.75 + o }))) }
      for (const [w, o, cor] of [[9, 1.5, PISO[2]], [7.4, 0, PISO[1]], [4, 0.5, PISO[0]]] as const) for (let i = 0; i < 7; i++) S(i, o, w, cor)
      mancha(ctx, p, 25, k * some, sem, PISO[1]); mancha(ctx, p, 17, k * some, sem, PISO[0])
    },
    chaoLuz: ({ ctx, ms, alvo, angulo }) => {
      const t = janela(ms, FP, 1300)
      if (t !== null) clarao(ctx, polar(pe(alvo), angulo, 26), 60, 44, BRASA, 0.55, 0.7 * (1 - t))
    },
    duracaoDoChao: 2400, margemDoChao: { cima: 84, baixo: 88, lados: 106 },
    cena: (ms) => ms < 0 ? { escuro: 0.7 * rampaDoTempo(ms, -650, -120), tinta: '#0c0510' }
      : { escuro: ms < FP ? 0.72 : 0.6 * (1 - rampaDoTempo(ms, FP + 220, 1150)), tinta: '#0c0510', tremor: 5 * batida(ms, FP, 480), clarao: 0.5 * batida(ms, FP, 150), corDoClarao: '#fff0d2' },
  },
})

// ---------------------------------------------------------------------------
// HIGH JUMP KICK: some no alto e desce em meia-lua. O arco inteiro do golpe
// fica desenhado no ar.
// ---------------------------------------------------------------------------

const HJ = 230, HJ_ALTO = 105, HJ_CAI = 135
const LARANJA = rampa('#ffffff', '#ffe9a8', '#ff7a1c', '#b3260c'), CEU = rampa('#ffffff', '#d2f3ff', '#4fb4ff', '#1c4fb8')
const PO: Tons = ['#54405a', '#9c8694', '#d6c4bf', '#fff8dc']
const queda = (ms: number) => 0.5 + 0.5 * rampaDoTempo(ms, HJ_CAI, HJ - 14) ** 1.6
const LUA = ['#1a2360', '#3a8df0', '#ff6a1a', '#ffb84a', '#fff8dc'] as const
const PELE_HJ: Pele = { contorno: LUA[0], base: LUA[2], meio: LUA[3], nucleo: LUA[4], estrela: '#bfeaff', particula: 'golpe', acento: [LUA[1], ...PISO, ...PO] }

/** Pra que lado o golpe vai na horizontal: a descida e sempre em diagonal. */
const lado = (c: ContextoVfx) => (Math.cos(c.angulo) < -0.01 ? -1 : 1)
/** O salto: sobe de quem usa, dobra no alto e cai no alvo. */
function salto(c: ContextoVfx, u: number): Ponto {
  const s = lado(c), alto = { x: (c.origem.x + c.alvo.x) / 2 - s * 78, y: Math.min(c.origem.y, c.alvo.y) - 96 }
  return mistura(mistura(c.origem, alto, u), mistura(alto, c.alvo, u), u)
}
/** A meia-lua: gira em volta de um ponto ao lado do alvo, barriga pra frente. */
const luaCheia = (c: ContextoVfx, ms: number) => {
  const s = lado(c), vira = saida(rampaDoTempo(ms, HJ - 50, HJ + 130)), some = rampaDoTempo(ms, HJ + 200, HJ + 560), base = polar(c.alvo, Math.PI / 2, -12)
  const a0 = -2.35 + 1.1 * some ** 1.4, a1 = -2.35 + 3.75 * vira
  return { some, pontos: Array.from({ length: 25 }, (_, i) => { const a = a0 + (a1 - a0) * i / 24; return { x: base.x + s * (Math.cos(a) * 54 - 16), y: base.y + Math.sin(a) * 60 + 4 } }), arco: a1 - a0 }
}

function highJumpKick(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c, sem = sortear(rng, 22 * 3), semS = sortear(rng, 9 * 3), semAg = sortear(rng, 14 * POR_AGULHA), semD = sortear(rng, 14 * POR_DETRITO), p = pe(alvo), s = lado(c)
  poeira(ctx, pe(origem), 42, ms / 480, semS, 6, PO)
  poeira(ctx, p, 78, (ms - HJ) / 900, sem, 8, PO)
  if (ms < HJ_CAI + 40) { const u = saida(rampaDoTempo(ms, 0, HJ_ALTO)) * 0.5, de = u * rampaDoTempo(ms, 30, HJ_CAI + 40); if (u - de > 0.02) fita(ctx, Array.from({ length: 13 }, (_, i) => salto(c, de + (u - de) * i / 12)), 11, [[LUA[0], 1.35], [LUA[1], 1], ['#bfeaff', 0.5]], (v) => v ** 0.6 * Math.min(1, (1 - v) * 7)) }
  if (ms >= HJ_CAI && ms < HJ + 70) {
    const u = queda(ms), de = Math.max(0.5, u - 0.26) + rampaDoTempo(ms, HJ, HJ + 70) * 0.3
    if (u - de > 0.02) fita(ctx, Array.from({ length: 17 }, (_, i) => salto(c, de + (u - de) * i / 16)), 34, [[LUA[0], 1.18], [LUA[1], 1], [LUA[2], 0.78], [LUA[3], 0.5], [LUA[4], 0.24]], (v) => v ** 1.1 * Math.min(1, Math.sqrt((1 - v) * 7)))
  }
  const l = luaCheia(c, ms)
  if (ms > HJ - 50 && l.some < 1 && l.arco > 0.1) {
    const g = 37 * (1 - l.some) ** 0.8
    const perfil = (v: number) => Math.sin(Math.PI * v ** 1.25)
    // O fio azul corre por fora; o corpo laranja fica recuado pra dentro da curva.
    fita(ctx, l.pontos, g + 3, [[LUA[0], 1.06], [LUA[1], 0.94]], perfil)
    const dentro = l.pontos.map((q) => mistura(q, { x: alvo.x - s * 16, y: alvo.y - 8 }, 0.055))
    fita(ctx, dentro, g, [[LUA[2], 0.8], [LUA[3], 0.56], [LUA[4], 0.26]], perfil)
  }
  agulhas(ctx, alvo, (ms - HJ) / 230, semAg, 82, [LUA[2], LUA[4]])
  detritos(ctx, ms, p, HJ, semD, { vel: 0.42, tam: 4, vida: 1100, abre: 2.4, chao: p.y + 6, tons: [PISO[0], PISO[1], PISO[3]] })
}

function highJumpKickLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 34 * POR_FAISCA), p = pe(alvo), alto = salto(c, 0.5)
  const some = janela(ms, HJ_ALTO - 30, 90)
  if (some !== null) lente(ctx, alto, 50 * Math.sin(Math.PI * some), CEU, 1)
  if (ms >= HJ_CAI && ms < HJ) { const u = queda(ms), q = salto(c, u); rastro(ctx, q, alto, 14, LARANJA, 0.5); clarao(ctx, q, 46, 46, LARANJA, 0.5, 0.55) }
  const f = janela(ms, HJ, 220)
  if (f !== null) clarao(ctx, alvo, 82, 78, LARANJA, 0.25 + f * 0.7, 0.7 * (1 - f) ** 1.2)
  const o = janela(ms, HJ, 480)
  if (o !== null) onda(ctx, p, 92, o, 14, LARANJA, 0.9)
  const l = luaCheia(c, ms)
  if (ms > HJ - 50 && l.some < 1) { fita(ctx, l.pontos, 30 * (1 - l.some), [[luzDe(CEU, 0.6, 0.3 * (1 - l.some)), 1]]); fita(ctx, l.pontos, 4, [[luzDe(LARANJA, 0, 0.6 * (1 - l.some)), 1]]) }
  faiscas(ctx, ms, p, HJ, semF, -Math.PI / 2, 3, 0.5, LARANJA, 800, { chao: p.y + 22 })
}

const HIGH_JUMP_KICK = magnifico({
  desenhar: highJumpKick, luz: highJumpKickLuz, pele: PELE_HJ, duracao: 900, cauda: 700, impactos: [HJ],
  margem: { cima: 98, baixo: 58, lados: 92 },
  palco: {
    antecipa: (c) => {
      // A mola: aneis de ar que se apertam nos pes.
      const { ctx, ms, duracao } = c, t = ms / duracao, p = pe(recuado(c))
      for (let i = 0; i < 3; i++) { const k = 1 - 0.45 * saida(t), y = p.y + 2 - i * (11 - 6 * t), l = arco({ x: p.x, y }, (31 - i * 5) * k, (12 - i * 2) * k, 0.15 + ms * 0.012 + i, 4.7 + ms * 0.012 + i); fita(ctx, l, 3 + 5 * t, [[LUA[0], 1.5], [LUA[1], 1], ['#bfeaff', 0.45]]) }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 22 * 3), t = ms / duracao, p = pe(origem)
      convergeLuz(ctx, p, 66, t, sem, CEU, 1.4, 0.5); clarao(ctx, p, 28 + 18 * t, 14 + 8 * t, CEU, 0.5, 0.7 * t)
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 60), p = pe(c.alvo), k = saida(rampaDoTempo(ms, HJ, HJ + 160)), some = 1 - rampaDoTempo(ms, 1950, 2400), s = lado(c)
      rachaduras(ctx, ramos(pe(c.origem), 30, 5, sem), saida(rampaDoTempo(ms, 0, 90)) * (1 - rampaDoTempo(ms, 900, 1400)), 2.2, PISO[0])
      if (k <= 0 || some <= 0) return
      rachaduras(ctx, ramos(p, 74, 6, sem), k * some, 2.6, PISO[0])
      // Cavado em meia-lua: o pe raspou o chao na direcao do golpe.
      const cava = (R: number, w: number, o: number, cor: string) => fita(ctx, arco({ x: p.x - s * 6, y: p.y - 5 + o }, R * k, R * 0.5 * k, s > 0 ? -0.9 : Math.PI + 0.9, s > 0 ? 2.5 : Math.PI - 2.5), w * some, [[cor, 1]])
      cava(43, 23, 1.5, PISO[3]); cava(42, 20, 0, PISO[1]); cava(41, 11, 1, PISO[0])
    },
    chaoLuz: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), t = janela(ms, HJ, 1200), p = pe(alvo)
      if (t === null) return
      ctx.globalAlpha = (1 - t) ** 1.4; rachaduras(ctx, ramos(p, 74, 6, sem), saida(Math.min(1, t * 7)), 1.3, '#ff7a1c'); ctx.globalAlpha = 1
      clarao(ctx, p, 56, 26, LARANJA, 0.5, 0.7 * (1 - t))
    },
    duracaoDoChao: 2400, margemDoChao: { cima: 24, baixo: 58, lados: 82 },
    cena: (ms) => ms < 0 ? { escuro: 0.45 * rampaDoTempo(ms, -450, -60), tinta: '#0a1440' }
      : { escuro: 0.45 * (1 - rampaDoTempo(ms, HJ + 250, 1100)), tinta: '#0a1440', tremor: ms < 60 ? 1.5 : 4.8 * batida(ms, HJ, 480), clarao: 0.45 * batida(ms, HJ, 150), corDoClarao: '#ffeccb' },
  },
})

// ---------------------------------------------------------------------------
// MEGAHORN: um chifre colossal que gira como broca, atravessa e ergue.
// ---------------------------------------------------------------------------

const MH = 480, MH_ARMA = 330, MH_SOLTA = 860
const JADE = rampa('#ffffff', '#f2ffb8', '#7fe04a', '#0c7a58')
const CHIFRE = ['#062e2a', '#0f7a5a', '#35c46a', '#b8f05a', '#fbffe0'] as const
const RESINA = ['#7a4408', '#f0a020'] as const
const TERRA_MH = ['#1f1c14', '#4a4028', '#7d6e42'] as const
const PELE_MH: Pele = { contorno: CHIFRE[0], base: CHIFRE[2], meio: CHIFRE[3], nucleo: CHIFRE[4], estrela: '#ffd45a', particula: 'escama', acento: [CHIFRE[1], ...RESINA, ...TERRA_MH] }

/** Chifre com a ponta em x=0 e a base em x=-L, curvado, com sulcos que correm (gira no proprio eixo). */
function chifre(ctx: Ctx, L: number, W: number, giro: number, gasta: number): void {
  // `gasta` 0..1 come o chifre da base pra ponta.
  const eixo = (u: number) => ({ x: -L * (1 - u), y: 9 * (1 - u) ** 2 * (L / 90) }), larg = (u: number) => W * Math.max(0, 1 - u) ** 0.82
  const linha = (k: number) => Array.from({ length: 13 }, (_, i) => { const u = gasta + (1 - gasta) * i / 12, e = eixo(u); return { x: e.x + (i || !gasta ? 0 : 9 * Math.sin(k * 9)), y: e.y + k * larg(u) } })
  const tira = (a: number, b: number) => [...linha(a), ...linha(b).reverse()]
  forma(ctx, CHIFRE[0], tira(-1, 1), 3.4)
  forma(ctx, CHIFRE[2], tira(-1, 1)); forma(ctx, CHIFRE[1], tira(0.3, 1)); forma(ctx, CHIFRE[3], tira(-0.92, -0.22))
  for (let i = 0; i < 7; i++) {
    const u = ((i / 7 + giro) % 1 + 1) % 1
    if (u < gasta + 0.02 || u > 0.93) continue
    const curva = (o: number) => Array.from({ length: 7 }, (_, j) => { const v = -1 + j / 3, w = Math.min(0.985, u + 0.075 * v + o), e = eixo(w); return { x: e.x + 5 * (1 - v * v) * (1 - u), y: e.y + v * larg(w) } })
    tracar(ctx, curva(0), CHIFRE[0], 3.4 * (1 - u) + 1); tracar(ctx, curva(0.028).slice(0, 5), CHIFRE[4], 1.8 * (1 - u) + 0.5)
  }
  forma(ctx, CHIFRE[4], tira(-0.82, -0.6))
  if (gasta <= 0) {
    // Colar de ambar em dois aros: a base e redonda, e e a elipse que diz isso.
    const e = eixo(0), o = (x: number, r: number, cor: string, b = 0) => { ctx.beginPath(); ctx.ellipse(e.x + x, e.y, r * 0.34, r, 0, 0, TAU); ctx.fillStyle = cor; ctx.fill(); if (b) { ctx.strokeStyle = cor; ctx.lineWidth = b; ctx.stroke() } }
    for (const [x, r] of [[-W * 0.3, W * 0.86], [0, W * 1.14]] as const) {
      o(x, r, CHIFRE[0], 3); o(x, r, RESINA[0]); ctx.save(); ctx.beginPath(); ctx.rect(e.x - 60, e.y - r - 2, 120, r * 1.25); ctx.clip(); o(x, r, RESINA[1]); ctx.restore()
      forma(ctx, '#ffd45a', arco({ x: e.x + x, y: e.y }, r * 0.26, r * 0.88, -2.5, -0.9, 8))
    }
    // O pe do chifre por cima do aro da frente.
    o(W * 0.12, W * 0.88, CHIFRE[0]); forma(ctx, CHIFRE[2], [...tira(-0.8, 0.8).slice(0, 3), ...tira(-0.8, 0.8).slice(-3)]); forma(ctx, CHIFRE[1], [...tira(0.3, 0.8).slice(0, 3), ...tira(0.3, 0.8).slice(-3)]); forma(ctx, CHIFRE[3], [...tira(-0.75, -0.22).slice(0, 3), ...tira(-0.75, -0.22).slice(-3)])
  }
}
function poseDoChifre(c: ContextoVfx) {
  const { ms } = c, d = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y)
  const nasce = saida(rampaDoTempo(ms, 0, 260)), arma = Math.sin(Math.PI / 2 * rampaDoTempo(ms, 230, MH_ARMA)), vai = entrada(rampaDoTempo(ms, MH_ARMA, MH))
  const fura = d + 32, dist = (26 + 16 * nasce - 20 * arma) * (1 - vai) + fura * vai
  // Ergue: o chifre inclina pro alto levando o que perfurou.
  const ergue = saida(rampaDoTempo(ms, MH + 90, MH + 330)), s = Math.cos(c.angulo) < -0.01 ? 1 : -1
  const ang = c.angulo + s * 0.3 * ergue * Math.abs(Math.cos(c.angulo))
  return { ponta: polar({ x: c.origem.x, y: c.origem.y - 9 * ergue }, ang, dist), ang, L: 34 + 58 * nasce, W: 8 + 11 * nasce, giro: ms * 0.0012 + 0.8 * vai + rampaDoTempo(ms, MH, MH_SOLTA) * 1.6, gasta: rampaDoTempo(ms, MH_SOLTA - 200, MH_SOLTA + 80) ** 1.2 }
}
/** Broca de ar atras do alvo: duas fitas que abrem em funil. */
const broca = (c: ContextoVfx, fase: number) => {
  const vai = saida(rampaDoTempo(c.ms, MH - 10, MH + 150)), de = rampaDoTempo(c.ms, MH + 260, MH + 620) ** 1.3
  return { viva: vai > 0 && de < 0.97, pontos: Array.from({ length: 34 }, (_, i) => { const u = de + (vai - de) * i / 33, x = 8 + 88 * u, a = u * 15 - c.ms * 0.02 + fase, r = 7 + 30 * u; return polar(polar(c.alvo, c.angulo, x + Math.cos(a) * r * 0.3), c.angulo + Math.PI / 2, Math.sin(a) * r) }) }
}

function megahorn(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semL = sortear(rng, 16 * 4), semD = sortear(rng, 14 * POR_DETRITO), semV = sortear(rng, 12 * 3)
  const h = poseDoChifre(c)
  for (const [f, t] of [[0, [CHIFRE[0], CHIFRE[2], CHIFRE[3]]], [Math.PI, [CHIFRE[0], CHIFRE[1], CHIFRE[2]]]] as const) { const b = broca(c, f); if (b.viva) fita(ctx, b.pontos, 8 - 5 * rampaDoTempo(ms, MH + 260, MH + 600), [[t[0], 1.5], [t[1], 1], [t[2], 0.45]], (u) => Math.sqrt(Math.max(0, Math.sin(Math.PI * u)))) }
  if (ms > MH_ARMA && ms < MH + 40) velocidade(ctx, polar(h.ponta, h.ang, -130), h.ponta, rampaDoTempo(ms, MH_ARMA, MH + 40), semV, 60, [CHIFRE[2], CHIFRE[4]])
  if (h.gasta < 0.96) noEixo(ctx, h.ponta, h.ang, () => { ctx.translate(ms > MH && ms < MH + 200 ? 1.5 * Math.sin(ms * 0.3) : 0, 0); chifre(ctx, h.L, h.W, h.giro, h.gasta) })
  detritos(ctx, ms, pe(alvo), MH, semD, { vel: 0.44, tam: 4, vida: 1150, abre: 2.2, chao: pe(alvo).y + 8, tons: [TERRA_MH[0], TERRA_MH[1], TERRA_MH[2]] })
  // Lascas de casco, ambar e lima: sobem com o golpe, giram e somem no alto.
  for (let i = 0; i < 16; i++) {
    const t = janela(ms, MH + 40 + semL[i * 4 + 3] * 260, 900)
    if (t === null) continue
    const a = angulo + (semL[i * 4] - 0.5) * 4.4, q = polar(alvo, a, em(semL[i * 4 + 1], 26, 78) * saida(t)), s = em(semL[i * 4 + 2], 4, 8.5) * (1 - t ** 2), g = i + ms * 0.007 * (i % 2 ? 1 : -1)
    q.y -= 38 * t ** 1.5
    const l = [polar(q, g, s), polar(q, g + 1.9, s * 0.62), polar(q, g + 3.3, s * 0.8), polar(q, g + 4.7, s * 0.5)], amb = i % 3 === 0
    forma(ctx, CHIFRE[0], l, 2.4); forma(ctx, amb ? RESINA[0] : CHIFRE[2], l); forma(ctx, amb ? RESINA[1] : CHIFRE[3], [l[0], l[1], q, l[3]])
  }
}

function megahornLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 34 * POR_FAISCA), h = poseDoChifre(c)
  if (ms < MH) { clarao(ctx, polar(h.ponta, h.ang, -h.L * 0.5), 48, 48, JADE, 0.6, 0.45 * rampaDoTempo(ms, 0, 200)); lente(ctx, h.ponta, 12 + 34 * batida(ms, MH_ARMA - 90, 240) + 16 * rampaDoTempo(ms, MH_ARMA, MH), JADE, 0.9) }
  const f = janela(ms, MH, 230)
  if (f !== null) clarao(ctx, alvo, 80, 80, JADE, 0.3 + f * 0.7, 0.75 * (1 - f) ** 1.2)
  for (const fase of [0, Math.PI]) { const b = broca(c, fase); if (b.viva) tracar(ctx, b.pontos, luzDe(JADE, 0.3, 0.55 * (1 - rampaDoTempo(ms, MH, MH + 600))), 2) }
  if (ms > MH_SOLTA - 200 && ms < MH_SOLTA + 100) { const q = polar(h.ponta, h.ang, -h.L * (1 - h.gasta)); clarao(ctx, q, 26, 26, JADE, 0.3, 0.8 * (1 - h.gasta)) }
  faiscas(ctx, ms, polar(alvo, angulo, 8), MH, sem, angulo, 2.2, 0.55, JADE, 780)
}

const MEGAHORN = magnifico({
  desenhar: megahorn, luz: megahornLuz, pele: PELE_MH, duracao: 1250, cauda: 550, impactos: [MH],
  margem: { cima: 108, baixo: 108, lados: 108 },
  palco: {
    // Lascas de jade que encaixam numa ponta: o comeco do chifre.
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 16), t = ms / duracao, m = polar(origem, angulo, 22)
      for (let i = 0; i < 8; i++) {
        const u = entrada(rampaDoTempo(t, i * 0.07, 0.45 + i * 0.06)), a = sem[i] * TAU + u * 2.4, q = mistura(polar(m, a, 52, 0.8), m, u), g = angulo + (1 - u) * 4, s = 9 * Math.min(1, t * 5) * (1 - 0.7 * u)
        if (u >= 1 || s < 1) continue
        const l = [polar(q, g, s), polar(q, g + 2.2, s * 0.6), polar(q, g - 2.2, s * 0.6)]; forma(ctx, CHIFRE[0], l, 2.4); forma(ctx, CHIFRE[2], l); forma(ctx, CHIFRE[3], [l[0], l[1], q])
      }
      const n = saida(rampaDoTempo(t, 0.35, 1))
      if (n > 0.05) noEixo(ctx, polar(origem, angulo, 26 * n + 4), angulo, () => chifre(ctx, 34 * n, 8 * n, ms * 0.0009, 0))
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 24 * 3), t = ms / duracao, m = polar(origem, angulo, 18)
      convergeLuz(ctx, m, 74, t, sem, JADE, 2); clarao(ctx, m, 20 + 18 * t, 20 + 18 * t, JADE, 0.5, 0.6 * t)
    },
    chao: (c) => {
      const { ctx, ms, angulo, rng } = c, sem = sortear(rng, 26), p = pe(c.alvo), some = 1 - rampaDoTempo(ms, 2050, 2500), k = saida(rampaDoTempo(ms, MH, MH + 260))
      vala(ctx, mistura(pe(c.origem), p, 0.3), polar(p, angulo, 6), entrada(rampaDoTempo(ms, MH_ARMA, MH)), 15 * some, sem, TERRA_MH)
      if (k <= 0 || some <= 0) return
      // Furo de broca: o sulco sai do meio em caracol.
      mancha(ctx, p, 50, k * some, sem, TERRA_MH[2]); mancha(ctx, p, 44, k * some, sem, TERRA_MH[1])
      const car = (o: number) => Array.from({ length: 46 }, (_, i) => { const u = i / 45 * k; return { x: p.x + Math.cos(u * 15 + angulo) * 46 * u * some, y: p.y + o + Math.sin(u * 15 + angulo) * 46 * u * 0.45 * some } })
      tracar(ctx, car(1.6), TERRA_MH[2], 5); tracar(ctx, car(0), TERRA_MH[0], 4); mancha(ctx, p, 13, k * some, sem, TERRA_MH[0])
    },
    chaoLuz: ({ ctx, ms, alvo, angulo }) => {
      const t = janela(ms, MH, 1300), p = pe(alvo)
      if (t === null) return
      tracar(ctx, Array.from({ length: 46 }, (_, i) => { const u = i / 45 * saida(Math.min(1, t * 6)); return { x: p.x + Math.cos(u * 15 + angulo) * 46 * u, y: p.y + Math.sin(u * 15 + angulo) * 20.7 * u } }), luzDe(JADE, 0.4 + t * 0.4, (1 - t) ** 1.3), 1.8)
      clarao(ctx, p, 56, 26, JADE, 0.6, 0.6 * (1 - t))
    },
    duracaoDoChao: 2500, margemDoChao: { cima: 30, baixo: 52, lados: 58 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -450, -60), tinta: '#04211c' }
      : { escuro: 0.55 * (1 - rampaDoTempo(ms, MH + 300, 1350)), tinta: '#04211c', tremor: ms < MH ? 1.4 * rampaDoTempo(ms, 100, MH_ARMA) : Math.max(5 * batida(ms, MH, 420), ms < MH + 330 ? 1.2 : 0), clarao: 0.42 * batida(ms, MH, 150), corDoClarao: '#f1ffd2' },
  },
})

export const PUNHO: Familia = {
  single: { focus_punch: FOCUS_PUNCH, high_jump_kick: HIGH_JUMP_KICK, megahorn: MEGAHORN }, area: {},
}
