// HYDRO PUMP, WATER SPOUT e BLIZZARD: agua com peso e gelo com vento.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  ANGULO_DOURADO, arco, batida, boca, CIMA, clarao, cristal, em, entrada, estouro, faiscas, feixe, fita, janela, lente, limitar, magnifico,
  mistura, noChao, nuvem, onda, pe, polar, rachaduras, ramos, rampa, rampaDoTempo, recuo, saida, sobeDesce, sortear, TAU,
  POR_BAFORADA, POR_FAISCA, type Baforada, type Tons,
} from './kit'
type Ctx = CanvasRenderingContext2D

const AGUA: Tons = ['#0a1b4d', '#1a4fb4', '#35a0ea', '#a4ecff']
const ESPUMA: Tons = ['#2c6fc0', '#93d2f4', '#dcf6ff', '#ffffff']
const FUNDO: Tons = ['#0a1b4d', '#123a8c', '#1a4fb4', '#35a0ea']
const CIANO = rampa('#ffffff', '#b8f4ff', '#3fb4ff', '#1746b8')
const peleDaAgua: Pele = {
  contorno: AGUA[0], base: AGUA[1], meio: AGUA[2], nucleo: '#ffffff', estrela: AGUA[3], particula: 'gota', acento: [...ESPUMA, ...FUNDO, '#2470cf'],
}
const volta = (v: number, n: number) => ((v % n) + n) % n
/** Sorteio estavel por indice que anda com a corrente. */
const de = (sem: readonly number[], i: number) => sem[volta(i, sem.length)]

/** Mancha de beira redonda: liquido tem tensao, nao tem as pontas da `mancha` do kit. */
function lamina(ctx: Ctx, p: Ponto, R: number, sem: readonly number[], cor: string): void {
  if (R < 1.5) return
  ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU, k = 1 + 0.045 * Math.sin(3 * a + sem[0] * 6) + 0.04 * Math.sin(5 * a + sem[1] * 6) + 0.03 * Math.sin(9 * a + sem[2] * 6)
    ctx.lineTo(p.x + Math.cos(a) * R * k, p.y + Math.sin(a) * R * k * 0.45)
  }
  ctx.closePath(); ctx.fill()
}

const POR_JORRO = 4
/** Lobulos de agua que voam em arco: cabeca gorda, cauda fina. Contorno de todos antes do miolo. */
function jorros(
  ctx: Ctx, ms: number, p: Ponto, t0: number, sem: readonly number[],
  o: { dir: number; abre: number; vel: number; tam: number; vida: number; g?: number; chao?: number; cauda?: number },
): void {
  if (ms < t0 || ms > t0 + o.vida + 80) return
  const g = o.g ?? 0.00055
  const vivos: { pts: Ponto[]; r: number }[] = []
  for (let i = 0; i + POR_JORRO <= sem.length; i += POR_JORRO) {
    const idade = ms - t0 - sem[i + 3] * 80, f = idade / o.vida
    if (idade < 12 || f >= 1) continue
    const a = o.dir + (i / sem.length - 0.5 + (sem[i] - 0.5) * 0.14) * o.abre, v = o.vel * em(sem[i + 1], 0.4, 1)
    const onde = (s: number): Ponto => { const d = v * (1 - Math.exp(-s * 0.0032)) / 0.0032; return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d + g * s * s } }
    if (o.chao !== undefined && onde(idade).y > o.chao + sem[i] * 10) continue
    const r = o.tam * em(sem[i + 2], 0.45, 1.15) * Math.min(1, idade / 60) * (1 - limitar((f - 0.5) / 0.5) ** 2)
    if (r < 0.7) continue
    const atras = Math.min(idade, (o.cauda ?? 130) * (1 - 0.62 * f))
    vivos.push({ pts: Array.from({ length: 7 }, (_, j) => onde(idade - atras * (1 - j / 6))), r })
  }
  for (const [cor, k, d] of [[AGUA[0], 1.3, 0], [AGUA[1], 1, 0], [AGUA[2], 0.68, -0.2], ['#ffffff', 0.3, -0.36]] as const) {
    for (const { pts, r } of vivos) {
      const q = pts[6], extra = k > 1 ? r + 1.2 : r * k
      fita(ctx, pts, extra * 1.8, [[cor, 1]], (u) => u ** 0.8)
      ctx.beginPath(); ctx.arc(q.x + d * r, q.y + d * r, extra, 0, TAU); ctx.fill()
    }
  }
}

/** Pontos da meia-volta visivel (`frente`) ou escondida de uma helice em volta do eixo x. */
function helice(d: number, A: number, passo: number, fase: number, frente: boolean): Ponto[][] {
  const out: Ponto[][] = []
  for (let n = Math.floor(-fase / passo) - 1; ; n++) {
    const x0 = (n + (frente ? 0 : 0.5)) * passo + volta(fase, passo)
    if (x0 > d) return out
    const pts: Ponto[] = []
    for (let j = 0; j <= 9; j++) { const x = x0 + passo * 0.5 * j / 9; if (x >= 0 && x <= d) pts.push({ x, y: (frente ? -1 : 1) * Math.cos(Math.PI * j / 9) * A }) }
    if (pts.length > 3) out.push(pts)
    if (out.length > 30) return out
  }
}

// ---------------------------------------------------------------------------
// HYDRO PUMP (feixe): um rio inteiro espremido num cano. Jato torcido com
// aneis de pressao; o alvo vira parede e a agua explode em leque.
// ---------------------------------------------------------------------------

const HP_SAI = 310, HP_BATE = 470, HP_FIM = 1270

function trechoDoJato(c: ContextoVfx) {
  const b = boca(c, 12), z = polar(c.alvo, c.angulo, -4)
  const cabeca = entrada(rampaDoTempo(c.ms, HP_SAI, HP_BATE)) * 0.5 + 0.5 * rampaDoTempo(c.ms, HP_SAI, HP_BATE), solta = rampaDoTempo(c.ms, HP_FIM, HP_FIM + 190)
  return { b, ponta: mistura(b, z, cabeca), raiz: mistura(b, z, solta ** 1.6), cabeca, solta }
}

