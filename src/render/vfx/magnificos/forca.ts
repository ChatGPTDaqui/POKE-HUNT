// SUPERPOWER, CLOSE COMBAT e HAMMER ARM: a gravidade, a guarda aberta e o martelo.
// Conceitos em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, convergeLuz, cratera, detritos, em, entrada, estouro, faiscas, fita, janela, lente, limitar, magnifico, mistura, onda, pe, pilar,
  poeira, polar, rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sombra, sortear, TAU, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA,
  type Familia, type Tons,
} from './kit'
import { forma, noEixo, pts, tracar } from './investida'
import { cenaDe, pedra, peleDe, punhoDeFrente } from './pecas'
type Ctx = CanvasRenderingContext2D

const TERRA: Tons = ['#2a1c18', '#5a4236', '#8c6c54', '#c8a884']

// ---------------------------------------------------------------------------
// SUPERPOWER: a gravidade obedece. As pedras sobem e param; quando a forca sai
// inteira, todas caem de uma vez. Quem usou fica cinza.
// ---------------------------------------------------------------------------

const SP = 260, PEDRAS = 11
const OURO = rampa('#ffffff', '#fff0a0', '#ffb01c', '#a83808')
const AURA = ['#4a1c08', '#c8480c', '#ff9a1c', '#ffd84a', '#fffbe0'] as const
const CINZA: Tons = ['#2c2a30', '#56525c', '#8a8690', '#bcb8c0']

/** Onde cada pedra paira: em volta dos dois, fora da linha entre eles. */
const lugarDaPedra = (c: ContextoVfx, i: number, sem: readonly number[]): { chao: Ponto; alto: number; r: number } => {
  const m = mistura(pe(c.origem), pe(c.alvo), 0.6), a = (i + 0.5 * sem[i * 3]) / PEDRAS * TAU
  return { chao: polar(m, a, em(sem[i * 3 + 1], 66, 88), 0.62), alto: em(sem[i * 3 + 2], 26, 58), r: em(sem[(i * 3 + 4) % 33], 5.5, 10.5) }
}
function pedrasNoAr(c: ContextoVfx, sem: readonly number[], sobe: (i: number) => number, some = 1): void {
  for (let i = 0; i < PEDRAS; i++) { const q = lugarDaPedra(c, i, sem), u = sobe(i); pedra(c.ctx, { x: q.chao.x, y: q.chao.y - q.alto * u }, q.r * Math.min(1, 0.4 + u) * some, sem[i] * 6 + u * 0.8, TERRA) }
}

