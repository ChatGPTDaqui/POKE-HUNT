// PETAL DANCE, POWER WHIP, CRABHAMMER e EGG BOMB: a valsa, o estalo, a pinca e o ovo.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, arco, clarao, convergeLuz, detritos, em, entrada, estouro, faiscas, fita, janela, lente, limitar, magnifico, mancha, mistura, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sombra, sortear, TAU, vala, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA,
  type Familia, type Tons,
} from './kit'
import { forma, noEixo, tracar } from './investida'
import { cenaDe, estrela, peleDe } from './pecas'
import { folha } from './mata'
type Ctx = CanvasRenderingContext2D

const TERRA: Tons = ['#2a1c18', '#5a4236', '#8c6c54', '#c8a884']
const disco = (ctx: Ctx, p: Ponto, r: number, cor: string, achata = 1) => { if (r > 0.4) { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * achata, 0, 0, TAU); ctx.fill() } }

// ---------------------------------------------------------------------------
// PETAL DANCE: um salao de petalas em valsa. Tres voltas, cada uma mais
// fechada, e um tapete rosa no fim.
// ---------------------------------------------------------------------------

const PD = 240, PD_SOLTA = 920, PETALAS = 38
const LUZ_ROSA = rampa('#ffffff', '#ffe0f0', '#ff7ab8', '#a01c6c')
const ROSA_A: Tons = ['#5c0f3c', '#e0418c', '#ff8cc0', '#ffe4f0'], ROSA_B: Tons = ['#5c0f3c', '#ff8cc0', '#ffc4dc', '#ffffff'], ROSA_C: Tons = ['#5c0f3c', '#a82068', '#e0418c', '#ff8cc0']
/** Uma dancarina: `r` fecha a cada volta, com o passo de valsa (um tempo forte, dois leves). */
const naValsa = (alvo: Ponto, i: number, s: readonly number[], ms: number): { p: Ponto; a: number } => {
  const par = i % 2 ? 1 : -1, a = s[0] * TAU + par * (ms * 0.0088 + 0.35 * Math.sin(ms * 0.0135)), r = em(rampaDoTempo(ms, 0, PD_SOLTA), 72, 26) + 9 * Math.sin(ms * 0.0135 + s[1] * 2) + 20 * (s[1] - 0.5)
  return { p: { x: alvo.x + Math.cos(a) * r, y: alvo.y + 8 - 46 * (s[2] - 0.35) + Math.sin(a) * r * 0.42 }, a: a + par * Math.PI / 2 }
}
function petalDance(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, rng } = c, sem = sortear(rng, PETALAS * 5), semAg = sortear(rng, 14 * POR_AGULHA), solta = ms - PD_SOLTA
  const l = Array.from({ length: PETALAS }, (_, i) => {
    const s = sem.slice(i * 5, i * 5 + 5), chega = saida(limitar((ms - s[3] * 120) / 210)), z = naValsa(alvo, i, s, Math.min(ms, PD_SOLTA)), comp = em(s[4], 13, 21)
    if (solta <= 0) return { p: mistura(origem, z.p, chega), a: z.a, comp: comp * Math.min(1, chega * 3), v: Math.sin(ms * 0.011 + i) * 0.4 + 0.75, f: Math.sin(z.a), i }
    const f = solta / (500 + 500 * s[1]), d = 52 * (1 - Math.exp(-solta * 0.006)), q = Math.atan2(z.p.y - alvo.y, z.p.x - alvo.x)
    return { p: { x: z.p.x + Math.cos(q) * d + 7 * Math.sin(solta * 0.008 + i), y: z.p.y + Math.sin(q) * d * 0.6 + 26 * f * f }, a: q + Math.sin(solta * 0.007 + i), comp: comp * Math.max(0, 1 - f ** 4), v: Math.cos(solta * 0.009 + i), f: 1, i }
  })
  const giro = sobeDesce(limitar((ms - 60) / (PD_SOLTA + 100)), 0.15, 0.12)
  // Tres saias de fita: por tras escuras, pela frente claras.
  const saias = (frente: boolean) => { for (let i = 0; i < 3; i++) { const r = em(rampaDoTempo(ms, 0, PD_SOLTA), 70, 30) - i * 7, y = alvo.y + 20 - i * 21, a = ms * 0.0095 * (i % 2 ? -1 : 1) + i * 2, b = Math.sin(a); fita(ctx, arco({ x: alvo.x, y }, r, r * 0.38, (frente ? 0 : Math.PI) + 0.12, (frente ? Math.PI : TAU) - 0.12, 16), (5.5 + 2.5 * b) * giro, frente ? [[ROSA_A[0], 1.25], [ROSA_A[1], 1], [ROSA_A[2], 0.66], [ROSA_A[3], 0.26]] : [[ROSA_A[0], 1.2], [ROSA_C[1], 1]]) } }
  const danca = (frente: boolean) => { for (const q of l) if (q.f >= 0 === frente) folha(ctx, q.p, q.a, q.comp, q.v, frente ? (q.i % 3 ? ROSA_B : ROSA_A) : ROSA_C, frente ? ROSA_A : ROSA_C, 0.62) }
  saias(false); danca(false); saias(true); danca(true)
  agulhas(ctx, alvo, (ms - PD) / 200, semAg, 78, [ROSA_A[1], ROSA_A[3]])
}
function petalDanceLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA), g = janela(ms, 120, PD_SOLTA + 100)
  if (g !== null) clarao(ctx, alvo, 74, 62, LUZ_ROSA, 0.55, (0.32 + 0.14 * Math.sin(ms * 0.0135)) * sobeDesce(g, 0.15, 0.2))
  const f = janela(ms, PD, 340)
  if (f !== null) { clarao(ctx, alvo, 80, 72, LUZ_ROSA, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.5); lente(ctx, alvo, 86 * (1 - f), LUZ_ROSA, (1 - f) ** 2) }
  for (const [t0, R] of [[PD, 90], [PD_SOLTA, 104]] as const) { const o = janela(ms, t0, 480); if (o !== null) onda(ctx, pe(alvo), R, o, 11, LUZ_ROSA, 0.8) }
  faiscas(ctx, ms, alvo, PD, semF.slice(0, 64), 0, TAU, 0.4, LUZ_ROSA, 560); faiscas(ctx, ms, alvo, PD_SOLTA, semF.slice(64), -Math.PI / 2, 5, 0.34, LUZ_ROSA, 760)
}
const PETAL_DANCE = magnifico({
  desenhar: petalDance, luz: petalDanceLuz, pele: peleDe([ROSA_A[0], ROSA_A[1], ROSA_A[2], ROSA_B[2], '#ffffff'], 'folha', ROSA_A, ROSA_C), duracao: 1350, cauda: 700, impactos: [PD],
  margem: { cima: 82, baixo: 72, lados: 102 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 18 * 2), t = ms / duracao; for (let i = 0; i < 18; i++) { const u = saida(limitar(t * 1.6 - sem[i * 2] * 0.5)), a = i / 18 * TAU + ms * 0.006, r = em(u, 60, 30 + 4 * Math.sin(ms * 0.0135 + i)); if (u > 0) folha(ctx, { x: origem.x + Math.cos(a) * r, y: origem.y + Math.sin(a) * r * 0.5 - 12 * u * sem[i * 2 + 1] }, a + Math.PI / 2, 16 * Math.min(1, u * 2), 0.8, i % 3 ? ROSA_B : ROSA_A, ROSA_A, 0.62) } },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 54, 40, LUZ_ROSA, 0.5, 0.6 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 40 * 4), p = pe(alvo), some = 1 - rampaDoTempo(ms, 2150, 2650)
      // Tapete: as petalas pousam em espiral, na ordem em que cairam.
      for (let i = 0; i < 40; i++) { const g = saida(rampaDoTempo(ms, 520 + i * 28, 640 + i * 28)) * some, a = i * 0.72 + sem[i * 4], r = 14 + i * 1.6 + 6 * sem[i * 4 + 1]; if (g > 0.05) folha(ctx, polar(p, a, r, 0.48), sem[i * 4 + 2] * TAU, 12 * g, 0.75, i % 3 ? ROSA_B : ROSA_A, ROSA_A, 0.62) }
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, 100, 1500); if (t !== null) clarao(ctx, pe(alvo), 78, 35, LUZ_ROSA, 0.65, 0.45 * sobeDesce(t, 0.2, 0.4)) },
    duracaoDoChao: 2660, margemDoChao: { cima: 46, baixo: 50, lados: 92 },
    cena: cenaDe({ tinta: '#240a20', escuro: 0.42, bate: [PD], tremor: 3, clarao: 0.32, cor: '#ffe4f2', solta: 950, fim: 1550 }),
  },
})

