// SYNCHRONOISE, DREAM EATER, SHADOW BALL e BUG BUZZ: som, sonho e sombra.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, arco, batida, clarao, convergeLuz, em, entrada, estouro, faiscas, fita, janela, lente, limitar, luzDe, magnifico, mancha, mistura, nuvem, onda, pe, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sortear, TAU, POR_AGULHA, POR_BAFORADA, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { forma, tracar } from './investida'
import { cenaDe, peleDe } from './pecas'
type Ctx = CanvasRenderingContext2D
const disco = (ctx: Ctx, p: Ponto, r: number, cor: string, achata = 1) => { if (r > 0.4) { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * achata, 0, 0, TAU); ctx.fill() } }

// ---------------------------------------------------------------------------
// SYNCHRONOISE (area): tres batidas. Na primeira as ondas brigam; na segunda se
// procuram; na terceira batem juntas.
// ---------------------------------------------------------------------------

const SY = [380, 740, 1100] as const
const VOZ = rampa('#ffffff', '#ffd8f4', '#f060c0', '#5c1c98')
const TOM = ['#2c0c54', '#a02c9c', '#f060c0', '#ffb4e4', '#ffffff'] as const, TOM_B = ['#0c2458', '#2470c4', '#4cd0ec', '#c0f8ff', '#ffffff'] as const
/** Tres vozes por batida. A desordem cai a zero na terceira. */
const DESORDEM = [1, 0.45, 0] as const
function voz(c: ContextoVfx, b: number, i: number): { l: Ponto[]; t: number } | null {
  const d = DESORDEM[b], t = janela(c.ms, SY[b] + (i - 1) * 46 * d, 560); if (t === null) return null
  const R = c.raio * 0.96 * saida(t) * (1 - i * 0.05), p = polar(pe(c.alvo), i * TAU / 3 + 0.5, 16 * d, 0.45), fase = i * 2.1 * d
  return { t, l: Array.from({ length: 73 }, (_, j) => { const a = j / 72 * TAU, r = R * (1 + (0.035 + 0.05 * d) * Math.sin(a * 12 + fase + c.ms * 0.008 * (i % 2 ? 1 : -1) * d)); return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.45 } }) }
}
function synchronoise(c: ContextoVfx): void {
  const { ctx, ms, alvo } = c
  SY.forEach((_, b) => { for (let i = 0; i < 3; i++) { const v = voz(c, b, i); if (!v) continue; const cores = i === 1 ? TOM_B : TOM, w = (b === 2 ? 8 : 5.4) * (1 - v.t) ** 0.8, h = (b === 2 ? 15 : 8) * (1 - v.t); const alto = v.l.map((q) => ({ x: q.x, y: q.y - h })); tracar(ctx, v.l, cores[0], w * 1.3, true); tracar(ctx, alto, cores[0], w * 1.5, true); tracar(ctx, alto, cores[1], w, true); tracar(ctx, alto, cores[3], w * 0.45, true) } })
  // O coracao da voz: discos que pulsam em volta de quem usa.
  const vivo = sobeDesce(limitar(ms / 1450), 0.06, 0.15)
  for (let i = 0; i < 3; i++) { const pulso = Math.max(...SY.map((t) => batida(ms, t + (i - 1) * 30, 240))), a = ms * 0.005 * (i % 2 ? -1 : 1) + i * 2; fita(ctx, arco({ x: alvo.x, y: alvo.y - 9 + i * 11 }, (30 + 13 * pulso) * vivo, (11 + 4 * pulso) * vivo, a, a + 4.9, 26), 5.5 * vivo, i === 1 ? [[TOM_B[0], 1.4], [TOM_B[1], 1], [TOM_B[3], 0.45]] : [[TOM[0], 1.4], [TOM[2], 1], [TOM[4], 0.4]]) }
}
function synchronoiseLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, raio: R, rng } = c, semF = sortear(rng, 36 * POR_FAISCA)
  SY.forEach((t0, b) => {
    const t = janela(ms, t0, 260), k = 0.6 + b * 0.2
    if (t !== null) { clarao(ctx, alvo, 74 * k, 66 * k, VOZ, 0.2 + 0.6 * t, 0.75 * (1 - t)); lente(ctx, alvo, 92 * k * (1 - t), VOZ, (1 - t) ** 2) }
    for (let i = 0; i < 3; i++) { const v = voz(c, b, i); if (v) tracar(ctx, v.l, luzDe(VOZ, 0.55, 0.42 * (1 - v.t)), 7 * (1 - v.t) + 1, true) }
    faiscas(ctx, ms, alvo, t0, semF.slice(b * 48, b * 48 + 48), 0, TAU, 0.34 + b * 0.1, VOZ, 560)
  })
  const o = janela(ms, SY[2], 640)
  if (o !== null) onda(ctx, pe(alvo), R, o, 17, VOZ, 0.9)
}
const SYNCHRONOISE = magnifico({
  desenhar: synchronoise, luz: synchronoiseLuz, pele: peleDe(TOM, 'psi', TOM_B), duracao: 1500, cauda: 300, impactos: [...SY],
  margem: { cima: 40, baixo: 28, lados: 28 }, alcance: 110,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo }) => { const t = ms / duracao; for (let i = 0; i < 3; i++) { const a = ms * 0.006 * (i % 2 ? -1 : 1) + i * 2; fita(ctx, arco({ x: alvo.x, y: alvo.y - 9 + i * 11 }, 30 * saida(t) + 5 * Math.sin(ms * 0.02 + i * 2.1), 11 * saida(t), a, a + 4.9 * t, 26), 5.5 * t, i === 1 ? [[TOM_B[0], 1.4], [TOM_B[1], 1], [TOM_B[3], 0.45]] : [[TOM[0], 1.4], [TOM[2], 1], [TOM[4], 0.4]]) } },
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => { const sem = sortear(rng, 18 * 3), t = ms / duracao; convergeLuz(ctx, alvo, 82, t, sem, VOZ, 0.6, 0.6); clarao(ctx, alvo, 46, 42, VOZ, 0.5, 0.6 * t) },
    // No chao fica o desenho da interferencia: pontos que so se alinham no fim.
    chao: ({ ctx, ms, alvo, raio: R }) => { const p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1650, 2250)), k = rampaDoTempo(ms, SY[0], SY[0] + 300) * some; if (k > 0) for (let i = 0; i < 5; i++) { const junta = saida(rampaDoTempo(ms, SY[1], SY[2] + 60)), n = 12 + i * 4; for (let j = 0; j < n; j++) { const a = j / n * TAU + (1 - junta) * i * 0.5, r = R * (0.24 + 0.16 * i) * (1 + (1 - junta) * 0.09 * Math.sin(j * 5 + i)), q = polar(p, a, r, 0.45); disco(ctx, q, 3.6 * k, TOM[0], 0.6); disco(ctx, q, 2.4 * k, (i + j) % 2 ? TOM[2] : TOM_B[2], 0.6) } } },
    chaoLuz: ({ ctx, ms, alvo, raio: R }) => { const k = Math.max(...SY.map((t, i) => (0.35 + i * 0.12) * batida(ms, t, 480))); if (k > 0.01) clarao(ctx, pe(alvo), R * 0.85, R * 0.4, VOZ, 0.6, k) },
    duracaoDoChao: 2260, margemDoChao: { cima: 16, baixo: 20, lados: 16 },
    cena: cenaDe({ tinta: '#160630', escuro: 0.5, bate: SY, tremor: 4.4, clarao: 0.34, cor: '#ffe4f8', solta: 1250, fim: 1750 }),
  },
})

