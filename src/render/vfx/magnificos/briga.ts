// BELCH, EARTH POWER e PLAY ROUGH: a baforada, o chao que incha e a nuvem de briga.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, clarao, convergeLuz, detritos, em, entrada, estouro, faiscas, fita, janela, lente, limitar, luzDe, magnifico, mancha, mistura, nuvem, onda, pe, pilar, polar,
  rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sortear, TAU, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { forma } from './investida'
import { cenaDe, estrela, pedra, peleDe, punhoDeFrente } from './pecas'
type Ctx = CanvasRenderingContext2D
const disco = (ctx: Ctx, p: Ponto, r: number, cor: string, achata = 1) => { if (r > 0.4) { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * achata, 0, 0, TAU); ctx.fill() } }

// ---------------------------------------------------------------------------
// BELCH: uma baforada verde, gorda e grudenta. As bolhas ficam no ar e estouram
// uma a uma, atrasadas.
// ---------------------------------------------------------------------------

const BE = 260, BUFOS = 26, BOLHAS = 9
const ACIDO = rampa('#ffffff', '#f0ff90', '#a0e02c', '#4c6c10')
const GOSMA = ['#20340c', '#5c8c18', '#9cd028', '#dcf878', '#ffffff'] as const
const ROXO: Tons = ['#2c1440', '#64307c', '#9c58b0', '#dca0e4']
function bolha(ctx: Ctx, p: Ponto, r: number, i: number): void { if (r < 1) return; const t = i % 3 ? GOSMA : ROXO; disco(ctx, p, r + 1.5, t[0]); disco(ctx, p, r, t[1]); disco(ctx, { x: p.x - r * 0.12, y: p.y - r * 0.14 }, r * 0.76, t[2]); disco(ctx, { x: p.x - r * 0.36, y: p.y - r * 0.4 }, r * 0.27, '#ffffff') }
const bolhaDe = (c: ContextoVfx, i: number, s: readonly number[]) => { const t0 = 120 + s[0] * 160, fim = 440 + i * 66, a = i / BOLHAS * TAU + s[1], q = mistura(c.origem, polar(c.alvo, a, em(s[2], 26, 52), 0.8), saida(rampaDoTempo(c.ms, t0, t0 + 260))); return { t0, fim, r: em(s[3], 6, 10.5), p: { x: q.x + 2 * Math.sin(c.ms * 0.007 + i), y: q.y - 14 * rampaDoTempo(c.ms, t0, fim) } } }
function belch(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, BUFOS * 3), semB = sortear(rng, BOLHAS * 4), semAg = sortear(rng, 12 * POR_AGULHA), D = Math.hypot(alvo.x - origem.x, alvo.y - origem.y), l: { x: number; y: number; r: number; f: number }[] = []
  for (let i = 0; i < BUFOS; i++) {
    const s = sem.slice(i * 3, i * 3 + 3), t = janela(ms, i * 11, 500); if (t === null) continue
    const d = 12 + (D * em(s[0], 0.7, 1.3) - 12) * saida(limitar(t * 1.7)), q = polar(polar(origem, angulo, d), angulo + Math.PI / 2, (s[1] - 0.5) * 0.95 * d); l.push({ x: q.x, y: q.y - 13 * t * t, r: (4 + 13 * saida(limitar(t * 2)) * em(s[2], 0.7, 1.1)) * (1 - entrada(rampaDoTempo(t, 0.5, 1))), f: t })
  }
  nuvem(ctx, l, [GOSMA[0], GOSMA[1], GOSMA[2], GOSMA[3]])
  for (let i = 0; i < BOLHAS; i++) {
    const b = bolhaDe(c, i, semB.slice(i * 4, i * 4 + 4)); if (ms < b.t0) continue
    if (ms < b.fim) { bolha(ctx, b.p, b.r * recuo(limitar((ms - b.t0) / 150)) * (1 + 0.2 * rampaDoTempo(ms, b.fim - 80, b.fim)), i); continue }
    // Estoura: coroa de pingos e um anel que se rasga.
    const t = (ms - b.fim) / 260; if (t >= 1) continue
    const q = bolhaDe({ ...c, ms: b.fim }, i, semB.slice(i * 4, i * 4 + 4)).p; for (let j = 0; j < 7; j++) { const g = polar(q, j / 7 * TAU + i, b.r + 15 * saida(t)); disco(ctx, { x: g.x, y: g.y + 9 * t * t }, 3.6 * (1 - t) + 1.1, (i % 3 ? GOSMA : ROXO)[0]); disco(ctx, { x: g.x, y: g.y + 9 * t * t }, 3.6 * (1 - t), (i % 3 ? GOSMA : ROXO)[3]) }
  }
  agulhas(ctx, alvo, (ms - BE) / 190, semAg, 76, [GOSMA[1], GOSMA[3]], angulo, 4)
}
function belchLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semB = sortear(rng, BOLHAS * 4), semF = sortear(rng, 26 * POR_FAISCA), s = janela(ms, 0, 420)
  if (s !== null) clarao(ctx, polar(origem, angulo, 14), 36, 34, ACIDO, 0.5, 0.6 * (1 - s))
  const f = janela(ms, BE, 380)
  if (f !== null) { clarao(ctx, alvo, 82, 74, ACIDO, 0.3 + 0.6 * f, 0.65 * (1 - f) ** 1.6); onda(ctx, pe(alvo), 90, f, 11, ACIDO, 0.75) }
  for (let i = 0; i < BOLHAS; i++) { const b = bolhaDe(c, i, semB.slice(i * 4, i * 4 + 4)), t = janela(ms, b.fim, 200); if (t !== null) clarao(ctx, b.p, b.r * 2.4, b.r * 2.4, ACIDO, 0.3 + 0.5 * t, 0.7 * (1 - t)) }
  faiscas(ctx, ms, alvo, BE, semF, angulo, 3, 0.36, ACIDO, 600)
}
const BELCH = magnifico({
  desenhar: belch, luz: belchLuz, pele: peleDe(GOSMA, 'bolha', ROXO), duracao: 1300, cauda: 300, impactos: [BE],
  margem: { cima: 92, baixo: 74, lados: 92 },
  palco: {
    // A barriga ronca: bolhas sobem e a garganta incha.
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 8), t = ms / duracao; for (let i = 0; i < 8; i++) { const u = (t * 1.8 + sem[i]) % 1; bolha(ctx, { x: origem.x + (i - 3.5) * 8, y: origem.y + 12 - 36 * u }, 6 * Math.sin(Math.PI * u) * t, i) } nuvem(ctx, [0, 1, 2].map((i) => { const q = polar(polar(origem, angulo, 14), i * 2.1 + ms * 0.01, 6 * t); return { x: q.x, y: q.y, r: 10 * entrada(t), f: 0.3 } }), [GOSMA[0], GOSMA[1], GOSMA[2], GOSMA[3]]) },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 46, 42, ACIDO, 0.6, 0.6 * t) },
    chao: ({ ctx, ms, origem, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1800, 2400)), k = saida(rampaDoTempo(ms, BE, BE + 360)) * some
      for (let i = 0; i < 5; i++) { const g = saida(rampaDoTempo(ms, 60 + i * 45, 240 + i * 45)) * some; if (g > 0.04) { const q = polar(mistura(pe(origem), p, 0.25 + i * 0.13), sem[i] * TAU, 9, 0.45); mancha(ctx, q, 11, g, sem.slice(i * 3), GOSMA[0]); mancha(ctx, q, 9, g, sem.slice(i * 3), GOSMA[2]) } }
      if (k > 0.03) { mancha(ctx, p, 62, k, sem, GOSMA[0]); mancha(ctx, p, 58, k, sem, GOSMA[1]); mancha(ctx, { x: p.x - 3, y: p.y - 2 }, 42, k, sem.slice(8), GOSMA[2]); for (let i = 0; i < 7; i++) { const u = (ms * 0.0013 + sem[i + 30]) % 1; bolha(ctx, polar(p, i * 0.9, 18 + 5 * i, 0.42), 4.2 * Math.sin(Math.PI * u) * k, i) } }
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, BE, 1500); if (t !== null) clarao(ctx, pe(alvo), 62, 28, ACIDO, 0.6, 0.38 * (1 - t)) },
    duracaoDoChao: 2410, margemDoChao: { cima: 40, baixo: 46, lados: 76 },
    cena: cenaDe({ tinta: '#121c06', escuro: 0.44, bate: [BE], tremor: 4, clarao: 0.3, cor: '#f4ffc0', solta: 900, fim: 1450 }),
  },
})

