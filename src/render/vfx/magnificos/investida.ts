// GIGA IMPACT, DOUBLE EDGE e SKULL BASH: tres jeitos de bater com o corpo.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import { entrada } from '../primitivas'
import {
  agulhas, batida, clarao, convergeLuz, cratera, detritos, em, estouro, faiscas, fita, janela, lente, luzDe, magnifico, mistura, pe, polar,
  rachaduras, ramos, rampa, rampaDoTempo, rastro, saida, sortear, TAU, vala, velocidade, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D

/** Poligono chapado; com `borda`, engorda pra servir de contorno. */
export function forma(ctx: Ctx, cor: string | CanvasGradient, pts: readonly Ponto[], borda = 0): void {
  ctx.fillStyle = cor; ctx.beginPath()
  for (const p of pts) ctx.lineTo(p.x, p.y)
  ctx.closePath(); ctx.fill()
  if (borda) { ctx.strokeStyle = cor; ctx.lineWidth = borda; ctx.lineJoin = 'round'; ctx.stroke() }
}
export function tracar(ctx: Ctx, pts: readonly Ponto[], cor: string, larg: number, fecha = false): void {
  if (larg < 0.3 || pts.length < 2) return
  ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineJoin = 'round'; ctx.beginPath()
  for (const p of pts) ctx.lineTo(p.x, p.y)
  if (fecha) ctx.closePath()
  ctx.stroke()
}
/** Pares x,y -> pontos. */
export const pts = (...n: number[]): Ponto[] => Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[i * 2], y: n[i * 2 + 1] }))
/** Quem usa toma impulso pra tras durante a intencao: o corpo fica um pouco aquem da origem. */
export const recuado = (c: ContextoVfx): Ponto => polar(c.origem, c.angulo, -10)
/** Desenha com x+ na direcao do golpe. Espelha pra esquerda: o lado iluminado continua em cima. */
export function noEixo(ctx: Ctx, p: Ponto, ang: number, f: () => void, s = 1): void {
  if (s <= 0.02) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); ctx.scale(s, Math.cos(ang) < -0.01 ? -s : s); f(); ctx.restore()
}

// ---------------------------------------------------------------------------
// GIGA IMPACT: um meteoro com corpo dentro. O ar vira casca na frente, e o que
// sobra da pancada empurra o chao pra tras do alvo.
// ---------------------------------------------------------------------------

const GI = 340
const VIOLETA = rampa('#ffffff', '#ffe6a8', '#ff5fb0', '#5a22c8')
const CHAMA = ['#2a0f52', '#7a34e0', '#ff62b4', '#ffc84a', '#fff8dc'] as const
const SOLO: Tons = ['#2c1b33', '#573a52', '#8a6470', '#c49a8c']
const VAPOR: Tons = ['#33205a', '#6a54a6', '#a892d8', '#e6d8fa']
const PELE_GI: Pele = { contorno: CHAMA[0], base: CHAMA[1], meio: CHAMA[2], nucleo: CHAMA[4], estrela: CHAMA[3], particula: 'impacto', acento: [...SOLO, ...VAPOR, '#d9c4ff'] }

/** Gota de fogo com o nariz em x=0 e linguas pra tras. */
function gota(L: number, W: number, ms: number, sem: readonly number[], k: number): Ponto[] {
  const out: Ponto[] = [], N = 9
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; out.push({ x: -W * k + Math.cos(a) * W * k * 1.1 - (1 - k) * W * 0.5, y: Math.sin(a) * W * k }) }
  for (let i = 0; i <= N; i++) {
    const y = 1 - 2 * i / N, fora = i % 2 === 0, bico = fora ? 0.62 : 1
    const l = fora ? 0.42 + 0.12 * sem[i] : em(sem[i], 0.72, 1) * (1 + 0.16 * Math.sin(ms * 0.045 + i * 2.1))
    out.push({ x: -W * k - L * k * l * (1 - 0.35 * y * y), y: y * W * k * (fora ? 0.95 : bico) + (fora ? 0 : 3 * Math.sin(ms * 0.03 + i)) })
  }
  return out
}
/** Meia-lua com a barriga em x=0. `w` = meia abertura, `g` = grossura, `c` = quanto as pontas ficam pra tras. */
const meiaLua = (w: number, g: number, c: number, dente = 0) => {
  const N = 16, fora = Array.from({ length: N + 1 }, (_, i) => { const y = i / N * 2 - 1; return { x: -c * y * y, y: y * w } })
  const dentro = Array.from({ length: N - 1 }, (_, i) => { const y = 1 - (i + 1) / N * 2; return { x: -c * y * y - g * (1 - y * y) * (1 + (i % 2 ? dente : 0)), y: y * w } })
  return [...fora, ...dentro]
}
const corrida = (c: ContextoVfx, fim: number, solta = 60) => mistura(c.origem, c.alvo, entrada(rampaDoTempo(c.ms, solta, fim)))
/** As tres ondas de parede: [atraso, ate onde vai, meia abertura]. */
const PAREDES = [[0, 78, 86], [90, 58, 70], [190, 40, 54]] as const

