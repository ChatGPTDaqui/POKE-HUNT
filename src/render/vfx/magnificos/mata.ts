// LEAF STORM, SOLAR BEAM e GUNK SHOT: folha que corta, luz do dia e lixo que pesa.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, arco, batida, boca, CIMA, clarao, convergeLuz, em, entrada, estouro, faiscas, feixe, fita, janela, lente, limitar, magnifico,
  mistura, onda, pe, polar, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sombra, sortear, TAU, vala,
  POR_AGULHA, POR_BAFORADA, POR_FAISCA, type Tons,
} from './kit'
type Ctx = CanvasRenderingContext2D

const volta = (v: number, n: number) => ((v % n) + n) % n
const disco = (ctx: Ctx, x: number, y: number, r: number, cor: string) => { if (r > 0.4) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill() } }

const VERDE: Tons = ['#0c3318', '#1f7a34', '#55c23c', '#d6f76a']
const VERDE_FUNDO: Tons = ['#0a2614', '#13502a', '#22793a', '#3fa84a']
/** Verso da folha: mais claro e fosco. */
const VERSO: Tons = ['#0c3318', '#4a9a48', '#8fd46a', '#e6f7a8']

/** Folha-lamina com nervura. `vira` -1..1 e o giro em volta do proprio eixo: afina, passa de perfil e mostra o verso. */
export function folha(ctx: Ctx, p: Ponto, ang: number, comp: number, vira: number, tons: Tons = VERDE, verso: Tons = VERSO, gorda = 0.42): void {
  if (comp < 2.5) return
  const w = comp * gorda * Math.max(0.26, Math.abs(vira)), t = vira < 0 ? verso : tons, L = comp / 2
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang)
  const meia = (cor: string, cima: number, baixo: number, e = 0) => {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-L - e, 0)
    ctx.quadraticCurveTo(-L * 0.2, -cima - e * 1.6, L + e * 1.6, 0); ctx.quadraticCurveTo(-L * 0.2, baixo + e * 1.6, -L - e, 0)
    ctx.closePath(); ctx.fill()
  }
  meia(t[0], w, w, 1.2); meia(t[1], w, w); meia(t[2], w, 0)
  if (comp > 9) { ctx.strokeStyle = t[3]; ctx.lineWidth = Math.max(0.9, comp * 0.055); ctx.beginPath(); ctx.moveTo(-L * 1.25, 0); ctx.lineTo(L * 0.72, 0); ctx.stroke() }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// LEAF STORM (single): um funil de folhas-lamina fecha no alvo e corta quatro
// vezes; no ultimo corte o funil arrebenta e a mata cai devagar.
// ---------------------------------------------------------------------------

const LS = [620, 700, 900, 1100] as const
const CORTES = [-0.62, 0.7, 2.75, -1.25] as const
const LS_ALTO = 92, FOLHAS = 34
const LIMA = rampa('#ffffff', '#eaffa0', '#8fe04a', '#1c7a3a')
const PELE_FOLHA: Pele = { contorno: VERDE[0], base: VERDE[1], meio: VERDE[2], nucleo: '#fbffe0', estrela: VERDE[3], particula: 'folha', acento: [...VERDE_FUNDO, ...VERSO, '#4d3524', '#2a1c14', '#7a583a'] }

/** Aperto do funil: fecha antes de cada corte e solta depois. */
const aperto = (ms: number) => 1.3 - 0.42 * rampaDoTempo(ms, 380, 600) + 0.2 * LS.reduce((s, t) => s + batida(ms, t, 170), 0)
const raioDoFunil = (v: number, ms: number) => (15 + 36 * v ** 1.25) * aperto(ms)
/** Um ponto do funil: `v` 0 no pe, 1 no alto. O eixo balanca. */
const noFunil = (alvo: Ponto, v: number, a: number, ms: number): Ponto => {
  const r = raioDoFunil(v, ms)
  return { x: alvo.x + Math.sin(v * 3 - ms * 0.008) * 5 * v + Math.cos(a) * r, y: alvo.y + 16 - v * LS_ALTO + Math.sin(a) * r * 0.36 }
}

