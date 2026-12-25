// FIRE BLAST: uma semente de fogo voa devagar e abre numa rosa de cinco petalas
// de chama, que carimba a propria forma no chao.
// Ideias em docs/planos/2026-12-25-segunda-leva-de-golpes.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, boca, clarao, convergeLuz, em, entrada, faiscas, janela, lente, limitar, magnifico, mistura, onda, pe, polar,
  rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sombra, sortear, TAU, POR_AGULHA, POR_FAISCA, type Familia,
} from './kit'
type Ctx = CanvasRenderingContext2D

const FB = 620, FB_SAI = 90, FB_CAI = 1080
const LUZ = rampa('#ffffff', '#ffe98a', '#ff7a1c', '#8a1408')
/** De fora pra dentro: contorno, sangue, laranja, ouro, creme. */
const PETALA = ['#4a0c10', '#c4211a', '#ff6a1c', '#ffc232', '#fff6cf'] as const
const MIOLO = ['#4a0c10', '#ff6a1c', '#ffc232', '#fff6cf', '#ffffff'] as const
const CARVAO = ['#1b1214', '#33201f', '#5a2f26'] as const
const PELE: Pele = { contorno: PETALA[0], base: PETALA[1], meio: PETALA[2], nucleo: PETALA[4], estrela: PETALA[3], particula: 'chama', acento: ['#ffffff', ...CARVAO] }

/** Petala de chama: base fina, barriga larga e tres linguas na ponta. `torce` curva a ponta de lado. */
export function petala(ctx: Ctx, p: Ponto, ang: number, comp: number, larg: number, torce: number, fase: number, tons: readonly string[]): void {
  if (comp < 4) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang)
  tons.forEach((cor, c) => {
    const k = [1, 0.93, 0.76, 0.56, 0.34][c], extra = c === 0 ? 1.6 : 0, L = comp * [1, 0.98, 0.86, 0.7, 0.48][c], W = larg / 2 * k + extra
    const eixo = (u: number) => torce * comp * u * u + Math.sin(u * 5 - fase) * comp * 0.025 * u
    const meia = (u: number) => W * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.92) ** 0.85) ** 0.8 * (1 + 0.09 * Math.sin(u * 11 - fase * 1.4))
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-extra, 0)
    // Vai por um lado, com uma lingua que se descola, e volta pelo outro.
    for (const s of [-1, 1]) {
      const us = [0.12, 0.28, 0.44, 0.58], vai = s < 0 ? us : us.slice().reverse()
      const lingua = () => { const u = 0.82 + 0.05 * Math.sin(fase * 1.3 + s); ctx.lineTo(L * u, eixo(u) + s * W * 0.98); ctx.lineTo(L * 0.72, eixo(0.72) + s * W * 0.42) }
      if (s > 0) { ctx.lineTo(L * 0.72, eixo(0.72) + W * 0.42); ctx.lineTo(L * 0.82, eixo(0.82) + W * 0.98) }
      for (const u of vai) ctx.lineTo(L * u, eixo(u) + s * meia(u))
      if (s < 0) { lingua(); ctx.quadraticCurveTo(L * 0.92, eixo(0.9) - W * 0.3, L * 1.02 + extra, eixo(1)) }
    }
    ctx.closePath(); ctx.fill()
  })
  ctx.restore()
}

const lugar = (c: ContextoVfx): Ponto => {
  const b = boca(c, 16), u = rampaDoTempo(c.ms, FB_SAI, FB - 20)
  // Sai preguicosa e chega pesada, num arco baixo.
  const q = mistura(b, c.alvo, em(u * u, u, 0.55))
  return { x: q.x, y: q.y - 13 * Math.sin(Math.PI * u) }
}
/** O botao: cinco petalas fechadas em roda, girando, com o miolo aceso. */
function botao(ctx: Ctx, p: Ponto, r: number, giro: number, ms: number): void {
  for (let i = 0; i < 5; i++) petala(ctx, polar(p, giro + i / 5 * TAU, r * 0.18), giro + i / 5 * TAU + 0.5, r, r * 0.95, 0.5, ms * 0.02 + i, PETALA)
  for (const [k, cor] of [[0.5, PETALA[2]], [0.38, PETALA[3]], [0.22, PETALA[4]]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x, p.y, r * k, 0, TAU); ctx.fill() }
}

const abertura = (ms: number) => recuo(rampaDoTempo(ms, FB, FB + 230))