/** Esfera de agua girando na boca. */
function esferaDeAgua(ctx: Ctx, p: Ponto, r: number, ms: number): void {
  if (r < 2) return
  const bola = (cor: string, k: number, o: number) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x + o * r, p.y + o * r, r * k, 0, TAU); ctx.fill() }
  bola(AGUA[0], 1 + 1.4 / r, 0); bola(AGUA[1], 1, 0); bola(AGUA[2], 0.78, -0.14)
  for (let i = 0; i < 3; i++) {
    const v = volta(i / 3 + ms * 0.0016, 1) * 2 - 1, w = Math.sqrt(1 - v * v) * r * 0.96
    fita(ctx, arco({ x: p.x, y: p.y + v * r * 0.8 }, w, w * 0.4, 0.1, Math.PI - 0.1, 8), r * 0.3, [[AGUA[3], 1], ['#ffffff', 0.4]])
  }
  bola('#ffffff', 0.17, -0.45)
}

function hydroPump(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const sem = sortear(rng, 60), semLeque = sortear(rng, 18 * POR_JORRO), semSopro = sortear(rng, 4 * 9 * POR_JORRO), semEsp = sortear(rng, 18 * POR_BAFORADA), semFim = sortear(rng, 14 * POR_JORRO)
  const { b, ponta, raiz, cabeca, solta } = trechoDoJato(c)
  const chao = pe(alvo).y + 26
  // Parede de espuma: abre no impacto e ferve enquanto o jato empurra.
  estouro(ctx, ms, polar(alvo, angulo, 8), HP_BATE, semEsp, { R: 42, tam: 12, vida: 640, sobe: -8, dir: angulo, abre: 3.6, achata: 0.9, tons: () => ESPUMA })
  jorros(ctx, ms, alvo, HP_BATE, semLeque, { dir: angulo, abre: 4.4, vel: 0.42, tam: 7.5, vida: 760, chao, cauda: 170 })
  for (let i = 0; i < 4; i++) jorros(ctx, ms, alvo, HP_BATE + 170 + i * 170, semSopro.slice(i * 36, i * 36 + 36), { dir: angulo, abre: 3.9, vel: 0.34, tam: 5.6, vida: 560, chao, cauda: 150 })
  // O jato para e o que estava no ar desaba.
  jorros(ctx, ms, alvo, HP_FIM + 120, semFim, { dir: CIMA, abre: 3.4, vel: 0.24, tam: 6.5, vida: 760, chao, cauda: 120 })

  if (ms < HP_SAI + 60) { const t = limitar(ms / HP_SAI); esferaDeAgua(ctx, b, (13 - 4 * Math.sin(Math.PI * t) + 3 * t ** 4) * (1 - rampaDoTempo(ms, HP_SAI, HP_SAI + 60)), ms * (1 + t)) }
  if (cabeca <= 0 || solta >= 1) return
  const d = Math.hypot(ponta.x - raiz.x, ponta.y - raiz.y)
  if (d < 5) return
  const W = 17 * (1 - 0.6 * solta) * (1 + 0.05 * Math.sin(ms * 0.05)), corre = ms * 0.34
  ctx.save(); ctx.translate(raiz.x, raiz.y); ctx.rotate(angulo)
  // Vira o eixo pra luz ficar sempre em cima, qualquer que seja a direcao.
  if (Math.cos(angulo) - Math.sin(angulo) < 0) ctx.scale(1, -1)
  const aneis = [0, 1].map((i) => volta(ms / 400 + i / 2, 1)).filter((u) => ms - HP_SAI > u * 400 && u * d > 8)
  const anel = (a0: number) => { for (const u of aneis) { const R = W * (1.35 + 0.75 * u); fita(ctx, arco({ x: u * d, y: 0 }, R * 0.36, R, a0, a0 + Math.PI, 14), 6.5 * (1 - u * 0.5), [[AGUA[0], 1.25], [AGUA[3], 0.9], ['#ffffff', 0.45]], (v) => 0.45 + 0.55 * Math.sin(Math.PI * v)) } }
  anel(-Math.PI / 2)
  const boca0 = solta > 0 ? 0.75 : 0.5
  const casca = (cor: string, k: number, y: number, extra = 0) => {
    ctx.fillStyle = cor; ctx.beginPath()
    for (const s of [1, -1]) for (let j = 0; j <= 14; j++) {
      const i = s === 1 ? j : 14 - j, x = d * i / 14
      const w = W * k * (boca0 + (1 - boca0) * Math.min(1, x / 26)) * (1 + 0.07 * Math.sin(x * 0.2 - corre * 0.2 + s))
      ctx.lineTo(x, y * W + s * (w + extra))
    }
    ctx.closePath(); ctx.fill()
  }
  // Espuma da beira corre junto com a agua (mesmo sorteio por indice).
  const flocos: Baforada[] = [], P = 8.5, i0 = Math.floor(corre / P)
  for (let j = 0; j * P < d; j++) for (const s of [1, -1]) {
    const x = j * P + volta(corre, P), k = de(sem, (j - i0) * 2 + (s + 1) / 2)
    if (x < d) flocos.push({ x, y: s * W * (boca0 + (1 - boca0) * Math.min(1, x / 26)) * em(k, 0.9, 1.08), r: em(k, 2.2, 5.6) * Math.min(1, x / 16), f: 0 })
  }
  nuvem(ctx, flocos, ESPUMA)
  casca(AGUA[0], 1, 0, 0.6); casca(AGUA[1], 0.94, 0); casca(AGUA[2], 0.62, -0.2); casca(AGUA[3], 0.17, -0.5)
  for (const pts of helice(d, W * 0.9, 46, corre, true)) fita(ctx, pts, W * 0.62, [[AGUA[1], 1.1], [AGUA[3], 0.72], ['#ffffff', 0.36]])
  anel(Math.PI / 2)
  const tampa = Array.from({ length: 9 }, (_, i) => ({ x: d + em(de(sem, i * 3 + Math.floor(ms / 70)), -7, 7), y: (i / 8 - 0.5) * W * 2.6, r: em(de(sem, i * 5 + Math.floor(ms / 70)), 4.5, 8.5) * (1 - solta * 0.6), f: 0 }))
  nuvem(ctx, tampa, ESPUMA)
  ctx.restore()
}

function hydroPumpLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const semF = sortear(rng, 30 * POR_FAISCA), semG = sortear(rng, 24 * POR_FAISCA)
  const { b, ponta, raiz, cabeca, solta } = trechoDoJato(c)
  if (ms < HP_SAI + 80) clarao(ctx, b, 34, 34, CIANO, 0.35, 0.6 * (1 - rampaDoTempo(ms, HP_SAI, HP_SAI + 80)))
  if (cabeca > 0 && solta < 1) feixe(ctx, raiz, ponta, 30 * (1 - solta), ms, CIANO, 0.24)
  const bate = janela(ms, HP_BATE, 230)
  if (bate !== null) clarao(ctx, alvo, 70, 60, CIANO, bate * 0.6, 0.85 * (1 - bate))
  for (const [t0, R] of [[HP_BATE, 92], [HP_BATE + 260, 66], [HP_BATE + 520, 60]] as const) { const t = janela(ms, t0, 480); if (t !== null) onda(ctx, polar(alvo, angulo, 6), R, t, 11, CIANO, 0.7, 0.8) }
  faiscas(ctx, ms, alvo, HP_BATE, semF, angulo, 4.2, 0.5, CIANO, 700, { gravidade: 0.0006 })
  faiscas(ctx, ms, alvo, HP_BATE + 420, semG, angulo, 4.2, 0.4, CIANO, 700, { gravidade: 0.0006 })
  // Nevoa fina que fica no ar.
  const nevoa = janela(ms, HP_BATE + 100, 1500)
  if (nevoa !== null) clarao(ctx, { x: alvo.x, y: alvo.y - 10 - 20 * nevoa }, 66 + 20 * nevoa, 40, CIANO, 0.6, 0.24 * sobeDesce(nevoa, 0.2, 0.6))
}

/** Poca com beira de espuma, fundo e reflexos que se abrem. */
function poca(ctx: Ctx, p: Ponto, R: number, k: number, ms: number, sem: readonly number[]): void {
  lamina(ctx, { x: p.x, y: p.y + 1.5 }, (R + 3) * k, sem, AGUA[0]); lamina(ctx, p, (R + 1) * k, sem, '#ffffff'); lamina(ctx, { x: p.x, y: p.y + 1 }, R * 0.965 * k, sem, AGUA[2])
  lamina(ctx, { x: p.x, y: p.y + 2.5 }, R * 0.92 * k, sem, AGUA[1]); lamina(ctx, { x: p.x - R * 0.05, y: p.y + 4 }, R * 0.66 * k, sem.slice(5), '#2470cf')
  for (let i = 0; i < 3; i++) {
    const u = volta(ms / 900 + i / 3, 1), r = R * k * 0.82 * u
    if (r > 4) for (const [a0, a1] of [[0.4, 2.2], [3.5, 5.6]] as const) fita(ctx, arco(p, r, r * 0.42, a0 + i, a1 + i, 12), 3.4 * (1 - u), [[AGUA[3], 1]])
  }
}

const HYDRO_PUMP = magnifico({
  desenhar: hydroPump, luz: hydroPumpLuz, pele: peleDaAgua, duracao: 1600, cauda: 700, impactos: [HP_BATE],
  margem: { cima: 104, baixo: 78, lados: 104 },
  palco: {
    antecipa: ({ ctx, ms, duracao, rng, ...c }) => {
      const sem = sortear(rng, 16 * 3), t = ms / duracao, b = polar(c.origem, c.angulo, 12)
      // Gotas do chao e do ar sao puxadas em espiral pra boca.
      for (let i = 0; i < 16; i++) {
        const u = t * 1.8 - sem[i * 3] * 0.8
        if (u <= 0 || u >= 1) continue
        const a0 = sem[i * 3 + 1] * TAU, onde = (v: number) => polar(b, a0 + 2.2 * v, 62 * (1 - v * v) * em(sem[i * 3 + 2], 0.6, 1), 0.8)
        fita(ctx, Array.from({ length: 11 }, (_, j) => onde(Math.max(0, u - 0.13 * (1 - j / 10)))), 7 * Math.min(1, u * 4), [[AGUA[0], 1.3], [AGUA[2], 1], ['#ffffff', 0.5]], (v) => (v < 0.8 ? v / 0.8 : Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2))) )
      }
      esferaDeAgua(ctx, b, 13 * saida(t) + Math.sin(ms * 0.03) * t, ms)
    },
    antecipaLuz: ({ ctx, ms, duracao, ...c }) => { const t = ms / duracao; clarao(ctx, polar(c.origem, c.angulo, 12), 20 + 18 * t, 20 + 18 * t, CIANO, 0.4, 0.55 * t) },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 40), k = saida(rampaDoTempo(ms, HP_BATE, HP_BATE + 700)), some = 1 - rampaDoTempo(ms, 1900, 2600) ** 2
      if (k > 0) poca(ctx, polar(pe(c.alvo), c.angulo, 6, 0.45), 58, k * some, ms, sem)
    },
    duracaoDoChao: 2600, margemDoChao: { cima: 40, baixo: 50, lados: 82 },
    cena: (ms) => ms < 0
      ? { escuro: 0.5 * rampaDoTempo(ms, -450, -60), tinta: '#03123a' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, HP_FIM, 1800)), tinta: '#03123a', tremor: ms < HP_BATE ? (ms > HP_SAI ? 1 : 0) : Math.max(4.5 * batida(ms, HP_BATE, 460), ms < HP_FIM ? 1.4 : 0), clarao: 0.32 * batida(ms, HP_BATE, 170), corDoClarao: '#c8f4ff' },
  },
})

// ---------------------------------------------------------------------------
// WATER SPOUT (area): o mar sobe numa tromba, para no alto, e desaba em oito
// massas de agua. O vagalhao que sobra varre a area.
// ---------------------------------------------------------------------------

