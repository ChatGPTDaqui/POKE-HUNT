// THUNDERBOLT, ICE BEAM, POWER GEM e ORIGIN PULSE: quatro jeitos de atirar luz.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, arco, clarao, convergeLuz, cristal, descarga, detritos, em, entrada, faiscas, feixe, fita, interior, janela, lente, limitar, luzDe, magnifico, mancha, mistura, onda, pe, pilar, polar,
  rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sortear, TAU, zigue, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Familia, type Tons,
} from './kit'
import { forma, tracar } from './investida'
import { cenaDe, peleDe } from './pecas'
type Ctx = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// THUNDERBOLT: um raio que serpenteia rente ao chao, agarra o alvo e nao solta.
// ---------------------------------------------------------------------------

const TB = 275, TB_LARGA = 960
const VOLT = rampa('#ffffff', '#fffcb0', '#ffd01c', '#a05c08')
const OURO = ['#4c2808', '#d88808', '#ffcc1c', '#fff48c', '#ffffff'] as const
const QUEIMADO: Tons = ['#1c1410', '#3c2c20', '#64503c', '#a08860']
/** O raio muda de forma a cada 60 ms; parado se o jogador pede menos movimento. */
const passo = (c: ContextoVfx, cada = 60) => (c.reduzido ? 0 : Math.floor(c.ms / cada))
/** A serpente: S largo com quinas vivas, da boca ate o alvo. */
function serpente(c: ContextoVfx, sem: readonly number[], ate: number, abre: number): Ponto[] {
  const N = 16, q = passo(c), n = c.angulo + Math.PI / 2, D = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y), l: Ponto[] = []
  for (let i = 0; i <= N; i++) { const u = i / N; if (u > ate) break; l.push(polar(polar(c.origem, c.angulo, 8 + (D - 8) * u), n, Math.sin(Math.PI * u) * (abre * Math.sin(u * 9 - c.ms * 0.012) + (sem[(i + q * 5) % sem.length] - 0.5) * 15 + (i % 2 ? 4.5 : -4.5)))) }
  return l
}
function raio(ctx: Ctx, l: readonly Ponto[], w: number): void { ctx.lineJoin = 'miter'; for (const [cor, k] of [[OURO[0], 2.1], [OURO[1], 1.6], [OURO[2], 1.15], [OURO[4], 0.5]] as const) tracar(ctx, l, cor, w * k) }
function thunderbolt(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 47), semAg = sortear(rng, 16 * POR_AGULHA), q = passo(c), solta = rampaDoTempo(ms, TB_LARGA - 90, TB_LARGA)
  if (solta < 1) {
    const l = serpente(c, sem, rampaDoTempo(ms, 20, TB), 17), m = serpente(c, sem.slice(13), rampaDoTempo(ms, 60, TB), -14)
    if (m.length > 2) raio(ctx, m, 2.4 * (1 - solta)); if (l.length > 1) raio(ctx, l, (5 + (q % 2)) * (1 - solta))
  }
  // A garra: aneis de raio em volta do corpo, apertando.
  if (ms > TB) for (let i = 0; i < 3; i++) { const g = ms * 0.007 * (i % 2 ? -1 : 1) + i * 2, R = 31 + 4 * Math.sin(ms * 0.02 + i) + 40 * solta, l = Array.from({ length: 12 }, (_, j) => { const a = g + j * 0.4, r = R + (sem[(j + q * 7 + i * 11) % 47] - 0.5) * 12; return { x: alvo.x + Math.cos(a) * r, y: alvo.y - 16 + i * 14 + Math.sin(a) * r * 0.4 } }); if (solta < 1) raio(ctx, l, 3 * (1 - solta)) }
  agulhas(ctx, alvo, (ms - TB) / 200, semAg, 92, [OURO[2], OURO[4]])
  agulhas(ctx, alvo, (ms - TB_LARGA + 60) / 240, semAg, 104, [OURO[1], OURO[3]], 0.2)
}
function thunderboltLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, rng } = c, sem = sortear(rng, 47), semF = sortear(rng, 48 * POR_FAISCA), l = serpente(c, sem, rampaDoTempo(ms, 20, TB), 17), q = passo(c, 45)
  if (ms < TB_LARGA && l.length > 1) { descarga(ctx, l, 5, VOLT, 0.42); const z = l[l.length - 1]; if (ms < TB) clarao(ctx, z, 34, 34, VOLT, 0.2, 0.9); clarao(ctx, origem, 34, 32, VOLT, 0.4, 0.45) }
  const g = janela(ms, TB, TB_LARGA - TB)
  if (g !== null) {
    clarao(ctx, alvo, 58, 54, VOLT, 0.4, c.reduzido ? 0.4 : em(sem[q % 47], 0.28, 0.55))
    for (let i = 0; i < 3; i++) { const a = sem[(q + i * 9) % 47] * TAU; descarga(ctx, zigue(polar(alvo, a, 18), polar(alvo, a, em(sem[(q + i * 5) % 47], 46, 78)), 9, 5, sem, q + i * 3), 1.5, VOLT, 0.8) }
  }
  const f = janela(ms, TB, 340)
  if (f !== null) { clarao(ctx, alvo, 92, 84, VOLT, 0.2 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 108 * (1 - f), VOLT, (1 - f) ** 2) }
  for (const t0 of [TB, TB_LARGA - 50]) { const o = janela(ms, t0, 460); if (o !== null) onda(ctx, pe(alvo), 98, o, 12, VOLT, 0.8) }
  faiscas(ctx, ms, alvo, TB, semF.slice(0, 96), 0, TAU, 0.5, VOLT, 640); faiscas(ctx, ms, alvo, TB_LARGA - 50, semF.slice(96), 0, TAU, 0.46, VOLT, 620)
}
const THUNDERBOLT = magnifico({
  desenhar: thunderbolt, luz: thunderboltLuz, pele: peleDe(OURO, 'faisca', QUEIMADO), duracao: 1200, cauda: 420, impactos: [TB],
  margem: { cima: 96, baixo: 88, lados: 96 },
  palco: {
    antecipa: (c) => { const { ctx, ms, duracao, origem, rng } = c, sem = sortear(rng, 47), t = ms / duracao, q = passo(c, 70); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + q * 0.7, r = 38 - 14 * t; raio(ctx, zigue(polar(origem, a, r), polar(origem, a + 1.1, r), 8, 5, sem, q + i * 5), 1 + 1.6 * t) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao; convergeLuz(ctx, origem, 70, t, sem, VOLT, 0.6); clarao(ctx, origem, 50, 48, VOLT, 0.45, 0.7 * t) },
    chao: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, TB, TB + 420)) * (1 - entrada(rampaDoTempo(ms, 1700, 2250))); if (k > 0.02) { mancha(ctx, p, 50, k, sem, QUEIMADO[1]); mancha(ctx, p, 34, k, sem.slice(9), QUEIMADO[0]); rachaduras(ctx, ramos(p, 78, 9, sem), k, 2, QUEIMADO[0]) } },
    chaoLuz: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), t = janela(ms, TB, 1300); if (t !== null) { rachaduras(ctx, ramos(p, 78, 9, sem), saida(limitar(t * 4)), 1.8, luzDe(VOLT, 0.3, 0.8 * (1 - t))); clarao(ctx, p, 74, 34, VOLT, 0.6, 0.5 * (1 - t)) } },
    duracaoDoChao: 2260, margemDoChao: { cima: 46, baixo: 50, lados: 88 },
    cena: cenaDe({ tinta: '#141004', escuro: 0.56, bate: [TB], tremor: 4.2, clarao: 0.42, cor: '#fffcd0', solta: 900, fim: 1450 }),
  },
})