function superpower(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 33), semAg = sortear(rng, 16 * POR_AGULHA), semD = sortear(rng, 12 * POR_DETRITO), semC = sortear(rng, 14 * POR_BAFORADA)
  const cai = entrada(rampaDoTempo(ms, SP - 40, SP + 60))
  pedrasNoAr(c, sem, () => 1 - cai, 1 - rampaDoTempo(ms, 900, 1250))
  // O empurrao: tres paredes de forca, uma dentro da outra, que atravessam o alvo.
  for (let i = 0; i < 3; i++) {
    const t0 = 70 + i * 55, u = rampaDoTempo(ms, t0, SP + 40 + i * 70), some = rampaDoTempo(ms, SP + 40 + i * 40, SP + 330 + i * 60)
    if (u <= 0 || some >= 1) continue
    const q = mistura(polar(origem, angulo, 8), polar(alvo, angulo, 48 - i * 16), entrada(u)), W = em(u, 26, 60 - i * 8), G = (10 - i * 1.6) * (1 - some)
    noEixo(ctx, q, angulo, () => {
      const l = (w: number) => Array.from({ length: 15 }, (_, j) => { const v = j / 7 - 1; return { x: -13 * v * v, y: v * w } })
      fita(ctx, l(W), G, [[AURA[1], 1.5], [AURA[2], 1], [AURA[4], 0.55]], (v) => Math.sin(Math.PI * v))
    })
  }
  agulhas(ctx, alvo, (ms - SP) / 220, semAg, 92, [AURA[2], AURA[4]], angulo, 4.4)
  detritos(ctx, ms, pe(alvo), SP, semD, { vel: 0.46, tam: 5.5, vida: 760, dir: -Math.PI / 2, abre: 2.8, chao: pe(alvo).y + 12, tons: [TERRA[0], TERRA[1], TERRA[3]] })
  // A forca acabou: o que resta em quem usou sobe em cinza.
  estouro(ctx, ms, origem, 560, semC, { R: 18, tam: 4.6, vida: 520, sobe: 26, dir: -Math.PI / 2, abre: 2.6, tons: () => CINZA })
}
function superpowerLuz(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, rng } = c, semF = sortear(rng, 34 * POR_FAISCA), segura = 1 - rampaDoTempo(ms, SP - 60, SP + 160)
  if (segura > 0) { clarao(ctx, origem, 46, 54, OURO, 0.55, 0.75 * segura); pilar(ctx, pe(origem), 92 * segura, 17, OURO, 0.5 * segura) }
  const f = janela(ms, SP, 420)
  if (f !== null) { clarao(ctx, alvo, 92, 82, OURO, 0.25 + 0.6 * f, 0.8 * (1 - f) ** 1.6); lente(ctx, alvo, 104 * (1 - f), OURO, (1 - f) ** 2) }
  const o = janela(ms, SP, 520)
  if (o !== null) onda(ctx, pe(alvo), 108, o, 15, OURO, 0.95)
  faiscas(ctx, ms, alvo, SP, semF, c.angulo, 2.8, 0.52, OURO, 680)
}
const SUPERPOWER = magnifico({
  desenhar: superpower, luz: superpowerLuz, pele: peleDe(AURA, 'golpe', TERRA, CINZA), duracao: 1000, cauda: 500, impactos: [SP],
  margem: { cima: 98, baixo: 88, lados: 104 },
  palco: {
    antecipa: (c) => { const sem = sortear(c.rng, 33), t = c.ms / c.duracao; pedrasNoAr(c, sem, (i) => recuo(limitar(t * 1.7 - sem[i] * 0.6)), Math.min(1, t * 6)) },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => { const sem = sortear(rng, 24 * 3), t = ms / duracao; convergeLuz(ctx, origem, 70, t, sem, OURO, 0.4); clarao(ctx, origem, 24 + 24 * t, 28 + 28 * t, OURO, 0.5, 0.8 * t); pilar(ctx, pe(origem), 92 * t, 17 * t, OURO, 0.5 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, origem, rng } = c, sem = sortear(rng, 33), semR = sortear(rng, 60), some = 1 - entrada(rampaDoTempo(ms, 1700, 2250)), p = pe(alvo)
      if (some <= 0) return
      const cai = entrada(rampaDoTempo(ms, SP - 40, SP + 60)), k = saida(rampaDoTempo(ms, SP, SP + 140)) * some
      for (let i = 0; i < PEDRAS; i++) { const q = lugarDaPedra(c, i, sem); if (cai < 1) sombra(ctx, { x: q.chao.x, y: q.chao.y + 5 }, q.r * em(cai, 0.7, 1.2), TERRA[0]); else { cratera(ctx, { x: q.chao.x, y: q.chao.y + 4 }, q.r * 1.7, k, sem, TERRA); poeira(ctx, q.chao, 22, rampaDoTempo(ms, SP + 60, SP + 460), sem.slice(i, i + 9), 5, TERRA) } }
      rachaduras(ctx, ramos(p, 74, 7, semR), k, 3 * some, TERRA[0]); rachaduras(ctx, ramos(pe(origem), 34, 6, semR), some, 2.2 * some, TERRA[0])
      cratera(ctx, p, 38, k, semR, TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, SP, 900); if (t !== null) clarao(ctx, pe(alvo), 78, 36, OURO, 0.5, 0.6 * (1 - t)) },
    duracaoDoChao: 2260, margemDoChao: { cima: 74, baixo: 76, lados: 104 },
    cena: cenaDe({ tinta: '#1a0a04', escuro: 0.52, bate: [SP], tremor: 5, clarao: 0.45, cor: '#ffe9a8', solta: 560, fim: 1150 }),
  },
})

// ---------------------------------------------------------------------------
// CLOSE COMBAT: quem ataca larga a propria guarda. O escudo se quebra, e o
// primeiro soco abre um tunel de punhos que ecoam.
// ---------------------------------------------------------------------------