function fireBlast(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c, semAg = sortear(rng, 16 * POR_AGULHA), semT = sortear(rng, 14 * 3), semP = sortear(rng, 15 * 4)
  if (ms < FB) {
    const q = lugar(c), aperta = 1 - 0.34 * entrada(rampaDoTempo(ms, FB - 110, FB))
    // Cauda: petalinhas que a semente vai largando.
    for (let i = 0; i < 14; i++) {
      const t0 = FB_SAI + i / 14 * (FB - FB_SAI - 60), t = janela(ms, t0, 260 + 120 * semT[i * 3])
      if (t === null) continue
      const o = lugar({ ...c, ms: t0 }), a = angulo + Math.PI + (semT[i * 3 + 1] - 0.5) * 1.4
      petala(ctx, polar(o, a, 6 + 16 * t), a, 17 * (1 - t), 11 * (1 - t), 0.3 * (semT[i * 3 + 2] - 0.5), ms * 0.02 + i, PETALA.slice(0, 4))
    }
    botao(ctx, q, 21 * aperta, ms * 0.009, ms)
    return
  }
  const k = abertura(ms), cai = rampaDoTempo(ms, FB_CAI, FB_CAI + 380), giro = -Math.PI / 2 + 0.22 * saida(rampaDoTempo(ms, FB, FB + 700))
  if (cai < 1) {
    // Duas rodas de cinco: a de fora larga, a de dentro no vao. O meio fica aberto: e onde o alvo esta.
    for (const [n, comp, larg, de, off, atraso, tons] of [[5, 25, 15, 17, 0.5, 60, MIOLO], [5, 58, 35, 17, 0, 0, PETALA]] as const) {
      const g = abertura(ms - atraso)
      for (let i = 0; i < n; i++) {
        const a = giro + (i + off) / n * TAU, solta = entrada(limitar(cai * 1.5 - i * 0.1))
        const p = polar(alvo, a, de + 15 * solta, 0.92)
        petala(ctx, { x: p.x, y: p.y - 16 * solta }, a, comp * g * (1 - solta), larg * g * (1 - 0.8 * solta), 0.16 + 0.35 * solta, ms * 0.016 + i * 1.7, tons)
      }
    }
  }
  // As petalas soltas sobem, viram brasa e apagam.
  for (let i = 0; i < 15; i++) {
    const s = semP.slice(i * 4, i * 4 + 4), t = janela(ms, FB_CAI - 120 + s[0] * 380, 560 + 320 * s[1])
    if (t === null) continue
    const a = i / 15 * TAU, o = polar(alvo, a, em(s[2], 34, 66), 0.85)
    const p = { x: o.x + Math.sin(t * 7 + i) * 7, y: o.y - 46 * t }
    petala(ctx, p, -Math.PI / 2 + Math.sin(t * 6 + i) * 0.7, em(s[3], 11, 19) * (1 - t) * Math.min(1, t * 7), em(s[3], 8, 12) * (1 - t), 0.3, ms * 0.02 + i, PETALA.slice(0, t > 0.5 ? 3 : 4))
  }
  agulhas(ctx, alvo, (ms - FB) / 200, semAg, 92 * Math.max(0.4, k), [PETALA[2], PETALA[4]])
}

function fireBlastLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, semF = sortear(rng, 42 * POR_FAISCA), semC = sortear(rng, 14 * POR_FAISCA)
  if (ms < FB) {
    const q = lugar(c), v = 0.8 + 0.2 * Math.sin(ms * 0.04)
    if (ms > FB_SAI) rastro(ctx, q, lugar({ ...c, ms: Math.max(FB_SAI, ms - 130) }), 26, LUZ, 0.5)
    clarao(ctx, q, 46, 46, LUZ, 0.4, 0.75 * v)
    faiscas(ctx, ms, q, 240, semC, c.angulo + Math.PI, 1.6, 0.16, LUZ, 330)
    return
  }
  const f = janela(ms, FB, 620)
  if (f !== null) { clarao(ctx, alvo, 96, 90, LUZ, 0.25 + 0.6 * f, 0.8 * (1 - f) ** 1.8); lente(ctx, alvo, 100 * (1 - f), LUZ, (1 - f) ** 3) }
  const o = janela(ms, FB, 480)
  if (o !== null) onda(ctx, pe(alvo), 104, o, 14, LUZ, 0.9)
  const r = janela(ms, FB + 60, 900)
  if (r !== null) for (let i = 0; i < 5; i++) clarao(ctx, polar(alvo, -Math.PI / 2 + 0.2 + i / 5 * TAU, 44, 0.92), 27, 27, LUZ, 0.55, 0.42 * sobeDesce(r, 0.2, 0.5) * (0.85 + 0.15 * Math.sin(ms * 0.03 + i * 2)))
  faiscas(ctx, ms, alvo, FB, semF.slice(0, 26 * POR_FAISCA), 0, TAU, 0.46, LUZ, 760)
  faiscas(ctx, ms, alvo, FB_CAI, semF.slice(26 * POR_FAISCA), -Math.PI / 2, 2.6, 0.2, LUZ, 900, { gravidade: -0.00004 })
}