function gigaImpact(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const sem = sortear(rng, 12), semV = sortear(rng, 14 * 3), semD = sortear(rng, 16 * POR_DETRITO), semB = sortear(rng, 18 * POR_BAFORADA)
  const p = pe(alvo)
  estouro(ctx, ms, polar(alvo, angulo, 34), GI + 40, semB, { R: 70, tam: 12, vida: 880, sobe: 26, dir: angulo, abre: 2.2, tons: (f) => (f < 0.18 ? [CHAMA[0], CHAMA[1], CHAMA[2], CHAMA[3]] : VAPOR) })
  if (ms < GI + 90) {
    const v = rampaDoTempo(ms, 60, GI), some = 1 - rampaDoTempo(ms, GI, GI + 90)
    const q = polar(corrida(c, GI), angulo, 22)
    velocidade(ctx, polar(q, angulo, -110), q, (ms % 220) / 220, semV, 60, [CHAMA[1], CHAMA[4]])
    noEixo(ctx, q, angulo, () => {
      // Na batida o meteoro achata contra o alvo antes de sumir.
      ctx.scale(some ** 0.7, 1 + 0.5 * (1 - some))
      const L = 22 + 60 * v, W = 23 + 3 * Math.sin(ms * 0.05)
      forma(ctx, CHAMA[0], gota(L, W, ms, sem, 1), 3)
      ;([[1, 1], [2, 0.77], [3, 0.52], [4, 0.28]] as const).forEach(([cor, k]) => forma(ctx, CHAMA[cor], gota(L, W, ms, sem, k)))
      ctx.translate(9 + 5 * v, 0)
      const lua = meiaLua(18 + 17 * v, 3 + 7 * v, 24 * v + 10)
      forma(ctx, CHAMA[0], lua, 2.6); forma(ctx, '#d9c4ff', lua); ctx.scale(1, 0.72); forma(ctx, CHAMA[4], meiaLua(18 + 17 * v, 1.5 + 3 * v, 24 * v + 10))
    })
  }
  for (const [t0, ate, w] of PAREDES) {
    const t = janela(ms, GI + t0, 430)
    if (t === null) continue
    noEixo(ctx, polar(alvo, angulo, 20 + ate * saida(t)), angulo, () => {
      const W = 26 + (w - 26) * saida(t), g = 24 * (1 - t) ** 1.3
      if (g < 1) return
      forma(ctx, CHAMA[0], meiaLua(W, g, W * 0.52, 0.7), 3)
      forma(ctx, CHAMA[1], meiaLua(W, g, W * 0.52, 0.6)); forma(ctx, CHAMA[2], meiaLua(W * 0.96, g * 0.66, W * 0.48, 0.4))
      forma(ctx, CHAMA[3], meiaLua(W * 0.9, g * 0.36, W * 0.42)); forma(ctx, CHAMA[4], meiaLua(W * 0.8, g * 0.17, W * 0.33))
    })
  }
  detritos(ctx, ms, polar(p, angulo, 20), GI, semD, { vel: 0.4, tam: 4.4, vida: 1200, dir: angulo * 0.6 - Math.PI / 5, abre: 2, chao: p.y + 10, tons: [SOLO[0], SOLO[1], SOLO[3]] })
}

function gigaImpactLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 34 * POR_FAISCA)
  if (ms < GI) { const v = rampaDoTempo(ms, 60, GI), q = polar(corrida(c, GI), angulo, 16); rastro(ctx, q, polar(q, angulo, -40 - 70 * v), 36, VIOLETA, 0.12 + 0.18 * v); clarao(ctx, q, 60, 60, VIOLETA, 0.75, 0.35 + 0.2 * v) }
  const b = janela(ms, GI, 260)
  if (b !== null) clarao(ctx, polar(alvo, angulo, 12), 92, 86, VIOLETA, 0.2 + b * 0.7, 0.75 * (1 - b) ** 1.4)
  for (const [t0, ate, w] of PAREDES) {
    const t = janela(ms, GI + t0, 430)
    if (t !== null) noEixo(ctx, polar(alvo, angulo, 23 + ate * saida(t)), angulo, () => {
      const W = 26 + (w - 26) * saida(t), fio = meiaLua(W, 1, W * 0.52).slice(0, 17)
      tracar(ctx, fio, luzDe(VIOLETA, 0.6, 0.4 * (1 - t)), 10); tracar(ctx, fio, luzDe(VIOLETA, 0.05, 1 - t), 1.8)
    })
  }
  faiscas(ctx, ms, alvo, GI, sem, angulo, 2.4, 0.55, VIOLETA, 780)
}