// ---------------------------------------------------------------------------
// POWER WHIP: cipos trancados. A onda nasce na mao, corre pelo chicote e estala
// na ponta.
// ---------------------------------------------------------------------------

const PW = 300
const SEIVA = rampa('#ffffff', '#f4ffb0', '#9ce03c', '#2c7a1c')
const CIPO = ['#0f2a12', '#2c6a24', '#54a834', '#a4e04c', '#f6ffc4'] as const
const FOLHA_A: Tons = [CIPO[0], CIPO[1], CIPO[2], CIPO[3]]
/** O chicote: `u` 0 na mao, 1 na ponta. A onda viaja de 0 a 1 e a ponta so estica quando ela chega. */
function chicote(c: ContextoVfx): Ponto[] {
  const { ms, origem, alvo, angulo } = c, s = Math.cos(angulo) > -0.01 ? -1 : 1, D = Math.hypot(alvo.x - origem.x, alvo.y - origem.y) + 14
  const corre = rampaDoTempo(ms, 40, PW), volta = entrada(rampaDoTempo(ms, 440, 680)), n = angulo + Math.PI / 2
  return Array.from({ length: 33 }, (_, i) => {
    const u = i / 32, atras = limitar((corre * 1.36 - u) * 3)
    // Antes da onda: enrolado pra tras e pro alto. Depois: reto no alvo.
    const mole = polar(polar(origem, angulo, 26 * Math.sin(u * 5)), n, s * (u * 78 + 9 * Math.sin(u * 6))), reto = polar(origem, angulo, 6 + D * u)
    const q = mistura(mole, reto, atras * atras * (3 - 2 * atras)), o = 30 * Math.exp(-(((u - corre) / 0.16) ** 2)) * (1 - rampaDoTempo(ms, PW, PW + 60)) + 5 * Math.sin(u * 12 - ms * 0.05) * Math.exp(-Math.max(0, ms - PW) * 0.008) * u * (ms > PW ? 1 : 0)
    return mistura(polar(q, n, s * o), polar(origem, n, s * 10), volta)
  })
}
/** Tranca: tres cipos que se cruzam em volta do eixo. */
function tranca(ctx: Ctx, l: readonly Ponto[], w: number, sem: readonly number[]): void {
  if (l.length < 4 || w < 1) return
  const N = l.length - 1, fio = (f: number) => l.map((p, i) => { const q = l[Math.min(N, i + 1)], o = l[Math.max(0, i - 1)], n = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2; return polar(p, n, Math.sin(i * 0.85 + f) * w * 0.42 * (1.05 - i / N * 0.7)) })
  const fino = (u: number) => 1.05 - 0.78 * u
  fita(ctx, fio(0), w, [[CIPO[0], 1.5], [CIPO[1], 1]], fino); fita(ctx, fio(2.1), w, [[CIPO[0], 1.4], [CIPO[2], 1]], fino); fita(ctx, fio(4.2), w * 0.8, [[CIPO[0], 1.4], [CIPO[2], 1], [CIPO[3], 0.5]], fino)
  for (let i = 3; i < N - 2; i += 6) { const a = Math.atan2(l[i + 1].y - l[i].y, l[i + 1].x - l[i].x), s = i % 8 > 3 ? 1 : -1; folha(ctx, polar(l[i], a + s * 1.1, w * 0.9), a + s * 0.9, 8 + 4 * sem[i % sem.length], 0.8, FOLHA_A, FOLHA_A, 0.5) }
}
function powerWhip(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 12), semAg = sortear(rng, 18 * POR_AGULHA), semF = sortear(rng, 16 * 4), semD = sortear(rng, 10 * POR_DETRITO)
  if (ms < 900) tranca(ctx, chicote(c), 11 * (1 - 0.35 * rampaDoTempo(ms, 200, PW)) * (1 - entrada(rampaDoTempo(ms, 580, 690))), sem)
  // O estalo: estrela fina, atravessada no rumo do chicote.
  const t = janela(ms, PW, 200)
  if (t !== null) for (const [cor, k] of [[CIPO[1], 1.12], [CIPO[3], 1], [CIPO[4], 0.62]] as const) forma(ctx, cor, estrela(alvo, 66 * k * (1 - t) ** 0.6, 6, 0.2, angulo + 0.4))
  agulhas(ctx, alvo, (ms - PW) / 240, semAg, 94, [CIPO[2], CIPO[4]]); detritos(ctx, ms, pe(alvo), PW, semD, { vel: 0.46, tam: 5, vida: 740, abre: 2.8, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
  for (let i = 0; i < 16; i++) { const s = semF.slice(i * 4, i * 4 + 4), idade = ms - PW - s[0] * 80, f = idade / (700 + 500 * s[1]); if (idade < 0 || f >= 1) continue; const a = s[2] * TAU, d = em(s[3], 24, 72) * (1 - Math.exp(-idade * 0.006)); folha(ctx, { x: alvo.x + Math.cos(a) * d + 8 * f * Math.sin(idade * 0.007 + i), y: alvo.y + Math.sin(a) * d * 0.7 + 30 * f * f }, a + Math.sin(idade * 0.006 + i), 14 * (1 - f ** 4), Math.cos(idade * 0.008 + i), FOLHA_A, FOLHA_A, 0.5) }
}
function powerWhipLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 34 * POR_FAISCA), l = chicote(c)
  if (ms < PW) { const i = Math.round(32 * rampaDoTempo(ms, 40, PW)); clarao(ctx, l[i], 34, 34, SEIVA, 0.4, 0.75) }
  const f = janela(ms, PW, 360)
  if (f !== null) { clarao(ctx, alvo, 88, 80, SEIVA, 0.2 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 116 * (1 - f), SEIVA, (1 - f) ** 2, c.angulo + Math.PI / 2) }
  const o = janela(ms, PW, 440)
  if (o !== null) { onda(ctx, pe(alvo), 98, o, 12, SEIVA, 0.85); onda(ctx, alvo, 74, o, 6, SEIVA, 0.7, 1) }
  faiscas(ctx, ms, alvo, PW, semF, 0, TAU, 0.52, SEIVA, 600)
}
const POWER_WHIP = magnifico({
  desenhar: powerWhip, luz: powerWhipLuz, pele: peleDe(CIPO, 'folha', TERRA), duracao: 1000, cauda: 600, impactos: [PW],
  margem: { cima: 96, baixo: 92, lados: 98 },
  palco: {
    // Tres brotos saem do chao, se trancam e o chicote sobe enrolado.
    antecipa: (c) => { const sem = sortear(c.rng, 12), t = c.ms / c.duracao, l = chicote({ ...c, ms: 0 }), n = Math.ceil(33 * saida(limitar(t * 1.2))); tranca(c.ctx, l.slice(0, n).map((p, i) => ({ x: p.x + 2 * Math.sin(c.ms * 0.015 + i * 0.4), y: p.y })), 11 * Math.min(1, t * 3), sem) },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, pe(origem), 48, 24, SEIVA, 0.55, 0.7 * t) },
    chao: (c) => {
      const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1700, 2200))
      if (some <= 0) return
      rachaduras(ctx, ramos(pe(origem), 26, 6, sem), some, 2.6 * some, CIPO[1]); const k = saida(rampaDoTempo(ms, PW, PW + 80))
      if (k > 0) { vala(ctx, polar(p, angulo, -56), polar(p, angulo, 48), k, 15 * some, sem, [TERRA[0], TERRA[1], TERRA[2]]); rachaduras(ctx, ramos(p, 62, 6, sem), k, 2.4 * some, TERRA[0]) }
      poeira(ctx, p, 70, rampaDoTempo(ms, PW, PW + 520), sem.slice(0, 27), 8, TERRA)
    },
    duracaoDoChao: 2210, margemDoChao: { cima: 50, baixo: 56, lados: 80 },
    cena: cenaDe({ tinta: '#06180a', escuro: 0.46, bate: [PW], tremor: 4.6, clarao: 0.42, cor: '#f0ffc8', solta: 600, fim: 1100 }),
  },
})