const CC = 120, SOCOS = 15
const RUBRO = rampa('#ffffff', '#ffe0b0', '#ff5a2c', '#8c0f3c')
const GELO = rampa('#ffffff', '#c8f6ff', '#3cb4f0', '#1c3c9c')
const SOCO = ['#4a0a24', '#c41f3c', '#ff6a34', '#ffc06a', '#fff6e0'] as const
const VIDRO: Tons = ['#143068', '#2f7cd0', '#7fd4f6', '#eefcff']
const HEX = Array.from({ length: 6 }, (_, i) => i / 6 * TAU + Math.PI / 6)
const escudoEm = (c: ContextoVfx) => polar(c.origem, c.angulo, 15)
/** Os socos, em leque aberto pra frente: instante, lugar e tamanho. O primeiro e o que machuca. */
const soco = (c: ContextoVfx, i: number, sem: readonly number[]) => {
  if (i === 0) return { t: CC, p: c.alvo, r: 17, gira: 0 }
  const lado = i % 2 ? 1 : -1, a = c.angulo + Math.PI / 2 * lado
  return { t: CC + 60 + i * 42, p: polar(polar(c.alvo, a, em(sem[i * 3], 14, 46)), c.angulo, em(sem[i * 3 + 1], -14, 34)), r: em(sem[i * 3 + 2], 9, 13.5), gira: (sem[i] - 0.5) * 0.7 }
}
function closeCombat(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, SOCOS * 3), semV = sortear(rng, 18 * 3), semAg = sortear(rng, 14 * POR_AGULHA), semG = sortear(rng, 7 * POR_AGULHA)
  // Cacos do escudo: cada gomo do hexagono vira tres lascas que passam por quem usou.
  const e = escudoEm(c), t = janela(ms, 0, 620)
  if (t !== null) for (let i = 0; i < 18; i++) {
    const s = semV.slice(i * 3, i * 3 + 3), a = HEX[i % 6] + (i / 18 - 0.5) * 0.9, d = em(s[0], 6, 24) + 62 * em(s[1], 0.4, 1) * saida(t), p = polar(e, a, d), r = em(s[2], 5, 10) * (1 - t) ** 0.7, g = a + t * 7 * (s[0] - 0.5)
    const q = [polar(p, g, r * 1.3), polar(p, g + 2.2, r), polar(p, g - 2, r * 0.8)]
    p.y += 16 * t * t; forma(ctx, VIDRO[0], q, 2); forma(ctx, VIDRO[i % 3 ? 2 : 1], q); forma(ctx, VIDRO[3], [q[0], q[1], p])
  }
  for (let i = SOCOS - 1; i >= 0; i--) {
    const q = soco(c, i, sem), u = janela(ms, q.t - 45, i ? 215 : 300)
    if (u === null) continue
    // Vem de tras, cresce ate bater e murcha no lugar.
    const chega = saida(limitar(u * 4)), some = rampaDoTempo(u, 0.45, 1), p = polar(q.p, angulo, -26 * (1 - chega))
    if (i) agulhas(ctx, q.p, (u - 0.22) / 0.6, semG.map((v, j) => (v + sem[(i + j) % sem.length]) % 1), q.r * 2.1, [SOCO[1], SOCO[4]])
    punhoDeFrente(ctx, p, q.r * (0.5 + 0.5 * chega) * (1 + 0.25 * Math.sin(Math.PI * limitar((u - 0.2) * 4))) * (1 - some), q.gira, SOCO)
  }
  agulhas(ctx, alvo, (ms - CC) / 240, semAg, 88, [SOCO[2], SOCO[4]])
}
function closeCombatLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, SOCOS * 3), semF = sortear(rng, 30 * POR_FAISCA), semV = sortear(rng, 12 * POR_FAISCA), e = escudoEm(c)
  const q = janela(ms, 0, 200)
  if (q !== null) { clarao(ctx, e, 46, 46, GELO, 0.3, 0.8 * (1 - q)); lente(ctx, e, 60 * (1 - q), GELO, 1 - q) }
  faiscas(ctx, ms, e, 0, semV, angulo + Math.PI, 3, 0.34, GELO, 460)
  const f = janela(ms, CC, 300)
  if (f !== null) { clarao(ctx, alvo, 78, 72, RUBRO, 0.25 + 0.6 * f, 0.8 * (1 - f) ** 1.5); lente(ctx, alvo, 90 * (1 - f), RUBRO, (1 - f) ** 2) }
  for (let i = 1; i < SOCOS; i++) { const s = soco(c, i, sem), u = janela(ms, s.t, 150); if (u !== null) clarao(ctx, s.p, 26, 26, RUBRO, 0.35, 0.6 * (1 - u)) }
  const o = janela(ms, CC, 420)
  if (o !== null) onda(ctx, pe(alvo), 92, o, 12, RUBRO, 0.85)
  faiscas(ctx, ms, alvo, CC, semF, angulo, 3, 0.48, RUBRO, 620)
}
const CLOSE_COMBAT = magnifico({
  desenhar: closeCombat, luz: closeCombatLuz, pele: peleDe(SOCO, 'golpe', VIDRO, TERRA), duracao: 900, cauda: 400, impactos: [CC],
  margem: { cima: 92, baixo: 88, lados: 92 },
  palco: {
    // O escudo aparece inteiro, na frente de quem usa, e trinca.
    antecipa: (c) => {
      const { ctx, ms, duracao, rng } = c, sem = sortear(rng, 40), t = ms / duracao, k = recuo(limitar(t * 2.2)), e = escudoEm(c), h = (r: number) => HEX.map((a) => polar(e, a, r * k))
      if (k < 0.1) return
      forma(ctx, VIDRO[0], h(27), 2.4)
      HEX.forEach((a, i) => forma(ctx, VIDRO[i < 3 ? 1 : 2], [e, polar(e, a, 27 * k), polar(e, a + TAU / 6, 27 * k)])); tracar(ctx, h(25), VIDRO[3], 1.6, true); forma(ctx, VIDRO[0], h(12), 1.5); forma(ctx, VIDRO[3], h(11))
      const r = rampaDoTempo(t, 0.55, 1)
      if (r > 0) for (let i = 0; i < 6; i++) { const a = HEX[i] + sem[i] - 0.5; tracar(ctx, [e, polar(e, a, 12 * r), polar(e, a + 0.35 * (sem[i + 6] - 0.5) * 2, 27 * r)], VIDRO[0], 1.8) }
    },
    antecipaLuz: (c) => { const t = c.ms / c.duracao, e = escudoEm(c); clarao(c.ctx, e, 44, 44, GELO, 0.5, 0.65 * Math.min(1, t * 2) + 0.25 * t * Math.sin(c.ms * 0.06)) },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, SOCOS * 3), semR = sortear(rng, 60), some = 1 - entrada(rampaDoTempo(ms, 1500, 2000)), p = pe(alvo)
      if (ms < CC || some <= 0) return
      rachaduras(ctx, ramos(p, 58, 6, semR), saida(rampaDoTempo(ms, CC, CC + 120)), 2.4 * some, TERRA[0])
      for (let i = 0; i < SOCOS; i++) { const s = soco(c, i, sem), k = saida(rampaDoTempo(ms, s.t, s.t + 60)) * some; if (k > 0.05) cratera(ctx, { x: s.p.x, y: p.y + (s.p.y - alvo.y) * 0.55 }, s.r * (i ? 0.95 : 1.7), k, sem, TERRA) }
      poeira(ctx, p, 66, rampaDoTempo(ms, CC, CC + 520), semR.slice(0, 27), 8, TERRA)
    },
    duracaoDoChao: 2010, margemDoChao: { cima: 40, baixo: 46, lados: 70 },
    cena: (ms) => { const e = cenaDe({ tinta: '#14061a', escuro: 0.5, bate: [CC], tremor: 4.6, clarao: 0.4, cor: '#ffdcc0', solta: 620, fim: 1050 })(ms); return ms > CC + 90 ? { ...e, tremor: Math.max(e.tremor ?? 0, 1.5 * (1 - rampaDoTempo(ms, 520, 800))) } : e },
  },
})