// ---------------------------------------------------------------------------
// EARTH POWER: o chao incha, brilha nas juntas e rompe. Curto: muita gente usa.
// ---------------------------------------------------------------------------

const EP = 340, PLACAS = 8
const MAGMA = rampa('#ffffff', '#fff0a0', '#ffa428', '#a03408')
const SOLO: Tons = ['#30180c', '#6c4020', '#a87038', '#e4b468']
const BRASA = ['#a03408', '#ff8c1c', '#ffdc58', '#fffbe0'] as const
/** Placa `i` da casca do chao: sobe com o inchaco e tomba pra fora quando rompe. */
function placas(c: ContextoVfx, sem: readonly number[], tras: boolean): void {
  const p = pe(c.alvo), incha = entrada(rampaDoTempo(c.ms, 0, EP)), rompe = c.ms - EP, volta = entrada(rampaDoTempo(c.ms, 900, 1250))
  for (let i = 0; i < PLACAS; i++) {
    const a = (i + 0.5) / PLACAS * TAU, m = TAU / PLACAS * 0.46; if (Math.sin(a) < 0 !== tras) continue
    const pula = rompe > 0 ? 30 * em(sem[i], 0.7, 1.2) * Math.sin(Math.PI * limitar(rompe / 420)) : 0, longe = rompe > 0 ? 15 * saida(limitar(rompe / 300)) : 0, inclina = rompe > 0 ? 17 * saida(limitar(rompe / 260)) : 0, k = Math.min(1, incha * 3) * (1 - volta)
    if (k < 0.05) continue
    const v = (r: number, b: number, h: number): Ponto => { const q = polar(p, b, (r + longe) * k, 0.45); return { x: q.x, y: q.y - h * k - pula } }, d = 15 * incha
    const topo = [v(9, a - m, d + inclina), v(9, a + m, d + inclina), v(46, a + m * 0.95, d * 0.25), v(50, a, d * 0.15), v(46, a - m * 0.95, d * 0.25)], base = topo.map((q) => ({ x: q.x, y: q.y + 7 * k }))
    forma(c.ctx, SOLO[0], base, 1.8); forma(c.ctx, SOLO[0], topo, 1.8); forma(c.ctx, SOLO[1], base); forma(c.ctx, i % 2 ? SOLO[2] : SOLO[1], topo); forma(c.ctx, SOLO[3], [topo[0], topo[1], mistura(topo[1], topo[2], 0.22), mistura(topo[0], topo[4], 0.22)])
  }
}
function earthPower(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 30), semD = sortear(rng, 12 * POR_DETRITO), semAg = sortear(rng, 12 * POR_AGULHA), p = pe(alvo), t = janela(ms, EP, 480)
  // Jorros de terra quente entre as placas. Atras do alvo primeiro.
  if (t !== null) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, h = em(sem[i], 40, 72) * Math.sin(Math.PI * limitar(t * 1.1) ** 0.6), b = polar(p, a, 17, 0.45); if (h > 2) fita(ctx, Array.from({ length: 8 }, (_, j) => { const u = j / 7; return { x: b.x + Math.cos(a) * 24 * u * u, y: b.y - h * u } }), 21 * (1 - t), [[SOLO[0], 1.2], [BRASA[0], 1], [BRASA[1], 0.75], [BRASA[2], 0.42], [BRASA[3], 0.18]], (u) => (1 - u) ** 0.6) }
  if (ms > EP) for (let i = 0; i < 6; i++) { const u = (ms - EP) / em(sem[i + 7], 520, 720); if (u < 1) { const a = i / 6 * TAU + sem[i + 13]; pedra(ctx, { x: p.x + Math.cos(a) * 62 * u, y: p.y + Math.sin(a) * 20 * u - 74 * Math.sin(Math.PI * u) * em(sem[i + 19], 0.7, 1.1) }, 7 * (1 - u ** 5), ms * 0.012 + i, SOLO) } }
  agulhas(ctx, alvo, (ms - EP) / 200, semAg, 82, [BRASA[1], BRASA[3]]); detritos(ctx, ms, p, EP, semD, { vel: 0.44, tam: 4.6, vida: 640, abre: 2.6, chao: p.y + 14, tons: [SOLO[0], SOLO[1], SOLO[3]] })
}
function earthPowerLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 26 * POR_FAISCA), p = pe(alvo), v = janela(ms, EP, 460)
  if (v !== null) { pilar(ctx, p, 98 * saida(limitar(v * 4)), 25 * (1 - v), MAGMA, 0.7 * (1 - v)); clarao(ctx, alvo, 84, 76, MAGMA, 0.25 + 0.6 * v, 0.7 * (1 - v) ** 1.6); lente(ctx, alvo, 92 * (1 - v), MAGMA, (1 - v) ** 2); onda(ctx, p, 96, v, 12, MAGMA, 0.85) }
  faiscas(ctx, ms, p, EP, semF, -Math.PI / 2, 2.2, 0.48, MAGMA, 620)
}
const EARTH_POWER = magnifico({
  desenhar: earthPower, luz: earthPowerLuz, pele: peleDe([SOLO[0], BRASA[0], BRASA[1], BRASA[2], BRASA[3]], 'pedra', SOLO), duracao: 980, cauda: 280, impactos: [EP],
  margem: { cima: 98, baixo: 64, lados: 84 },
  palco: {
    antecipaLuz: ({ ctx, ms, duracao, origem, alvo, rng }) => { const sem = sortear(rng, 16 * 3), t = ms / duracao; convergeLuz(ctx, pe(origem), 56, t, sem, MAGMA, 0.5, 0.45); clarao(ctx, pe(origem), 46, 22, MAGMA, 0.6, 0.7 * t); clarao(ctx, pe(alvo), 44 * t, 20 * t, MAGMA, 0.75, 0.6 * t) },
    antecipa: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 7), t = ms / duracao; for (let i = 0; i < 7; i++) { const q = polar(pe(origem), i * TAU / 7, 34, 0.45); pedra(ctx, { x: q.x, y: q.y - 13 * saida(t) - 3 * Math.sin(ms * 0.012 + i) }, em(sem[i], 3, 5.6) * Math.min(1, t * 3), ms * 0.004 + i, SOLO) } },
    chao: (c) => { const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, 0, EP)) * (1 - entrada(rampaDoTempo(ms, 1450, 2000))); if (k <= 0.02) return; rachaduras(ctx, ramos(p, 78, 8, sem), k, 3, SOLO[0]); mancha(ctx, p, 46, k, sem, SOLO[0]); if (ms < 1250) { mancha(ctx, p, 38, k * (1 - rampaDoTempo(ms, 950, 1250)), sem, BRASA[1]); mancha(ctx, p, 24, k * (1 - rampaDoTempo(ms, 850, 1150)), sem, BRASA[2]) } placas(c, sem, true); placas(c, sem, false) },
    chaoLuz: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), a = ms < EP ? rampaDoTempo(ms, 40, EP) : 1 - rampaDoTempo(ms, 600, 1250); if (a > 0.01) { rachaduras(ctx, ramos(p, 78, 8, sem), saida(rampaDoTempo(ms, 0, EP)), 1.8, luzDe(MAGMA, 0.35, 0.85 * a)); clarao(ctx, p, 66, 30, MAGMA, 0.5, 0.55 * a) } },
    duracaoDoChao: 2010, margemDoChao: { cima: 76, baixo: 46, lados: 82 },
    cena: cenaDe({ tinta: '#180c04', escuro: 0.44, bate: [EP], tremor: 4.6, clarao: 0.36, cor: '#ffecb0', solta: 640, fim: 1100 }),
  },
})