/** A rosa deitada no chao, na mesma pose da que abriu no ar. */
function marca(ctx: Ctx, p: Ponto, R: number, cor: string): void {
  if (R < 4) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.45); ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i <= 90; i++) {
    const a = i / 90 * TAU, v = Math.abs(Math.cos((a + Math.PI / 2 - 0.22) * 2.5)), r = R * (0.3 + 0.7 * v ** 0.75) * (1 + 0.05 * Math.sin(a * 17) + 0.03 * Math.sin(a * 31))
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath(); ctx.fill(); ctx.restore()
}

const FIRE_BLAST = magnifico({
  desenhar: fireBlast, luz: fireBlastLuz, pele: PELE, duracao: 1500, cauda: 800, impactos: [FB],
  margem: { cima: 96, baixo: 84, lados: 96 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, angulo, rng }) => {
      const sem = sortear(rng, 5), t = ms / duracao, b = polar(origem, angulo, 16), g = saida(rampaDoTempo(t, 0.35, 1))
      // Cinco chamas vem de longe, em caracol, e se fecham num botao.
      for (let i = 0; i < 5; i++) {
        const u = limitar(t * 1.35 - i * 0.05), a = i / 5 * TAU + sem[i] * 0.3 + u * 3.6, d = 46 * (1 - u) ** 0.9
        if (u > 0 && u < 1) petala(ctx, polar(b, a, d, 0.85), a + 2.2, 20 * Math.min(1, u * 5), 14, 0.35, ms * 0.02 + i, PETALA)
      }
      if (g > 0) botao(ctx, b, 21 * g, ms * 0.009, ms)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem, angulo, rng }) => { const sem = sortear(rng, 20 * 3), t = ms / duracao, b = polar(origem, angulo, 16); convergeLuz(ctx, b, 62, t, sem, LUZ, 1.4); clarao(ctx, b, 16 + 28 * t, 16 + 28 * t, LUZ, 0.4, 0.7 * t) },
    chao: (c) => {
      const { ctx, ms } = c, p = pe(c.alvo)
      if (ms < FB) { sombra(ctx, pe(lugar(c)), 13, CARVAO[1]); return }
      const k = saida(rampaDoTempo(ms, FB, FB + 200)) * (1 - entrada(rampaDoTempo(ms, 2150, 2650))), frio = rampaDoTempo(ms, 1000, 2100)
      marca(ctx, p, 78 * k, CARVAO[2]); marca(ctx, p, 73 * k, CARVAO[0])
      if (frio < 1) { marca(ctx, p, 58 * k * (1 - 0.35 * frio), frio < 0.45 ? PETALA[2] : PETALA[1]); marca(ctx, p, (frio < 0.45 ? 48 : 50) * k * (1 - 0.4 * frio), frio < 0.25 ? PETALA[3] : CARVAO[1]) }
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const f = rampaDoTempo(ms, FB, 2200); if (ms > FB && f < 1) clarao(ctx, pe(alvo), 84, 38, LUZ, 0.5 + 0.3 * f, 0.6 * (1 - f)) },
    duracaoDoChao: 2650, margemDoChao: { cima: 34, baixo: 52, lados: 84 },
    cena: (ms) => ms < 0 ? { escuro: 0.45 * rampaDoTempo(ms, -420, -60), tinta: '#200608' }
      : { escuro: em(rampaDoTempo(ms, FB - 160, FB), 0.45, 0.6) * (1 - rampaDoTempo(ms, 1080, 1600)), tinta: '#200608', tremor: 5 * batida(ms, FB, 520), clarao: 0.5 * batida(ms, FB, 170), corDoClarao: '#ffd890' },
  },
})

export const ROSA: Familia = { single: { fire_blast: FIRE_BLAST }, area: {} }