const GIGA_IMPACT = magnifico({
  desenhar: gigaImpact, luz: gigaImpactLuz, pele: PELE_GI, duracao: 1150, cauda: 750, impactos: [GI],
  margem: { cima: 112, baixo: 112, lados: 112 },
  palco: {
    antecipa: (c) => {
      const { ctx, ms, duracao, rng } = c
      // Labaredas que sobem em volta do corpo: um arco de linguas, vazio no meio.
      const sem = sortear(rng, 11), t = ms / duracao, p = pe(recuado(c))
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.04 + 0.92 * i / 10), q = { x: p.x + Math.cos(a) * 27, y: p.y + Math.sin(a) * 10 }, h = (16 + 24 * sem[i]) * saida(Math.min(1, t * 1.8)) * (0.8 + 0.2 * Math.sin(ms * 0.03 + i * 2)) * (0.7 + 0.5 * Math.abs(Math.cos(a))), o = Math.cos(a) * 7
        for (const [cor, k] of [[0, 1.22], [1, 1], [2, 0.7], [3, 0.4]] as const) forma(ctx, CHAMA[cor], [{ x: q.x - 6 * k, y: q.y }, { x: q.x - 4 * k + o * 0.4, y: q.y - h * 0.45 * k }, { x: q.x + o, y: q.y - h * k }, { x: q.x + 5 * k + o * 0.2, y: q.y - h * 0.4 * k }, { x: q.x + 5 * k, y: q.y + 2 * k }])
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 26 * 3), t = ms / duracao
      convergeLuz(ctx, origem, 76, t, sem, VIOLETA, 0.9); clarao(ctx, origem, 26 + 24 * t, 26 + 24 * t, VIOLETA, 0.6 - 0.2 * t, 0.2 + 0.5 * t)
    },
    chao: (c) => {
      const { ctx, ms, alvo, angulo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), some = 1 - rampaDoTempo(ms, 2150, 2600)
      vala(ctx, mistura(pe(c.origem), p, 0.15), polar(p, angulo, 24), entrada(rampaDoTempo(ms, 60, GI)), 24 * some, sem, [SOLO[0], SOLO[1], SOLO[2]])
      const k = saida(rampaDoTempo(ms, GI, GI + 220))
      if (k <= 0 || some <= 0) return
      // O chao dobrado em cristas, empurrado pra longe de quem bateu.
      for (const [d, w] of [[78, 70], [58, 56], [38, 40]] as const) {
        const q = polar(p, angulo, 14 + (d - 14) * k), lua = (g: number, o: number) => meiaLua(w * k, g * some, w * 0.42, 0.45).map((z) => { const a = Math.cos(angulo), b = Math.sin(angulo); return { x: q.x + (z.x * a - z.y * b), y: q.y + (z.x * b + z.y * a) * 0.72 + o } })
        forma(ctx, SOLO[0], lua(17, 3), 3); forma(ctx, SOLO[1], lua(16, 0)); forma(ctx, SOLO[2], lua(10, -1.5)); forma(ctx, SOLO[3], lua(4, -2.5))
      }
    },
    chaoLuz: ({ ctx, ms, alvo, origem, angulo }) => {
      const t = janela(ms, 60, 1700)
      if (t === null) return
      rastro(ctx, polar(pe(alvo), angulo, 20), pe(origem), 13, VIOLETA, 0.6 * (1 - t) * rampaDoTempo(ms, 200, GI)); clarao(ctx, polar(pe(alvo), angulo, 30), 62, 40, VIOLETA, 0.6, 0.6 * (1 - t) * rampaDoTempo(ms, GI - 20, GI))
    },
    duracaoDoChao: 2600, margemDoChao: { cima: 104, baixo: 106, lados: 106 },
    cena: (ms) => ms < 0 ? { escuro: 0.55 * rampaDoTempo(ms, -500, -60), tinta: '#180830' }
      : { escuro: 0.55 * (1 - rampaDoTempo(ms, GI + 250, 1300)), tinta: '#180830', tremor: ms < GI ? 1.6 * ms / GI : 5 * batida(ms, GI, 620), clarao: 0.45 * batida(ms, GI, 170), corDoClarao: '#ffe3f2' },
  },
})

// ---------------------------------------------------------------------------
// DOUBLE EDGE: um corte de ouro no alvo e o mesmo corte, vermelho e espelhado,
// em quem bateu. As duas laminas saem trancadas e se separam na pancada.
// ---------------------------------------------------------------------------