// ---------------------------------------------------------------------------
// PLAY ROUGH: nuvem de briga cor-de-rosa. As pancadas aparecem uma a uma, com
// brilho e fita, e a ultima vale.
// ---------------------------------------------------------------------------

const PR = 560, PR_ENTRA = 110, TAPAS = [170, 270, 360, 450, PR] as const
const FADA = rampa('#ffffff', '#ffe4f4', '#ff8cc8', '#b83c9c')
const DOCE: Tons = ['#a83c80', '#f088bc', '#ffc0dc', '#fff4fa']
const LUVA = ['#782058', '#e0509c', '#ff94c8', '#ffd4e8', '#ffffff'] as const
const MIMO = ['#fff080', '#94f0e8'] as const
function coracao(ctx: Ctx, p: Ponto, r: number, cor: string): void { if (r < 1) return; const v = (e: number) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return { x: p.x + 0.0625 * (r + e) * 16 * Math.sin(a) ** 3, y: p.y - 0.0625 * (r + e) * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) } }); forma(ctx, LUVA[0], v(1.8)); forma(ctx, cor, v(0)); disco(ctx, { x: p.x - r * 0.42, y: p.y - r * 0.34 }, r * 0.2, '#ffffff') }
function playRough(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 30), semB = sortear(rng, 18 * POR_BAFORADA), semAg = sortear(rng, 16 * POR_AGULHA), semC = sortear(rng, 12 * 3)
  const k = recuo(rampaDoTempo(ms, PR_ENTRA - 40, PR_ENTRA + 110)) * (ms < PR ? 1 : 0), pulo = Math.max(...TAPAS.map((t) => Math.max(0, 1 - Math.abs(ms - t) / 70)))
  if (k > 0) {
    // A nuvem rola em volta e fica baixa: a cabeca de quem apanha continua a vista.
    nuvem(ctx, Array.from({ length: 15 }, (_, i) => { const a = i / 15 * TAU + ms * 0.011, R = (33 + 5 * pulo) * k; return { x: alvo.x + Math.cos(a) * R, y: alvo.y + 10 + Math.sin(a) * R * 0.5 + 2 * Math.sin(ms * 0.03 + i * 2), r: em(sem[i], 9, 15) * k, f: 0.5 } }), DOCE)
    for (let i = 0; i < 2; i++) { const a = ms * 0.012 * (i ? -1 : 1) + i * 3; fita(ctx, Array.from({ length: 15 }, (_, j) => polar({ x: alvo.x, y: alvo.y + 2 }, a + j * 0.2, 46 + 5 * Math.sin(j * 1.1 + ms * 0.02), 0.55)), 6.5 * k, [[LUVA[0], 1.4], [i ? MIMO[1] : LUVA[2], 1], [LUVA[4], 0.35]]) }
  }
  TAPAS.forEach((t0, i) => {
    const ultimo = i === TAPAS.length - 1, a = -0.5 + i * 2.35, p = ultimo ? alvo : polar(alvo, a, 27, 0.75), t = janela(ms, t0, ultimo ? 260 : 170), g = janela(ms, t0 - 60, ultimo ? 200 : 130)
    if (t !== null) { const R = (ultimo ? 58 : 25) * recuo(limitar(t * 2.6)) * (1 - t ** 3); forma(ctx, LUVA[0], estrela(p, R, 8, 0.52, i), 2); forma(ctx, ultimo ? LUVA[2] : MIMO[i % 2], estrela(p, R, 8, 0.52, i)); forma(ctx, LUVA[4], estrela(p, R * 0.62, 8, 0.52, i)) }
    if (g !== null) punhoDeFrente(ctx, p, (ultimo ? 21 : 10) * recuo(limitar(g * 2.4)) * (1 - g ** 4), (i % 2 ? 1 : -1) * 0.3, LUVA)
  })
  estouro(ctx, ms, { x: alvo.x, y: alvo.y + 6 }, PR, semB, { R: 62, tam: 13, vida: 440, achata: 0.65, tons: () => DOCE }); agulhas(ctx, alvo, (ms - PR) / 230, semAg, 98, [LUVA[1], LUVA[4]])
  for (let i = 0; i < 12; i++) { const s = semC.slice(i * 3, i * 3 + 3), idade = ms - PR - s[0] * 70, f = idade / (700 + 300 * s[1]); if (idade < 0 || f >= 1) continue; const a = i / 12 * TAU + s[2], d = em(s[1], 44, 84) * saida(limitar(f * 1.4)), q = { x: alvo.x + Math.cos(a) * d + 4 * Math.sin(idade * 0.008 + i), y: alvo.y + Math.sin(a) * d * 0.8 - 20 * f }, r = 7.5 * recuo(limitar(f * 6)) * (1 - f ** 4); if (i % 2) coracao(ctx, q, r, LUVA[1 + i % 3]); else { forma(ctx, LUVA[0], estrela(q, r + 1.6, 4, 0.36, idade * 0.004)); forma(ctx, MIMO[i / 2 % 2], estrela(q, r, 4, 0.36, idade * 0.004)) } }
}
function playRoughLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA)
  TAPAS.slice(0, 4).forEach((t0, i) => { const t = janela(ms, t0, 180); if (t !== null) clarao(ctx, polar(alvo, -0.5 + i * 2.35, 27, 0.75), 36, 36, FADA, 0.2 + 0.6 * t, 0.7 * (1 - t)) })
  const f = janela(ms, PR, 420)
  if (f !== null) { clarao(ctx, alvo, 94, 86, FADA, 0.2 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 104 * (1 - f), FADA, (1 - f) ** 2); onda(ctx, pe(alvo), 100, f, 13, FADA, 0.85) }
  faiscas(ctx, ms, alvo, PR, semF.slice(0, 112), 0, TAU, 0.46, FADA, 720); faiscas(ctx, ms, alvo, 200, semF.slice(112), 0, TAU, 0.3, FADA, 420)
}
const PLAY_ROUGH = magnifico({
  desenhar: playRough, luz: playRoughLuz, pele: peleDe(LUVA, 'estrela', DOCE, MIMO), duracao: 1250, cauda: 420, impactos: [PR],
  margem: { cima: 94, baixo: 80, lados: 98 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; for (let i = 0; i < 6; i++) { const u = limitar(t * 1.7 - i * 0.1), q = polar(origem, i * TAU / 6 + ms * 0.005, 34, 0.7); if (i % 2) coracao(ctx, q, 7 * recuo(u), LUVA[2]); else { forma(ctx, LUVA[0], estrela(q, 9.4 * recuo(u), 4, 0.36, ms * 0.004)); forma(ctx, MIMO[i / 2 % 2], estrela(q, 7.8 * recuo(u), 4, 0.36, ms * 0.004)) } } },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 52, 48, FADA, 0.5, 0.6 * t); lente(ctx, polar(origem, -2, 14), 40 * t, FADA, t) },
    chao: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1700, 2250)), k = saida(rampaDoTempo(ms, PR, PR + 160)) * some; if (k <= 0.03) return; rachaduras(ctx, ramos(p, 66, 7, sem), k, 2.2, LUVA[0]); mancha(ctx, p, 48, k, sem, DOCE[0]); mancha(ctx, p, 43, k, sem, DOCE[1]); for (let i = 0; i < 10; i++) { const q = polar(p, i * 0.63 + sem[i], em(sem[i + 10], 20, 60), 0.45); forma(ctx, i % 2 ? MIMO[0] : DOCE[3], estrela(q, 4 * k, 4, 0.36, i)) } },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, PR_ENTRA, 1300); if (t !== null) clarao(ctx, pe(alvo), 66, 30, FADA, 0.5, 0.4 * sobeDesce(t, 0.2, 0.5)) },
    duracaoDoChao: 2260, margemDoChao: { cima: 40, baixo: 44, lados: 74 },
    cena: cenaDe({ tinta: '#280c24', escuro: 0.4, bate: [...TAPAS], tremor: 4.4, clarao: 0.36, cor: '#ffeef8', solta: 800, fim: 1350 }),
  },
})

export const BRIGA: Familia = { single: { belch: BELCH, earth_power: EARTH_POWER, play_rough: PLAY_ROUGH }, area: {} }
