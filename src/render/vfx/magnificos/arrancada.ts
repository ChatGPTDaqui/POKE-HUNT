// FLARE BLITZ, BRAVE BIRD, DRAGON RUSH e IRON TAIL: quatro corpos que chegam.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, clarao, convergeLuz, detritos, em, entrada, estouro, faiscas, fita, janela, lente, limitar, luzDe, magnifico, mancha, mistura, onda, pe, poeira, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sombra, sortear, TAU, vala, velocidade, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA,
  type Familia, type Tons,
} from './kit'
import { forma, noEixo, pts, tracar } from './investida'
import { cenaDe, peleDe } from './pecas'
import { petala } from './rosa'
import { folha } from './mata'
type Ctx = CanvasRenderingContext2D

const TERRA: Tons = ['#2a1c18', '#5a4236', '#8c6c54', '#c8a884']
/** Quem e investida anda da origem ate um pouco alem do alvo. */
const corrida = (c: ContextoVfx, sai: number, bate: number, alem = 10, ms = c.ms) => mistura(c.origem, polar(c.alvo, c.angulo, alem), entrada(rampaDoTempo(ms, sai, bate)))

// ---------------------------------------------------------------------------
// FLARE BLITZ: o corpo veste uma coroa de sol e atropela. A pista inteira pega
// fogo, com um muro de cada lado. O fogo cobra de quem usou.
// ---------------------------------------------------------------------------