// ---------------------------------------------------------------------------
// ICE BEAM: um fio de frio. Onde ele passa, o ar vira cristal; a ponte inteira
// aparece, brilha e quebra.
// ---------------------------------------------------------------------------

const IB = 200, IB_QUEBRA = 620, ESPINHOS = 12, LEQUE = 11
const FRIO = rampa('#ffffff', '#dcfcff', '#70d4ff', '#3458c0')
const GELO: Tons = ['#1c3c7c', '#4c90dc', '#94dcfc', '#f0ffff']
function iceBeam(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, ESPINHOS * 4), semL = sortear(rng, LEQUE * 3), semAg = sortear(rng, 12 * POR_AGULHA), semC = sortear(rng, 26 * 4), D = Math.hypot(alvo.x - origem.x, alvo.y - origem.y)
  const l: { p: Ponto; a: number; L: number; w: number }[] = []
  for (let i = 0; i < ESPINHOS; i++) { const u = 0.16 + 0.68 * i / (ESPINHOS - 1), s = i % 2 ? 1 : -1, k = recuo(limitar((ms - 30 - (IB - 20) * u) / 130)); l.push({ p: polar(origem, angulo, D * u), a: angulo + s * em(sem[i * 4], 0.5, 1.5), L: em(sem[i * 4 + 1], 15, 32) * (0.55 + 0.6 * u) * k, w: em(sem[i * 4 + 2], 11, 16) }) }
  // Leque atras do alvo: a flor de gelo onde o fio bateu.
  for (let i = 0; i < LEQUE; i++) { const k = recuo(limitar((ms - IB - semL[i * 3] * 90) / 150)); l.push({ p: polar(alvo, angulo, 10), a: angulo + (i / (LEQUE - 1) - 0.5) * 3.7, L: em(semL[i * 3 + 1], 40, 62) * k, w: em(semL[i * 3 + 2], 10, 15) }) }
  if (ms < IB_QUEBRA) { if (ms < 470) fita(ctx, [0, 0.25, 0.5, 0.75, 1].map((u) => polar(origem, angulo, 8 + (D - 8) * u * rampaDoTempo(ms, 0, IB - 20))), 8 * (1 - rampaDoTempo(ms, 390, 470)), [[GELO[0], 1.3], [GELO[2], 1], [GELO[3], 0.6]], () => 1); for (const x of l) cristal(ctx, x.p, x.a, x.L, x.w, GELO) }
  else for (const [i, x] of l.entries()) for (let j = 0; j < 2; j++) {
    // Quebra: cada cristal vira dois cacos que voam e caem.
    const s = semC.slice((i * 2 + j) % 26 * 4, (i * 2 + j) % 26 * 4 + 4), idade = ms - IB_QUEBRA, f = idade / (420 + 260 * s[0]); if (f >= 1) continue
    const b = polar(x.p, x.a, x.L * (0.3 + 0.4 * j)), v = em(s[1], 0.04, 0.13); cristal(ctx, { x: b.x + Math.cos(x.a) * v * idade, y: b.y + Math.sin(x.a) * v * idade - 0.05 * idade + 0.0004 * idade * idade }, x.a + (s[2] - 0.5) * 0.014 * idade, x.L * 0.4 * (1 - f), x.w * 0.8 * (1 - f), GELO)
  }
  agulhas(ctx, alvo, (ms - IB) / 180, semAg, 78, [GELO[2], GELO[3]], angulo, 4); agulhas(ctx, alvo, (ms - IB_QUEBRA) / 220, semAg, 92, [GELO[1], GELO[3]])
}
function iceBeamLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, semF = sortear(rng, 40 * POR_FAISCA)
  if (ms < 480) { const z = mistura(polar(origem, angulo, 8), alvo, rampaDoTempo(ms, 0, IB - 20)); feixe(ctx, polar(origem, angulo, 8), z, 9 * (1 - rampaDoTempo(ms, 380, 480)), ms, FRIO, 0.8); clarao(ctx, z, 32, 32, FRIO, 0.2, 0.8); clarao(ctx, polar(origem, angulo, 8), 22, 22, FRIO, 0.2, 0.7) }
  const f = janela(ms, IB, 340)
  if (f !== null) { clarao(ctx, alvo, 82, 74, FRIO, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.6); lente(ctx, alvo, 92 * (1 - f), FRIO, (1 - f) ** 2, angulo + Math.PI / 2) }
  // Um brilho corre pela ponte antes de ela quebrar.
  const b = janela(ms, 450, IB_QUEBRA - 450)
  if (b !== null) lente(ctx, mistura(origem, alvo, b), 46, FRIO, Math.sin(Math.PI * b), 0.6)
  const o = janela(ms, IB_QUEBRA, 460)
  if (o !== null) { onda(ctx, pe(alvo), 96, o, 11, FRIO, 0.8); clarao(ctx, alvo, 70, 64, FRIO, 0.3 + 0.5 * o, 0.6 * (1 - o) ** 2) }
  faiscas(ctx, ms, alvo, IB, semF.slice(0, 64), angulo, 3, 0.4, FRIO, 520); faiscas(ctx, ms, mistura(origem, alvo, 0.6), IB_QUEBRA, semF.slice(64), 0, TAU, 0.3, FRIO, 640)
}
const ICE_BEAM = magnifico({
  // 800: a duracao que os feixes ja tinham no jogo (DURACAO_DOS_FEIXES).
  desenhar: iceBeam, luz: iceBeamLuz, pele: peleDe([GELO[0], GELO[1], GELO[2], GELO[3], '#ffffff'], 'cristal'), duracao: 800, cauda: 620, impactos: [IB],
  margem: { cima: 88, baixo: 84, lados: 92 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => { const t = ms / duracao, p = polar(origem, angulo, 12); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + ms * 0.002; cristal(ctx, polar(p, a, 8 + 16 * (1 - t)), a, 19 * saida(limitar(t * 1.6 - i * 0.08)), 8, GELO) } },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao, p = polar(origem, angulo, 12); convergeLuz(ctx, p, 66, t, sem, FRIO, 0.7); clarao(ctx, p, 32, 32, FRIO, 0.25, 0.7 * t) },
    chao: ({ ctx, ms, origem, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1500, 2050)), k = saida(rampaDoTempo(ms, IB, IB + 220)) * some; for (let i = 0; i < 4; i++) { const g = saida(rampaDoTempo(ms, 40 + i * 40, 220 + i * 40)) * some; if (g > 0.03) mancha(ctx, mistura(pe(origem), p, 0.25 + i * 0.18), 15 + sem[i] * 7, g, sem.slice(i * 4), GELO[2]) } if (k > 0.03) { mancha(ctx, p, 56, k, sem, GELO[1]); mancha(ctx, p, 51, k, sem, GELO[2]); mancha(ctx, { x: p.x - 4, y: p.y - 2 }, 28, k, sem, GELO[3]); rachaduras(ctx, ramos(p, 48, 7, sem), saida(rampaDoTempo(ms, IB_QUEBRA, IB_QUEBRA + 90)) * some, 1.4, GELO[1]) } },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, IB, 1100); if (t !== null) clarao(ctx, pe(alvo), 64, 30, FRIO, 0.5, 0.4 * (1 - t)) },
    duracaoDoChao: 2060, margemDoChao: { cima: 40, baixo: 46, lados: 72 },
    cena: cenaDe({ tinta: '#06183c', escuro: 0.48, bate: [IB, IB_QUEBRA], tremor: 3.2, clarao: 0.34, cor: '#e4fcff', solta: 660, fim: 1150 }),
  },
})