// ---------------------------------------------------------------------------
// DREAM EATER: o sonho sai como nevoa clara, com lua e carneirinhos, e e
// mordido. Um fio de luz leva o que sobrou pra quem usou.
// ---------------------------------------------------------------------------

const DE = 240, DE_BEBE = 420, DE_FIM = 1050
const SONO = rampa('#ffffff', '#fff4c8', '#c0a0ff', '#402c98')
const NEVOA: Tons = ['#5448a0', '#a09ce4', '#d4d4ff', '#ffffff']
const NOITE = ['#140a2c', '#38206c', '#7440b4', '#c080f0', '#ffffff'] as const
const LUA = ['#a06c1c', '#ffd860', '#fff8d0'] as const
const lugarDoSonho = (p: Ponto, ms: number): Ponto => ({ x: p.x, y: p.y - 31 + 2 * Math.sin(ms * 0.006) })
/** Lua minguante de cabeca pra cima. */
function lua(ctx: Ctx, p: Ponto, r: number): void { if (r < 2.5) return; for (const [cor, e] of [[LUA[0], 1.6], [LUA[1], 0]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x, p.y, r + e, 0.6, TAU - 1.1); ctx.arc(p.x + r * 0.5, p.y - r * 0.18, r * 0.78 - e, TAU - 1.3, 0.8, true); ctx.closePath(); ctx.fill() } disco(ctx, { x: p.x - r * 0.62, y: p.y - r * 0.2 }, r * 0.16, LUA[2]) }
/** Carneirinho de nuvem: um tufo e quatro pes, sem rosto. */
function carneiro(ctx: Ctx, p: Ponto, r: number, ms: number): void { if (r < 1.5) return; for (const x of [-0.5, -0.15, 0.25, 0.55]) disco(ctx, { x: p.x + x * r, y: p.y + r * 0.82 + Math.sin(ms * 0.03 + x * 9) }, r * 0.17, NEVOA[0]); nuvem(ctx, [[-0.55, 0.1, 0.5], [0, -0.22, 0.64], [0.55, 0.05, 0.52], [0, 0.26, 0.56]].map(([x, y, k]) => ({ x: p.x + x * r, y: p.y + y * r, r: r * k, f: 0.5 })), NEVOA); disco(ctx, { x: p.x + r * 0.98, y: p.y - r * 0.05 }, r * 0.27, NEVOA[0]) }
/** Metade da mandibula de sombra, dentes pra dentro. `s` -1 em cima, 1 embaixo. */
function mordida(ctx: Ctx, p: Ponto, s: number, abre: number, k: number): void {
  const y = (v: number) => p.y + s * (v * k + abre), X = 40 * k, fora: Ponto[] = arco({ x: p.x, y: y(2) }, X, 26 * k, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : TAU, 16)
  forma(ctx, NOITE[0], fora, 2.6); forma(ctx, NOITE[1], fora); tracar(ctx, arco({ x: p.x, y: y(3) }, X * 0.86, 20 * k, s > 0 ? 0.5 : Math.PI + 0.5, s > 0 ? Math.PI - 0.5 : TAU - 0.5), NOITE[3], 2.2 * k)
  for (let i = 0; i < 7; i++) { const x = p.x + (i - 3) * 11 * k, h = (i % 2 ? 9 : 15) * k; forma(ctx, NOITE[0], [{ x: x - 6 * k, y: y(3) }, { x: x + 6 * k, y: y(3) }, { x, y: y(3) - s * (h + 2) }]); forma(ctx, i % 2 ? NOITE[3] : NOITE[4], [{ x: x - 4.4 * k, y: y(3) }, { x: x + 4.4 * k, y: y(3) }, { x, y: y(3) - s * h }]) }
}
const fioDoSonho = (c: ContextoVfx, u: number, f = 0): Ponto => { const a = lugarDoSonho(c.alvo, c.ms), q = mistura(a, c.origem, u); return { x: q.x + Math.sin(u * 7 - c.ms * 0.01 + f) * 9 * Math.sin(Math.PI * u), y: q.y - 24 * Math.sin(Math.PI * u) } }
function dreamEater(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 30), semB = sortear(rng, 14 * POR_BAFORADA), semAg = sortear(rng, 14 * POR_AGULHA), p = lugarDoSonho(alvo, ms)
  const cresce = recuo(limitar(ms / 170)), come = rampaDoTempo(ms, DE, DE + 60), resto = cresce * (1 - 0.5 * come) * (1 - rampaDoTempo(ms, DE_BEBE, DE_FIM - 150))
  if (resto > 0.03) {
    for (let i = 0; i < 3; i++) disco(ctx, mistura(alvo, p, 0.35 + i * 0.2), (3 + i * 1.5) * cresce * (1 - come), NEVOA[2])
    nuvem(ctx, Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU; return { x: p.x + Math.cos(a) * 25 * resto, y: p.y + Math.sin(a) * 13 * resto + Math.sin(ms * 0.01 + i), r: em(sem[i], 9, 13) * resto, f: 0.5 } }).concat({ x: p.x, y: p.y, r: 18 * resto, f: 0.5 }), NEVOA)
    lua(ctx, { x: p.x + 13 * resto, y: p.y - 5 }, 10 * resto); if (come < 0.5) { carneiro(ctx, { x: p.x - 15 * resto, y: p.y + 2 - 4 * Math.abs(Math.sin(ms * 0.014)) }, 7.5 * resto, ms) }
  }
  // Carneirinhos fogem da mordida, subindo.
  for (let i = 0; i < 4; i++) { const t = janela(ms, DE + 30 + i * 60, 820); if (t !== null) { const s = i % 2 ? 1 : -1; carneiro(ctx, { x: p.x + s * (24 + (20 + i * 9) * saida(t)), y: p.y + 6 - (i - 1) * 8 - 20 * t - 9 * Math.abs(Math.sin(t * 9 + i)) }, 7.5 * Math.min(1, t * 8) * (1 - t ** 5), ms) } }
  const m = janela(ms, 90, 420)
  if (m !== null) { const abre = ms < DE ? 26 * (1 - entrada(rampaDoTempo(ms, 130, DE))) + 1 : 1 + 2 * Math.abs(Math.sin((ms - DE) * 0.035)) + 32 * entrada(rampaDoTempo(ms, DE + 130, DE + 270)), k = 0.84 * recuo(limitar(m * 5)) * (1 - entrada(rampaDoTempo(ms, DE + 180, DE + 270))); mordida(ctx, p, -1, abre, k); mordida(ctx, p, 1, abre, k) }
  estouro(ctx, ms, p, DE, semB, { R: 42, tam: 9, vida: 560, sobe: 12, tons: () => NEVOA }); agulhas(ctx, p, (ms - DE) / 200, semAg, 78, [NOITE[3], NOITE[4]])
  // Bocados de sonho que viajam pelo fio.
  for (let i = 0; i < 7; i++) { const t = janela(ms, DE_BEBE - 40 + i * 62, 330); if (t !== null) { const q = fioDoSonho(c, t); disco(ctx, q, 6.6 - 3 * t, NEVOA[0]); disco(ctx, q, 5.2 - 3 * t, NEVOA[2]); disco(ctx, { x: q.x - 1, y: q.y - 1 }, 2.4 - t, NEVOA[3]) } }
}
function dreamEaterLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, rng } = c, semF = sortear(rng, 34 * POR_FAISCA), p = lugarDoSonho(alvo, ms), g = janela(ms, 0, DE_BEBE)
  if (g !== null) clarao(ctx, p, 56, 44, SONO, 0.4, 0.45 * sobeDesce(g, 0.2, 0.3))
  const f = janela(ms, DE, 380)
  if (f !== null) { clarao(ctx, alvo, 82, 78, SONO, 0.25 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, p, 92 * (1 - f), SONO, (1 - f) ** 2); onda(ctx, pe(alvo), 88, f, 10, SONO, 0.75) }
  const fio = janela(ms, DE_BEBE - 60, DE_FIM - DE_BEBE + 60)
  if (fio !== null) { const de = entrada(rampaDoTempo(fio, 0.75, 1)), ate = saida(limitar(fio * 3)); for (const [w, a, e] of [[9, 0.22, 0.7], [3.4, 0.6, 0.4], [1.3, 1, 0]] as const) for (const o of [0, 2.4]) tracar(ctx, Array.from({ length: 22 }, (_, i) => fioDoSonho(c, em(i / 21, de, ate), o)), luzDe(SONO, e, a * (o ? 0.5 : 1)), w); clarao(ctx, origem, 46, 46, SONO, 0.35, 0.55 * sobeDesce(fio, 0.4, 0.2)) }
  faiscas(ctx, ms, p, DE, semF.slice(0, 80), 0, TAU, 0.38, SONO, 640); faiscas(ctx, ms, origem, DE_FIM - 200, semF.slice(80), -Math.PI / 2, 3.4, 0.26, SONO, 680, { gravidade: -0.00003 })
}
const DREAM_EATER = magnifico({
  desenhar: dreamEater, luz: dreamEaterLuz, pele: peleDe(NOITE, 'fantasma', NEVOA, LUA), duracao: 1250, cauda: 450, impactos: [DE],
  margem: { cima: 122, baixo: 70, lados: 88 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + ms * 0.003; fita(ctx, Array.from({ length: 9 }, (_, j) => polar({ x: origem.x, y: origem.y + 8 - j * 3 }, a + j * 0.2, 24 + 7 * Math.sin(j * 0.8 + ms * 0.01), 0.45)), 9 * t, [[NOITE[0], 1.3], [NOITE[1], 1], [NOITE[2], 0.5]]) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, alvo }) => { const t = ms / duracao; clarao(ctx, origem, 50, 46, SONO, 0.8, 0.6 * t); clarao(ctx, lugarDoSonho(alvo, ms), 34 * t, 26 * t, SONO, 0.5, 0.6 * t) },
    chao: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 40), p = pe(alvo), k = saida(rampaDoTempo(ms, 60, 320)) * (1 - entrada(rampaDoTempo(ms, 1400, 2000))); if (k > 0.03) { mancha(ctx, p, 52, k, sem, NOITE[0]); mancha(ctx, p, 46, k, sem, NOITE[1]); for (let i = 0; i < 9; i++) { const q = polar(p, i * 2.4, 12 + i * 3.6, 0.45), r = (1.2 + sem[i]) * k * (0.8 + 0.2 * Math.sin(ms * 0.01 + i)); forma(ctx, LUA[1], [{ x: q.x, y: q.y - r * 1.6 }, { x: q.x + r, y: q.y }, { x: q.x, y: q.y + r * 1.6 }, { x: q.x - r, y: q.y }]) } } },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, DE, 1100); if (t !== null) clarao(ctx, pe(alvo), 58, 27, SONO, 0.6, 0.4 * (1 - t)) },
    duracaoDoChao: 2010, margemDoChao: { cima: 38, baixo: 42, lados: 66 },
    cena: cenaDe({ tinta: '#0c0828', escuro: 0.58, bate: [DE], tremor: 3.6, clarao: 0.32, cor: '#ece4ff', solta: 950, fim: 1550 }),
  },
})