const FZ = 280, FZ_SAI = 90, FZ_VOLTA = 620, MURO = 8
const SOL = rampa('#ffffff', '#fff2a0', '#ff8a1c', '#a01418')
const FOGO = ['#4a0a18', '#dc2c18', '#ff8a1c', '#ffd23c', '#ffffff'] as const
const CARVAO: Tons = ['#1a1216', '#38242a', '#5c3a34', '#8c5a44']
/** Coroa: linguas em volta de um corpo, deitadas pra tras pelo vento. */
function coroa(ctx: Ctx, p: Ponto, ang: number, r: number, vento: number, ms: number): void {
  if (r < 3) return
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU + ms * 0.004, q = polar(p, a, r * 0.62), dx = Math.cos(a) - Math.cos(ang) * vento, dy = Math.sin(a) - Math.sin(ang) * vento
    petala(ctx, q, Math.atan2(dy, dx), r * (0.62 + 0.5 * Math.hypot(dx, dy) * (0.8 + 0.2 * Math.sin(ms * 0.04 + i * 2))), r * 0.6, 0.15, ms * 0.02 + i, FOGO)
  }
}
/** Chama i do muro do lado `s`: acende quando a coroa passa. */
const chamaDoMuro = (c: ContextoVfx, i: number, s: number) => {
  const u = (i + 0.6) / MURO, p = polar(mistura(pe(c.origem), polar(pe(c.alvo), c.angulo, 38), u), c.angulo + Math.PI / 2, s * 26)
  return { p, t0: FZ_SAI + (FZ - FZ_SAI + 50) * Math.sqrt(u) }
}
function muros(c: ContextoVfx, sem: readonly number[], frente: boolean): void {
  const l: { p: Ponto; h: number; i: number }[] = []
  for (let i = 0; i < MURO; i++) for (const s of [-1, 1]) {
    const q = chamaDoMuro(c, i, s), t = janela(c.ms, q.t0, 640 + 240 * sem[i + (s > 0 ? 8 : 0)])
    if (t !== null && (q.p.y > c.alvo.y + 6) === frente) l.push({ p: q.p, h: em(sem[i * 2 % 16], 27, 42) * recuo(limitar(t * 7)) * (1 - entrada(rampaDoTempo(t, 0.45, 1))), i: i * 2 + s })
  }
  for (const q of l.sort((a, b) => a.p.y - b.p.y)) petala(c.ctx, q.p, -Math.PI / 2 + 0.14 * Math.sin(c.ms * 0.012 + q.i), q.h, q.h * 0.52, 0.12 * Math.sin(c.ms * 0.01 + q.i * 2), c.ms * 0.022 + q.i, FOGO)
}
function flareBlitz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 16), semB = sortear(rng, 18 * POR_BAFORADA), semAg = sortear(rng, 16 * POR_AGULHA), semD = sortear(rng, 10 * POR_DETRITO)
  muros(c, sem, false)
  if (ms < FZ + 60) { const p = corrida(c, FZ_SAI, FZ), u = rampaDoTempo(ms, FZ_SAI, FZ); coroa(ctx, p, angulo, 25 * (1 - rampaDoTempo(ms, FZ, FZ + 60)), 1.5 * u, ms) }
  estouro(ctx, ms, polar(alvo, angulo, 12), FZ, semB, { R: 46, tam: 17, vida: 640, sobe: 30, tons: (f) => f < 0.42 ? [FOGO[0], FOGO[1], FOGO[2], FOGO[3]] : CARVAO })
  agulhas(ctx, alvo, (ms - FZ) / 220, semAg, 96, [FOGO[2], FOGO[4]], angulo, 4.6); detritos(ctx, ms, pe(alvo), FZ, semD, { vel: 0.5, tam: 5, vida: 760, dir: angulo, abre: 2.4, chao: pe(alvo).y + 14, tons: [CARVAO[0], CARVAO[1], FOGO[2]] })
  muros(c, sem, true)
  // O recuo: a coroa reacende por um instante em quem usou, ja vermelha.
  const v = janela(ms, FZ_VOLTA, 360)
  if (v !== null) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; petala(ctx, polar(origem, a, 9), a * 0.6 - 0.6, 24 * Math.sin(Math.PI * v), 13, 0.2, ms * 0.02 + i, [FOGO[0], FOGO[1], FOGO[2]]) }
}
function flareBlitzLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA)
  if (ms < FZ) { const p = corrida(c, FZ_SAI, FZ); clarao(ctx, p, 58, 54, SOL, 0.35, 0.8); if (ms > FZ_SAI) rastro(ctx, p, corrida(c, FZ_SAI, FZ, 10, ms - 110), 34, SOL, 0.6) }
  const f = janela(ms, FZ, 440)
  if (f !== null) { clarao(ctx, alvo, 98, 88, SOL, 0.2 + 0.7 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 108 * (1 - f), SOL, (1 - f) ** 2, angulo) }
  const o = janela(ms, FZ, 480)
  if (o !== null) onda(ctx, pe(alvo), 104, o, 14, SOL, 0.9)
  faiscas(ctx, ms, alvo, FZ, semF, angulo, 2.6, 0.54, SOL, 760)
  const v = janela(ms, FZ_VOLTA, 300)
  if (v !== null) clarao(ctx, origem, 40, 40, SOL, 0.6, 0.5 * (1 - v))
}
const FLARE_BLITZ = magnifico({
  desenhar: flareBlitz, luz: flareBlitzLuz, pele: peleDe(FOGO, 'chama', CARVAO), duracao: 1150, cauda: 480, impactos: [FZ],
  margem: { cima: 92, baixo: 84, lados: 100 },
  palco: {
    antecipa: (c) => { const t = c.ms / c.duracao; coroa(c.ctx, c.origem, c.angulo, 27 * recuo(limitar(t * 1.4)), 0, c.ms) },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 22 * 3), t = ms / duracao; convergeLuz(ctx, origem, 74, t, sem, SOL, 1.6); clarao(ctx, origem, 30 + 34 * t, 30 + 32 * t, SOL, 0.45, 0.8 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, origem, angulo, rng } = c, sem = sortear(rng, 40), some = 1 - entrada(rampaDoTempo(ms, 1900, 2450)), k = rampaDoTempo(ms, FZ_SAI, FZ + 50), p = pe(alvo)
      if (k <= 0 || some <= 0) return
      const quente = ms < 1250
      vala(ctx, pe(origem), polar(p, angulo, 46), k, 44 * some, sem, [quente ? FOGO[1] : CARVAO[0], CARVAO[0], CARVAO[1]]); if (quente) vala(ctx, pe(origem), polar(p, angulo, 40), k, 17, sem.slice(8), [FOGO[3], FOGO[2], FOGO[2]])
      mancha(ctx, polar(p, angulo, 12), 46, saida(rampaDoTempo(ms, FZ, FZ + 140)) * some, sem, CARVAO[0])
    },
    chaoLuz: ({ ctx, ms, origem, alvo, angulo }) => { const t = janela(ms, FZ_SAI, 1700); if (t !== null) for (const u of [0.25, 0.7, 1.15]) clarao(ctx, polar(pe(origem), angulo, u * Math.hypot(alvo.x - origem.x, alvo.y - origem.y)), 46, 24, SOL, 0.6, 0.55 * sobeDesce(t, 0.1, 0.6)) },
    duracaoDoChao: 2460, margemDoChao: { cima: 48, baixo: 56, lados: 74 },
    cena: cenaDe({ tinta: '#1e0608', escuro: 0.52, bate: [FZ], tremor: 5, clarao: 0.45, cor: '#ffdf98', solta: 800, fim: 1500 }),
  },
})