function leafStorm(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const sem = sortear(rng, FOLHAS * 5), semAg = sortear(rng, 14 * POR_AGULHA), semFita = sortear(rng, 12)
  const b = boca(c, 6), fim = LS[3], solta = ms - fim
  type Peca = { p: Ponto; ang: number; comp: number; vira: number; perto: number }
  const pecas: Peca[] = []
  for (let i = 0; i < FOLHAS; i++) {
    const [s0, s1, s2, s3, s4] = sem.slice(i * 5, i * 5 + 5), v = (i + s0) / FOLHAS
    const giro = s1 * TAU + ms * 0.0125 * (1.25 - 0.4 * v), comp = em(s2, 16, 27)
    const chega = saida(limitar((ms - 20 - s3 * 210) / 330))
    if (chega <= 0) continue
    if (solta <= 0) {
      const z = noFunil(alvo, v, giro, ms), q = noFunil(alvo, v, giro + 0.16, ms)
      // Sai da boca em jorro, ja curvando pro lado em que o funil gira.
      const curva = Math.sin(Math.PI * chega) * (26 + 20 * s4) * (i % 2 ? 1 : -1), m = mistura(b, z, chega)
      const p = { x: m.x - Math.sin(c.angulo) * curva, y: m.y + Math.cos(c.angulo) * curva }
      const voo = c.angulo + (i % 2 ? 1 : -1) * Math.cos(Math.PI * chega) * 0.9
      pecas.push({ p, ang: chega < 0.85 ? voo : Math.atan2(q.y - z.y, q.x - z.x), comp: comp * Math.min(1, chega * 4), vira: Math.sin(ms * 0.013 + s4 * 9) * 0.45 + 0.75, perto: chega < 0.85 ? 1 : Math.sin(giro) })
    } else {
      // Arrebenta pra fora, freia, e cada uma cai planando.
      const vida = 780 + 460 * s4, f = solta / vida
      if (f >= 1) continue
      const a0 = s1 * TAU + fim * 0.0125 * (1.25 - 0.4 * v), z = noFunil(alvo, v, a0, fim), d = em(s3, 34, 78) * (1 - Math.exp(-solta * 0.006))
      const plana = rampaDoTempo(solta, 150, 500)
      const p = { x: z.x + Math.cos(a0 + 0.5) * d + Math.sin(solta * 0.007 + s0 * 9) * 9 * plana, y: z.y + Math.sin(a0 + 0.5) * d * 0.6 + 0.00006 * solta * solta * plana + Math.cos(solta * 0.014 + s0 * 18) * 2 * plana }
      pecas.push({ p, ang: em(plana, a0 + 0.5, Math.sin(solta * 0.007 + s0 * 9) * 0.8), comp: comp * (1 - limitar((f - 0.75) / 0.25)), vira: Math.cos(solta * 0.009 + s4 * 7), perto: Math.sin(a0) })
    }
  }
  const funil = sobeDesce(limitar((ms - 280) / 960), 0.25, 0.14)
  const vento = (frente: boolean) => {
    if (funil <= 0) return
    for (let i = 0; i < 6; i++) {
      const v = (i + 0.5) / 6 + (semFita[i] - 0.5) * 0.08, g = volta(ms * 0.012 * (1.2 - 0.4 * v) + semFita[i + 6] * TAU, TAU)
      const r = raioDoFunil(v, ms) * (1 + 0.8 * rampaDoTempo(ms, fim, fim + 180)), z = { x: alvo.x + Math.sin(v * 3 - ms * 0.008) * 5 * v, y: alvo.y + 16 - v * LS_ALTO }
      const a0 = frente ? 0.1 : Math.PI + 0.1, k = Math.max(0, Math.sin(frente ? g : g - Math.PI)) * 0.55 + 0.45
      fita(ctx, arco(z, r, r * 0.36, a0, a0 + Math.PI - 0.2, 14), 7 * funil * k, frente ? [[VERDE[0], 1.2], [VERDE[2], 0.95], [VERDE[3], 0.5]] : [[VERDE_FUNDO[0], 1.2], [VERDE_FUNDO[2], 0.9]])
    }
  }
  const pinta = (frente: boolean) => { for (const q of pecas) if (q.perto >= 0 === frente) folha(ctx, q.p, q.ang, q.comp * (0.82 + 0.26 * q.perto), q.vira, frente ? VERDE : VERDE_FUNDO, frente ? VERSO : VERDE_FUNDO) }
  vento(false); pinta(false); vento(true); pinta(true)
  // Cada corte e uma folha gigante que atravessa o alvo de ponta a ponta.
  LS.forEach((t0, i) => {
    const t = janela(ms, t0 - 50, i === 3 ? 330 : 230)
    if (t === null) return
    const L = i === 3 ? 74 : 56, a = CORTES[i], u0 = limitar(t * 1.7 - 0.62), u1 = saida(limitar(t * 3.4))
    if (u1 - u0 < 0.04) return
    const pts = Array.from({ length: 15 }, (_, j): Ponto => { const u = em(j / 14, u0, u1) * 2 - 1, q = polar(alvo, a, u * L); return { x: q.x - Math.sin(a) * 15 * (1 - u * u) - 5, y: q.y + Math.cos(a) * 15 * (1 - u * u) - 4 } })
    fita(ctx, pts, (i === 3 ? 21 : 15) * (1 - t * 0.7), [[VERDE[0], 1.25], [VERDE[2], 1], [VERDE[3], 0.66], ['#fbffe0', 0.36]], (u) => Math.sin(Math.PI * u ** 1.5) ** 0.8)
  })
  agulhas(ctx, alvo, solta / 230, semAg, 78, [VERDE[1], '#fbffe0'])
}

function leafStormLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const semF = sortear(rng, 4 * 12 * POR_FAISCA)
  LS.forEach((t0, i) => {
    const t = janela(ms, t0, 210), a = CORTES[i], L = i === 3 ? 82 : 58
    if (t !== null) {
      const k = 1 - t
      clarao(ctx, alvo, 46 + 12 * i, 40 + 8 * i, LIMA, 0.35 + t * 0.4, 0.55 * k)
      rastro(ctx, alvo, polar(alvo, a, L), 9 * k, LIMA, k); rastro(ctx, alvo, polar(alvo, a + Math.PI, L), 9 * k, LIMA, k)
    }
    faiscas(ctx, ms, alvo, t0, semF.slice(i * 48, i * 48 + 48), a, 1.4, 0.42, LIMA, 480)
  })
  const f = janela(ms, 300, 900)
  if (f !== null) clarao(ctx, { x: alvo.x, y: alvo.y - 26 }, 60, 62, LIMA, 0.62, 0.3 * sobeDesce(f, 0.3, 0.3))
  const o = janela(ms, LS[3], 520)
  if (o !== null) onda(ctx, pe(alvo), 98, o, 13, LIMA, 0.85)
}