const DE = 260, DE_VOLTA = DE + 150
const FIO_OURO = rampa('#ffffff', '#fff6c8', '#ffb52e', '#b0480f'), FIO_RUBRO = rampa('#ffffff', '#ffc9b8', '#ff3040', '#7a0a2a')
const GUME_OURO = ['#4a1f0a', '#e8930f', '#ffdf6b', '#fffdf0'] as const, GUME_RUBRO = ['#3a0618', '#b3122e', '#ff4b4b', '#ffe3d6'] as const
const PELE_DE: Pele = { contorno: GUME_OURO[0], base: GUME_OURO[1], meio: GUME_OURO[2], nucleo: GUME_OURO[3], estrela: '#ffffff', particula: 'golpe', acento: [...GUME_RUBRO, '#5a4038', '#93705a'] }
/** Meio comprimento do corte e quanto ele deita em relacao ao golpe. */
const DE_L = 66, DE_DEITA = 0.95

/** Os dois cortes: centro, angulo, instante, cores e o lado da barriga. */
const cortes = (c: ContextoVfx) => [
  { p: c.alvo, a: c.angulo + DE_DEITA, t0: DE, tons: GUME_OURO, luz: FIO_OURO, s: 1 },
  { p: c.origem, a: c.angulo + Math.PI - DE_DEITA, t0: DE_VOLTA, tons: GUME_RUBRO, luz: FIO_RUBRO, s: -1 },
] as const
/** Lamina curva: do ponto `de` ao `ate` (-1..1) do corte. */
const lamina = (p: Ponto, a: number, s: number, de: number, ate: number, L = DE_L) => Array.from({ length: 19 }, (_, i) => {
  const u = de + (ate - de) * i / 18, q = polar(p, a, u * L); return polar(q, a + Math.PI / 2 * s, 20 * (1 - u * u) - 12)
})
const pontaGorda = (u: number) => Math.sin(Math.PI * u ** 1.35) ** 0.9

/** Fitas trancadas em volta da reta a -> b, ate `u`. */
const tranca = (a: Ponto, b: Ponto, ang: number, de: number, ate: number, fase: number) => Array.from({ length: 21 }, (_, i) => {
  const u = de + (ate - de) * i / 20; return polar(mistura(a, b, u), ang + Math.PI / 2, 13 * Math.sin(u * 7 + fase) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)))
})

function doubleEdge(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c, sem = sortear(rng, 16 * 4), semAg = [sortear(rng, 12 * POR_AGULHA), sortear(rng, 12 * POR_AGULHA)]
  const camadas = (t: readonly string[]) => [[t[0], 1.3], [t[1], 1], [t[2], 0.68], [t[3], 0.34]] as const
  if (ms < DE + 60) {
    const ate = entrada(rampaDoTempo(ms, 0, DE - 10)) , de = Math.max(0, ate - 0.75) + rampaDoTempo(ms, DE, DE + 60) * (ate - Math.max(0, ate - 0.75))
    for (const [t, f] of [[GUME_RUBRO, Math.PI], [GUME_OURO, 0]] as const) fita(ctx, tranca(origem, alvo, angulo, de, ate, f - ms * 0.012), 13, camadas(t), (u) => u ** 0.7 * Math.min(1, (1 - u) * 6))
  }
  // O troco: a lamina vermelha volta pelo mesmo caminho.
  const v = janela(ms, DE, DE_VOLTA - DE + 40)
  if (v !== null) fita(ctx, tranca(alvo, origem, angulo + Math.PI, Math.max(0, v * 1.7 - 0.8), Math.min(1, v * 1.35), 0.5), 15, camadas(GUME_RUBRO), (u) => u ** 0.7 * Math.min(1, (1 - u) * 6))
  cortes(c).forEach((k, n) => {
    agulhas(ctx, k.p, (ms - k.t0) / 240, semAg[n], 78, [k.tons[1], k.tons[3]], k.a, TAU)
    const t = janela(ms, k.t0 - 24, 540)
    if (t === null) return
    const ate = -1 + 2 * saida(Math.min(1, t * 8)), de = -1 + 2 * rampaDoTempo(t, 0.42, 1) ** 1.5, g = 21 * (1 - 0.55 * rampaDoTempo(t, 0.2, 0.9))
    if (ate - de > 0.05) fita(ctx, lamina(k.p, k.a, k.s, de, ate), g, camadas(k.tons), pontaGorda)
    // Lascas do gume que se soltam pra fora do corte.
    for (let i = n * 8; i < n * 8 + 8; i++) {
      const l = janela(ms, k.t0 + 70 + sem[i * 4] * 120, 620)
      if (l === null) continue
      const lado = i % 2 ? 1 : -1, b = polar(polar(k.p, k.a, ((i % 8) / 7 * 2 - 1) * DE_L * 0.8), k.a + Math.PI / 2 * lado, 8 + em(sem[i * 4 + 1], 18, 44) * saida(l)), s = em(sem[i * 4 + 2], 5, 10) * (1 - l), g2 = k.a + (sem[i * 4 + 3] - 0.5) * 2 + l * 2 * lado
      const q = [polar(b, g2, s), polar(b, g2 + 1.57, s * 0.32), polar(b, g2 + Math.PI, s * 0.7), polar(b, g2 - 1.57, s * 0.32)]
      if (s > 1) { forma(ctx, k.tons[0], q, 2.2); forma(ctx, k.tons[2], q); forma(ctx, k.tons[3], [q[0], q[1], q[2]]) }
    }
  })
}