// ---------------------------------------------------------------------------
// BRAVE BIRD: rente ao chao, tao rapido que o ar se rasga em duas cortinas.
// Depois, so as penas.
// ---------------------------------------------------------------------------

const BB = 230, BB_SAI = 70, PENAS = 16
const ANIL = rampa('#ffffff', '#d8f4ff', '#4cb0ff', '#1c3ab0')
const VENTO = ['#122a6c', '#2f78e0', '#7cc8fa', '#d4f2ff', '#ffffff'] as const
const PENA_A: Tons = [VENTO[0], VENTO[1], VENTO[2], VENTO[4]], PENA_B: Tons = [VENTO[0], VENTO[2], VENTO[3], VENTO[4]]
/** Pena: folha comprida com um corte na barba. */
function pena(ctx: Ctx, p: Ponto, ang: number, comp: number, vira: number, i: number): void {
  folha(ctx, p, ang, comp, vira, i % 3 ? PENA_B : PENA_A, i % 3 ? PENA_A : PENA_B, 0.3)
}
/** Cortina do lado `s`: abre do rasgo pra fora, mais aberta onde o corpo passou ha mais tempo. */
function cortina(c: ContextoVfx, s: number, atraso: number, larg: number, cores: readonly (readonly [string, number])[]): void {
  const N = 16, d = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y) + 54, ponta = entrada(rampaDoTempo(c.ms, BB_SAI, BB + 40)), some = rampaDoTempo(c.ms, BB + 130, BB + 560)
  if (ponta <= 0.05 || some >= 1) return
  const l = Array.from({ length: N + 1 }, (_, i) => {
    const u = i / N * ponta, passou = Math.max(0, c.ms - atraso - (BB_SAI + (BB + 40 - BB_SAI) * Math.sqrt(u)))
    const abre = 48 * (1 - Math.exp(-passou * 0.006)) + 3, onda = 1.4 * Math.sin(u * 14 - c.ms * 0.02 + s) * Math.min(1, passou / 90)
    return polar(polar(c.origem, c.angulo, u * d - 8 + passou * 0.03), c.angulo + Math.PI / 2, s * (abre + onda))
  })
  fita(c.ctx, l, larg * (1 - some), cores, (u) => Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04)) ** 0.6 * em(u, 1, 0.45))
}
function braveBird(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semP = sortear(rng, PENAS * 5), semAg = sortear(rng, 14 * POR_AGULHA), semV = sortear(rng, 14 * 3)
  for (const s of [-1, 1]) { cortina(c, s, 70, 9, [[VENTO[0], 1.3], [VENTO[1], 1]]); cortina(c, s, 0, 25, [[VENTO[0], 1.2], [VENTO[1], 1], [VENTO[2], 0.72], [VENTO[3], 0.4], [VENTO[4], 0.18]]) }
  if (ms > BB_SAI && ms < BB + 120) {
    const q = mistura(c.origem, polar(alvo, angulo, 44), entrada(rampaDoTempo(ms, BB_SAI, BB + 40))), k = 1 - rampaDoTempo(ms, BB + 30, BB + 120)
    velocidade(ctx, c.origem, q, rampaDoTempo(ms, BB_SAI, BB + 100), semV, 26, [VENTO[1], VENTO[4]])
    // Cunha de ar na frente do corpo.
    noEixo(ctx, q, angulo, () => { for (const [i, e] of [[0, 1.2], [1, 1], [2, 0.74], [3, 0.5], [4, 0.25]] as const) forma(ctx, VENTO[i], pts(11 * e, 0, -15, -19 * e, -44, -27 * e, -26, -8 * e, -58, 0, -26, 8 * e, -44, 27 * e, -15, 19 * e)) }, k)
  }
  agulhas(ctx, alvo, (ms - BB) / 200, semAg, 88, [VENTO[1], VENTO[4]], angulo, 4)
  for (let i = 0; i < PENAS; i++) {
    const s = semP.slice(i * 5, i * 5 + 5), idade = ms - BB - s[0] * 60, f = idade / (900 + 560 * s[1])
    if (idade < 0 || f >= 1) continue
    const a = angulo + (i % 2 ? 1 : -1) * em(s[2], 0.3, 2.2), d = em(s[3], 26, 78) * (1 - Math.exp(-idade * 0.006)), plana = rampaDoTempo(idade, 120, 420)
    pena(ctx, { x: alvo.x + Math.cos(a) * d + 9 * plana * Math.sin(idade * 0.005 + s[4] * 9), y: alvo.y + Math.sin(a) * d * 0.7 - 16 * Math.sin(Math.PI * Math.min(1, f * 1.5)) + 36 * f * f }, em(plana, a, 0.6 * Math.cos(idade * 0.005 + s[4] * 9)), em(s[4], 15, 24) * (1 - f ** 6), Math.cos(idade * 0.006 + i) * 0.5 + 0.6, i)
  }
}
function braveBirdLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 30 * POR_FAISCA)
  if (ms > BB_SAI && ms < BB + 160) { const k = 1 - rampaDoTempo(ms, BB, BB + 160), q = mistura(origem, polar(alvo, angulo, 44), entrada(rampaDoTempo(ms, BB_SAI, BB + 40))); rastro(ctx, q, origem, 26, ANIL, 0.75 * k); clarao(ctx, q, 46, 46, ANIL, 0.4, 0.7 * k) }
  const f = janela(ms, BB, 380)
  if (f !== null) { clarao(ctx, alvo, 88, 78, ANIL, 0.2 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 116 * (1 - f), ANIL, (1 - f) ** 2, angulo) }
  const o = janela(ms, BB, 460)
  if (o !== null) onda(ctx, pe(alvo), 96, o, 12, ANIL, 0.8)
  faiscas(ctx, ms, alvo, BB, semF, angulo, 2.2, 0.6, ANIL, 560)
}
const BRAVE_BIRD = magnifico({
  desenhar: braveBird, luz: braveBirdLuz, pele: peleDe([VENTO[0], VENTO[1], VENTO[2], VENTO[3], VENTO[4]], 'pena', TERRA), duracao: 1000, cauda: 760, impactos: [BB],
  margem: { cima: 92, baixo: 88, lados: 92 },
  palco: {
    // Penas giram e se alinham no rumo do golpe: a postura antes do mergulho.
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 12), t = ms / duracao; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, j = Math.floor(i / 2), u = saida(limitar(t * 1.6 - sem[i] * 0.4)); if (u > 0) pena(ctx, polar(polar(origem, angulo + Math.PI, 4 + j * 5), angulo + Math.PI / 2, s * em(u, 48, 13 + j * 6)), angulo + s * em(u, 2.4, 0.42 - 0.2 * t), 22 * Math.min(1, u * 3), 0.9, i) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 18 * 3), t = ms / duracao; convergeLuz(ctx, origem, 66, t, sem, ANIL, 0.8); clarao(ctx, origem, 44, 40, ANIL, 0.5, 0.6 * t) },
    chao: (c) => {
      const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 60), some = 1 - entrada(rampaDoTempo(ms, 1700, 2200)), k = rampaDoTempo(ms, BB_SAI, BB + 40), p = pe(alvo)
      if (k <= 0 || some <= 0) return
      for (const s of [-1, 1]) vala(ctx, polar(polar(pe(origem), angulo, 6), angulo + Math.PI / 2, s * 9), polar(polar(p, angulo, 48), angulo + Math.PI / 2, s * 13), k, 8 * some, sem.slice(s > 0 ? 9 : 0), [TERRA[0], TERRA[1], TERRA[2]])
      rachaduras(ctx, ramos(p, 48, 5, sem), saida(rampaDoTempo(ms, BB, BB + 120)) * some, 2, TERRA[0]); poeira(ctx, p, 70, rampaDoTempo(ms, BB, BB + 560), sem.slice(0, 27), 8, TERRA)
    },
    duracaoDoChao: 2210, margemDoChao: { cima: 48, baixo: 54, lados: 80 },
    cena: cenaDe({ tinta: '#06102e', escuro: 0.48, bate: [BB], tremor: 4.6, clarao: 0.42, cor: '#e0f4ff', solta: 560, fim: 1100 }),
  },
})