const WS = [600, 630, 660, 680, 690, 720, 750, 780] as const
const WS_ALTO = 116

/** Coroa que se levanta onde uma massa cai: linguas curvas com gota na ponta. `t` 0..1. */
function coroa(ctx: Ctx, p: Ponto, t: number, R: number, alt: number, sem: readonly number[]): void {
  if (t < 0 || t >= 1) return
  const r = R * (0.35 + 0.5 * saida(t)), n = 8, sobe = saida(Math.min(1, t * 2.6)), cai = entrada(rampaDoTempo(t, 0.35, 1))
  const linguas = Array.from({ length: n }, (_, i) => {
    const a = (i + 0.5 + (sem[i] - 0.5) * 0.5) / n * TAU, h = alt * em(sem[i + 9], 0.6, 1.1), c = Math.cos(a), s = Math.sin(a) * 0.42
    // Cada lingua sobe, dobra pra fora e despenca.
    const pts = Array.from({ length: 7 }, (_, j): Ponto => { const u = j / 6; return { x: p.x + c * (r + R * 0.8 * u * u * sobe), y: p.y + s * (r + R * 0.4 * u * u) - h * sobe * (u ** 0.8) * (1 - cai) + h * 0.3 * cai * u } })
    return { pts, s, g: (3.4 + 2.2 * sem[i + 18]) * (1 - cai) }
  }).sort((x, y) => x.s - y.s)
  const larg = R * 1.05 * (1 - cai * 0.8)
  for (const tras of [true, false]) for (const [cor, k, o] of [[AGUA[0], 1.22, 0], [AGUA[2], 1, 0], [AGUA[3], 0.62, -0.2], ['#ffffff', 0.26, -0.3]] as const) {
    for (const l of linguas) if (l.s < 0 === tras) {
      const q = l.pts[6], e = k > 1 ? l.g + 1.2 : l.g * k
      fita(ctx, l.pts, larg * k, [[cor, 1]], (u) => 0.16 + 0.84 * (1 - u) ** 1.5)
      ctx.beginPath(); ctx.arc(q.x + o * l.g, q.y + o * l.g, Math.max(0, e), 0, TAU); ctx.fill()
    }
  }
  // Espuma no pe: cobre a emenda das linguas com o chao.
  if (t < 0.62) nuvem(ctx, Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i / 10 * 1.2 - 0.1); return { x: p.x + Math.cos(a) * r * 1.5, y: p.y + 1 + Math.sin(a) * r * 0.62, r: em(sem[i + 4], 3.8, 6.4) * (1 - t ** 3), f: 0 } }), ESPUMA)
}

/** Vagalhao em anel: parede com crista de espuma. Metade de tras primeiro. */
function vagalhao(ctx: Ctx, p: Ponto, r: number, h: number, ms: number, sem: readonly number[]): void {
  if (h < 2 || r < 6) return
  const N = 26, alt = (a: number) => h * (0.86 + 0.2 * Math.sin(a * 5 + 1.3) + 0.14 * Math.sin(a * 11 - ms * 0.006))
  for (const a0 of [Math.PI, 0]) {
    const frente = a0 === 0
    const faixa = (cor: string, k0: number, k1: number, extra = 0) => {
      ctx.fillStyle = cor; ctx.beginPath()
      for (let i = 0; i <= N; i++) { const a = a0 + Math.PI * i / N; ctx.lineTo(p.x + Math.cos(a) * (r + h * 0.45 * (1 - k0) + extra), p.y + Math.sin(a) * (r + h * 0.45 * (1 - k0)) * 0.45 - alt(a) * k0 + extra * (frente ? 1 : 0.4)) }
      for (let i = N; i >= 0; i--) { const a = a0 + Math.PI * i / N; ctx.lineTo(p.x + Math.cos(a) * (r + extra), p.y + Math.sin(a) * r * 0.45 - alt(a) * k1 - extra) }
      ctx.closePath(); ctx.fill()
    }
    faixa(AGUA[0], 0, 1, 1.4); faixa(frente ? AGUA[1] : AGUA[2], 0, 1); faixa(frente ? AGUA[2] : AGUA[1], frente ? 0.4 : 0, frente ? 1 : 0.45)
    if (frente) {
      // Veios da parede sobem e curvam pra crista.
      for (let i = 1; i < 15; i++) {
        const a = (i + sem[i] * 0.6) / 15.5 * Math.PI, q = (k: number, o: number): Ponto => ({ x: p.x + Math.cos(a + o) * (r + h * 0.45 * (1 - k)), y: p.y + Math.sin(a + o) * (r + h * 0.45 * (1 - k)) * 0.45 - alt(a) * k })
        fita(ctx, [q(0.1, 0), q(0.35, 0.01), q(0.65, 0.03), q(0.95, 0.07)], 4 * sem[i + 15] + 1.6, [[AGUA[3], 1]], (u) => 0.2 + u * 0.8)
      }
    }
    fita(ctx, Array.from({ length: N + 1 }, (_, i): Ponto => { const a = a0 + Math.PI * i / N; return { x: p.x + Math.cos(a) * (r + 1), y: p.y + Math.sin(a) * r * 0.45 - alt(a) } }), h * 0.42 + 2, [[ESPUMA[0], 1.2], [ESPUMA[1], 1], [ESPUMA[2], 0.6]], () => 1)
    if (h < 11) continue
    const M = Math.round(limitar(r * Math.PI / (h * 0.42 + 3), 12, 40))
    nuvem(ctx, Array.from({ length: M + 1 }, (_, i) => { const a = a0 + Math.PI * (i + (de(sem, i) - 0.5) * 0.5) / M; return { x: p.x + Math.cos(a) * (r + 1), y: p.y + Math.sin(a) * r * 0.45 - alt(a) * em(de(sem, i + 12), 0.92, 1.1), r: h * em(de(sem, i + 20), 0.2, 0.38) + 2.2, f: 0 } }), ESPUMA)
  }
}

