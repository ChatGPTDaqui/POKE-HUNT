// CRUNCH: duas mandibulas de sombra fecham e o espaco fica mordido. Quarenta
// especies aprendem: curto, e com poucas camadas.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, detritos, em, entrada, faiscas, janela, lente, limitar, magnifico, pe, polar, rampa, rampaDoTempo,
  saida, sortear, sombra, TAU, POR_AGULHA, POR_DETRITO, POR_FAISCA, type Familia,
} from './kit'
type Ctx = CanvasRenderingContext2D

const CR = 190, CR_ABRE = 400
const ROXO = rampa('#ffffff', '#f3b8ff', '#c03cf0', '#3a1070')
const BREU = ['#0b0614', '#22103a', '#45206e', '#7a3cc0'] as const
const OSSO = ['#8f7fb0', '#d9cdf0', '#ffffff'] as const
const PELE: Pele = { contorno: BREU[0], base: BREU[2], meio: BREU[3], nucleo: OSSO[2], estrela: '#ff6ae0', particula: 'sombra', acento: [BREU[1], OSSO[0], OSSO[1]] }

/** [posicao -1..1, comprimento, meia-largura]: caninos nas beiras, molares no meio. */
const DENTES = [[-0.86, 11, 5], [-0.6, 24, 7.5], [-0.3, 14, 6.5], [0, 16, 6.5], [0.3, 14, 6.5], [0.6, 24, 7.5], [0.86, 11, 5]] as const
const MEIA = 47
const curva = (x: number) => 17 * (1 - x * x)

/** Uma mandibula. `s` -1 = de cima. `solta` 0..1 desmancha a sombra da beira pra dentro. */
function mandibula(ctx: Ctx, p: Ponto, s: number, abre: number, k: number, gira: number): void {
  if (k <= 0.03) return
  ctx.save(); ctx.translate(p.x, p.y + s * abre); ctx.rotate(gira * s); ctx.scale(k, s * k)
  // `y` positivo = pra fora da boca. Os dentes apontam pra dentro (y negativo).
  const N = 16, xs = Array.from({ length: N + 1 }, (_, i) => -1 + 2 * i / N)
  const gengiva = (cor: string, dentro: number, fora: number, e: number) => {
    ctx.fillStyle = cor; ctx.beginPath()
    for (const x of xs) ctx.lineTo(x * (MEIA + e), curva(x) + dentro - e * 0.6)
    // Beira de fora em labaredas de sombra.
    for (let i = N; i >= 0; i--) { const x = xs[i]; ctx.lineTo(x * (MEIA + e + 3), curva(x) + dentro + (fora + e) * Math.sqrt(Math.max(0, 1 - x * x * 0.82)) * (i % 2 ? 1.28 : 0.86)) }
    ctx.closePath(); ctx.fill()
  }
  gengiva(BREU[3], 0, 21, 1.6); gengiva(BREU[0], 0, 20, 0); gengiva(BREU[1], 3, 12, -3)
  for (const [x, L, w] of DENTES) {
    const cx = x * MEIA, cy = curva(x) + 3, pende = -x * 5
    const dente = (cor: string, e: number, a: number, b: number) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(cx + a * w - (a < 0 ? e : -e), cy); ctx.quadraticCurveTo(cx + a * w * 0.7, cy - L * 0.55, cx + pende, cy - L - e * 1.6); ctx.quadraticCurveTo(cx + b * w * 0.7, cy - L * 0.55, cx + b * w + (b > 0 ? e : -e), cy); ctx.closePath(); ctx.fill() }
    dente(BREU[0], 1.8, -1, 1); dente(OSSO[0], 0, -1, 1); dente(OSSO[1], 0, -1, 0.45); dente(OSSO[2], 0, -0.75, -0.1)
  }
  ctx.restore()
}

/** Quanto a boca esta aberta: abre mais um tico, fecha de uma vez, aperta e larga. */
const vao = (ms: number) => ms < CR
  ? em(entrada(rampaDoTempo(ms, 100, CR)), 40 + 9 * saida(rampaDoTempo(ms, 0, 90)), 0)
  : ms < CR_ABRE ? 2.5 * Math.abs(Math.sin((ms - CR) * 0.03)) : 53 * saida(rampaDoTempo(ms, CR_ABRE, CR_ABRE + 260))
const tortura = (ms: number) => ms > CR && ms < CR_ABRE ? 0.05 * Math.sin((ms - CR) * 0.045) : 0

/** O pedaco que falta: a boca fechada em negativo, com um rasgo por dente. `cresce` engorda a beira. */
function mordida(ctx: Ctx, p: Ponto, k: number, cresce: number, cor: string): void {
  if (k <= 0.04) return
  ctx.fillStyle = cor; ctx.beginPath()
  for (const s of [-1, 1]) {
    const pts: Ponto[] = [{ x: -MEIA * 1.12, y: 0 }]
    DENTES.forEach(([x, L, w], i) => {
      const cx = x * MEIA, y = 20 * Math.sqrt(Math.max(0, 1 - x * x)) + 5
      pts.push({ x: cx - w * 0.95, y }, { x: cx - x * 4 - w * 0.2, y: y + L * 0.62 }, { x: cx + w * 0.3, y: y + L * 0.5 })
      if (i === 6) pts.push({ x: cx + w * 0.95, y })
    })
    pts.push({ x: MEIA * 1.12, y: 0 })
    for (const q of s < 0 ? pts : pts.reverse()) {
      const d = Math.hypot(q.x, q.y) || 1, e = (k * d + cresce) / d
      ctx.lineTo(p.x + q.x * e, p.y + s * q.y * e)
    }
  }
  ctx.closePath(); ctx.fill()
}

