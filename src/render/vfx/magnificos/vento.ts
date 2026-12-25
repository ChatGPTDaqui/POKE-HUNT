// HURRICANE e AEROBLAST: o olho do furacao e a broca de ar.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, arco, clarao, convergeLuz, detritos, em, entrada, faiscas, fita, janela, lente, limitar, luzDe, magnifico, mancha, nuvem, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, saida, sobeDesce, sortear, TAU, vala, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { noEixo } from './investida'
import { cenaDe, pedra, peleDe } from './pecas'
import { folha } from './mata'
type Ctx = CanvasRenderingContext2D
const TERRA: Tons = ['#2a1c18', '#5a4236', '#8c6c54', '#c8a884']

// ---------------------------------------------------------------------------
// HURRICANE: visto de cima. No meio, o olho, calmo e claro, com o alvo dentro;
// em volta, a parede gira e carrega folhas e pedras.
// ---------------------------------------------------------------------------

const HU = 220, HU_FIM = 960, BRACOS = 6, ORBITA = 12
const CEU_CLARO = rampa('#ffffff', '#dcfff4', '#6cd4d0', '#28508c')
const VEU = ['#123048', '#2c6c88', '#60b4bc', '#b4ece0', '#ffffff'] as const
const MATO: Tons = ['#14301c', '#2c6c30', '#5cac44', '#a8dc6c']
/** Abre na chegada, gira forte e se solta pra fora no fim. */
const paredeDoOlho = (ms: number) => ({ k: saida(rampaDoTempo(ms, 20, HU + 60)), solta: entrada(rampaDoTempo(ms, HU_FIM - 220, HU_FIM + 120)), giro: ms * 0.0088 })
function braco(p: Ponto, i: number, ms: number, dentro: number, fora: number, volta: number): Ponto[] {
  const { k, solta, giro } = paredeDoOlho(ms)
  return Array.from({ length: 17 }, (_, j) => { const u = j / 16, r = (em(u, dentro, fora) + 34 * solta) * k; return polar({ x: p.x, y: p.y + 6 - 15 * u * k }, giro + i / BRACOS * TAU - u * volta, r, 0.6) })
}
function hurricane(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semO = sortear(rng, ORBITA * 4), semN = sortear(rng, 24), semAg = sortear(rng, 14 * POR_AGULHA), { k, solta, giro } = paredeDoOlho(ms), vivo = 1 - solta
  if (k > 0 && vivo > 0.02) {
    // Nuvens na borda, por tras; bracos por cima. O olho fica vazio.
    nuvem(ctx, semN.map((s, i) => { const q = polar({ x: alvo.x, y: alvo.y - 6 }, i / 24 * TAU + giro * 0.55, (em(s, 56, 70) + 26 * solta) * k, 0.62); return { x: q.x, y: q.y, r: em(semN[(i + 7) % 24], 6, 11) * k * vivo, f: 0.5 } }), [VEU[0], VEU[1], VEU[2], VEU[3]])
    for (let i = 0; i < BRACOS; i++) fita(ctx, braco(alvo, i, ms, 32, 72, 1.9), 15 * vivo, [[VEU[0], 1.2], [VEU[1], 1], [VEU[2], 0.7], [VEU[3], 0.36]], (u) => Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)) ** 0.8)
    for (let i = 0; i < BRACOS; i++) fita(ctx, braco(alvo, i + 0.5, ms * 1.12, 31, 60, 1.5), 7 * vivo, [[VEU[1], 1.2], [VEU[4], 0.8]])
  }
  for (let i = 0; i < ORBITA; i++) {
    const s = semO.slice(i * 4, i * 4 + 4), chega = saida(limitar((ms - 60 - s[0] * 180) / 220)), voa = Math.max(0, ms - HU_FIM + 180), a = s[1] * TAU + ms * em(s[2], 0.009, 0.013), r = (em(s[2], 66, 42) + voa * 0.12) * chega, f = voa / 700
    if (chega <= 0 || f >= 1) continue
    const q = polar({ x: alvo.x, y: alvo.y - 8 - 12 * Math.sin(ms * 0.008 + i) }, a, r, 0.6)
    if (i % 3 === 0) pedra(ctx, q, 5.4 * (1 - f), ms * 0.01 + i, TERRA); else folha(ctx, q, a + Math.PI / 2 + 0.4 * Math.sin(ms * 0.02 + i), 14 * (1 - f), Math.cos(ms * 0.014 + i), MATO, MATO, 0.5)
  }
  agulhas(ctx, alvo, (ms - HU) / 190, semAg, 84, [VEU[2], VEU[4]])
}
function hurricaneLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 30 * POR_FAISCA), g = janela(ms, 100, HU_FIM), { giro, k } = paredeDoOlho(ms)
  if (g !== null) {
    const a = sobeDesce(g, 0.15, 0.25); clarao(ctx, alvo, 38, 32, CEU_CLARO, 0.35, 0.42 * a)
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = luzDe(CEU_CLARO, 0.25, 0.6 * a); ctx.lineWidth = 2; ctx.beginPath(); for (const p of arco({ x: alvo.x, y: alvo.y + 3 }, 35 * k, 21 * k, giro * 1.4 + i * 2.1, giro * 1.4 + i * 2.1 + 1.2)) ctx.lineTo(p.x, p.y); ctx.stroke() }
  }
  const f = janela(ms, HU, 340)
  if (f !== null) { clarao(ctx, alvo, 86, 74, CEU_CLARO, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, alvo, 88 * (1 - f), CEU_CLARO, (1 - f) ** 2) }
  for (const [t0, R] of [[HU, 100], [HU_FIM - 120, 118]] as const) { const o = janela(ms, t0, 500); if (o !== null) onda(ctx, pe(alvo), R, o, 11, CEU_CLARO, 0.75) }
  faiscas(ctx, ms, alvo, HU, semF, 0, TAU, 0.44, CEU_CLARO, 600)
}
const HURRICANE = magnifico({
  desenhar: hurricane, luz: hurricaneLuz, pele: peleDe(VEU, 'pena', TERRA, MATO), duracao: 1350, cauda: 400, impactos: [HU],
  margem: { cima: 88, baixo: 80, lados: 108 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; for (let i = 0; i < 4; i++) { const a = ms * 0.012 + i * TAU / 4; fita(ctx, Array.from({ length: 12 }, (_, j) => polar({ x: origem.x, y: origem.y + 10 - j * 1.6 }, a - j * 0.16, em(j / 11, 20, 50) * saida(t), 0.5)), 9 * t, [[VEU[0], 1.25], [VEU[2], 1], [VEU[4], 0.4]]) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao; convergeLuz(ctx, origem, 72, t, sem, CEU_CLARO, 2.4, 0.6); clarao(ctx, origem, 48, 42, CEU_CLARO, 0.5, 0.5 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1550, 2150)), k = saida(rampaDoTempo(ms, 60, 500)) * some
      if (k <= 0.02) return
      // Sulcos em espiral: o vento risca o chao em volta do olho.
      mancha(ctx, p, 84, k, sem, TERRA[1]); mancha(ctx, p, 38, k, sem.slice(20), TERRA[2])
      for (let i = 0; i < 5; i++) fita(ctx, Array.from({ length: 14 }, (_, j) => polar(p, i * TAU / 5 + sem[i] - j * 0.15, em(j / 13, 38, 78) * k, 0.45)), 5 * k, [[TERRA[0], 1], [TERRA[2], 0.35]])
      poeira(ctx, p, 86, rampaDoTempo(ms, 120, 1100), sem.slice(0, 36), 8, TERRA)
    },
    duracaoDoChao: 2160, margemDoChao: { cima: 48, baixo: 54, lados: 94 },
    cena: cenaDe({ tinta: '#081c28', escuro: 0.46, bate: [HU], tremor: 3.6, clarao: 0.32, cor: '#e0fff8', solta: 950, fim: 1600 }),
  },
})