function tromba(ctx: Ctx, base: Ponto, H: number, larg: number, ms: number, sem: readonly number[]): void {
  if (H < 6) return
  const N = 16
  const meia = (v: number) => larg * (0.72 + 0.75 * (1 - v) ** 4 + 0.5 * v ** 5) * (1 + 0.05 * Math.sin(v * 14 - ms * 0.022))
  const eixo = (v: number) => base.x + Math.sin(v * 4.2 - ms * 0.007) * 6 * v
  const lado = (cor: string, k0: number, k1: number, extra = 0) => {
    ctx.fillStyle = cor; ctx.beginPath()
    for (let i = 0; i <= N; i++) { const v = i / N; ctx.lineTo(eixo(v) + meia(v) * k1 + extra, base.y - H * v) }
    for (let i = N; i >= 0; i--) { const v = i / N; ctx.lineTo(eixo(v) + meia(v) * k0 - extra, base.y - H * v) }
    ctx.closePath(); ctx.fill()
  }
  lado(AGUA[0], -1, 1, 1.4); lado(AGUA[1], -1, 1); lado(AGUA[2], -0.92, 0.32); lado(AGUA[3], -0.72, -0.42)
  // Cintas em espiral subindo pela frente da coluna.
  for (let i = 0; i < 8; i++) {
    const v0 = volta(i / 8 + ms * 0.0015, 1)
    const pts = Array.from({ length: 11 }, (_, j) => { const a = Math.PI * (1 - j / 10), v = Math.min(1, v0 + 0.1 * j / 10), w = meia(v); return { x: eixo(v) + Math.cos(a) * w, y: base.y - H * v + Math.sin(a) * w * 0.34 } })
    fita(ctx, pts, (4 + 5 * de(sem, i)) * Math.min(1, (1 - v0) * 6), [[AGUA[1], 1.4], [AGUA[3], 0.9], ['#ffffff', 0.45]])
  }
  // Colar de espuma no pe e copa no alto.
  const colar = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12) , w = meia(0) * 1.06; return { x: base.x + Math.cos(a) * w, y: base.y + Math.sin(a) * w * 0.34 - 2 * Math.abs(Math.sin(ms * 0.012 + i * 2)), r: em(de(sem, i + 9), 4, 8.5), f: 0 } })
  nuvem(ctx, colar, ESPUMA)
}

/** Onde cai cada uma das oito massas. */
const quedas = (centro: Ponto, R: number) => WS.map((t, i) => ({ t, p: noChao(centro, i * ANGULO_DOURADO + 0.5, R * (0.36 + 0.44 * ((i * 5) % 8) / 7)) }))

function waterSpout({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 60), semJ = sortear(rng, 16 * POR_JORRO), semCopa = sortear(rng, 40), semChuva = sortear(rng, 34 * 3)
  const base = pe(alvo), sobe = saida(rampaDoTempo(ms, 30, 400)), cai = entrada(rampaDoTempo(ms, 500, 740))
  const r0 = quedas(alvo, R)
  const mar = janela(ms, WS[0], 1000)
  const paredes = r0.filter((q) => ms >= q.t).sort((a, b) => a.p.y - b.p.y)
  for (const q of paredes) if (q.p.y <= base.y) coroa(ctx, q.p, (ms - q.t) / 430, 22, 34, sem.slice(q.t % 13))
  if (cai < 1 && sobe > 0) {
    const H = WS_ALTO * sobe * (1 - cai), L = 21 * (1 + cai * 0.9)
    tromba(ctx, base, H, L, ms, sem)
    // Copa: a agua chega no alto, para e derrama pros lados.
    const abre = 1 + 0.35 * rampaDoTempo(ms, 300, 560), topo = { x: base.x + Math.sin(4.2 - ms * 0.007) * 6, y: base.y - H }
    nuvem(ctx, Array.from({ length: 17 }, (_, i) => { const a = i * ANGULO_DOURADO, d = 25 * Math.sqrt(i / 17) * abre * (1 + 0.4 * cai); return { x: topo.x + Math.cos(a) * d * 1.15, y: topo.y + Math.sin(a) * d * 0.5 - 3 * Math.sin(ms * 0.02 + i), r: em(semCopa[i], 7, 13) * Math.min(1, sobe * 1.4) * (1 - cai ** 3), f: 0 } }).sort((a, b) => a.y - b.y), ESPUMA)
  }
  jorros(ctx, ms, { x: base.x, y: base.y - 8 }, WS[0], semJ, { dir: CIMA, abre: 3.6, vel: 0.5, tam: 8, vida: 900, chao: base.y + 40, cauda: 170 })
  if (mar !== null) vagalhao(ctx, base, R * em(saida(mar), 0.16, 0.95), 34 * Math.min(1, mar * 9) * (1 - mar ** 1.7), ms, sem)
  for (const q of paredes) if (q.p.y > base.y) coroa(ctx, q.p, (ms - q.t) / 430, 22, 34, sem.slice(q.t % 13))
  // As massas: saem da copa, param no alto e caem acelerando ate o proprio impacto.
  r0.forEach((q, i) => {
    const t = (ms - 370 - i * 9) / (q.t - 370 - i * 9)
    if (t <= 0 || t >= 1) return
    const topo = { x: base.x, y: base.y - WS_ALTO }
    const onde = (u: number): Ponto => ({ x: em(1 - (1 - u) ** 1.5, topo.x, q.p.x), y: em(entrada(u), topo.y, q.p.y) - 36 * Math.sin(Math.PI * u) * (1 - u * 0.4) })
    const pts = Array.from({ length: 8 }, (_, j) => onde(Math.max(0, t - 0.17 * (1 - j / 7)))), z = pts[7], r = em(semCopa[i + 20], 11, 15) * Math.min(1, t * 4)
    for (const [cor, k, o] of [[AGUA[0], 1.12, 0], [AGUA[1], 1, 0], [AGUA[2], 0.74, -0.2], [AGUA[3], 0.36, -0.38], ['#ffffff', 0.17, -0.42]] as const) {
      fita(ctx, pts, r * 2 * k, [[cor, 1]], (u) => u ** 1.3 * (1 + 0.14 * Math.sin(u * 9 - ms * 0.03))); ctx.beginPath(); ctx.arc(z.x + o * r, z.y + o * r, r * k, 0, TAU); ctx.fill()
      // Gotas que se soltam da cauda.
      for (let j = 0; j < 3; j++) { const g = pts[j * 2], l = r * (0.2 + 0.09 * j) * (k > 1 ? 1.4 : k); ctx.beginPath(); ctx.arc(g.x + (j % 2 ? 1 : -1) * r * 0.8 + o, g.y + o, l, 0, TAU); ctx.fill() }
    }
  })
  // Chuva grossa que vem depois da tromba.
  for (const [cor, w] of [[AGUA[0], 3], [AGUA[3], 1.4]] as const) {
    ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath()
    for (let i = 0; i < 34; i++) {
      const u = (ms - 640 - semChuva[i * 3] * 620) / 260
      if (u <= 0 || u >= 1) continue
      const p = noChao(alvo, semChuva[i * 3 + 1] * TAU, R * 0.95 * Math.sqrt(semChuva[i * 3 + 2])), y = p.y - 130 * (1 - u)
      ctx.moveTo(p.x + 14 * (1 - u), y); ctx.lineTo(p.x + 14 * (1 - u) + 1.8, y - 15)
    }
    ctx.stroke()
  }
}

function waterSpoutLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const semF = sortear(rng, 40 * POR_FAISCA), base = pe(alvo)
  const sobe = janela(ms, 30, 560)
  if (sobe !== null) { const a = sobeDesce(sobe, 0.3, 0.3); clarao(ctx, { x: base.x, y: base.y - WS_ALTO * saida(sobe) }, 58, 40, CIANO, 0.3, 0.5 * a); clarao(ctx, base, 80, 34, CIANO, 0.5, 0.5 * a) }
  for (const q of quedas(alvo, R)) { const t = janela(ms, q.t, 300); if (t !== null) { onda(ctx, q.p, 46, t, 7, CIANO, 0.8); clarao(ctx, { x: q.p.x, y: q.p.y - 8 }, 32, 24, CIANO, t * 0.6, 0.6 * (1 - t)) } }
  const bate = janela(ms, WS[0], 260)
  if (bate !== null) clarao(ctx, base, 96, 54, CIANO, 0.2 + bate * 0.5, 0.75 * (1 - bate))
  faiscas(ctx, ms, base, WS[0], semF, CIMA, 3.4, 0.55, CIANO, 950, { gravidade: 0.0006, chao: base.y + 60 })
  const nevoa = janela(ms, 760, 1500)
  if (nevoa !== null) clarao(ctx, { x: alvo.x, y: alvo.y - 16 * nevoa }, R * 0.85, R * 0.36, CIANO, 0.62, 0.26 * sobeDesce(nevoa, 0.15, 0.7))
}

const WATER_SPOUT = magnifico({
  desenhar: waterSpout, luz: waterSpoutLuz, pele: peleDaAgua, duracao: 1500, cauda: 900, impactos: WS,
  margem: { cima: 40, baixo: 26, lados: 22 }, alcance: 172,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 30), t = ms / duracao, p = pe(alvo)
      // O chao vira redemoinho: bracos de agua fecham na origem.
      for (let i = 0; i < 6; i++) {
        const g = ms * 0.007 + i * TAU / 6, pts = Array.from({ length: 13 }, (_, j) => polar(p, g + j * 0.17, (78 - 5 * j) * (1 - 0.45 * t) * em(sem[i], 0.8, 1.05), 0.42))
        fita(ctx, pts, 12 * saida(t), [[AGUA[0], 1.2], [AGUA[1], 1], [AGUA[2], 0.62], ['#ffffff', 0.24]])
      }
      tromba(ctx, p, 26 * entrada(t), 15, ms, sem)
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo }) => { const t = ms / duracao; clarao(ctx, pe(alvo), 70, 32, CIANO, 0.4, 0.6 * t) },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 40), k = Math.max(0.4 * saida(rampaDoTempo(ms, 0, 400)), saida(rampaDoTempo(ms, WS[0], 1350))), some = 1 - rampaDoTempo(ms, 1750, 2650) ** 1.6
      if (k > 0 && some > 0) poca(ctx, pe(alvo), R * 0.9, k * some, ms * 0.7, sem)
    },
    duracaoDoChao: 2650, margemDoChao: { cima: 12, baixo: 14, lados: 12 },
    cena: (ms) => ms < 0
      ? { escuro: 0.5 * rampaDoTempo(ms, -420, -60), tinta: '#04163a', tremor: 0.6 * rampaDoTempo(ms, -300, 0) }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, 1000, 1800)), tinta: '#04163a', tremor: Math.max(ms < 420 ? 1.5 : 0, ...WS.map((t, i) => (i % 3 ? 3.4 : 4.6) * batida(ms, t, 420))), clarao: 0.36 * batida(ms, WS[0], 220), corDoClarao: '#c8f4ff' },
  },
})

// ---------------------------------------------------------------------------
// BLIZZARD (area): duas rajadas, uma de cada lado. A primeira gela o chao e
// levanta cristais em volta; a segunda volta mais forte e fecha a coroa.
// ---------------------------------------------------------------------------

const NEVE: Tons = ['#4668b4', '#93b7ea', '#cfe5fb', '#ffffff']
const GELO: Tons = ['#182c6b', '#3f7fd6', '#92d8f8', '#f4feff']
const FRIO = rampa('#ffffff', '#d5f3ff', '#6cb8ff', '#3a4fc4')
const RAJADAS = [{ bate: 500, lado: 1, forca: 0.86 }, { bate: 1000, lado: -1, forca: 1 }] as const
const PELE_BLIZZARD: Pele = { contorno: GELO[0], base: GELO[1], meio: GELO[2], nucleo: '#ffffff', estrela: '#f4feff', particula: 'cristal', acento: [...NEVE, ...GELO, '#6f9fe0', '#b3d2f4'] }