const LEAF_STORM = magnifico({
  desenhar: leafStorm, luz: leafStormLuz, pele: PELE_FOLHA, duracao: 1400, cauda: 1000, impactos: LS,
  margem: { cima: 112, baixo: 66, lados: 112 },
  palco: {
    antecipa: ({ ctx, ms, duracao, rng, origem }) => {
      const sem = sortear(rng, 14 * 3), t = ms / duracao
      // Folhas saem do chao em volta de quem usa e sobem em espiral.
      const ps = Array.from({ length: 14 }, (_, i) => { const u = limitar(t * 1.6 - sem[i * 3] * 0.6), a = sem[i * 3 + 1] * TAU + ms * 0.007 + u * 2, r = em(u, 46, 24); return { u, a, i, p: { x: origem.x + Math.cos(a) * r, y: origem.y + 14 + Math.sin(a) * r * 0.4 - 44 * u * sem[i * 3 + 2] } } })
      for (const q of ps.sort((x, y) => Math.sin(x.a) - Math.sin(y.a))) if (q.u > 0) folha(ctx, q.p, q.a + 1.7, 15 * saida(q.u), Math.sin(ms * 0.012 + q.i), Math.sin(q.a) < 0 ? VERDE_FUNDO : VERDE)
      for (let i = 0; i < 3; i++) fita(ctx, arco({ x: origem.x, y: origem.y + 14 - i * 15 * t }, 38 - i * 5, 15 - i * 2, ms * 0.011 + i * 2.1, ms * 0.011 + i * 2.1 + 2, 12), 6 * t, [[VERDE[0], 1.2], [VERDE[2], 0.9], [VERDE[3], 0.45]])
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, pe(origem), 54, 25, LIMA, 0.6, 0.6 * t) },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 20 * 4), p = pe(alvo), k = saida(rampaDoTempo(ms, 380, 640)), some = 1 - rampaDoTempo(ms, 2050, 2600)
      if (k <= 0 || some <= 0) return
      // Capim penteado em redemoinho.
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + sem[i] + 0.4 * k, r = em(sem[i + 9], 30, 58); fita(ctx, arco(p, r, r * 0.45, a, a + em(sem[i + 18], 0.7, 1.3) * k, 9), 6 * some, [[VERDE_FUNDO[0], 1], [VERDE_FUNDO[1], 0.6]]) }
      LS.forEach((t0, i) => { const g = saida(rampaDoTempo(ms, t0, t0 + 110)), a = CORTES[i], L = i === 3 ? 64 : 46; if (g > 0) vala(ctx, polar(p, a, -L, 0.45), polar(p, a, L, 0.45), g, (i === 3 ? 9 : 6.5) * some, sem.slice(i * 9), ['#2a1c14', '#4d3524', '#7a583a']) })
      // O que ja caiu fica no chao.
      for (let i = 0; i < 20; i++) { const t0 = 1300 + sem[i * 4] * 650, g = rampaDoTempo(ms, t0, t0 + 120) * some; if (g > 0) folha(ctx, polar(p, sem[i * 4 + 1] * TAU, em(sem[i * 4 + 2], 18, 74), 0.5), sem[i * 4 + 3] * TAU, 13 * g, 0.7, i % 3 ? VERDE : VERDE_FUNDO) }
    },
    duracaoDoChao: 2600, margemDoChao: { cima: 40, baixo: 58, lados: 84 },
    cena: (ms) => ms < 0
      ? { escuro: 0.48 * rampaDoTempo(ms, -420, -60), tinta: '#04200f' }
      : { escuro: 0.48 * (1 - rampaDoTempo(ms, 1150, 1700)), tinta: '#04200f', tremor: Math.max(...LS.map((t, i) => [2, 2, 2.8, 4.6][i] * batida(ms, t, i === 3 ? 480 : 200))), clarao: 0.28 * batida(ms, LS[3], 180), corDoClarao: '#efffc0' },
  },
})

// ---------------------------------------------------------------------------
// SOLAR BEAM (feixe): um sol pequeno se abre como flor na boca de quem usa e
// solta o dia. O feixe e uma tranca de luz; onde ele passa, a terra brota.
// ---------------------------------------------------------------------------

const SB_SAI = 250, SB_BATE = 360, SB_FIM = 880, SB_ALEM = 74
const SOL = rampa('#ffffff', '#fbffb0', '#a6ee3c', '#1f8a2e')
const OURO: Tons = ['#4a5a08', '#c9a81e', '#ffe45a', '#fffbd0']
const BROTO: Tons = ['#0c3318', '#3aa535', '#9be84a', '#f4ff9a']
const PELE_SOLAR: Pele = { contorno: '#14541f', base: '#5fc92e', meio: '#c8f552', nucleo: '#fffef0', estrela: '#ffe45a', particula: 'folha', acento: [...OURO, ...BROTO, ...VERSO, '#2a1c14', '#4d3524', '#7a583a'] }

function geometriaSolar(c: ContextoVfx) {
  const b = boca(c, 14), longe = polar(c.alvo, c.angulo, SB_ALEM)
  const cabeca = saida(rampaDoTempo(c.ms, SB_SAI, SB_BATE + 30)), solta = rampaDoTempo(c.ms, SB_FIM - 60, SB_FIM + 140)
  return { b, ponta: mistura(b, longe, cabeca), raiz: mistura(b, longe, solta ** 2), cabeca, solta }
}

/** Flor vista meio de lado, virada pro golpe. `abre` 0..1 (botao -> aberta). `metade`: -1 petalas de tras, 1 da frente. */
function flor(ctx: Ctx, p: Ponto, ang: number, r: number, abre: number, giro: number, metade: -1 | 1): void {
  if (r < 3) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); ctx.scale(em(abre, 0.9, 0.62), 1)
  for (const [n, comp, tons, off] of [[9, 1, BROTO, 0], [8, 0.74, OURO, 0.35]] as const) {
    for (let i = 0; i < n; i++) {
      const a = giro + off + i / n * TAU
      if ((Math.cos(a) > 0 ? 1 : -1) !== metade) continue
      // Fechada, toda petala aponta pra frente; aberta, abre em roda.
      const x = Math.cos(a) * abre + (1 - abre) * 0.9, y = Math.sin(a) * em(abre, 0.35, 1), d = Math.hypot(x, y) || 1, L = r * comp
      folha(ctx, { x: x / d * L * 0.62, y: y / d * L * 0.62 }, Math.atan2(y, x), L * 0.95, 1, tons, tons, 0.36)
    }
  }
  ctx.restore()
}