// ---------------------------------------------------------------------------
// SHADOW BALL: uma esfera que engole a luz. So a borda e viva. No alvo, um
// instante de escuro antes do estouro abrir.
// ---------------------------------------------------------------------------

const SB = 460, SB_SAI = 120, SB_ABRE = 590
const VULTO = rampa('#ffffff', '#ecb8ff', '#a044f0', '#30107c')
const BREU = ['#08040f', '#24104c', '#6428b8', '#b868ff', '#f4dcff'] as const
const BRUMA: Tons = [BREU[0], BREU[1], '#40207c', BREU[2]]
function esfera(ctx: Ctx, p: Ponto, r: number, ms: number, ang: number, vento: number): void {
  if (r < 1.5) return
  // Fiapos: saem da borda e o vento leva pra tras.
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + ms * 0.004, b = polar(p, a, r * 0.82), L = r * (0.75 + 0.3 * Math.sin(ms * 0.02 + i * 2.4)), dx = Math.cos(a + 0.8) - Math.cos(ang) * vento, dy = Math.sin(a + 0.8) - Math.sin(ang) * vento, n = Math.hypot(dx, dy) || 1; fita(ctx, Array.from({ length: 7 }, (_, j) => { const u = j / 6; return { x: b.x + dx / n * L * u * (1 + vento) + Math.sin(u * 5 - ms * 0.02 + i) * 3 * u, y: b.y + dy / n * L * u * (1 + vento) + Math.cos(u * 5 - ms * 0.02 + i) * 3 * u } }), r * 0.52, [[BREU[0], 1.15], [BREU[2], 0.95], [BREU[1], 0.55]], (u) => (1 - u) ** 0.8) }
  disco(ctx, p, r + 2.4, BREU[2]); disco(ctx, p, r + 0.8, BREU[3]); disco(ctx, polar(p, 0.9, r * 0.05), r * 0.93, BREU[1]); disco(ctx, polar(p, 0.9, r * 0.1), r * 0.82, BREU[0])
  // Um crescente de luz que gira: a unica coisa que escapa.
  const g = ms * 0.007; fita(ctx, arco(p, r * 0.86, r * 0.86, g, g + 1.9, 14), r * 0.2, [[BREU[3], 1], [BREU[4], 0.5]]); fita(ctx, arco(p, r * 0.5, r * 0.5, -g, -g + 1.5, 10), r * 0.12, [[BREU[2], 1]])
}
function shadowBall(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semB = sortear(rng, 20 * POR_BAFORADA), semAg = sortear(rng, 16 * POR_AGULHA), sem = sortear(rng, 12 * 2)
  if (ms < SB) { const u = entrada(rampaDoTempo(ms, SB_SAI, SB)); esfera(ctx, mistura(polar(origem, angulo, 20), alvo, u), 17 + 3 * u, ms, angulo, 1.4 * rampaDoTempo(ms, SB_SAI, SB)) }
  else if (ms < SB_ABRE) esfera(ctx, alvo, 20 + 12 * recuo(rampaDoTempo(ms, SB, SB + 90)) - 28 * entrada(rampaDoTempo(ms, SB + 85, SB_ABRE)), ms, angulo, 0)
  estouro(ctx, ms, alvo, SB_ABRE, semB, { R: 48, tam: 13, vida: 480, sobe: 14, tons: (f) => f < 0.4 ? [BREU[0], BREU[1], BREU[2], BREU[3]] : BRUMA })
  // Fiapos que saem em espiral.
  for (let i = 0; i < 12; i++) { const t = janela(ms, SB_ABRE + sem[i] * 90, 700); if (t === null) continue; const a0 = i / 12 * TAU, s = i % 2 ? 1 : -1; fita(ctx, Array.from({ length: 9 }, (_, j) => polar(alvo, a0 + s * (t * 1.6 - j * 0.09), (22 + 76 * saida(t)) * (1 - j * 0.05), 0.8)), 10 * (1 - t), [[BREU[0], 1.3], [BREU[2], 1], [BREU[3], 0.4]], (u) => 1 - u) }
  agulhas(ctx, alvo, (ms - SB) / 170, semAg, 66, [BREU[2], BREU[4]]); agulhas(ctx, alvo, (ms - SB_ABRE) / 240, semAg, 104, [BREU[3], BREU[4]], 0.3)
}
function shadowBallLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA), semC = sortear(rng, 22 * 3)
  if (ms < SB) { const u = entrada(rampaDoTempo(ms, SB_SAI, SB)), q = mistura(polar(origem, angulo, 20), alvo, u); ctx.strokeStyle = luzDe(VULTO, 0.4, 0.55); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(q.x, q.y, 21 + 3 * u, 0, TAU); ctx.stroke(); if (ms > SB_SAI) rastro(ctx, polar(q, angulo, -14), origem, 24, VULTO, 0.5) }
  // A luz em volta e sugada antes de abrir.
  const s = janela(ms, SB, SB_ABRE - SB)
  if (s !== null) convergeLuz(ctx, alvo, 92, 0.3 + 0.7 * s, semC, VULTO, 1.8)
  const f = janela(ms, SB_ABRE, 420)
  if (f !== null) { clarao(ctx, alvo, 94, 86, VULTO, 0.25 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 102 * (1 - f), VULTO, (1 - f) ** 2); onda(ctx, pe(alvo), 104, f, 13, VULTO, 0.9) }
  faiscas(ctx, ms, alvo, SB_ABRE, semF, 0, TAU, 0.46, VULTO, 720)
}
const SHADOW_BALL = magnifico({
  desenhar: shadowBall, luz: shadowBallLuz, pele: peleDe(BREU, 'sombra', BRUMA), duracao: 1250, cauda: 260, impactos: [SB],
  margem: { cima: 92, baixo: 86, lados: 96 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao; esfera(ctx, polar(origem, angulo, 20), 17 * saida(t), ms, angulo, 0) },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 24 * 3), t = ms / duracao; convergeLuz(ctx, polar(origem, angulo, 20), 78, t, sem, VULTO, 1.8); clarao(ctx, polar(origem, angulo, 20), 38 * t, 38 * t, VULTO, 0.7, 0.5 * t) },
    chao: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, SB, SB + 260)) * (1 - entrada(rampaDoTempo(ms, 1700, 2250))); if (k > 0.03) { rachaduras(ctx, ramos(p, 74, 8, sem), k, 2.4, BREU[0]); mancha(ctx, p, 56, k, sem, BREU[1]); mancha(ctx, p, 48, k, sem.slice(7), BREU[0]) } },
    chaoLuz: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), t = janela(ms, SB_ABRE, 1100); if (t !== null) rachaduras(ctx, ramos(pe(alvo), 74, 8, sem), 1, 1.6, luzDe(VULTO, 0.4, 0.75 * (1 - t))) },
    duracaoDoChao: 2260, margemDoChao: { cima: 44, baixo: 48, lados: 84 },
    cena: cenaDe({ tinta: '#0a0418', escuro: 0.64, bate: [SB, SB_ABRE], tremor: 4.2, clarao: 0.32, cor: '#e8ccff', solta: 760, fim: 1350 }),
  },
})