// ---------------------------------------------------------------------------
// HAMMER ARM: um martelo forjado na hora, ainda em brasa, cai de cima e afunda
// o chao num degrau quadrado. Depois esfria.
// ---------------------------------------------------------------------------

const HA = 280, HA_ESFRIA = 420, HA_SOME = 700
const FORJA = rampa('#ffffff', '#ffe98a', '#ff7414', '#9c1c0c')
const FERRO = ['#17181f', '#3a3f4e', '#697084', '#a8b2c4', '#e8f0f8'] as const
const BRASA = ['#5c1208', '#c8340c', '#ff7a18', '#ffc83c', '#fffbe0'] as const
const LAJE: Tons = ['#1f1a1c', '#463c3e', '#74686a', '#a89c98']

/** Martelo com a pancada em (0,0): cabo vem da esquerda, face virada pra baixo. */
function martelo(ctx: Ctx, quente: number): void {
  const T = quente > 0.6 ? BRASA : quente > 0.25 ? [FERRO[0], FERRO[1], BRASA[1], BRASA[2], BRASA[3]] : FERRO
  forma(ctx, FERRO[0], pts(-74, -29, -14, -29, -14, -18, -74, -20), 3); forma(ctx, FERRO[1], pts(-74, -29, -14, -29, -14, -18, -74, -20)); forma(ctx, FERRO[3], pts(-72, -28, -14, -28, -14, -25, -72, -26))
  for (let i = 0; i < 4; i++) forma(ctx, FERRO[0], pts(-70 + i * 8, -29.5, -66 + i * 8, -29.5, -68 + i * 8, -19, -72 + i * 8, -19))
  const corpo = pts(-21, -45, 21, -45, 23, -40, 23, -7, 19, 0, -19, 0, -23, -7, -23, -40)
  forma(ctx, T[0], corpo, 3.4); forma(ctx, T[1], corpo); forma(ctx, T[2], pts(-23, -40, 11, -40, 11, -7, -23, -7)); forma(ctx, T[3], pts(-21, -45, 21, -45, 11, -40, -23, -40))
  // A face que bate brilha por ultimo; cinta e rebite no meio.
  forma(ctx, quente > 0.1 ? BRASA[3] : FERRO[3], pts(-23, -9, 11, -9, 9, 0, -19, 0)); forma(ctx, T[0], pts(-23, -28, 23, -28, 23, -19, -23, -19)); forma(ctx, T[3], pts(-23, -27, 11, -27, 11, -24.5, -23, -24.5)); forma(ctx, T[4], pts(-19, -38, -6, -38, -8, -34, -19, -34))
}
/** Gira em volta da mao: comeca atras da cabeca e termina com a face no chao. O lado segue quem ataca. */
function poeMartelo(c: ContextoVfx, abre: number, k: number, quente: number): void {
  const s = Math.cos(c.angulo) < -0.01 ? -1 : 1, p = pe(c.alvo), { ctx } = c
  if (k < 0.03) return
  ctx.save(); ctx.translate(p.x - s * 66, p.y - 14); ctx.scale(s * k, k); ctx.rotate(-abre); ctx.translate(66, 14); martelo(ctx, quente); ctx.restore()
}
const abreMartelo = (ms: number) => ms < HA ? em(entrada(rampaDoTempo(ms, 120, HA)), 1.4 + 0.4 * saida(rampaDoTempo(ms, 0, 120)), 0) : 0.07 * Math.sin(Math.PI * rampaDoTempo(ms, HA, HA + 130))