function solarBeam(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const semP = sortear(rng, 26 * 5), semAg = sortear(rng, 14 * POR_AGULHA)
  const { b, ponta, raiz, cabeca, solta } = geometriaSolar(c)
  const some = rampaDoTempo(ms, SB_FIM + 40, SB_FIM + 260), carga = limitar(ms / SB_SAI)
  const rFlor = (30 - 5 * Math.sin(Math.PI * carga) + (cabeca > 0 ? 4 * Math.sin(Math.min(1, cabeca) * Math.PI) : 0)) * (1 - some)
  const bate = janela(ms, SB_BATE, 640)
  // Girassol de luz que desabrocha atras do alvo no impacto.
  if (bate !== null) {
    const r = 62 * recuo(Math.min(1, bate * 3.2)) * (1 - entrada(rampaDoTempo(bate, 0.6, 1))), d0 = 22
    for (const [n, k, tons, off] of [[13, 1, BROTO, 0], [13, 0.76, OURO, 0.5]] as const) for (let i = 0; i < n; i++) {
      const a = (i + off) / n * TAU + ms * 0.0009, L = r * k - d0
      if (L > 4) folha(ctx, polar(alvo, a, d0 + L / 2, 0.9), Math.atan2(Math.sin(a) * 0.9, Math.cos(a)), L, 1, tons, tons, 0.27)
    }
  }
  flor(ctx, b, angulo, rFlor, 1, ms * 0.0025, -1)
  if (cabeca > 0 && solta < 1) {
    const d = Math.hypot(ponta.x - raiz.x, ponta.y - raiz.y), W = 14 * (1 - solta ** 2) * (1 + 0.07 * Math.sin(ms * 0.05))
    if (d > 6) {
      ctx.save(); ctx.translate(raiz.x, raiz.y); ctx.rotate(angulo)
      // Tranca: duas ramas de luz dando a volta no miolo, com meia-volta atras e meia na frente.
      const rama = (frente: boolean) => {
        const P = 58
        for (let n = -1; n * P / 2 < d + P; n++) {
          const x0 = n * P / 2 + volta(ms * 0.3, P), pts: Ponto[] = []
          const s = volta(n, 2) ? -1 : 1
          for (let j = 0; j <= 10; j++) { const x = x0 + P / 2 * j / 10; if (x >= 0 && x <= d + 3) pts.push({ x, y: (frente ? s : -s) * -Math.cos(Math.PI * j / 10) * W * 1.4 }) }
          if (pts.length > 4) fita(ctx, pts, W * 0.62, frente ? [['#14541f', 1.3], ['#5fc92e', 1], ['#f4ff9a', 0.5]] : [['#14541f', 1.2], ['#3aa535', 0.85]], (u) => 0.45 + 0.55 * Math.sin(Math.PI * u))
        }
      }
      rama(false)
      ctx.lineCap = 'round'
      for (const [cor, k] of [['#14541f', 1.16], ['#5fc92e', 1], ['#c8f552', 0.74], ['#fffef0', 0.4]] as const) { ctx.strokeStyle = cor; ctx.lineWidth = W * 2 * k; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d, 0); ctx.stroke() }
      rama(true)
      ctx.restore()
    }
  }
  flor(ctx, b, angulo, rFlor, 1, ms * 0.0025, 1)
  const rs = 9 * (1 - some) * (1 + 0.25 * carga * Math.sin(ms * 0.05))
  disco(ctx, b.x, b.y, rs + 1.2, OURO[0]); disco(ctx, b.x, b.y, rs, OURO[2]); disco(ctx, b.x - rs * 0.12, b.y - rs * 0.12, rs * 0.68, '#fffef0')
  // As petalas se soltam e vao embora planando.
  for (let i = 0; i < 26; i++) {
    const s = semP.slice(i * 5, i * 5 + 5), t0 = i < 18 ? SB_BATE + 330 + s[0] * 160 : SB_FIM + s[0] * 120, idade = ms - t0, vida = 620 + 480 * s[1], f = idade / vida
    if (idade < 0 || f >= 1) continue
    const a = i < 18 ? i / 18 * TAU : s[2] * TAU, de = i < 18 ? polar(alvo, a, 40, 0.9) : polar(b, a, 14), d = em(s[3], 22, 52) * saida(f)
    folha(ctx, { x: de.x + Math.cos(a) * d + Math.sin(idade * 0.008 + i) * 6 * f, y: de.y + Math.sin(a) * d * 0.7 - 16 * f + 40 * f * f }, a + Math.sin(idade * 0.006 + i) * 1.1, 13 * (1 - f ** 4), Math.cos(idade * 0.009 + s[4] * 6), i % 2 ? OURO : BROTO, i % 2 ? OURO : VERSO, 0.5)
  }
  agulhas(ctx, alvo, (ms - SB_BATE) / 220, semAg, 84, ['#5fc92e', '#fffef0'], angulo, 4)
}

function solarBeamLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const semF = sortear(rng, 34 * POR_FAISCA), semS = sortear(rng, 26 * 3)
  const { b, ponta, raiz, cabeca, solta } = geometriaSolar(c)
  const carga = janela(ms, 0, SB_SAI)
  if (carga !== null) { convergeLuz(ctx, b, 60, 0.45 + carga * 0.55, semS, SOL, 0.7); clarao(ctx, b, 40 - 14 * carga, 40 - 14 * carga, SOL, 0.35, 0.6 + 0.3 * carga) }
  if (cabeca > 0 && solta < 1) {
    feixe(ctx, raiz, ponta, 30 * (1 - solta), ms, SOL, 0.24 * (1 - solta))
    clarao(ctx, b, 38, 38, SOL, 0.4, 0.7 * (1 - solta))
  }
  const bate = janela(ms, SB_BATE, 560)
  if (bate !== null) { clarao(ctx, alvo, 82 * saida(Math.min(1, bate * 4)), 74 * saida(Math.min(1, bate * 4)), SOL, 0.3 + bate * 0.5, 0.65 * (1 - bate) ** 2); lente(ctx, alvo, 96 * (1 - bate), SOL, (1 - bate) ** 2, angulo) }
  faiscas(ctx, ms, alvo, SB_BATE, semF.slice(0, 80), angulo, 3, 0.46, SOL, 640)
  faiscas(ctx, ms, alvo, SB_BATE + 240, semF.slice(80), angulo, 4, 0.36, SOL, 640)
  // Polen: pontos que sobem devagar onde o dia passou.
  const [r0, r1] = rastroSolar(c)
  for (let i = 0; i < 26; i++) {
    const t = janela(ms, SB_BATE + 200 + semS[i * 3] * 900, 780)
    if (t === null) continue
    const p = mistura(r0, r1, semS[i * 3 + 1]), y = p.y - 6 - 34 * t
    clarao(ctx, { x: p.x + (semS[i * 3 + 2] - 0.5) * 34 + Math.sin(t * 7 + i) * 4, y }, 4.5, 4.5, SOL, 0.15 + t * 0.4, Math.sin(Math.PI * t))
  }
}

const rastroSolar = (c: ContextoVfx) => [mistura(pe(c.origem), pe(c.alvo), 0.42), polar(pe(c.alvo), c.angulo, SB_ALEM - 8)] as const