// ---------------------------------------------------------------------------
// CRABHAMMER: uma pinca de agua macica fecha com o peso da mare e estoura em
// coroa de respingo.
// ---------------------------------------------------------------------------

const CH = 220, CH_ESTOURA = 330
const MAR = rampa('#ffffff', '#c8f8ff', '#3cb8f4', '#0c4a9c')
const AGUA = ['#0a2458', '#1a64c8', '#38acf0', '#a4ecff', '#ffffff'] as const
/** A pinca no eixo do golpe, com o encontro das pontas em (0,0). `abre` 0..1. */
function pinca(ctx: Ctx, abre: number, ms: number): void {
  for (const s of [1, -1]) {
    ctx.save(); ctx.translate(-62, 0); ctx.rotate(s * abre * 0.62)
    const l = Array.from({ length: 19 }, (_, i) => { const u = i / 18; return { x: 66 * u - 6 * u * u, y: s * (Math.sin(Math.PI * u ** 0.85) * 31 + 1.5 * Math.sin(u * 10 - ms * 0.03)) } })
    fita(ctx, l, 33, [[AGUA[0], 1.12], [AGUA[1], 1], [AGUA[2], 0.72]], (u) => Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.75)
    // Dentes por dentro e uma faixa de luz por fora.
    for (let i = 7; i < 16; i += 2) { const p = l[i]; forma(ctx, AGUA[0], [{ x: p.x - 5, y: p.y - s * 8 }, { x: p.x + 6, y: p.y - s * 8 }, { x: p.x + 1, y: p.y - s * 19 }]); forma(ctx, AGUA[3], [{ x: p.x - 3.4, y: p.y - s * 8 }, { x: p.x + 4.4, y: p.y - s * 8 }, { x: p.x + 0.8, y: p.y - s * 16 }]) }
    fita(ctx, l.map((p) => ({ x: p.x, y: p.y + s * 6 })), 9, [[AGUA[3], 1], [AGUA[4], 0.5]]); ctx.restore()
  }
  disco(ctx, { x: -62, y: 0 }, 13, AGUA[0]); disco(ctx, { x: -62, y: 0 }, 11, AGUA[1]); disco(ctx, { x: -64, y: -2 }, 6, AGUA[3])
}
function crabhammer(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semE = sortear(rng, 15 * 3), semB = sortear(rng, 16 * POR_BAFORADA), semAg = sortear(rng, 14 * POR_AGULHA), semG = sortear(rng, 16 * 4)
  if (ms < CH_ESTOURA + 30) {
    const q = mistura(polar(origem, angulo, 50), polar(alvo, angulo, 8), saida(rampaDoTempo(ms, 0, 130))), abre = ms < CH ? 1 + 0.35 * saida(rampaDoTempo(ms, 0, 110)) - 1.35 * entrada(rampaDoTempo(ms, 110, CH)) : 0.05 * Math.sin((ms - CH) * 0.12)
    noEixo(ctx, q, angulo, () => pinca(ctx, abre, ms), 0.88 + 0.1 * Math.sin(Math.PI * rampaDoTempo(ms, CH, CH + 100)))
  }
  // Coroa: linguas de agua que sobem, dobram pra fora e pingam.
  const t = janela(ms, CH + 20, 620), p = pe(alvo)
  estouro(ctx, ms, alvo, CH_ESTOURA, semB, { R: 46, tam: 13, vida: 480, achata: 0.6, tons: () => [AGUA[0], AGUA[1], AGUA[2], AGUA[3]] })
  if (t !== null) {
    const l = Array.from({ length: 15 }, (_, i) => ({ a: (i + semE[i * 3] * 0.6) / 15 * TAU, h: em(semE[i * 3 + 1], 44, 78), i })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a))
    for (const q of l) { const h = q.h * Math.sin(Math.PI * Math.min(1, t * 1.05) ** 0.7), R = 28 + 34 * saida(t), o = polar(p, q.a, R, 0.42), w = 19 * (1 - t); if (h > 3) fita(ctx, Array.from({ length: 9 }, (_, j) => { const u = j / 8; return { x: o.x + Math.cos(q.a) * 26 * u * u, y: o.y - h * Math.sin(u * 2) / Math.sin(1.57) } }), w, [[AGUA[0], 1.35], [AGUA[1], 1], [AGUA[2], 0.7], [AGUA[4], 0.26]], (u) => (1 - u) ** 0.5 * Math.min(1, u * 6 + 0.4)) }
  }
  agulhas(ctx, alvo, (ms - CH) / 200, semAg, 90, [AGUA[2], AGUA[4]], angulo + Math.PI / 2, TAU)
  for (let i = 0; i < 16; i++) { const s = semG.slice(i * 4, i * 4 + 4), idade = ms - CH - s[0] * 90; if (idade < 0 || idade > 760) continue; const x = alvo.x + (s[1] - 0.5) * 0.36 * idade, y = alvo.y - em(s[2], 0.18, 0.34) * idade + 0.00055 * idade * idade; if (y < p.y + 24) { disco(ctx, { x, y }, 3.4 * s[3] + 2.6, AGUA[0]); disco(ctx, { x, y }, 3.4 * s[3] + 1.4, AGUA[2]); disco(ctx, { x: x - 0.8, y: y - 0.9 }, 1.3, AGUA[4]) } }
}
function crabhammerLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semF = sortear(rng, 34 * POR_FAISCA), f = janela(ms, CH, 380)
  if (f !== null) { clarao(ctx, alvo, 90, 80, MAR, 0.2 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 112 * (1 - f), MAR, (1 - f) ** 2, angulo + Math.PI / 2) }
  for (const [t0, R] of [[CH, 106], [CH + 110, 80]] as const) { const o = janela(ms, t0, 520); if (o !== null) onda(ctx, pe(alvo), R, o, 13, MAR, 0.85) }
  faiscas(ctx, ms, alvo, CH, semF, -Math.PI / 2, 4, 0.48, MAR, 640)
}
const CRABHAMMER = magnifico({
  desenhar: crabhammer, luz: crabhammerLuz, pele: peleDe(AGUA, 'gota', TERRA), duracao: 950, cauda: 300, impactos: [CH],
  margem: { cima: 98, baixo: 86, lados: 104 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao, k = recuo(limitar(t * 1.3)); noEixo(ctx, polar(origem, angulo, 50), angulo, () => pinca(ctx, 0.35 + 0.65 * t + 0.12 * Math.sin(ms * 0.03), ms), k * 0.88) },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao, p = polar(origem, angulo, 20); convergeLuz(ctx, p, 64, t, sem, MAR, 1.2); clarao(ctx, p, 50, 46, MAR, 0.55, 0.55 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), seca = entrada(rampaDoTempo(ms, 1500, 2300)), k = saida(rampaDoTempo(ms, CH, CH + 260)) * (1 - seca)
      if (k <= 0) return
      rachaduras(ctx, ramos(p, 74, 7, sem), saida(rampaDoTempo(ms, CH, CH + 110)) * (1 - seca), 2.6, TERRA[0]); mancha(ctx, p, 68, k, sem, AGUA[0]); mancha(ctx, p, 64, k, sem, AGUA[1]); mancha(ctx, { x: p.x - 3, y: p.y - 2 }, 44, k, sem, AGUA[2])
      for (let i = 0; i < 2; i++) { const u = (ms * 0.0011 + i * 0.5) % 1; tracar(ctx, arco(p, 58 * u * k, 25 * u * k, 0, TAU, 26), AGUA[3], 1.8 * (1 - u)) }
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, CH, 1300); if (t !== null) clarao(ctx, pe(alvo), 70, 32, MAR, 0.6, 0.45 * (1 - t)) },
    duracaoDoChao: 2310, margemDoChao: { cima: 44, baixo: 54, lados: 84 },
    cena: cenaDe({ tinta: '#041230', escuro: 0.48, bate: [CH], tremor: 5, clarao: 0.42, cor: '#d4f6ff', solta: 620, fim: 1150 }),
  },
})