/** Floco de seis bracos com farpas. */
function floco(ctx: Ctx, p: Ponto, r: number, giro: number): void {
  if (r < 1.5) return
  for (const [cor, w] of [[GELO[0], 3.2], ['#ffffff', 1.3]] as const) {
    ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = giro + i * TAU / 6, m = polar(p, a, r * 0.58), z = polar(p, a, r)
      ctx.moveTo(p.x, p.y); ctx.lineTo(z.x, z.y)
      for (const s of [1, -1]) { const f = polar(m, a + s * 0.95, r * 0.38); ctx.moveTo(m.x, m.y); ctx.lineTo(f.x, f.y) }
    }
    ctx.stroke()
  }
}

/** Grupos de cristais: 7 perto na primeira rajada, 11 na beira na segunda. */
const jardim = (centro: Ponto, R: number, sem: readonly number[]) => Array.from({ length: 18 }, (_, i) => {
  const primeira = i < 7, n = primeira ? 7 : 11, j = primeira ? i : i - 7, r = RAJADAS[primeira ? 0 : 1]
  const p = noChao(centro, (j + 0.5 + (sem[i] - 0.5) * 0.7) / n * TAU, R * (primeira ? em(sem[i + 18], 0.33, 0.5) : em(sem[i + 18], 0.66, 0.9)))
  // Nascem na ordem em que o vento passa.
  return { p, t0: r.bate + 60 * (1 + r.lado * (p.x - centro.x) / R), alt: (primeira ? 26 : 38) * em(sem[i + 36], 0.7, 1.15), s: i }
}).sort((a, b) => a.p.y - b.p.y)

function blizzard({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 60), semG = sortear(rng, 54), semN = sortear(rng, 2 * 34 * 3), semV = sortear(rng, 2 * 8 * 3), semF = sortear(rng, 2 * 12 * 3)
  const c0 = pe(alvo)
  for (const g of jardim(alvo, R, semG)) {
    const some = rampaDoTempo(ms, 1560 + sem[g.s] * 260, 1780 + sem[g.s] * 260)
    const k = ms < g.t0 ? 0 : recuo(limitar((ms - g.t0) / 190)) * (1 - some)
    if (k <= 0) continue
    // Quebra em lascas que caem, em vez de encolher parado.
    if (some > 0) {
      for (let i = 0; i < 6; i++) { const a = CIMA + (i - 2.5) * 0.55, d = 30 * saida(some); cristal(ctx, { x: g.p.x + Math.cos(a) * d, y: g.p.y - g.alt * em(sem[(g.s + i) % 60], 0.1, 0.7) + Math.sin(a) * d * 0.7 + 40 * some * some }, a + some * 2.4 * (i - 2.5), g.alt * 0.42 * (1 - some ** 2), g.alt * 0.2 * (1 - some) + 1, GELO) }
      continue
    }
    const pisca = ms - g.t0 < 90 ? (['#3f7fd6', '#f4feff', '#ffffff', '#ffffff'] as const) : GELO
    for (const [o, da, kk] of [[-5, -0.62, 0.62], [6, 0.55, 0.7], [0, em(sem[g.s + 20], -0.16, 0.16), 1]] as const) cristal(ctx, { x: g.p.x + o, y: g.p.y + (kk === 1 ? 1 : 0) }, CIMA + da, g.alt * kk * k * (1 - some), g.alt * 0.34 * kk + 2, pisca)
  }
  RAJADAS.forEach((r, gi) => {
    const t = (ms - r.bate) / 330
    if (t <= -1.15 || t >= 2.4) return
    const X = (u: number) => alvo.x + r.lado * u * R * 1.2
    // Frente da nevasca: arco de neve que cruza o meio no instante do impacto.
    const some = 1 - rampaDoTempo(t, 0.35, 1.05), bs: Baforada[] = []
    if (some > 0) for (let i = 0; i < 34; i++) {
      const [a, b, s] = [semN[(gi * 34 + i) * 3], semN[(gi * 34 + i) * 3 + 1], semN[(gi * 34 + i) * 3 + 2]], v = (i + a * 0.8) / 34 * 2 - 1
      const atras = 0.34 * v * v + b * b * 0.28
      const x = X(t - atras), dentro = Math.sqrt(Math.max(0, 1 - ((x - alvo.x) / R / 1.1) ** 2))
      bs.push({ x, y: c0.y - 14 + v * R * 0.42 * dentro + Math.sin(ms * 0.02 + i) * 2, r: em(s, 11, 19) * r.forca * some * (1 - b * 0.5) * Math.min(1, dentro * 2.4), f: 0 })
    }
    nuvem(ctx, bs.sort((a, b) => a.y - b.y), NEVE)
    // Fitas de vento com a ponta enrolada.
    for (let i = 0; i < 8; i++) {
      const s = semV.slice((gi * 8 + i) * 3), u = (ms - r.bate + 300 - s[0] * 260 - (i % 3) * 90) / 640
      if (u <= 0 || u >= 1) continue
      const y0 = c0.y - 22 + ((i + 0.5) / 8 - 0.5) * R * 0.98 + (s[1] - 0.5) * 12, larg = Math.sqrt(1 - ((y0 - c0.y) / R / 0.62) ** 2 || 0) || 0.4
      const cab = X((u * 2.1 - 0.85) * larg), L = R * em(s[2], 0.6, 1) * sobeDesce(u, 0.35, 0.4), rr = em(s[1], 7, 12)
      const pts: Ponto[] = Array.from({ length: 13 }, (_, j) => ({ x: cab - r.lado * L * (1 - j / 12), y: y0 + Math.sin(j * 0.55 + i + ms * 0.004) * 4 }))
      const z = pts[12]
      for (let j = 1; j <= 10; j++) { const a = j * 0.5, q = rr * (1 - j * 0.066); pts.push({ x: z.x + r.lado * Math.sin(a) * q, y: z.y - rr + Math.cos(a) * q }) }
      fita(ctx, pts, 7 * sobeDesce(u, 0.2, 0.4), [['#4668b4', 1.3], ['#cfe5fb', 0.95], ['#ffffff', 0.5]], (v) => Math.min(1, v * 1.6) * (1 - 0.75 * v ** 4))
    }
    for (let i = 0; i < 12; i++) {
      const s = semF.slice((gi * 12 + i) * 3), u = (ms - r.bate + 330 - s[0] * 420) / 620
      if (u <= 0 || u >= 1) continue
      const y0 = c0.y - 24 + (s[1] - 0.5) * R * 0.95
      floco(ctx, { x: X((u * 2 - 1) * 0.8), y: y0 + Math.sin(u * 7 + i) * 9 + u * 10 }, em(s[2], 4.5, 8.5) * sobeDesce(u, 0.15, 0.25), ms * 0.006 * r.lado + i)
    }
  })
}

function blizzardLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const sem = sortear(rng, 2 * 34 * 3), semB = sortear(rng, 30 * 3), c0 = pe(alvo)
  RAJADAS.forEach((r, gi) => {
    const t = (ms - r.bate) / 330
    if (t > -1.1 && t < 1.1) clarao(ctx, { x: alvo.x + r.lado * t * R * 1.05, y: alvo.y }, 74, 76, FRIO, 0.55, 0.42 * (1 - Math.abs(t) * 0.8))
    // Neve fina em riscos, deitada pelo vento.
    ctx.lineCap = 'round'
    for (let i = 0; i < 34; i++) {
      const s = sem.slice((gi * 34 + i) * 3, (gi * 34 + i) * 3 + 3), u = (ms - r.bate + 360 - s[0] * 520) / 380
      if (u <= 0 || u >= 1) continue
      const x = alvo.x + r.lado * (u * 2 - 1) * R * 0.95, y = c0.y - 24 + (s[1] - 0.5) * R * 1.05 + u * 14, L = 16 + 22 * s[2]
      ctx.strokeStyle = `rgba(214,240,255,${(0.85 * sobeDesce(u, 0.2, 0.3)).toFixed(2)})`; ctx.lineWidth = 0.8 + s[2]
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r.lado * L, y - L * 0.12); ctx.stroke()
    }
    const b = janela(ms, r.bate, 420)
    if (b !== null) onda(ctx, c0, R * (gi ? 1 : 0.7), b, 15, FRIO, 0.85)
  })
  // Brilhos nas pontas do gelo e no ar.
  for (let i = 0; i < 30; i++) {
    const t = janela(ms, 560 + semB[i * 3] * 1300, 300)
    if (t === null) continue
    const p = noChao(alvo, semB[i * 3 + 1] * TAU, R * 0.9 * Math.sqrt(semB[i * 3 + 2]))
    lente(ctx, { x: p.x, y: p.y - 16 - 12 * t }, 9 * Math.sin(Math.PI * t) + 0.1, FRIO, Math.sin(Math.PI * t))
  }
  const ar = janela(ms, 1000, 1500)
  if (ar !== null) clarao(ctx, c0, R * 0.95, R * 0.42, FRIO, 0.8, 0.2 * (1 - ar) ** 1.3)
}

const BLIZZARD = magnifico({
  desenhar: blizzard, luz: blizzardLuz, pele: PELE_BLIZZARD, duracao: 1500, cauda: 900, impactos: [500, 1000],
  margem: { cima: 44, baixo: 24, lados: 34 }, alcance: 120,
  palco: {
    antecipa: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 27), t = ms / duracao
      for (let i = 0; i < 9; i++) {
        const u = limitar(t * 1.5 - sem[i * 3] * 0.5)
        if (u <= 0) continue
        const a = i / 9 * TAU + ms * 0.0035, d = em(sem[i * 3 + 1], 34, 62) * (1.25 - 0.45 * u)
        floco(ctx, { x: alvo.x + Math.cos(a) * d, y: alvo.y + Math.sin(a) * d * 0.42 - 20 * u * sem[i * 3 + 2] }, 7 * saida(u) * em(sem[i * 3 + 2], 0.65, 1.1), a)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo }) => { const t = ms / duracao; clarao(ctx, pe(alvo), 78, 36, FRIO, 0.35, 0.65 * t); onda(ctx, pe(alvo), 84, limitar((t * 2) % 1), 7, FRIO, 0.6 * t) },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - rampaDoTempo(ms, 1950, 2700) ** 2
      const k = 0.62 * saida(rampaDoTempo(ms, 440, 700)) + 0.38 * saida(rampaDoTempo(ms, 960, 1200))
      if (k <= 0 || some <= 0) return
      lamina(ctx, { x: p.x, y: p.y + 2 }, R * 0.97 * k * some, sem, GELO[1]); lamina(ctx, p, R * 0.93 * k * some, sem, '#6f9fe0')
      lamina(ctx, p, R * 0.74 * k * some, sem.slice(4), NEVE[1]); lamina(ctx, { x: p.x - 6, y: p.y - 2 }, R * 0.4 * k * some, sem.slice(9), '#b3d2f4')
      // Os galhos so nascem depois que o tronco da rachadura passou por eles.
      const rs = ramos(p, R * 0.94 * some, 11, sem)
      rachaduras(ctx, rs.filter((q) => q.length > 3), k, 2.4, NEVE[2]); rachaduras(ctx, rs.filter((q) => q.length === 3), rampaDoTempo(k, 0.55, 0.62), 1.8, NEVE[2])
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R }) => { for (const r of RAJADAS) { const t = janela(ms, r.bate, 500); if (t !== null) clarao(ctx, pe(alvo), R * 0.8, R * 0.36, FRIO, 0.6, 0.4 * (1 - t)) } },
    duracaoDoChao: 2700, margemDoChao: { cima: 12, baixo: 14, lados: 12 },
    cena: (ms) => ms < 0
      ? { escuro: 0.55 * rampaDoTempo(ms, -420, -60), tinta: '#0a1746' }
      : { escuro: 0.55 * (1 - rampaDoTempo(ms, 1250, 1950)), tinta: '#0a1746', tremor: Math.max(ms > 220 && ms < 1300 ? 0.8 : 0, 3 * batida(ms, 500, 380), 4.4 * batida(ms, 1000, 480)), clarao: 0.36 * batida(ms, 1000, 220), corDoClarao: '#e4f6ff' },
  },
})

export const MARE = { single: { hydro_pump: HYDRO_PUMP }, area: { water_spout: WATER_SPOUT, blizzard: BLIZZARD } }