// ---------------------------------------------------------------------------
// DRAGON RUSH: uma ponta de lanca montada escama por escama. Depois da pancada,
// as escamas ficam cravadas no chao.
// ---------------------------------------------------------------------------

const DR = 310, DR_SAI = 110
const DRACO = rampa('#ffffff', '#c4f8ff', '#5a7cff', '#4a14a8')
const ESC = ['#1c0f4c', '#4a2cc8', '#5a7cff', '#6ee4f4', '#f0feff'] as const
/** Escama: pipa com quilha. Aponta pra `ang`. */
function escama(ctx: Ctx, p: Ponto, ang: number, r: number, clara: number): void {
  if (r < 1.5) return
  const f = polar(p, ang, r * 1.25), t = polar(p, ang + Math.PI, r * 0.9), a = polar(p, ang + 1.75, r * 0.85), b = polar(p, ang - 1.75, r * 0.85), cima = Math.cos(ang) >= -0.01 ? [b, a] : [a, b]
  forma(ctx, ESC[0], [f, a, t, b], 2.2); forma(ctx, ESC[clara > 0.6 ? 2 : 1], [f, cima[1], t]); forma(ctx, ESC[clara > 0.6 ? 3 : 2], [f, cima[0], t]); if (r > 4) forma(ctx, ESC[4], [mistura(f, t, 0.12), mistura(f, cima[0], 0.55), mistura(f, t, 0.42)])
}
/** As escamas da lanca, em fileiras: a da ponta e uma so. x pra tras, y pro lado. */
const FILAS = [1, 2, 3, 4, 5, 4], ESCAMAS = FILAS.flatMap((n, f) => Array.from({ length: n }, (_, i) => ({ x: -f * 10.5, y: (i - (n - 1) / 2) * 10.5, f })))
const NA_PONTA = ESCAMAS.map((e, i) => ({ ...e, i })).reverse()
function dragonRush(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, ESCAMAS.length * 4), semAg = sortear(rng, 16 * POR_AGULHA), semV = sortear(rng, 14 * 3), semD = sortear(rng, 10 * POR_DETRITO)
  const q = polar(corrida(c, DR_SAI, DR, 6), angulo, 22), n = angulo + Math.PI / 2
  if (ms > DR_SAI && ms < DR + 80) velocidade(ctx, c.origem, q, rampaDoTempo(ms, DR_SAI, DR + 80), semV, 60, [ESC[1], ESC[4]])
  for (const e of NA_PONTA) {
    const s = sem.slice(e.i * 4, e.i * 4 + 4), idade = ms - DR - 20 - s[0] * 60, giro = 0.09 * Math.sin(ms * 0.03 + e.f)
    const lugar = polar(polar(q, angulo, e.x), n, e.y * (1 + giro))
    if (idade < 0) { escama(ctx, lugar, angulo + e.y * 0.012, 8.4, 1 - Math.abs(e.y) / 24); continue }
    // Solta, voa em arco e crava no chao na posicao que `chao` tambem usa.
    const u = idade / 420; if (u >= 1) continue
    const z = cravada(c, e.i, s); escama(ctx, { x: em(saida(u), lugar.x, z.p.x), y: em(u, lugar.y, z.p.y) - 44 * Math.sin(Math.PI * u) }, em(u, angulo + 6 * (s[1] - 0.5), z.a), 8.4, s[2])
  }
  agulhas(ctx, alvo, (ms - DR) / 230, semAg, 98, [ESC[2], ESC[4]], angulo, 4.4); detritos(ctx, ms, pe(alvo), DR, semD, { vel: 0.48, tam: 5.5, vida: 780, dir: angulo, abre: 2.4, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
}
const cravada = (c: ContextoVfx, i: number, s: readonly number[]) => { const a = i / ESCAMAS.length * TAU * 3 + s[1]; return { p: polar(polar(pe(c.alvo), c.angulo, 16), a, em(s[3], 28, 74), 0.55), a: Math.PI / 2 + (s[2] - 0.5) * 0.9 } }
function dragonRushLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA)
  if (ms < DR) { const q = corrida(c, DR_SAI, DR, 6); clarao(ctx, q, 56, 52, DRACO, 0.5, 0.65); if (ms > DR_SAI) rastro(ctx, polar(q, angulo, 20), c.origem, 40, DRACO, 0.5) }
  const f = janela(ms, DR, 440)
  if (f !== null) { clarao(ctx, alvo, 98, 88, DRACO, 0.2 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 114 * (1 - f), DRACO, (1 - f) ** 2, angulo) }
  const o = janela(ms, DR, 500)
  if (o !== null) onda(ctx, pe(alvo), 108, o, 14, DRACO, 0.9)
  faiscas(ctx, ms, alvo, DR, semF, angulo, 2.6, 0.56, DRACO, 680)
}
const DRAGON_RUSH = magnifico({
  desenhar: dragonRush, luz: dragonRushLuz, pele: peleDe(ESC, 'escama', TERRA), duracao: 1000, cauda: 300, impactos: [DR],
  margem: { cima: 96, baixo: 88, lados: 100 },
  palco: {
    // As escamas vem de longe e se encaixam, da base pra ponta.
    antecipa: (c) => {
      const { ctx, ms, duracao, origem, angulo, rng } = c, sem = sortear(rng, ESCAMAS.length * 4), t = ms / duracao, q = polar(origem, angulo, 22)
      for (const e of NA_PONTA) { const u = saida(limitar(t * 1.9 - (5 - e.f) * 0.13 - sem[e.i * 4] * 0.12)); if (u > 0) { const z = polar(polar(q, angulo, e.x), angulo + Math.PI / 2, e.y), de = polar(origem, sem[e.i * 4 + 1] * TAU, 76); escama(ctx, mistura(de, z, u), angulo + 5 * (1 - u), 8.4 * Math.min(1, u * 2), 1 - Math.abs(e.y) / 24) } }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao; clarao(ctx, origem, 52, 48, DRACO, 0.55, 0.65 * t); lente(ctx, polar(origem, angulo, 30), 44 * rampaDoTempo(t, 0.75, 1), DRACO, rampaDoTempo(t, 0.75, 1), angulo) },
    chao: (c) => {
      const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, ESCAMAS.length * 4), semR = sortear(rng, 60), some = 1 - entrada(rampaDoTempo(ms, 1900, 2450)), k = rampaDoTempo(ms, DR_SAI, DR + 40), p = pe(alvo)
      if (k <= 0 || some <= 0) return
      vala(ctx, polar(pe(origem), angulo, 8), polar(p, angulo, 50), k, 25 * some, semR, [TERRA[0], TERRA[1], TERRA[2]]); rachaduras(ctx, ramos(p, 70, 7, semR), saida(rampaDoTempo(ms, DR, DR + 130)) * some, 2.6, TERRA[0])
      const l = ESCAMAS.map((_, i) => ({ i, z: cravada(c, i, sem.slice(i * 4, i * 4 + 4)) })).sort((a, b) => a.z.p.y - b.z.p.y)
      for (const { i, z } of l) { if (ms < DR + 440 + sem[i * 4] * 60) continue; sombra(ctx, { x: z.p.x + 2, y: z.p.y + 7 }, 7 * some, TERRA[0]); escama(ctx, z.p, z.a, 8.4 * some, sem[i * 4 + 2]) }
      poeira(ctx, p, 78, rampaDoTempo(ms, DR, DR + 600), semR.slice(0, 30), 9, TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo, angulo }) => { const t = janela(ms, DR, 1500); if (t !== null) clarao(ctx, polar(pe(alvo), angulo, 14), 82, 40, DRACO, 0.65, 0.5 * (1 - t)) },
    duracaoDoChao: 2460, margemDoChao: { cima: 62, baixo: 66, lados: 100 },
    cena: cenaDe({ tinta: '#0c0628', escuro: 0.54, bate: [DR], tremor: 5, clarao: 0.45, cor: '#d4f0ff', solta: 700, fim: 1300 }),
  },
})