// ---------------------------------------------------------------------------
// AEROBLAST: um sopro tao comprimido que vira broca. Por dentro, vacuo escuro.
// O estrondo so chega depois.
// ---------------------------------------------------------------------------

const AE = 280, AE_ESTRONDO = 640, AE_FIM = 820
const BRANCO = rampa('#ffffff', '#e8f0ff', '#8ca8ff', '#3838a0')
const AR = ['#14143c', '#3c48a0', '#7c98ec', '#c8dcff', '#ffffff'] as const
/** Uma volta da rosca: `f` = fase. So a metade `frente` do parafuso. */
function rosca(ctx: Ctx, D: number, de: number, ate: number, ms: number, f: number, R: number, frente: boolean): void {
  const N = 64, onde = (u: number) => u * 19 - ms * 0.04 + f, raio = (u: number) => R * Math.min(1, 0.3 + u * 1.5) * Math.min(1, (1 - u) * 5 + 0.06)
  let l: Ponto[] = []
  const solta = () => { if (l.length > 3) fita(ctx, l, 7.4 * R / 24, frente ? [[AR[0], 1.4], [AR[2], 1], [AR[3], 0.66], [AR[4], 0.3]] : [[AR[0], 1.2], [AR[1], 1]], (u) => 0.35 + 0.65 * Math.sin(Math.PI * u)); l = [] }
  for (let i = 0; i <= N; i++) { const u = i / N, a = onde(u); if (u >= de && u <= ate && Math.cos(a) > -0.08 === frente) l.push({ x: u * D + Math.cos(a) * 5, y: Math.sin(a) * raio(u) }); else solta() }
  solta()
}
function aeroblast(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semAg = sortear(rng, 18 * POR_AGULHA), semD = sortear(rng, 12 * POR_DETRITO), D = Math.hypot(alvo.x - origem.x, alvo.y - origem.y) + 20
  const ate = entrada(rampaDoTempo(ms, 20, AE)), de = entrada(rampaDoTempo(ms, AE_ESTRONDO, AE_FIM)), R = 24 * (1 + 0.16 * Math.sin(Math.PI * rampaDoTempo(ms, AE, AE + 160)))
  if (ate > 0.04 && de < 0.96) noEixo(ctx, polar(origem, angulo, 8), angulo, () => {
    for (const f of [0, TAU / 3, 2 * TAU / 3]) rosca(ctx, D, de, ate, ms, f, R, false)
    // O vacuo: um fuso escuro no miolo.
    fita(ctx, Array.from({ length: 13 }, (_, i) => ({ x: em(i / 12, de, ate) * D, y: 0 })), 15, [[AR[1], 1.25], [AR[0], 1], ['#06061c', 0.6]], (u) => Math.min(1, u * 4 + 0.2) * Math.min(1, (1 - u) * 6))
    for (const f of [0, TAU / 3, 2 * TAU / 3]) rosca(ctx, D, de, ate, ms, f, R, true)
  })
  agulhas(ctx, alvo, (ms - AE) / 220, semAg.slice(0, 18), 84, [AR[2], AR[4]], angulo, 4); agulhas(ctx, alvo, (ms - AE_ESTRONDO) / 260, semAg.slice(18), 112, [AR[1], AR[4]])
  detritos(ctx, ms, pe(alvo), AE_ESTRONDO, semD, { vel: 0.5, tam: 5, vida: 760, abre: 3, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
}
function aeroblastLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 44 * POR_FAISCA), D = Math.hypot(alvo.x - origem.x, alvo.y - origem.y)
  if (ms > 20 && ms < AE_FIM) { const u = entrada(rampaDoTempo(ms, 20, AE)); rastro(ctx, polar(origem, angulo, D * u), origem, 36, BRANCO, 0.4 * (1 - rampaDoTempo(ms, AE_ESTRONDO, AE_FIM))); if (ms < AE) clarao(ctx, polar(origem, angulo, D * u), 32, 32, BRANCO, 0.3, 0.8) }
  const f = janela(ms, AE, 300)
  if (f !== null) clarao(ctx, alvo, 74, 70, BRANCO, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.5)
  // Aneis de choque atravessados no caminho, um atras do outro: a barreira do som.
  for (let i = 0; i < 4; i++) { const t = janela(ms, AE_ESTRONDO + i * 45, 420); if (t === null) continue; const p = polar(origem, angulo, D * (1 - i * 0.24)), r = (68 - i * 11) * saida(t); ctx.strokeStyle = luzDe(BRANCO, 0.1 + 0.6 * t, (1 - t) ** 1.2); ctx.lineWidth = 8 * (1 - t) + 0.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.42, r, angulo, 0, TAU); ctx.stroke() }
  const e = janela(ms, AE_ESTRONDO, 420)
  if (e !== null) { clarao(ctx, alvo, 100, 92, BRANCO, 0.2 + 0.7 * e, 0.8 * (1 - e) ** 1.6); lente(ctx, alvo, 122 * (1 - e), BRANCO, (1 - e) ** 2, angulo + Math.PI / 2); onda(ctx, pe(alvo), 114, e, 14, BRANCO, 0.9) }
  faiscas(ctx, ms, alvo, AE, semF.slice(0, 64), angulo, 2.4, 0.5, BRANCO, 460); faiscas(ctx, ms, alvo, AE_ESTRONDO, semF.slice(64), 0, TAU, 0.56, BRANCO, 620)
}
const AEROBLAST = magnifico({
  desenhar: aeroblast, luz: aeroblastLuz, pele: peleDe(AR, 'pena', TERRA, ['#06061c']), duracao: 1200, cauda: 500, impactos: [AE],
  margem: { cima: 98, baixo: 90, lados: 104 },
  palco: {
    // O ar em volta e sugado: fitas giram pra dentro do bico.
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao, p = polar(origem, angulo, 14); for (let i = 0; i < 5; i++) { const u = (t * 2 + i / 5) % 1, a = i * TAU / 5 + ms * 0.008; fita(ctx, Array.from({ length: 11 }, (_, j) => polar(p, a + j * 0.17, (62 * (1 - u) + 4) * (1 - j * 0.05), 0.8)), 8 * Math.sin(Math.PI * u), [[AR[0], 1.3], [AR[2], 1], [AR[4], 0.4]]) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 24 * 3), t = ms / duracao, p = polar(origem, angulo, 14); convergeLuz(ctx, p, 86, t, sem, BRANCO, 1.8); clarao(ctx, p, 34 * t + 6, 34 * t + 6, BRANCO, 0.2, 0.8 * t) },
    chao: (c) => {
      const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1700, 2250)), k = entrada(rampaDoTempo(ms, 20, AE))
      if (k <= 0 || some <= 0) return
      vala(ctx, polar(pe(origem), angulo, 14), polar(p, angulo, 30), k, 22 * some, sem, [TERRA[0], TERRA[1], TERRA[2]]); rachaduras(ctx, ramos(p, 80, 8, sem), saida(rampaDoTempo(ms, AE_ESTRONDO, AE_ESTRONDO + 120)) * some, 2.6, TERRA[0]); poeira(ctx, p, 88, rampaDoTempo(ms, AE_ESTRONDO, AE_ESTRONDO + 620), sem.slice(0, 33), 9, TERRA)
    },
    duracaoDoChao: 2260, margemDoChao: { cima: 48, baixo: 54, lados: 96 },
    cena: cenaDe({ tinta: '#0a0a2c', escuro: 0.56, bate: [AE, AE_ESTRONDO], tremor: 5.4, clarao: 0.42, cor: '#eef2ff', solta: 780, fim: 1400 }),
  },
})

export const VENTO: Familia = { single: { hurricane: HURRICANE, aeroblast: AEROBLAST }, area: {} }