function doubleEdgeLuz(c: ContextoVfx): void {
  const { ctx, ms, rng } = c, sem = [sortear(rng, 18 * POR_FAISCA), sortear(rng, 18 * POR_FAISCA)]
  if (ms < DE) clarao(ctx, mistura(c.origem, c.alvo, entrada(ms / DE)), 30, 30, FIO_OURO, 0.3, 0.6)
  cortes(c).forEach((k, n) => {
    const t = janela(ms, k.t0 - 24, 440), b = janela(ms, k.t0, 220)
    if (t !== null) { const l = lamina(k.p, k.a, k.s, -1, -1 + 2 * saida(Math.min(1, t * 8)), DE_L + 8), a = (1 - t) ** 1.5; fita(ctx, l, 26, [[luzDe(k.luz, 0.6, 0.35 * a), 1]]); fita(ctx, l, 4, [[luzDe(k.luz, 0, a), 1]]) }
    if (b !== null) { clarao(ctx, k.p, 60, 60, k.luz, 0.35 + b * 0.5, 0.5 * (1 - b)); lente(ctx, k.p, 84 * (1 - b * 0.6), k.luz, 0.7 * (1 - b), k.a) }
    faiscas(ctx, ms, k.p, k.t0, sem[n], k.a, 1.1, 0.45, k.luz, 560)
  })
}

const DOUBLE_EDGE = magnifico({
  desenhar: doubleEdge, luz: doubleEdgeLuz, pele: PELE_DE, duracao: 1050, cauda: 550, impactos: [DE],
  margem: { cima: 84, baixo: 84, lados: 84 },
  palco: {
    // As duas laminas nascem lado a lado, em volta de quem vai se jogar.
    antecipa: (c) => {
      const { ctx, ms, duracao, angulo } = c, origem = recuado(c), t = ms / duracao, r = 30 - 6 * t
      for (const [tons, s] of [[GUME_OURO, 1], [GUME_RUBRO, -1]] as const) {
        const a0 = angulo + s * (0.35 + 1.9 * (1 - saida(t))), arcoG = Array.from({ length: 15 }, (_, i) => polar(origem, a0 + s * (i / 14) * (0.5 + 2 * saida(t)), r, 0.85))
        fita(ctx, arcoG, 4 + 8 * t, [[tons[0], 1.35], [tons[1], 1], [tons[2], 0.65], [tons[3], 0.3]], (u) => Math.sin(Math.PI * (1 - u) ** 1.6) ** 0.8)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 22 * 3), t = ms / duracao
      convergeLuz(ctx, origem, 66, t, sem, FIO_OURO, 1.8); clarao(ctx, origem, 38, 38, t > 0.5 ? FIO_RUBRO : FIO_OURO, 0.5, 0.5 * t)
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = [sortear(rng, 26), sortear(rng, 26)], some = 1 - rampaDoTempo(ms, 1500, 2100)
      cortes(c).forEach((k, n) => {
        const p = pe(k.p), a = Math.atan2(Math.sin(k.a) * 0.6, Math.cos(k.a))
        vala(ctx, polar(p, a, -56), polar(p, a, 56), saida(rampaDoTempo(ms, k.t0 + n * 90, k.t0 + 110 + n * 90)), 13 * some, sem[n], n ? ['#3a0618', '#5a4038', '#93705a'] : ['#4a1f0a', '#5a4038', '#93705a'])
      })
    },
    chaoLuz: (c) => cortes(c).forEach((k, n) => {
      const p = pe(k.p), a = Math.atan2(Math.sin(k.a) * 0.6, Math.cos(k.a)), t = janela(c.ms, k.t0 + n * 90, 1300)
      if (t !== null) for (const [w, f] of [[3.4, 0.6], [1.3, 0.1]] as const) forma(c.ctx, luzDe(k.luz, f + t * 0.4, (1 - t) ** 1.3), [polar(p, a, -52), polar(p, a - Math.PI / 2, w), polar(p, a, 52), polar(p, a + Math.PI / 2, w)])
    }),
    duracaoDoChao: 2100, margemDoChao: { cima: 40, baixo: 66, lados: 66 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -450, -60), tinta: '#1c0a12' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, DE_VOLTA + 160, 1200)), tinta: ms < DE_VOLTA ? '#1c0a12' : '#30040f', tremor: Math.max(4.5 * batida(ms, DE, 300), 3.2 * batida(ms, DE_VOLTA, 320)), clarao: 0.4 * batida(ms, DE, 140), corDoClarao: '#fff3cf' },
  },
})