const SOLAR_BEAM = magnifico({
  desenhar: solarBeam, luz: solarBeamLuz, pele: PELE_SOLAR, duracao: 1000, cauda: 1100, impactos: [SB_BATE],
  margem: { cima: 106, baixo: 106, lados: 106 },
  palco: {
    antecipa: (c) => {
      const t = c.ms / c.duracao, b = boca(c, 14), abre = saida(rampaDoTempo(t, 0.3, 0.85)), r = 30 * saida(Math.min(1, t * 1.5))
      flor(c.ctx, b, c.angulo, r, abre, c.ms * 0.0025, -1)
      flor(c.ctx, b, c.angulo, r, abre, c.ms * 0.0025, 1)
      const rs = 9 * recuo(rampaDoTempo(t, 0.45, 0.95))
      disco(c.ctx, b.x, b.y, rs + 1.2, OURO[0]); disco(c.ctx, b.x, b.y, rs, OURO[2]); disco(c.ctx, b.x - rs * 0.12, b.y - rs * 0.12, rs * 0.68, '#fffef0')
    },
    antecipaLuz: (c) => {
      const { ctx, rng } = c, sem = sortear(rng, 24 * 3), t = c.ms / c.duracao, b = boca(c, 14)
      // Raios de sol descem na diagonal ate a flor.
      for (let i = 0; i < 5; i++) { const u = limitar(t * 1.4 - i * 0.08), a = CIMA - 0.75 + i * 0.3; rastro(ctx, b, polar(b, a, 78 * u), 9, SOL, 0.32 * u) }
      convergeLuz(ctx, b, 70, t, sem, SOL, 0.7)
      clarao(ctx, b, 14 + 26 * t, 14 + 26 * t, SOL, 0.5, 0.3 + 0.5 * t)
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 40), k = rampaDoTempo(ms, SB_BATE - 30, SB_BATE + 200), some = 1 - rampaDoTempo(ms, 2150, 2600)
      if (k <= 0 || some <= 0) return
      const [a, z] = rastroSolar(c), nx = -Math.sin(c.angulo), ny = Math.cos(c.angulo) * 0.6
      vala(ctx, a, z, k, 15 * some, sem, ['#2a1c14', '#4d3524', '#3aa535'])
      const brotos = Array.from({ length: 13 }, (_, i) => { const u = (i + 0.5) / 13, q = mistura(a, z, u), o = (i % 2 ? 1 : -1) * em(sem[i], 3, 17); return { x: q.x + nx * o, y: q.y + ny * o, u, i } }).sort((p, q) => p.y - q.y)
      for (const q of brotos) {
        const g = recuo(rampaDoTempo(ms, 560 + q.u * 420 + sem[q.i + 13] * 200, 860 + q.u * 420 + sem[q.i + 13] * 200)), h = em(sem[q.i + 20], 9, 17) * Math.max(0, g) * some
        if (h < 2) continue
        const topo = { x: q.x + Math.sin(ms * 0.004 + q.i) * 1.6, y: q.y - h }
        for (const [cor, w] of [[BROTO[0], 4], [BROTO[1], 1.8]] as const) { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(topo.x, topo.y); ctx.stroke() }
        for (const s of [1, -1]) folha(ctx, { x: q.x + s * h * 0.36, y: q.y - h * 0.55 }, s > 0 ? -0.5 : Math.PI + 0.5, h * 0.78, 1, BROTO, BROTO, 0.5)
        if (q.i % 3 === 0) { for (let j = 0; j < 5; j++) disco(ctx, topo.x + Math.cos(j * TAU / 5 - 1.5) * h * 0.24, topo.y + Math.sin(j * TAU / 5 - 1.5) * h * 0.24, h * 0.2 + 0.8, OURO[0]); for (let j = 0; j < 5; j++) disco(ctx, topo.x + Math.cos(j * TAU / 5 - 1.5) * h * 0.24, topo.y + Math.sin(j * TAU / 5 - 1.5) * h * 0.24, h * 0.2, OURO[2]); disco(ctx, topo.x, topo.y, h * 0.13, '#fffef0') }
        else folha(ctx, topo, CIMA, h * 0.5, 1, BROTO, BROTO, 0.5)
      }
    },
    chaoLuz: (c) => {
      const { ctx, ms } = c, t = janela(ms, SB_SAI, 1500)
      if (t === null) return
      const [a, z] = rastroSolar(c)
      rastro(ctx, mistura(a, z, saida(Math.min(1, t * 7))), a, 14, SOL, 0.7 * (1 - t))
      clarao(ctx, pe(c.alvo), 74, 33, SOL, 0.5, 0.6 * (1 - t))
    },
    duracaoDoChao: 2600, margemDoChao: { cima: 92, baixo: 84, lados: 88 },
    cena: (ms) => ms < 0
      ? { escuro: 0.52 * rampaDoTempo(ms, -500, -80), tinta: '#0c2410' }
      : { escuro: 0.52 * (1 - rampaDoTempo(ms, SB_BATE, 1350)), tinta: '#0c2410', tremor: ms < SB_BATE ? 0.5 : Math.max(4 * batida(ms, SB_BATE, 420), ms < SB_FIM ? 1 : 0), clarao: 0.4 * batida(ms, SB_BATE, 240), corDoClarao: '#fbffd0' },
  },
})

// ---------------------------------------------------------------------------
// GUNK SHOT (single): uma pelota de lodo e sucata do tamanho do alvo sobe,
// pesa, amassa no alvo, estoura e escorre.
// ---------------------------------------------------------------------------

const GS_SAI = 230, GS_BATE = 640
const LODO: Tons = ['#230b30', '#5b2584', '#9148b6', '#d79af0']
const MUSGO: Tons = ['#26320a', '#6b8a1a', '#a8c92f', '#ecf98a']
const LATA: Tons = ['#1d2230', '#5b6880', '#97a6ba', '#e4ecf4']
const TOXICO = rampa('#f4ffc0', '#c6f04a', '#8a3fc0', '#3a1060')
const PELE_LODO: Pele = { contorno: LODO[0], base: LODO[1], meio: LODO[2], nucleo: '#f4ffc0', estrela: MUSGO[2], particula: 'bolha', acento: [...LODO, ...MUSGO, ...LATA, '#c4572e', '#7a2f1c'] }