function hammerArm(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semD = sortear(rng, 16 * POR_DETRITO), semE = sortear(rng, 14 * POR_DETRITO), semAg = sortear(rng, 14 * POR_AGULHA), p = pe(alvo), s = Math.cos(c.angulo) < -0.01 ? -1 : 1
  if (ms > 130 && ms < HA + 120) {
    const a1 = abreMartelo(ms), a0 = abreMartelo(Math.max(120, ms - 70)), o = { x: p.x - s * 66, y: p.y - 14 }, t = 1 - rampaDoTempo(ms, HA, HA + 120)
    fita(ctx, Array.from({ length: 13 }, (_, i) => { const a = em(i / 12, a0, a1) + 0.32; return { x: o.x + s * Math.cos(a) * 74, y: o.y - Math.sin(a) * 74 } }), 34 * t, [[BRASA[1], 1], [BRASA[2], 0.7], [BRASA[3], 0.34]], (u) => u ** 0.9)
  }
  if (ms < HA_SOME) poeMartelo(c, abreMartelo(ms), em(rampaDoTempo(ms, 120, HA), 0.82, 1) * (1 - entrada(rampaDoTempo(ms, HA_SOME - 160, HA_SOME))), 1 - rampaDoTempo(ms, HA_ESFRIA, HA_SOME - 120))
  detritos(ctx, ms, p, HA, semD, { vel: 0.5, tam: 6, vida: 820, abre: 3, chao: p.y + 14, tons: [LAJE[0], LAJE[1], LAJE[3]] })
  detritos(ctx, ms, { x: p.x, y: p.y - 24 }, HA_SOME - 120, semE, { vel: 0.26, tam: 5.5, vida: 640, abre: 4, chao: p.y + 10, tons: [FERRO[0], FERRO[1], FERRO[3]] })
  agulhas(ctx, p, (ms - HA) / 210, semAg, 90, [BRASA[2], BRASA[4]], -Math.PI / 2, 4.2)
}
function hammerArmLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 46 * POR_FAISCA), p = pe(alvo), f = janela(ms, HA, 340)
  if (f !== null) { clarao(ctx, p, 92, 66, FORJA, 0.2 + 0.6 * f, 0.85 * (1 - f) ** 1.5); lente(ctx, p, 108 * (1 - f), FORJA, 1 - f) }
  const o = janela(ms, HA, 480)
  if (o !== null) onda(ctx, p, 98, o, 13, FORJA, 0.9)
  // Bigorna: o jorro sai rente, dos dois lados, e so depois sobe.
  faiscas(ctx, ms, p, HA, semF.slice(0, 64), -0.3, 0.8, 0.66, FORJA, 720, { chao: p.y + 18 }); faiscas(ctx, ms, p, HA, semF.slice(64, 128), Math.PI + 0.3, 0.8, 0.66, FORJA, 720, { chao: p.y + 18 }); faiscas(ctx, ms, p, HA + 30, semF.slice(128), -Math.PI / 2, 1.6, 0.44, FORJA, 820)
  const q = 1 - rampaDoTempo(ms, HA_ESFRIA, HA_SOME - 160)
  if (ms > HA && q > 0) clarao(ctx, { x: p.x, y: p.y - 22 }, 42, 42, FORJA, 0.55, 0.5 * q)
}
const HAMMER_ARM = magnifico({
  desenhar: hammerArm, luz: hammerArmLuz, pele: peleDe(BRASA, 'golpe', FERRO, LAJE), duracao: 1000, cauda: 550, impactos: [HA],
  margem: { cima: 122, baixo: 62, lados: 106 },
  palco: {
    // Forja: a barra incandescente apanha tres vezes e vira martelo.
    antecipa: (c) => { const t = c.ms / c.duracao, k = saida(rampaDoTempo(t, 0.1, 0.9)), bate = Math.max(...[0.35, 0.58, 0.8].map((q) => batida(t, q, 0.16))); poeMartelo(c, 1.4, 0.82 * k * (1 - 0.12 * bate), 1) },
    antecipaLuz: (c) => {
      const { ctx, ms, duracao, alvo, rng } = c, semF = sortear(rng, 3 * 9 * POR_FAISCA), t = ms / duracao, s = Math.cos(c.angulo) < -0.01 ? -1 : 1, p = { x: alvo.x - s * 22, y: alvo.y - 58 }
      clarao(ctx, p, 40, 40, FORJA, 0.45, 0.6 * t); [0.35, 0.58, 0.8].forEach((q, i) => faiscas(ctx, ms, p, q * duracao, semF.slice(i * 36, i * 36 + 36), -Math.PI / 2, 5, 0.32, FORJA, 260))
    },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - entrada(rampaDoTempo(ms, 1800, 2350)), k = saida(rampaDoTempo(ms, HA, HA + 90)) * some
      if (ms < HA) { sombra(ctx, p, 36 * entrada(rampaDoTempo(ms, 60, HA)), LAJE[0]); return }
      if (k <= 0) return
      // O degrau: um quadrado de chao inteiro que desceu, com a parede de tras aparecendo.
      const q = (w: number, h: number, dy: number) => pts(-w * 0.82, -h, w * 0.82, -h, w, h, -w, h).map((v) => ({ x: p.x + v.x * k, y: p.y + 2 + dy + v.y * k }))
      rachaduras(ctx, ramos(p, 82, 8, sem), k, 3 * some, LAJE[0])
      forma(ctx, LAJE[3], q(49, 23, 0), 3); forma(ctx, LAJE[2], q(46, 21, 0)); forma(ctx, LAJE[0], q(42, 18.5, 0)); forma(ctx, LAJE[1], q(41, 15, 4)); forma(ctx, LAJE[2], q(36, 11, 5)); rachaduras(ctx, ramos({ x: p.x, y: p.y + 6 }, 34, 6, sem), k, 1.8, LAJE[0])
      poeira(ctx, p, 78, rampaDoTempo(ms, HA, HA + 600), sem.slice(0, 33), 9, LAJE)
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, HA, 1100); if (t !== null) clarao(ctx, { x: alvo.x, y: alvo.y + 17 }, 48, 21, FORJA, 0.45 + 0.4 * t, 0.85 * (1 - t) * sobeDesce(t, 0.03, 0.5)) },
    duracaoDoChao: 2360, margemDoChao: { cima: 42, baixo: 54, lados: 92 },
    cena: cenaDe({ tinta: '#12080a', escuro: 0.55, bate: [HA], tremor: 5, clarao: 0.4, cor: '#ffe0a0', solta: 720, fim: 1300 }),
  },
})

export const FORCA: Familia = { single: { superpower: SUPERPOWER, close_combat: CLOSE_COMBAT, hammer_arm: HAMMER_ARM }, area: {} }