// ---------------------------------------------------------------------------
// EGG BOMB: um ovo gigante cai em arco, trinca, faz um instante de silencio... e
// estoura. No chao fica um ovo frito em brasa.
// ---------------------------------------------------------------------------

const EB = 300, EB_CAI = 165
const GEMA = rampa('#ffffff', '#fff4a0', '#ffb01c', '#c0400c')
const OVO = ['#5a3a2c', '#d8b894', '#f6e4c4', '#fffaf0', '#ffffff'] as const
const YEMA = ['#7c2408', '#f07810', '#ffb81c', '#ffe870'] as const
const FUMO: Tons = ['#4a3c38', '#8a766a', '#c4b09c', '#f0e4d0']
const pontosDoOvo = (r: number, e = 0): Ponto[] => Array.from({ length: 30 }, (_, i) => { const a = i / 30 * TAU, y = Math.sin(a); return { x: Math.cos(a) * (r * (0.8 + 0.1 * y) + e), y: y * (r + e) } })
function ovo(ctx: Ctx, p: Ponto, r: number, giro: number, trinca: number, sem: readonly number[]): void {
  if (r < 2) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(giro)
  forma(ctx, OVO[0], pontosDoOvo(r, 1.8)); forma(ctx, OVO[1], pontosDoOvo(r)); ctx.translate(-r * 0.08, -r * 0.08); forma(ctx, OVO[2], pontosDoOvo(r * 0.86)); ctx.translate(-r * 0.1, -r * 0.12); forma(ctx, OVO[3], pontosDoOvo(r * 0.56)); disco(ctx, { x: -r * 0.16, y: -r * 0.3 }, r * 0.13, OVO[4]); ctx.translate(r * 0.18, r * 0.2)
  for (let i = 0; i < 5; i++) disco(ctx, { x: (sem[i] - 0.5) * r * 1.1, y: (sem[i + 5] - 0.3) * r }, r * 0.07, OVO[1])
  if (trinca > 0) for (const s of [-1, 1]) { const l = Array.from({ length: 7 }, (_, i) => ({ x: s * i / 6 * r * 0.84, y: (i % 2 ? 1 : -1) * r * 0.13 * (0.6 + sem[i]) })); tracar(ctx, l.slice(0, Math.max(2, Math.ceil(7 * trinca))), YEMA[0], 3.4); tracar(ctx, l.slice(0, Math.max(2, Math.ceil(7 * trinca))), YEMA[2], 1.6) }
  ctx.restore()
}
const ovoEm = (c: ContextoVfx): Ponto => { const u = rampaDoTempo(c.ms, 0, EB_CAI), a = { x: c.origem.x, y: c.origem.y - 44 }, m = mistura(a, { x: c.alvo.x, y: c.alvo.y - 5 }, u); return { x: m.x, y: m.y - 44 * Math.sin(Math.PI * u) } }
function eggBomb(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 12), semB = sortear(rng, 20 * POR_BAFORADA), semC = sortear(rng, 14 * 4), semAg = sortear(rng, 16 * POR_AGULHA)
  if (ms < EB) {
    const q = ovoEm(c), pousa = janela(ms, EB_CAI, 60), incha = 1 + 0.16 * entrada(rampaDoTempo(ms, EB - 60, EB))
    ovo(ctx, { x: q.x + (ms > EB - 70 ? 1.6 * Math.sin(ms * 0.4) : 0), y: q.y + (pousa === null ? 0 : 3 * Math.sin(Math.PI * pousa)) }, 24 * incha, ms < EB_CAI ? 6.28 * rampaDoTempo(ms, 0, EB_CAI) : 0.05 * Math.sin(ms * 0.1), rampaDoTempo(ms, EB_CAI, EB - 40), sem)
    return
  }
  estouro(ctx, ms, alvo, EB, semB, { R: 56, tam: 19, vida: 680, sobe: 28, tons: (f) => f < 0.36 ? [YEMA[0], YEMA[1], YEMA[2], YEMA[3]] : FUMO })
  // Cascas: meias-luas quebradas que voam e giram.
  for (let i = 0; i < 14; i++) {
    const s = semC.slice(i * 4, i * 4 + 4), idade = ms - EB, f = idade / (760 + 260 * s[0])
    if (f >= 1) continue
    const a = i / 14 * TAU + s[1] * 0.4, v = em(s[2], 0.16, 0.34), x = alvo.x + Math.cos(a) * v * idade * (1 - f * 0.35), y = Math.min(pe(alvo).y + 18, alvo.y + Math.sin(a) * v * idade * 0.8 - 0.1 * idade + 0.00042 * idade * idade), r = em(s[3], 8, 14) * (1 - f ** 4)
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + idade * 0.012 * (s[1] - 0.5) * 3)
    const casca = (e: number): Ponto[] => [{ x: -r - e, y: 0 }, { x: -r * 0.7 - e, y: -r * 0.6 - e }, { x: 0, y: -r * 0.85 - e }, { x: r * 0.7 + e, y: -r * 0.6 - e }, { x: r + e, y: 0 }, { x: r * 0.5, y: -r * 0.2 + e }, { x: r * 0.1, y: r * 0.12 + e }, { x: -r * 0.4, y: -r * 0.25 + e }]
    forma(ctx, OVO[0], casca(1.4)); forma(ctx, OVO[i % 2 ? 2 : 1], casca(0)); ctx.scale(0.6, 0.6); ctx.translate(-r * 0.2, -r * 0.5); forma(ctx, OVO[3], casca(0)); ctx.restore()
  }
  agulhas(ctx, alvo, (ms - EB) / 220, semAg, 98, [YEMA[1], OVO[4]])
}
function eggBombLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 38 * POR_FAISCA)
  const s = janela(ms, EB_CAI, EB - EB_CAI)
  if (s !== null) clarao(ctx, ovoEm(c), 40, 40, GEMA, 0.4, 0.7 * s * s)
  const f = janela(ms, EB, 460)
  if (f !== null) { clarao(ctx, alvo, 104, 94, GEMA, 0.2 + 0.7 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 108 * (1 - f), GEMA, (1 - f) ** 2) }
  const o = janela(ms, EB, 500)
  if (o !== null) onda(ctx, pe(alvo), 108, o, 14, GEMA, 0.9)
  faiscas(ctx, ms, alvo, EB, semF, 0, TAU, 0.5, GEMA, 720)
}
const EGG_BOMB = magnifico({
  desenhar: eggBomb, luz: eggBombLuz, pele: peleDe(OVO, 'impacto', YEMA, FUMO, TERRA), duracao: 1150, cauda: 300, impactos: [EB],
  margem: { cima: 126, baixo: 82, lados: 100 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 12), t = ms / duracao, k = recuo(limitar(t * 1.5)); ovo(ctx, { x: origem.x, y: origem.y - 44 - 4 * Math.abs(Math.sin(ms * 0.012)) }, 24 * k, 0.16 * Math.sin(ms * 0.02) * t, 0, sem) },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, { x: origem.x, y: origem.y - 44 }, 48, 48, GEMA, 0.5, 0.5 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = entrada(rampaDoTempo(ms, 1950, 2500))
      if (ms < EB) { sombra(ctx, { x: ovoEm(c).x, y: mistura(pe(c.origem), p, rampaDoTempo(ms, 0, EB_CAI)).y }, 19, TERRA[0]); return }
      const k = saida(rampaDoTempo(ms, EB, EB + 200)) * (1 - some)
      if (k <= 0) return
      rachaduras(ctx, ramos(p, 82, 7, sem), k, 2.4, TERRA[0]); mancha(ctx, p, 70, k, sem, OVO[0]); mancha(ctx, p, 67, k, sem, OVO[2]); mancha(ctx, { x: p.x - 2, y: p.y - 1.5 }, 58, k, sem, OVO[4])
      const g = 27 * k, y = p.y - 1; disco(ctx, { x: p.x + 4, y: y + 2 }, g + 1.6, YEMA[0], 0.52); disco(ctx, { x: p.x + 4, y }, g, YEMA[1], 0.52); disco(ctx, { x: p.x + 3, y: y - 1.4 }, g * 0.86, YEMA[2], 0.5); disco(ctx, { x: p.x - 4, y: y - 5 }, g * 0.3, YEMA[3], 0.5)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, EB, 1500); if (t !== null) clarao(ctx, pe(alvo), 56, 27, GEMA, 0.5, 0.6 * (1 - t) * (0.85 + 0.15 * Math.sin(ms * 0.02))) },
    duracaoDoChao: 2510, margemDoChao: { cima: 46, baixo: 56, lados: 94 },
    cena: cenaDe({ tinta: '#1c1006', escuro: 0.46, bate: [EB], tremor: 5, clarao: 0.48, cor: '#fff2b8', solta: 640, fim: 1200 }),
  },
})

export const JARDIM: Familia = { single: { petal_dance: PETAL_DANCE, power_whip: POWER_WHIP, crabhammer: CRABHAMMER, egg_bomb: EGG_BOMB }, area: {} }