/** Sucata: 0 engrenagem, 1 lata, 2 pneu, 3 cano, 4 parafuso. `s` = meio tamanho. */
function sucata(ctx: Ctx, p: Ponto, tipo: number, s: number, giro: number): void {
  if (s < 1.5) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(giro)
  const caixa = (cor: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = cor; ctx.fillRect(x * s, y * s, w * s, h * s) }
  const borda = (x: number, y: number, w: number, h: number) => { ctx.fillStyle = LATA[0]; ctx.fillRect(x * s - 1.2, y * s - 1.2, w * s + 2.4, h * s + 2.4) }
  if (tipo === 0) {
    for (const [cor, e] of [[LATA[0], 1.2], [LATA[2], 0]] as const) { ctx.fillStyle = cor; ctx.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = (i % 4 < 2 ? 1 : 0.72) * s + e; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill() }
    disco(ctx, -s * 0.1, -s * 0.1, s * 0.52, LATA[3]); disco(ctx, 0, 0, s * 0.3, LATA[0])
  } else if (tipo === 1) {
    borda(-0.6, -1, 1.2, 2); caixa('#c4572e', -0.6, -1, 1.2, 2); caixa('#7a2f1c', 0.15, -1, 0.45, 2); caixa(LATA[3], -0.6, -0.25, 1.2, 0.5); caixa(LATA[2], -0.6, -1, 1.2, 0.3); caixa(LATA[2], -0.6, 0.7, 1.2, 0.3)
  } else if (tipo === 2) { disco(ctx, 0, 0, s + 1.2, '#1d2230'); disco(ctx, -s * 0.08, -s * 0.08, s * 0.8, LATA[1]); disco(ctx, 0, 0, s * 0.56, LATA[0]); disco(ctx, 0, 0, s * 0.3, LATA[2]) }
  else if (tipo === 3) { borda(-1, -0.35, 2, 0.7); caixa(LATA[1], -1, -0.35, 2, 0.7); caixa(LATA[3], -1, -0.25, 2, 0.22); caixa(LATA[2], 0.55, -0.5, 0.45, 1) }
  else { borda(-1, -0.2, 1.6, 0.4); borda(0.5, -0.6, 0.5, 1.2); caixa(LATA[2], -1, -0.2, 1.6, 0.4); caixa(LATA[3], 0.5, -0.6, 0.5, 1.2) }
  ctx.restore()
}

/** A pelota: massa de calombos que gira, com musgo e sucata cravados. `ax`/`ay` amassam. */
function pelota(ctx: Ctx, p: Ponto, r: number, giro: number, sem: readonly number[], ang = 0, ax = 1, ay = 1): void {
  if (r < 2) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); ctx.scale(ax, ay); ctx.rotate(-ang)
  const cal = Array.from({ length: 10 }, (_, i) => { const a = giro + i / 10 * TAU; return { x: Math.cos(a) * r * 0.72, y: Math.sin(a) * r * 0.72, r: r * em(sem[i], 0.3, 0.46), verde: i % 4 === 1 } })
  const lixo = (n0: number, n1: number, d: number) => { for (let i = n0; i < n1; i++) { const a = giro + i * 1.32 + 0.4; sucata(ctx, { x: Math.cos(a) * r * d, y: Math.sin(a) * r * d }, i % 5, r * em(sem[i + 10], 0.3, 0.4), a + sem[i] * 5) } }
  lixo(0, 4, 1.02)
  // Luz sempre de cima-esquerda, enquanto os calombos rolam.
  for (const [k, o, j] of [[1.0, 0, 0], [0.86, 0, 1], [0.62, -0.2, 2], [0.24, -0.4, 3]] as const) {
    const e = j === 0 ? 1.3 : 0
    disco(ctx, o * r * 0.7, o * r * 0.7, r * 0.92 * k + e, LODO[j])
    for (const c of cal) disco(ctx, c.x * (j > 1 ? 0.94 : 1) + o * c.r, c.y * (j > 1 ? 0.94 : 1) + o * c.r, c.r * (j === 0 ? 1.12 : k) + e, (c.verde ? MUSGO : LODO)[j])
  }
  lixo(4, 7, 0.5)
  ctx.restore()
}

const POR_PINGO = 5
/** Respingos grossos: cabeca pesada, cauda que estica. `cor` por indice: um em tres e musgo. */
function pingos(ctx: Ctx, ms: number, p: Ponto, t0: number, sem: readonly number[], o: { dir: number; abre: number; vel: number; tam: number; vida: number; chao: number }): void {
  if (ms < t0 || ms > t0 + o.vida) return
  for (let j = 0; j < 4; j++) for (let i = 0; i + POR_PINGO <= sem.length; i += POR_PINGO) {
    const a = o.dir + (i / sem.length - 0.5 + (sem[i] - 0.5) * 0.12) * o.abre, v = o.vel * em(sem[i + 1], 0.45, 1), chao = o.chao + (sem[i + 3] - 0.5) * 44
    const onde = (s: number): Ponto => { const d = v * (1 - Math.exp(-s * 0.003)) / 0.003; return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d + 0.00062 * s * s } }
    const idade = ms - t0, q = onde(idade), f = idade / o.vida, tons = i % 3 ? LODO : MUSGO
    const r = o.tam * em(sem[i + 2], 0.45, 1.15) * Math.min(1, idade / 50) * (1 - limitar((f - 0.75) / 0.25)), e = j === 0 ? 1.3 : 0, k = [1, 1, 0.64, 0.26][j], d = [0, 0, -0.2, -0.38][j] * r
    if (q.y > chao) { if (Math.sin(a) < 0.6 || idade > 120) { ctx.fillStyle = tons[j]; ctx.beginPath(); ctx.ellipse(p.x + limitar(q.x - p.x, -78, 78) + d, chao + d * 0.4, r * 1.7 * k + e, r * 0.66 * k + e, 0, 0, TAU); ctx.fill() } continue }
    fita(ctx, Array.from({ length: 6 }, (_, n) => onde(idade * (1 - 0.42 * (1 - n / 5)))), r * 1.7 * k + e * 2, [[tons[j], 1]], (u) => 0.12 + 0.88 * u ** 1.4)
    disco(ctx, q.x + d, q.y + d, r * k + e, tons[j])
  }
}

const POUSO = [[-46, 4], [-22, 16], [6, 22], [30, 14], [50, 3], [-62, 12]] as const