// ---------------------------------------------------------------------------
// IRON TAIL: uma lamina de aco articulada, pesada, sobe devagar, da a volta e
// bate. Fica vibrando como diapasao.
// ---------------------------------------------------------------------------

const IT = 520, IT_SOBE = 210, GOMOS = 9
const PRATA = rampa('#ffffff', '#e4f2ff', '#8cb0d8', '#34507c')
const ACO = ['#1a2030', '#4c5a74', '#8a9cb8', '#c8d6e8', '#ffffff'] as const
const ladoDaCauda = (c: ContextoVfx) => (Math.cos(c.angulo) > -0.01 ? -1 : 1)
/** Pontos da lamina: sai de quem usa, com a ponta atrasada em relacao a base (peso). */
function lamina(c: ContextoVfx, ms: number, vibra = 0): Ponto[] {
  const s = ladoDaCauda(c), L = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y) + 16
  const abre = (m: number) => m < IT_SOBE ? em(saida(rampaDoTempo(m, 0, IT_SOBE)), 1.7, 2.6) : em(entrada(rampaDoTempo(m, IT_SOBE, IT)), 2.6, 0)
  return Array.from({ length: GOMOS * 2 + 1 }, (_, i) => { const u = i / (GOMOS * 2), a = c.angulo + s * (abre(ms - 85 * u * (ms < IT ? 1 : 0)) + vibra * u * u); return polar(c.origem, a, 6 + L * u) })
}
function caudaDeAco(ctx: Ctx, l: readonly Ponto[], ms: number, k = 1): void {
  fita(ctx, l, 27 * k, [[ACO[0], 1.16], [ACO[1], 1], [ACO[2], 0.74], [ACO[3], 0.32]], (u) => em(u, 0.5, 1) * Math.min(1, (1.02 - u) * 7))
  // Juntas entre os gomos e um reflexo que corre pela lamina.
  for (let i = 1; i < GOMOS && i * 2 + 1 < l.length; i++) { const p = l[i * 2], a = l[i * 2 - 1], b = l[i * 2 + 1], n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, w = 13 * k * em(i / GOMOS, 0.5, 1); tracar(ctx, [polar(p, n, w), polar(p, n - Math.PI / 2, 3), polar(p, n, -w)], ACO[0], 1.8) }
  const j = Math.floor(ms * 0.03) % (GOMOS * 2 + 6)
  if (j + 3 <= l.length) fita(ctx, l.slice(j, j + 3), 24 * k, [[ACO[4], 0.8]], () => em(j / l.length, 0.5, 1))
}
function ironTail(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semAg = sortear(rng, 16 * POR_AGULHA), semD = sortear(rng, 14 * POR_DETRITO), some = rampaDoTempo(ms, 880, 1120)
  if (ms > IT_SOBE + 90 && ms < IT + 110) {
    // Varredura: a ponta deixa uma meia-lua de aco no ar.
    const t = 1 - rampaDoTempo(ms, IT, IT + 110), N = 14, pontas = Array.from({ length: N + 1 }, (_, i) => { const l = lamina(c, Math.min(IT, ms) - 120 * (1 - i / N) * t); return l[l.length - 3] })
    fita(ctx, pontas, 40 * t, [[ACO[1], 1], [ACO[2], 0.7], [ACO[4], 0.26]], (u) => u ** 1.2)
  }
  if (some < 1) caudaDeAco(ctx, lamina(c, ms, ms > IT ? 0.075 * Math.sin((ms - IT) * 0.11) * Math.exp(-(ms - IT) * 0.0045) : 0), ms, 1 - some)
  agulhas(ctx, alvo, (ms - IT) / 230, semAg, 96, [ACO[2], ACO[4]]); detritos(ctx, ms, pe(alvo), IT, semD, { vel: 0.5, tam: 6, vida: 800, abre: 3, chao: pe(alvo).y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
}
function ironTailLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA)
  if (ms < IT) { const l = lamina(c, ms), z = l[l.length - 2]; clarao(ctx, z, 34, 34, PRATA, 0.4, 0.6); if (ms < IT_SOBE + 120) lente(ctx, z, 48 * sobeDesce(limitar(ms / (IT_SOBE + 120)), 0.6, 0.3), PRATA, 0.9) }
  const f = janela(ms, IT, 420)
  if (f !== null) { clarao(ctx, alvo, 92, 80, PRATA, 0.2 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 116 * (1 - f), PRATA, (1 - f) ** 2) }
  // Diapasao: aneis finos e parelhos que continuam saindo da lamina.
  for (let i = 0; i < 6; i++) { const t = janela(ms, IT + i * 95, 520); if (t !== null) { ctx.strokeStyle = luzDe(PRATA, 0.1 + 0.6 * t, (1 - t) ** 1.3 * (1 - i * 0.12)); ctx.lineWidth = 2.6 * (1 - t) + 0.6; ctx.beginPath(); ctx.ellipse(alvo.x, alvo.y, 14 + 78 * t, (14 + 78 * t) * 0.8, 0, 0, TAU); ctx.stroke() } }
  faiscas(ctx, ms, alvo, IT, semF, 0, TAU, 0.6, PRATA, 620)
}
const IRON_TAIL = magnifico({
  desenhar: ironTail, luz: ironTailLuz, pele: peleDe(ACO, 'metal', TERRA), duracao: 1250, cauda: 200, impactos: [IT],
  margem: { cima: 106, baixo: 100, lados: 106 },
  palco: {
    antecipa: (c) => { const t = c.ms / c.duracao, l = lamina(c, 0), n = Math.max(3, Math.ceil(l.length * saida(limitar(t * 1.3)))); caudaDeAco(c.ctx, l.slice(0, n), c.ms, Math.min(1, t * 3)) },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 46, 46, PRATA, 0.5, 0.6 * t); lente(ctx, origem, 46 * t, PRATA, t) },
    chao: (c) => {
      const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1900, 2450)), k = saida(rampaDoTempo(ms, IT, IT + 100)) * some
      if (k <= 0) return
      vala(ctx, polar(p, angulo, -44), polar(p, angulo, 34), k, 26 * some, sem, [TERRA[0], TERRA[1], TERRA[2]]); rachaduras(ctx, ramos(p, 78, 8, sem), k, 2.8 * some, TERRA[0]); poeira(ctx, p, 82, rampaDoTempo(ms, IT, IT + 600), sem.slice(0, 33), 9, TERRA)
    },
    duracaoDoChao: 2460, margemDoChao: { cima: 46, baixo: 52, lados: 90 },
    cena: cenaDe({ tinta: '#0a0f1c', escuro: 0.5, bate: [IT], tremor: 5, clarao: 0.45, cor: '#f0f6ff', solta: 820, fim: 1300 }),
  },
})

export const ARRANCADA: Familia = { single: { flare_blitz: FLARE_BLITZ, brave_bird: BRAVE_BIRD, dragon_rush: DRAGON_RUSH, iron_tail: IRON_TAIL }, area: {} }