// ---------------------------------------------------------------------------
// POWER GEM: a gema e lapidada no ar, faceta por faceta. Pronta, ela parte a
// luz e cada cor vira um raio.
// ---------------------------------------------------------------------------

const PG = 420, PG_TIRO = 330, PG_FIM = 760
const JOIA = rampa('#ffffff', '#ffe4fc', '#f088e8', '#6430a8')
const GEMA = ['#2c1454', '#8c3cc8', '#e070e4', '#ffc0f4', '#ffffff'] as const
const RAIOS = ['#ff5c7c', '#ffb030', '#fff060', '#58e08c', '#50c0ff', '#a87cff'] as const
/** Facetas em coordenadas de -1 a 1: coroa em cima, pavilhao em ponta embaixo. [cor, pontos]. */
const FACETAS: readonly (readonly [number, readonly number[]])[] = [
  [4, [-0.42, -0.72, 0.42, -0.72, 0.3, -0.42, -0.3, -0.42]], [3, [-0.42, -0.72, -0.3, -0.42, -0.62, -0.14, -1, -0.2]], [1, [0.42, -0.72, 1, -0.2, 0.62, -0.14, 0.3, -0.42]], [3, [-0.3, -0.42, 0, -0.12, -0.62, -0.14]],
  [4, [-0.3, -0.42, 0.3, -0.42, 0, -0.12]], [2, [0.3, -0.42, 0.62, -0.14, 0, -0.12]], [2, [-1, -0.2, -0.62, -0.14, 0, 1]], [3, [-0.62, -0.14, 0, -0.12, 0, 1]], [2, [0, -0.12, 0.62, -0.14, 0, 1]], [1, [0.62, -0.14, 1, -0.2, 0, 1]],
]
/** Ao lado de quem usa, do lado de baixo: nao tapa nome nem barra, e os raios passam livres. */
const lugarDaGema = (c: ContextoVfx): Ponto => { const s = Math.sin(c.angulo + 2.1) >= Math.sin(c.angulo - 2.1) ? 2.1 : -2.1, q = polar(c.origem, c.angulo + s, 40); return { x: q.x, y: q.y + 1.6 * Math.sin(c.ms * 0.008) } }
function gema(ctx: Ctx, p: Ponto, R: number, monta: number, solta: number): void {
  FACETAS.forEach(([cor, v], i) => {
    const u = saida(limitar(monta * FACETAS.length * 0.5 - i * 0.42)); if (u <= 0 || solta >= 1) return
    let mx = 0, my = 0; for (let j = 0; j < v.length; j += 2) { mx += v[j]; my += v[j + 1] } mx /= v.length / 2; my /= v.length / 2
    const longe = 2.1 * (1 - u) + 2.4 * solta, k = u * (1 - solta), pts: Ponto[] = []
    for (let j = 0; j < v.length; j += 2) pts.push({ x: p.x + (mx * (1 + longe) + (v[j] - mx) * k) * R, y: p.y + (my * (1 + longe) + (v[j + 1] - my) * k) * R })
    forma(ctx, GEMA[0], pts, 2); forma(ctx, GEMA[cor], pts)
  })
}
function powerGem(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 24), semAg = sortear(rng, 18 * POR_AGULHA), semD = sortear(rng, 12 * POR_DETRITO), p = lugarDaGema(c), a = Math.atan2(alvo.y - p.y, alvo.x - p.x)
  const ate = entrada(rampaDoTempo(ms, PG_TIRO, PG)), fecha = 1 - rampaDoTempo(ms, PG_FIM - 170, PG_FIM - 20)
  if (ate > 0 && fecha > 0) RAIOS.forEach((cor, i) => { const s = i - 2.5, fim = { x: alvo.x + Math.cos(a + Math.PI / 2) * s * 8, y: alvo.y + Math.sin(a + Math.PI / 2) * s * 8 }, b = polar(polar(p, a, 14), a + Math.PI / 2, s * 3), m = polar(mistura(b, fim, 0.5), a + Math.PI / 2, s * 7), l = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => { const t = u * ate; return mistura(mistura(b, m, t), mistura(m, fim, t), t) }); fita(ctx, l, 8.5 * fecha, [[GEMA[0], 1.4], [cor, 1], [GEMA[4], 0.4]], (u) => 0.7 + 0.3 * u) })
  gema(ctx, p, 25 * (1 + 0.12 * Math.sin(Math.PI * rampaDoTempo(ms, PG_TIRO - 40, PG_TIRO + 120))), 1, entrada(rampaDoTempo(ms, PG_FIM, PG_FIM + 300)))
  // Lascas coloridas no alvo.
  for (let i = 0; i < 12; i++) { const idade = ms - PG - sem[i] * 60, f = idade / 620; if (idade < 0 || f >= 1) continue; const g = i / 12 * TAU + sem[i + 12], q = polar(alvo, g, 74 * saida(f)), r = 8 * (1 - f), z = ms * 0.01 + i, v = [polar(q, z, r * 1.4), polar(q, z + 1.6, r * 0.7), polar(q, z + 3.14, r * 1.4), polar(q, z + 4.7, r * 0.7)]; forma(ctx, GEMA[0], v, 1.8); forma(ctx, RAIOS[i % 6], v); forma(ctx, GEMA[4], [v[0], v[1], q]) }
  agulhas(ctx, alvo, (ms - PG) / 220, semAg, 92, [GEMA[2], GEMA[4]]); detritos(ctx, ms, pe(alvo), PG, semD, { vel: 0.42, tam: 5, vida: 700, abre: 3, chao: pe(alvo).y + 14, tons: [GEMA[0], GEMA[1], GEMA[3]] })
}
function powerGemLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 36 * POR_FAISCA), p = lugarDaGema(c), v = janela(ms, 0, PG_FIM + 100)
  if (v !== null) clarao(ctx, p, 50, 50, JOIA, 0.45, 0.4 * sobeDesce(v, 0.1, 0.2)); const b = janela(ms, 90, 260)
  if (b !== null) lente(ctx, polar(p, -2.2, 16), 52 * Math.sin(Math.PI * b), JOIA, Math.sin(Math.PI * b))
  const f = janela(ms, PG, 400)
  if (f !== null) { clarao(ctx, alvo, 92, 84, JOIA, 0.2 + 0.6 * f, 0.75 * (1 - f) ** 1.6); lente(ctx, alvo, 106 * (1 - f), JOIA, (1 - f) ** 2) }
  if (ms > PG && ms < PG_FIM) clarao(ctx, alvo, 48, 44, JOIA, 0.3, 0.45 * (1 - rampaDoTempo(ms, PG_FIM - 200, PG_FIM)))
  const o = janela(ms, PG, 480)
  if (o !== null) onda(ctx, pe(alvo), 98, o, 12, JOIA, 0.8)
  faiscas(ctx, ms, alvo, PG, semF.slice(0, 96), 0, TAU, 0.46, JOIA, 640); faiscas(ctx, ms, p, PG_FIM, semF.slice(96), 0, TAU, 0.3, JOIA, 560)
}
const POWER_GEM = magnifico({
  desenhar: powerGem, luz: powerGemLuz, pele: peleDe(GEMA, 'cristal', RAIOS), duracao: 1200, cauda: 260, impactos: [PG],
  margem: { cima: 124, baixo: 80, lados: 96 },
  palco: {
    antecipa: (c) => gema(c.ctx, lugarDaGema(c), 25, c.ms / c.duracao, 0),
    antecipaLuz: (c) => { const { ctx, ms, duracao } = c, t = ms / duracao; clarao(ctx, lugarDaGema(c), 46, 46, JOIA, 0.5, 0.45 * t) },
    chao: ({ ctx, ms, alvo, rng }) => { const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, PG, PG + 160)) * (1 - entrada(rampaDoTempo(ms, 1700, 2250))); if (k > 0.03) { rachaduras(ctx, ramos(p, 66, 7, sem), k, 2.4, GEMA[0]); for (let i = 0; i < 9; i++) { const q = polar(p, i * 0.7 + sem[i], em(sem[i + 9], 30, 60), 0.45); cristal(ctx, q, -Math.PI / 2 + (q.x - p.x) * 0.012, 15 * k * em(sem[i + 18], 0.7, 1.2), 8 * k, [GEMA[0], GEMA[1], GEMA[2], GEMA[3]]) } } },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, PG, 1100), p = pe(alvo); if (t !== null) RAIOS.forEach((cor, i) => { const r = rampa(cor, cor), q = polar(p, i * TAU / 6 + 0.4, 34, 0.45); clarao(ctx, q, 30, 14, r, 0.5, 0.45 * (1 - t)) }) },
    duracaoDoChao: 2260, margemDoChao: { cima: 52, baixo: 46, lados: 78 },
    cena: cenaDe({ tinta: '#160828', escuro: 0.5, bate: [PG], tremor: 4, clarao: 0.38, cor: '#ffecfc', solta: 760, fim: 1300 }),
  },
})