function gunkShot(c: ContextoVfx): void {
  const { ctx, ms, origem, alvo, angulo, rng } = c
  const sem = sortear(rng, 20), semP = sortear(rng, 20 * POR_PINGO), semB = sortear(rng, 13 * 3), semG = sortear(rng, 10 * 3), semGas = sortear(rng, 15 * POR_BAFORADA), semS = sortear(rng, 12)
  const alto = { x: origem.x, y: origem.y - 26 }, chao = pe(alvo).y + 10
  // Gas verde que sobra e sobe.
  estouro(ctx, ms, { x: alvo.x, y: alvo.y + 6 }, GS_BATE + 260, semGas, { R: 30, tam: 7.5, vida: 1050, sobe: 56, achata: 0.5, tons: () => MUSGO })
  if (ms < GS_BATE) {
    const t = rampaDoTempo(ms, GS_SAI, GS_BATE), u = t ** 1.35, puxa = Math.sin(Math.PI * limitar(ms / GS_SAI))
    const onde = (v: number): Ponto => { const m = mistura(alto, alvo, v); return { x: m.x, y: m.y - 40 * Math.sin(Math.PI * v) } }
    const p = t > 0 ? onde(u) : { x: alto.x - Math.cos(angulo) * 9 * puxa, y: alto.y + 6 * puxa }
    // Baba que fica pra tras durante o voo.
    if (t > 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) {
      const at = u - 0.08 - semG[i * 3] * 0.42
      if (at <= 0) continue
      const q = onde(at), cai = (u - at) * 46, r = em(semG[i * 3 + 1], 3, 7.5) * (1 - (u - at) * 1.3), x = q.x + (semG[i * 3 + 2] - 0.5) * 22
      fita(ctx, [{ x, y: q.y + cai - r * 2.6 }, { x, y: q.y + cai - r }, { x, y: q.y + cai }], (r * 1.5 * [1, 1, 0.6, 0.25][j]) + (j ? 0 : 2.4), [[(i % 3 ? LODO : MUSGO)[j], 1]], (w) => 0.15 + 0.85 * w)
      disco(ctx, x - (j > 1 ? r * 0.2 : 0), q.y + cai - (j > 1 ? r * 0.2 : 0), r * [1, 1, 0.62, 0.25][j] + (j ? 0 : 1.2), (i % 3 ? LODO : MUSGO)[j])
    }
    const estica = t > 0 ? 1 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.3)) : 1 + 0.12 * puxa
    pelota(ctx, p, 21, ms * 0.004 + 6.5 * u, sem, t > 0 ? angulo : 0, estica, 2 - estica)
    return
  }
  const t = ms - GS_BATE
  pingos(ctx, ms, alvo, GS_BATE, semP, { dir: angulo * 0.35 + CIMA * 0.65, abre: 5.2, vel: 0.38, tam: 7, vida: 1150, chao: chao + 12 })
  // Placa grudada no alvo: abre em bracos, segura, e escorre pra baixo ate virar poca.
  const abre = recuo(limitar(t / 170)), escorre = entrada(rampaDoTempo(t, 170, 860)), fim = 1 - rampaDoTempo(t, 640, 900)
  if (fim > 0) {
    const bracos = Array.from({ length: 13 }, (_, i) => {
      const a = (i + (semB[i * 3] - 0.5) * 0.7) / 13 * TAU, L = em(semB[i * 3 + 1], 26, 54) * abre * (1 - 0.35 * escorre), w = em(semB[i * 3 + 2], 5, 9.5) * fim
      return { m: polar(alvo, a, L * 0.55, 0.9), z: { x: alvo.x + Math.cos(a) * L, y: Math.min(chao + 8, alvo.y + Math.sin(a) * L * 0.9 + escorre * em(semB[i * 3], 26, 46)) }, w, verde: i % 4 === 2 }
    })
    ctx.lineCap = 'round'
    for (let j = 0; j < 4; j++) {
      const k = [1, 1, 0.6, 0.2][j], e = j === 0 ? 2.6 : 0, o = [0, 0, -1.6, -2.6][j]
      for (const v of [false, true]) for (const b of bracos) if (b.verde === v) {
        ctx.strokeStyle = (v ? MUSGO : LODO)[j]; ctx.lineWidth = b.w * k * 1.1 + e
        ctx.beginPath()
        // Luz so na metade de fora do braco: se nascesse no centro, viraria estrela.
        const n = j > 1 ? mistura(b.m, b.z, 0.2 + 0.14 * (j - 2)) : { x: alvo.x, y: alvo.y + escorre * 10 }
        ctx.moveTo(n.x + o, n.y + o); if (j > 1) ctx.lineTo(b.z.x + o, b.z.y + o); else ctx.quadraticCurveTo(b.m.x + o, b.m.y + o, b.z.x + o, b.z.y + o); ctx.stroke()
        disco(ctx, b.z.x + o, b.z.y + o, b.w * k + e / 2, (v ? MUSGO : LODO)[j])
      }
      ctx.fillStyle = LODO[j]; ctx.beginPath(); ctx.ellipse(alvo.x + o * 2, alvo.y + escorre * 14 + o * 2, Math.max(0, 23 * abre * (1 - 0.55 * escorre) * fim * [1, 1, 0.7, 0.26][j] + e / 2), Math.max(0, 20 * abre * (1 - 0.4 * escorre) * fim * [1, 1, 0.66, 0.22][j] + e / 2), 0, 0, TAU); ctx.fill()
    }
  }
  // Sucata voa, quica e fica no chao ate a poca engolir.
  POUSO.forEach(([dx, dy], i) => {
    const voo = 420 + 160 * semS[i], u = t / voo, z = { x: alvo.x + dx * 1.15, y: chao - 4 + dy }, some = rampaDoTempo(t, 1150 + 60 * i, 1450 + 60 * i)
    if (some >= 1) return
    const p = u < 1 ? { x: em(u, alvo.x, z.x), y: em(u, alvo.y, z.y) - em(semS[i + 6], 48, 86) * 4 * u * (1 - u) } : { x: z.x + dx * 0.12 * saida(Math.min(1, u - 1)), y: z.y - 13 * Math.abs(Math.sin(Math.PI * Math.min(1, (u - 1) * 1.9))) * (u < 1.53 ? 1 : 0) }
    sucata(ctx, { x: p.x, y: p.y + 4 * some }, i % 5, 7.5 * (1 - some), semS[i] * 6 + Math.min(u, 1.5) * (dx > 0 ? 7 : -7))
  })
}

function gunkShotLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c
  const semF = sortear(rng, 26 * POR_FAISCA)
  const t = janela(ms, GS_BATE, 300)
  if (t !== null) clarao(ctx, alvo, 74 * saida(Math.min(1, t * 4)), 62 * saida(Math.min(1, t * 4)), TOXICO, 0.1 + t * 0.6, 0.85 * (1 - t))
  const o = janela(ms, GS_BATE, 460)
  if (o !== null) onda(ctx, pe(alvo), 96, o, 15, TOXICO, 0.85)
  faiscas(ctx, ms, alvo, GS_BATE, semF, CIMA, 5, 0.42, TOXICO, 620, { gravidade: 0.0007 })
  const g = janela(ms, GS_BATE + 200, 1500)
  if (g !== null) clarao(ctx, pe(alvo), 62, 34, TOXICO, 0.45, 0.3 * sobeDesce(g, 0.15, 0.6))
}

/** Poca grossa, de beira redonda e com dois tons que nao se misturam. */
function pocaDeLodo(ctx: Ctx, p: Ponto, R: number, sem: readonly number[], cor: string, e = 0): void {
  if (R < 2) return
  ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, r = R * (1 + 0.09 * Math.sin(3 * a + sem[0] * 6) + 0.08 * Math.sin(5 * a + sem[1] * 6) + 0.05 * Math.sin(8 * a + sem[2] * 6)) + e; ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.42) }
  ctx.closePath(); ctx.fill()
}

const GUNK_SHOT = magnifico({
  desenhar: gunkShot, luz: gunkShotLuz, pele: PELE_LODO, duracao: 1200, cauda: 1000, impactos: [GS_BATE],
  margem: { cima: 100, baixo: 66, lados: 96 },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 20), semL = sortear(rng, 11 * 3), t = ms / duracao, p = { x: origem.x, y: origem.y - 26 }
      // Lodo e sucata sobem do chao e grudam na pelota.
      for (let i = 0; i < 11; i++) {
        const u = limitar(t * 1.9 - semL[i * 3] * 0.95)
        if (u <= 0 || u >= 1) continue
        const a = semL[i * 3 + 1] * TAU, x0 = origem.x + Math.cos(a) * 58, y0 = origem.y + 16 + Math.sin(a) * 22
        const q = { x: em(entrada(u), x0, p.x), y: em(entrada(u), y0, p.y) - 24 * Math.sin(Math.PI * u) }
        if (i % 2) sucata(ctx, q, i % 5, 6, u * 6 + i)
        else { const r = em(semL[i * 3 + 2], 4, 6.5), T = i % 4 ? LODO : MUSGO; disco(ctx, q.x, q.y, r + 1.2, T[0]); disco(ctx, q.x, q.y, r, T[1]); disco(ctx, q.x - r * 0.2, q.y - r * 0.2, r * 0.62, T[2]); disco(ctx, q.x - r * 0.4, q.y - r * 0.4, r * 0.24, T[3]) }
      }
      const pulsa = 1 + 0.07 * Math.sin(ms * 0.03)
      pelota(ctx, p, 21 * saida(t), ms * 0.004 - duracao * 0.004, sem, 0, pulsa, 2 - pulsa)
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, { x: origem.x, y: origem.y - 26 }, 48, 44, TOXICO, 0.45, 0.45 * t) },
    chao: ({ ctx, ms, origem, alvo, angulo, rng }) => {
      const sem = sortear(rng, 40), p = pe(alvo), u = rampaDoTempo(ms, GS_SAI, GS_BATE)
      if (ms < GS_BATE) { if (u > 0) { const m = mistura(pe(origem), p, u ** 1.35); sombra(ctx, m, 19 - 6 * Math.sin(Math.PI * u), LODO[0]) } return }
      const k = 0.55 * saida(rampaDoTempo(ms, GS_BATE, GS_BATE + 180)) + 0.45 * saida(rampaDoTempo(ms, GS_BATE + 260, GS_BATE + 900)), R = 60 * k * (1 - rampaDoTempo(ms, 2050, 2650) ** 1.5)
      pocaDeLodo(ctx, { x: p.x, y: p.y + 6 }, R, sem, LODO[0], 1.6); pocaDeLodo(ctx, { x: p.x, y: p.y + 5 }, R, sem, LODO[1]); pocaDeLodo(ctx, { x: p.x - 2, y: p.y + 4 }, R * 0.84, sem, LODO[2])
      pocaDeLodo(ctx, { x: p.x + Math.cos(angulo) * 9, y: p.y + 7 }, R * 0.5, sem.slice(4), MUSGO[1]); pocaDeLodo(ctx, { x: p.x + Math.cos(angulo) * 9 - 1, y: p.y + 6 }, R * 0.37, sem.slice(4), MUSGO[2])
      // Bolhas incham, brilham e estouram em anel.
      for (let i = 0; i < 9; i++) {
        const c = volta(ms / em(sem[i + 9], 520, 820) + sem[i + 18], 1), q = polar({ x: p.x, y: p.y + 5 }, sem[i + 27] * TAU, R * 0.78 * Math.sqrt(sem[i]), 0.42), r = em(sem[i + 9], 3.5, 7) * Math.min(1, R / 40), T = i % 3 ? LODO : MUSGO
        if (c < 0.78) { const b = r * saida(c / 0.78); disco(ctx, q.x, q.y - b * 0.5, b + 1.2, T[0]); disco(ctx, q.x, q.y - b * 0.5, b, T[2]); disco(ctx, q.x - b * 0.32, q.y - b * 0.85, b * 0.34, '#f4ffc0') }
        else { const b = r * (1 + (c - 0.78) * 4); ctx.strokeStyle = T[3]; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(q.x, q.y, b, b * 0.42, 0, 0, TAU); ctx.stroke() }
      }
    },
    duracaoDoChao: 2650, margemDoChao: { cima: 40, baixo: 56, lados: 82 },
    cena: (ms) => ms < 0
      ? { escuro: 0.45 * rampaDoTempo(ms, -420, -60), tinta: '#1a0a24' }
      : { escuro: 0.45 * (1 - rampaDoTempo(ms, GS_BATE + 150, 1500)), tinta: '#1a0a24', tremor: 5 * batida(ms, GS_BATE, 520), clarao: 0.3 * batida(ms, GS_BATE, 170), corDoClarao: '#e8f7a0' },
  },
})

export const MATA = { single: { leaf_storm: LEAF_STORM, solar_beam: SOLAR_BEAM, gunk_shot: GUNK_SHOT }, area: {} }