// ---------------------------------------------------------------------------
// SKULL BASH: um ariete de aco em cima de dois trilhos. Quando bate, o ar soa
// como sino: aneis de metal que saem de lado a lado.
// ---------------------------------------------------------------------------

const SB = 370, SB_SOLTA = SB + 170
const FAGULHA = rampa('#ffffff', '#ffe2a0', '#ff8a24', '#a3300c'), FRIO = rampa('#ffffff', '#d6ecff', '#6fa8e8', '#28407a')
const ACO = ['#151c30', '#3f5273', '#7f98bb', '#c3d6ea', '#f7fcff'] as const
const PELE_SB: Pele = { contorno: ACO[0], base: ACO[2], meio: ACO[3], nucleo: ACO[4], estrela: '#ffd28a', particula: 'metal', acento: [ACO[1], '#ff8a24', '#a3300c', '#3a3038', '#6a5a5c', '#93848a'] }

/** Uma aba da cunha. `lado` -1 = de cima (clara), 1 = de baixo (sombra). */
function aba(ctx: Ctx, lado: number): void {
  const y = (v: number) => v * lado, alto = lado < 0
  const casco = pts(2, 0, -5, y(13), -17, y(26), -36, y(37), -33, y(22), -25, y(11), -22, 0)
  forma(ctx, ACO[0], casco, 3); forma(ctx, alto ? ACO[2] : ACO[1], casco)
  forma(ctx, alto ? ACO[3] : ACO[2], pts(2, 0, -5, y(13), -17, y(26), -36, y(37), -23, y(24), -13, y(10), -11, 0))
  if (alto) tracar(ctx, pts(0, -2, -6, -13, -18, -25.5, -34, -35), ACO[4], 2)
  for (const [x, v] of [[-26, 25], [-21, 16]] as const) { ctx.fillStyle = ACO[0]; ctx.beginPath(); ctx.arc(x, y(v), 1.9, 0, TAU); ctx.fill() }
}
/** A quilha: a peca do meio, que e quem bate. */
function quilha(ctx: Ctx): void {
  forma(ctx, ACO[0], pts(9, 0, -4, -7, -34, -9, -42, 0, -34, 9, -4, 7), 3)
  forma(ctx, ACO[3], pts(9, 0, -4, -7, -34, -9, -42, 0)); forma(ctx, ACO[1], pts(9, 0, -4, 7, -34, 9, -42, 0))
  forma(ctx, ACO[4], pts(8, -0.5, -4, -5.5, -30, -6.5, -26, -3)); for (const x of [-32, -22]) tracar(ctx, pts(x, -8.4, x - 3, 0, x, 8.4), ACO[0], 1.4)
}
const cunha = (ctx: Ctx, abre = 0, volta = 0) => {
  for (const l of [1, -1]) { ctx.save(); ctx.translate(-abre * 0.4, l * abre); ctx.rotate(l * volta); aba(ctx, l); ctx.restore() }
  ctx.save(); ctx.translate(-abre * 0.7, 0); quilha(ctx); ctx.restore()
}
const nariz = (c: ContextoVfx) => {
  const d = Math.hypot(c.alvo.x - c.origem.x, c.alvo.y - c.origem.y), recuo = 10 * Math.sin(Math.PI * rampaDoTempo(c.ms, 0, 190))
  return polar(c.origem, c.angulo, 20 - recuo + (d - 24) * entrada(rampaDoTempo(c.ms, 120, SB)))
}
/** Aneis do sino: [atraso, ao longo do golpe, raio]. */
const SINO = [[0, 34, 78], [130, -10, 60]] as const
const anelDoSino = (r: number, ms: number, i: number) => Array.from({ length: 72 }, (_, k) => { const a = k / 72 * TAU, v = r * (1 + 0.018 * Math.sin(a * 12 + ms * 0.05 + i)); return { x: Math.cos(a) * v * 0.5, y: Math.sin(a) * v } })