// ---------------------------------------------------------------------------
// BUG BUZZ: asas de luz vibram e o zumbido viaja em favos que tremem.
// ---------------------------------------------------------------------------

const BZ = 240, BZ_FIM = 980, FRENTES = 4
const MEL = rampa('#ffffff', '#f8ffb0', '#c8e430', '#4c8410')
const FAVO = ['#24380c', '#6c9c18', '#c0e034', '#f0ff94', '#ffffff'] as const
/** Quatro asas, batendo rapido demais pra ver: copias defasadas. */
function asas(ctx: Ctx, p: Ponto, k: number, ms: number, luz: boolean): void {
  if (k < 0.05) return
  for (const s of [-1, 1]) for (const [a0, L, W] of [[-0.75, 50, 19], [0.12, 36, 15]] as const) for (let e = luz ? 2 : 0; e >= 0; e--) {
    const a = a0 + 0.13 * Math.sin(ms * 0.11 + e * 1.5), v = (x: number, y: number) => ({ x: p.x + s * (5 + (Math.cos(a) * x - Math.sin(a) * y) * k), y: p.y - 5 + (Math.sin(a) * x + Math.cos(a) * y) * k }), borda = Array.from({ length: 19 }, (_, i) => { const u = i / 18 * TAU; return v(L * (0.5 - 0.5 * Math.cos(u)), Math.sin(u) * W * 0.5 * (0.6 + 0.5 * (0.5 - 0.5 * Math.cos(u)))) })
    if (luz) { ctx.fillStyle = luzDe(MEL, 0.6, 0.14 * k); ctx.beginPath(); for (const q of borda) ctx.lineTo(q.x, q.y); ctx.fill() }
    else { tracar(ctx, borda, FAVO[0], 2.8, true); tracar(ctx, borda, FAVO[3], 1.4, true); for (const y of [-0.22, 0.22]) tracar(ctx, [v(3, 0), v(L * 0.55, W * y), v(L * 0.86, W * y * 1.2)], FAVO[2], 1.1) }
  }
}
/** A frente `i` do zumbido: arco de favos que cresce ao avancar. */
function frentes(c: ContextoVfx, casa: (p: Ponto, r: number, t: number, i: number) => void): void {
  const D = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y) + 34
  for (let i = 0; i < FRENTES; i++) { const t = janela(c.ms, i * 118, BZ * 1.5); if (t === null) continue; const d = 14 + (D - 14) * t, n = 3 + Math.floor(t * 4); for (let j = 0; j < n; j++) { const a = c.angulo + (j - (n - 1) / 2) * (12.5 + 4 * t) / d, treme = 2.4 * Math.sin(c.ms * 0.09 + j * 2 + i); casa(polar(c.origem, a, d + treme), (6 + 3.4 * t) * Math.min(1, t * 6), t, i) } }
}
const hexa = (p: Ponto, r: number, g: number) => Array.from({ length: 6 }, (_, i) => polar(p, g + i * TAU / 6, r))
function bugBuzz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semAg = sortear(rng, 14 * POR_AGULHA), sem = sortear(rng, 19 * 2)
  asas(ctx, origem, 1 - entrada(rampaDoTempo(ms, 520, 680)), ms, false)
  frentes(c, (p, r, t) => { const h = hexa(p, r * (1 - Math.max(0, t - 0.85) * 5), angulo); tracar(ctx, h, FAVO[0], 4.6, true); tracar(ctx, h, FAVO[2], 2.6, true); tracar(ctx, h, FAVO[4], 1, true) })
  // O favo se fecha em volta do alvo, treme e se desfaz.
  const solta = rampaDoTempo(ms, BZ_FIM - 160, BZ_FIM + 180)
  if (ms > BZ && solta < 1) for (let i = 0; i < 18; i++) { const dentro = i < 6, a = dentro ? i * TAU / 6 : (i - 6) * TAU / 12, d = dentro ? 34 : 53, nasce = recuo(limitar((ms - BZ - sem[i] * 170) / 130)); if (nasce <= 0) continue; const q = polar(alvo, a + TAU / 24 * (dentro ? 0 : 1), d + 1.8 * Math.sin(ms * 0.1 + i * 2) + 46 * solta * sem[i + 19], 0.85), h = hexa(q, 9.4 * nasce * (1 - solta), Math.PI / 6 + solta * 2); if (dentro) { tracar(ctx, h, FAVO[0], 4, true); tracar(ctx, h, FAVO[3], 1.8, true); continue } forma(ctx, FAVO[0], h, 1.6); forma(ctx, FAVO[(i % 3) + 1], h); forma(ctx, i % 3 === 2 ? FAVO[4] : FAVO[3], hexa({ x: q.x - 1.5, y: q.y - 1.5 }, 3.4 * nasce * (1 - solta), Math.PI / 6)) }
  agulhas(ctx, alvo, (ms - BZ) / 190, semAg, 88, [FAVO[2], FAVO[4]], angulo, 4.6)
}
function bugBuzzLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 32 * POR_FAISCA)
  asas(ctx, origem, 1 - rampaDoTempo(ms, 520, 680), ms, true); frentes(c, (p, r, t) => clarao(ctx, p, r * 1.7, r * 1.7, MEL, 0.6, 0.34 * (1 - t * 0.5)))
  const f = janela(ms, BZ, 360)
  if (f !== null) { clarao(ctx, alvo, 82, 76, MEL, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, alvo, 92 * (1 - f), MEL, (1 - f) ** 2, angulo + Math.PI / 2) }
  for (let i = 0; i < 4; i++) { const o = janela(ms, BZ + i * 170, 420); if (o !== null) onda(ctx, pe(alvo), 84, o, 7, MEL, 0.6) }
  if (ms > BZ && ms < BZ_FIM) clarao(ctx, alvo, 44, 42, MEL, 0.6, 0.3 * (1 - rampaDoTempo(ms, BZ_FIM - 200, BZ_FIM)))
  faiscas(ctx, ms, alvo, BZ, semF.slice(0, 72), angulo, 3.4, 0.44, MEL, 560); faiscas(ctx, ms, alvo, BZ_FIM - 120, semF.slice(72), 0, TAU, 0.36, MEL, 600)
}
const BUG_BUZZ = magnifico({
  desenhar: bugBuzz, luz: bugBuzzLuz, pele: peleDe(FAVO, 'esporo'), duracao: 1200, cauda: 360, impactos: [BZ],
  margem: { cima: 86, baixo: 80, lados: 88 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem }) => asas(ctx, origem, recuo(limitar(ms / duracao * 1.4)), ms, false),
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; asas(ctx, origem, recuo(limitar(t * 1.4)), ms, true); clarao(ctx, origem, 48, 44, MEL, 0.6, 0.5 * t) },
    chao: ({ ctx, ms, alvo }) => { const p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1500, 2050)); for (let i = 0; i < 19; i++) { const [d, a] = i === 0 ? [0, 0] : i < 7 ? [21, (i - 1) * TAU / 6] : [38, (i - 7) * TAU / 12 + 0.26], k = saida(rampaDoTempo(ms, BZ + d * 5, BZ + d * 5 + 160)) * some, q = polar(p, a, d, 0.45); if (k > 0.05) { const h = hexa(q, 10.4 * k, 0).map((v) => ({ x: v.x, y: q.y + (v.y - q.y) * 0.45 })); forma(ctx, FAVO[0], h, 1.4); forma(ctx, i % 3 ? FAVO[1] : FAVO[2], h) } } },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, BZ, 1100); if (t !== null) clarao(ctx, pe(alvo), 60, 28, MEL, 0.6, 0.4 * (1 - t)) },
    duracaoDoChao: 2060, margemDoChao: { cima: 34, baixo: 38, lados: 58 },
    cena: cenaDe({ tinta: '#10180a', escuro: 0.46, bate: [BZ], tremor: 3.8, clarao: 0.32, cor: '#fcffd8', solta: 900, fim: 1450 }),
  },
})

export const SONHO: Familia = { single: { dream_eater: DREAM_EATER, shadow_ball: SHADOW_BALL, bug_buzz: BUG_BUZZ }, area: { synchronoise: SYNCHRONOISE } }