// ---------------------------------------------------------------------------
// ORIGIN PULSE (area): veios azuis correm pelo chao, desenham sinais em onda, e
// deles sobem pilares de agua-luz.
// ---------------------------------------------------------------------------

const OP = 260, PILARES = 13
const ABISMO = rampa('#ffffff', '#c4fcff', '#2cc4ff', '#1430b0')
const FUNDO = ['#081c5c', '#1450c0', '#2ca4f4', '#94f0ff', '#ffffff'] as const
const pilaresDe = (c: ContextoVfx, sem: readonly number[]) => interior(c.alvo, c.raio, PILARES, 0.6).map((q, i) => ({ p: q.p, t0: OP - 30 + q.d / c.raio * 380 + sem[i] * 60, h: em(sem[i + PILARES], 58, 92), w: em(sem[i + PILARES * 2], 13, 18), i })).filter((q) => q.i > 1).sort((a, b) => a.p.y - b.p.y)
const alturaDoPilar = (ms: number, t0: number) => recuo(limitar((ms - t0) / 170)) * (1 - entrada(rampaDoTempo(ms, t0 + 300, t0 + 520)))
/** Sinal inventado: tres ondas cortadas por um traco, dentro de um aro. */
function sinal(p: Ponto, r: number): Ponto[][] { return [arco(p, r, r * 0.45, 0, TAU, 22), ...[-0.4, 0, 0.4].map((o) => Array.from({ length: 9 }, (_, j) => ({ x: p.x + (j / 8 - 0.5) * r * 1.3, y: p.y + o * r * 0.62 + Math.sin(j * 1.57) * r * 0.1 })))] }
function originPulse(c: ContextoVfx): void {
  const { ctx, ms, rng } = c, sem = sortear(rng, PILARES * 3)
  for (const q of pilaresDe(c, sem)) {
    const h = q.h * alturaDoPilar(ms, q.t0); if (h < 3) continue
    const l = Array.from({ length: 11 }, (_, j) => ({ x: q.p.x + Math.sin(j * 0.9 - ms * 0.016 + q.i) * 2.4 * j / 10, y: q.p.y - h * j / 10 })), s = ms * 0.016 + q.i
    fita(ctx, l, q.w, [[FUNDO[0], 1.25], [FUNDO[1], 1], [FUNDO[2], 0.72], [FUNDO[3], 0.4], [FUNDO[4], 0.16]], (u) => (1.15 - 0.6 * u) * Math.min(1, (1 - u) * 5))
    // Fitas de agua enroladas no pilar.
    fita(ctx, Array.from({ length: 15 }, (_, j) => ({ x: q.p.x + Math.cos(j * 0.8 - s) * q.w * 0.72, y: q.p.y - h * (0.08 + 0.75 * j / 14) + Math.sin(j * 0.8 - s) * 3 })), 4.4, [[FUNDO[0], 1.3], [FUNDO[3], 0.9]])
    // Coroa no pe.
    for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + q.i, b = polar(q.p, a, q.w * 0.8, 0.45); fita(ctx, [b, { x: b.x + Math.cos(a) * 5, y: b.y - 8 }, { x: b.x + Math.cos(a) * 13, y: b.y - 9 }, { x: b.x + Math.cos(a) * 17, y: b.y - 3 }], 6 * h / q.h, [[FUNDO[0], 1.4], [FUNDO[2], 1], [FUNDO[4], 0.35]]) }
  }
}
function originPulseLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, raio: R, rng } = c, sem = sortear(rng, PILARES * 3), semF = sortear(rng, 30 * POR_FAISCA)
  for (const q of pilaresDe(c, sem)) { const k = alturaDoPilar(ms, q.t0); if (k <= 0.02) continue; pilar(ctx, q.p, q.h * k * 1.08, q.w * 0.95, ABISMO, 0.42 * k); const t = janela(ms, q.t0, 260); if (t !== null) clarao(ctx, q.p, 34, 18, ABISMO, 0.2 + 0.5 * t, 0.75 * (1 - t)) }
  const f = janela(ms, OP, 360)
  if (f !== null) clarao(ctx, alvo, 78, 66, ABISMO, 0.2 + 0.6 * f, 0.7 * (1 - f) ** 1.5)
  for (const t0 of [OP, OP + 170]) { const o = janela(ms, t0, 700); if (o !== null) onda(ctx, pe(alvo), R * 0.98, o, 13, ABISMO, 0.75) }
  faiscas(ctx, ms, alvo, OP, semF, -Math.PI / 2, 4.6, 0.5, ABISMO, 760)
}
const ORIGIN_PULSE = magnifico({
  desenhar: originPulse, luz: originPulseLuz, pele: peleDe(FUNDO, 'gota'), duracao: 1450, cauda: 300, impactos: [OP],
  margem: { cima: 70, baixo: 24, lados: 24 }, alcance: 130,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo }) => { const t = ms / duracao; for (let i = 0; i < 3; i++) fita(ctx, arco({ x: alvo.x, y: alvo.y + 12 - i * 13 }, 34 - i * 4, 14 - i * 2, ms * 0.008 * (i % 2 ? -1 : 1) + i, ms * 0.008 * (i % 2 ? -1 : 1) + i + 4.4 * saida(t), 22), 7 * t, [[FUNDO[0], 1.3], [FUNDO[2], 1], [FUNDO[4], 0.35]]) },
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => { const sem = sortear(rng, 22 * 3), t = ms / duracao; convergeLuz(ctx, alvo, 92, t, sem, ABISMO, 0.8, 0.5); clarao(ctx, pe(alvo), 62, 30, ABISMO, 0.5, 0.7 * t) },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 80), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1550, 2300)), k = saida(rampaDoTempo(ms, 0, 480)) * some
      if (k > 0.02) { rachaduras(ctx, ramos(p, R * 0.92, 11, sem), k, 5 * some, FUNDO[0]); rachaduras(ctx, ramos(p, R * 0.92, 11, sem), k, 2.6 * some, FUNDO[2]) }
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 80), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1300, 2200)), k = saida(rampaDoTempo(ms, 0, 480))
      if (some <= 0) return
      rachaduras(ctx, ramos(p, R * 0.92, 11, sem), k, 1.6, luzDe(ABISMO, 0.25, 0.75 * some)); clarao(ctx, p, R * 0.85, R * 0.38, ABISMO, 0.7, 0.4 * k * some)
      ctx.lineCap = 'round'
      for (const [i, q] of interior(alvo, R, PILARES, 0.6).entries()) { const s = rampaDoTempo(ms, 30 + q.d * 1.6, 230 + q.d * 1.6); if (i > 0 && s > 0) for (const l of sinal(q.p, 21 * saida(s))) tracar(ctx, l, luzDe(ABISMO, 0.2, 0.75 * some), 1.6) }
    },
    duracaoDoChao: 2310, margemDoChao: { cima: 16, baixo: 22, lados: 16 },
    cena: cenaDe({ tinta: '#030e34', escuro: 0.54, bate: [OP], tremor: 4.2, clarao: 0.34, cor: '#d0f8ff', solta: 960, fim: 1600 }),
  },
})

export const PRISMA: Familia = { single: { thunderbolt: THUNDERBOLT, ice_beam: ICE_BEAM, power_gem: POWER_GEM }, area: { origin_pulse: ORIGIN_PULSE } }