function skullBash(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semV = sortear(rng, 12 * 3), semD = sortear(rng, 12 * POR_DETRITO), semAg = sortear(rng, 14 * POR_AGULHA)
  const q = nariz(c)
  // So a primeira onda do sino tem corpo; as outras sao luz.
  SINO.slice(0, 1).forEach(([t0, anda, R]) => {
    const t = janela(ms, SB + t0, 400)
    if (t === null) return
    noEixo(ctx, polar(alvo, angulo, -8 + anda * saida(t)), angulo, () => {
      // Coroa de placas em seta, soltas entre si: escudo que estoura, e nao argola.
      const r = 12 + (R - 12) * saida(t), g = 15 * (1 - t) ** 0.7, meio = TAU / 24 * (0.8 - 0.35 * t)
      if (g < 2.4) return
      const gomos = Array.from({ length: 12 }, (_, k) => {
        const a = k / 12 * TAU + t * 0.5, treme = r * (1 + 0.02 * Math.sin(k * 2.4 + ms * 0.05)), q = (u: number, d: number) => ({ x: Math.cos(a + u * meio) * (treme + d) * 0.5, y: Math.sin(a + u * meio) * (treme + d) })
        return { luz: Math.cos(a + angulo * (Math.cos(angulo) < -0.01 ? -1 : 1) + Math.PI * 0.72), f: (x: number, y: number) => [q(-1, x), q(0, x + g * 0.5), q(1, x), q(0.8, y), q(0, y + g * 0.8), q(-0.8, y)] }
      })
      for (const z of gomos) forma(ctx, ACO[0], z.f(-g * 0.6, g * 0.6), 3)
      for (const z of gomos) { const n = z.luz > 0.45 ? 3 : z.luz > -0.35 ? 2 : 1; forma(ctx, ACO[n], z.f(-g * 0.6, g * 0.6)); forma(ctx, ACO[n + 1], z.f(g * 0.05, g * 0.55)) }
    })
  })
  if (ms > 100 && ms < SB) velocidade(ctx, polar(q, angulo, -110), polar(q, angulo, -18), (ms - 100) / (SB - 100), semV, 74, [ACO[2], ACO[4]])
  if (ms < SB_SOLTA) {
    // Trava no alvo e vibra: o peso todo chega de uma vez.
    const treme = ms > SB ? 2.2 * Math.sin(ms * 0.35) * (1 - rampaDoTempo(ms, SB, SB_SOLTA)) : 0
    noEixo(ctx, { x: q.x, y: q.y }, angulo, () => { ctx.translate(-treme, 0); const a = rampaDoTempo(ms, SB, SB + 70); ctx.scale(1 - 0.16 * Math.sin(Math.PI * a), 1 + 0.12 * Math.sin(Math.PI * a)); cunha(ctx, 1.5 * rampaDoTempo(ms, SB, SB_SOLTA)) }, 0.88)
  } else {
    const t = janela(ms, SB_SOLTA, 480)
    if (t !== null) for (const l of [1, -1, 0]) {
      const s = 1 - t ** 1.8
      noEixo(ctx, polar(polar(q, angulo + Math.PI, (l ? 16 : 52) * saida(t)), angulo + Math.PI / 2 * l, l ? 52 * saida(t) : 0), angulo + (l || 0.5) * t * 2.6, () => { ctx.translate(18, l * 14); if (l) { if (Math.cos(angulo) < -0.01) aba(ctx, -l); else aba(ctx, l) } else quilha(ctx) }, s * 0.88)
    }
  }
  detritos(ctx, ms, polar(alvo, angulo, -4), SB, semD, { vel: 0.42, tam: 3.6, vida: 1150, abre: 3.6, chao: pe(alvo).y + 8, tons: [ACO[0], ACO[2], ACO[4]] })
  agulhas(ctx, polar(alvo, angulo, -6), (ms - SB) / 230, semAg, 80, ['#a3300c', '#ffd28a'], angulo + Math.PI, 4.4)
}

function skullBashLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, origem, angulo, rng } = c, semT = sortear(rng, 24 * POR_FAISCA), semB = sortear(rng, 26 * POR_FAISCA)
  const q = nariz(c), b = polar(alvo, angulo, -6)
  // Fagulhas dos trilhos, dos dois lados, jogadas pra tras.
  if (ms > 130 && ms < SB + 300) for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const t0 = 150 + i * 70, onde = mistura(origem, alvo, entrada(rampaDoTempo(t0, 120, SB)))
    faiscas(ctx, ms, polar(pe(onde), angulo + Math.PI / 2 * s, 14), t0, semT.slice((i + (s > 0 ? 3 : 0)) * 16, (i + (s > 0 ? 3 : 0)) * 16 + 16), angulo + Math.PI, 1, 0.3, FAGULHA, 320)
  }
  if (ms < SB) lente(ctx, polar(q, angulo, 6), 14 + 26 * rampaDoTempo(ms, 100, SB), FRIO, 0.8)
  const f = janela(ms, SB, 210)
  if (f !== null) { clarao(ctx, b, 66, 66, FRIO, 0.4 + f * 0.5, 0.5 * (1 - f)); lente(ctx, b, 92 * (1 - f * 0.5), FRIO, 0.65 * (1 - f), angulo + Math.PI / 2) }
  SINO.forEach(([t0, anda, R], i) => { const t = janela(ms, SB + t0, 470); if (t !== null) noEixo(ctx, polar(alvo, angulo, -8 + anda * saida(t)), angulo, () => tracar(ctx, anelDoSino(10 + (R - 10) * saida(t), ms, i), luzDe(FRIO, 0.5, 0.35 * (1 - t)), 8 * (1 - t), true)) })
  faiscas(ctx, ms, b, SB, semB, angulo + Math.PI, 4, 0.55, FAGULHA, 850, { chao: alvo.y + 44 })
}

/** Os dois trilhos, no chao. */
const trilhos = (c: ContextoVfx) => [1, -1].map((s) => {
  const o = polar({ x: 0, y: 0 }, c.angulo + Math.PI / 2, 14 * s), a = pe(c.origem), b = polar(pe(c.alvo), c.angulo, -4)
  return [{ x: a.x + o.x, y: a.y + o.y * 0.7 }, { x: b.x + o.x, y: b.y + o.y * 0.7 }] as const
})

const SKULL_BASH = magnifico({
  desenhar: skullBash, luz: skullBashLuz, pele: PELE_SB, duracao: 1100, cauda: 600, impactos: [SB],
  margem: { cima: 100, baixo: 100, lados: 100 },
  palco: {
    // As placas chegam de fora e travam na frente do corpo, uma batida no fim.
    antecipa: ({ ctx, ms, duracao, origem, angulo }) => {
      const t = ms / duracao, fecha = entrada(rampaDoTempo(t, 0.1, 0.72)), trava = Math.sin(Math.PI * rampaDoTempo(t, 0.72, 0.88))
      noEixo(ctx, polar(origem, angulo, 20 + 3 * trava), angulo, () => cunha(ctx, 30 * (1 - fecha), 1.1 * (1 - fecha)), 0.88 * saida(rampaDoTempo(t, 0, 0.3)))
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 20 * 3), semF = sortear(rng, 14 * POR_FAISCA), t = ms / duracao, p = polar(origem, angulo, 14)
      convergeLuz(ctx, p, 60, t, sem, FRIO, 0.3); clarao(ctx, p, 34, 34, FRIO, 0.6, 0.4 * t)
      lente(ctx, p, 58, FRIO, batida(t, 0.72, 0.28), angulo + Math.PI / 2); faiscas(ctx, ms, p, duracao * 0.72, semF, angulo + Math.PI, 4, 0.3, FAGULHA, 300)
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 60), some = 1 - rampaDoTempo(ms, 1950, 2400), k = entrada(rampaDoTempo(ms, 120, SB))
      if (some <= 0) return
      const bate = saida(rampaDoTempo(ms, SB, SB + 160)) * some, p = pe(c.alvo)
      rachaduras(ctx, ramos(p, 58, 7, sem), bate, 2.4, ACO[0]); cratera(ctx, p, 27, bate, sem, [ACO[0], '#3a3038', '#6a5a5c', '#93848a'])
      for (const [a, b] of trilhos(c)) vala(ctx, a, b, k, 8 * some, sem, [ACO[0], '#3a3038', '#6a5a5c'])
    },
    chaoLuz: (c) => {
      const k = entrada(rampaDoTempo(c.ms, 120, SB)), frio = 1 - rampaDoTempo(c.ms, SB, 1500)
      if (k > 0.03 && frio > 0) { for (const [a, b] of trilhos(c)) rastro(c.ctx, mistura(a, b, k), a, 3, FAGULHA, 0.7 * frio); if (c.ms > SB) clarao(c.ctx, pe(c.alvo), 50, 24, FAGULHA, 0.5, 0.6 * frio) }
    },
    duracaoDoChao: 2400, margemDoChao: { cima: 34, baixo: 54, lados: 56 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -450, -60), tinta: '#0a1226' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, SB + 220, 1200)), tinta: '#0a1226', tremor: ms < SB ? 1.2 * rampaDoTempo(ms, 120, SB) : 5 * batida(ms, SB, 520), clarao: 0.45 * batida(ms, SB, 150), corDoClarao: '#e6f3ff' },
  },
})

export const INVESTIDA: Familia = {
  single: { giga_impact: GIGA_IMPACT, double_edge: DOUBLE_EDGE, skull_bash: SKULL_BASH }, area: {},
}