function crunch(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semAg = sortear(rng, 16 * POR_AGULHA), semD = sortear(rng, 13 * POR_DETRITO)
  const some = entrada(rampaDoTempo(ms, CR_ABRE + 60, CR_ABRE + 300)), k = 1 - some, g = vao(ms), t = tortura(ms)
  mandibula(ctx, alvo, 1, g, k, t); mandibula(ctx, alvo, -1, g, k, t)
  // Lascas do proprio ar, escuras e com a beira viva.
  detritos(ctx, ms, alvo, CR, semD, { vel: 0.42, tam: 5.5, vida: 640, abre: TAU, chao: pe(alvo).y + 24, tons: [BREU[3], BREU[0], BREU[2]] })
  agulhas(ctx, alvo, (ms - CR) / 190, semAg, 84, [BREU[3], OSSO[2]], 0, TAU, 0.6)
}

function crunchLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 26 * POR_FAISCA), f = janela(ms, CR, 260)
  if (f !== null) { clarao(ctx, alvo, 74, 46, ROXO, 0.3 + f * 0.5, 0.8 * (1 - f) ** 1.5); lente(ctx, alvo, 96 * (1 - f * 0.5), ROXO, (1 - f) ** 2) }
  faiscas(ctx, ms, alvo, CR, semF.slice(0, 13 * POR_FAISCA), 0, 1.1, 0.46, ROXO, 420); faiscas(ctx, ms, alvo, CR, semF.slice(13 * POR_FAISCA), Math.PI, 1.1, 0.46, ROXO, 420)
}

const CRUNCH = magnifico({
  desenhar: crunch, luz: crunchLuz, pele: PELE, duracao: 800, cauda: 400, impactos: [CR],
  margem: { cima: 82, baixo: 82, lados: 76 },
  palco: {
    // A boca ja se arma em volta do alvo enquanto quem ataca puxa a sombra.
    antecipa: ({ ctx, ms, duracao, alvo }) => {
      const t = ms / duracao, k = saida(rampaDoTempo(t, 0.35, 1))
      for (const s of [1, -1]) mandibula(ctx, alvo, s, 62 - 22 * k, 0.55 + 0.45 * k > 0.6 ? 0.55 + 0.45 * k : 0, 0.02 * Math.sin(ms * 0.03))
    },
    antecipaLuz: ({ ctx, ms, duracao, alvo, origem }) => { const t = ms / duracao; clarao(ctx, pe(origem), 40, 18, ROXO, 0.6, 0.5 * Math.sin(Math.PI * t)); clarao(ctx, alvo, 62, 56, ROXO, 0.75, 0.35 * t) },
    // O pedaco que falta fica ATRAS do alvo (camada do chao) e fecha devagar.
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 12 * 3)
      if (ms < CR) { sombra(ctx, pe(alvo), 34 * saida(rampaDoTempo(ms, 0, CR)), BREU[1]); return }
      const fecha = entrada(rampaDoTempo(ms, 720, 1500)), k = saida(rampaDoTempo(ms, CR, CR + 90)) * (1 - fecha), R = 40 * k, e = Math.min(1, k * 3)
      mordida(ctx, alvo, k, 3.4 * e, BREU[3]); mordida(ctx, alvo, k, 1.5 * e, OSSO[1]); mordida(ctx, alvo, k, 0, BREU[1]); mordida(ctx, { x: alvo.x, y: alvo.y + 3 * k }, k * 0.86, 0, BREU[0])
      // O que ha do outro lado: pontos frios que escorrem pro meio.
      for (let i = 0; i < 12; i++) { const u = (sem[i * 3] + ms * 0.0006) % 1, q = polar(alvo, sem[i * 3 + 1] * TAU + u, R * 0.8 * (1 - u), 0.88), r = 1.7 * limitar(R / 30); if (r > 0.4) { ctx.fillStyle = i % 3 ? BREU[3] : OSSO[1]; ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r) } }
    },
    duracaoDoChao: 1520, margemDoChao: { cima: 62, baixo: 60, lados: 64 },
    cena: (ms) => ms < 0 ? { escuro: 0.5 * rampaDoTempo(ms, -380, -60), tinta: '#0c0416' }
      : { escuro: 0.5 * (1 - rampaDoTempo(ms, 520, 950)), tinta: '#0c0416', tremor: 4.2 * batida(ms, CR, 300), clarao: 0.3 * batida(ms, CR, 120), corDoClarao: '#e2b0ff' },
  },
})

export const MANDIBULA: Familia = { single: { crunch: CRUNCH }, area: {} }
