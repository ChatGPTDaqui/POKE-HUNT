// EXPLOSION e HYPER BEAM: as duas referencias do acabamento dos magnificos.
// Conceitos em docs/planos/2026-12-24-golpes-magnificos.md.
import type { ContextoVfx, Pele } from '../tipos'
import {
  agulhas, batida, boca, clarao, convergeLuz, cratera, descarga, detritos, estouro, fachos, faiscas, feixe, janela,
  lente, magnifico, mancha, mistura, onda, pe, pilar, poeira, polar, rachaduras, ramos, rampa, rampaDoTempo, rastro, saida,
  sortear, TAU, vala, velocidade, zigue, POR_AGULHA, POR_BAFORADA, POR_DETRITO, POR_FAISCA, type Tons,
} from './kit'

// ---------------------------------------------------------------------------
// EXPLOSION (area): o corpo vira luz, a luz vira bola de fogo, a bola vira
// uma torre de fumaca. Fica uma cratera quente.
// ---------------------------------------------------------------------------

const EXP = 180
const MARFIM = rampa('#ffffff', '#fff3c4', '#ffb347', '#c2410c')
const FOGO: Tons = ['#5a1d0a', '#ff9a2e', '#ffd66b', '#fffbe8']
const FOGO_FRIO: Tons = ['#2a1512', '#a8431a', '#f0852c', '#ffc65c']
const FULIGEM: Tons = ['#1b171d', '#3a343c', '#5f5660', '#8d8288']
const TERRA: Tons = ['#2a1c14', '#4d3524', '#7a583a', '#a98357']
const PELE_EXPLOSION: Pele = {
  contorno: '#1b171d', base: '#ff9a2e', meio: '#ffd66b', nucleo: '#fffbe8', estrela: '#ffc65c', particula: 'impacto',
  acento: [...FOGO, ...FOGO_FRIO, ...FULIGEM, ...TERRA, '#c2410c'],
}

function explosion({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const semTorre = sortear(rng, 16 * POR_BAFORADA), semBola = sortear(rng, 30 * POR_BAFORADA)
  const semAgulhas = sortear(rng, 26 * POR_AGULHA), semDetritos = sortear(rng, 22 * POR_DETRITO)
  const semAnel = sortear(rng, 26 * 3)
  const chao = pe(alvo)
  // A poeira corre ate a borda: e ela que mostra o alcance da area.
  poeira(ctx, chao, R * 0.98, (ms - EXP) / 1300, semAnel, 11, TERRA)
  estouro(ctx, ms, { x: alvo.x, y: alvo.y - 24 }, EXP + 150, semTorre, { R: 34, tam: 22, vida: 1500, sobe: 96, achata: 0.7, tons: () => FULIGEM })
  estouro(ctx, ms, alvo, EXP, semBola, { R: R * 0.5, tam: 27, vida: 900, sobe: 26, achata: 0.62, tons: (f) => (f < 0.22 ? FOGO : f < 0.55 ? FOGO_FRIO : FULIGEM) })
  detritos(ctx, ms, chao, EXP, semDetritos, { vel: 0.5, tam: 5, vida: 1500, abre: 2.7, chao: chao.y + 14, tons: [TERRA[0], TERRA[1], TERRA[3]] })
  agulhas(ctx, alvo, (ms - EXP) / 240, semAgulhas, R * 0.85, ['#c2410c', '#fffbe8'], 0, TAU, 0.6)
}

function explosionLuz({ ctx, ms, alvo, raio: R, rng }: ContextoVfx): void {
  const semFachos = sortear(rng, 40), semFaiscas = sortear(rng, 46 * POR_FAISCA)
  const chao = pe(alvo)
  // O corpo racha de dentro pra fora.
  const abre = janela(ms, 0, EXP + 90)
  if (abre !== null) { fachos(ctx, alvo, 13, 40 + 90 * abre, abre * 0.5, semFachos, MARFIM, 0.9 * abre); clarao(ctx, alvo, 20 + 40 * abre, 20 + 40 * abre, MARFIM, 0, abre) }
  const bola = janela(ms, EXP, 380)
  if (bola !== null) clarao(ctx, alvo, R * 0.9 * saida(Math.min(1, bola * 3)), R * 0.6 * saida(Math.min(1, bola * 3)), MARFIM, bola * 0.6, 1 - bola)
  for (const [t0, k] of [[EXP, 1], [EXP + 110, 0.72]] as const) { const t = janela(ms, t0, 620); if (t !== null) onda(ctx, chao, R * k, t, 26 * k, MARFIM, 0.95) }
  const col = janela(ms, EXP, 520)
  if (col !== null) pilar(ctx, chao, 150 * saida(Math.min(1, col * 4)), 30 * (1 - col * 0.7), MARFIM, 0.7 * (1 - col))
  const br = janela(ms, EXP, 260)
  if (br !== null) lente(ctx, alvo, R * 0.95, MARFIM, 1 - br)
  faiscas(ctx, ms, alvo, EXP, semFaiscas, -Math.PI / 2, 4.6, 0.55, MARFIM, 900, { chao: chao.y + 26 })
  const brasa = janela(ms, EXP + 300, 1500)
  if (brasa !== null) clarao(ctx, { x: alvo.x, y: alvo.y - 14 }, 58, 44, MARFIM, 0.6 + brasa * 0.4, 0.45 * (1 - brasa))
}

const EXPLOSION = magnifico({
  desenhar: explosion, luz: explosionLuz, pele: PELE_EXPLOSION, duracao: 1500, cauda: 1000, impactos: [EXP],
  margem: { cima: 110, baixo: 34, lados: 24 }, alcance: 150,
  palco: {
    antecipaLuz: ({ ctx, ms, duracao, alvo, rng }) => {
      const sem = sortear(rng, 30 * 3), semFachos = sortear(rng, 24), t = ms / duracao
      convergeLuz(ctx, alvo, 74, t, sem, MARFIM, 0.4)
      // O corpo incha de luz em tres pulsos cada vez mais curtos.
      const pulso = Math.abs(Math.sin(Math.PI * 3 * t ** 1.8))
      clarao(ctx, alvo, 18 + 34 * t, 18 + 34 * t, MARFIM, 0.5 - 0.5 * t, (0.35 + 0.65 * pulso) * Math.sqrt(t))
      if (t > 0.55) fachos(ctx, alvo, 9, 60 * (t - 0.4), t, semFachos, MARFIM, (t - 0.55) * 1.8)
    },
    chao: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, EXP, EXP + 200)), some = 1 - rampaDoTempo(ms, 2300, 2700)
      if (k <= 0) return
      mancha(ctx, p, R * 0.6, k * some, sem, TERRA[1])
      mancha(ctx, p, R * 0.48, k * some, sem.slice(9), FULIGEM[1])
      rachaduras(ctx, ramos(p, R * 0.95, 9, sem), k * some, 3.4, TERRA[0])
      cratera(ctx, p, R * 0.3, k * some, sem.slice(20), TERRA)
    },
    chaoLuz: ({ ctx, ms, alvo, raio: R, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), t = janela(ms, EXP + 40, 2000)
      if (t === null) return
      const a = (1 - t) ** 1.4
      ctx.globalAlpha = a
      rachaduras(ctx, ramos(p, R * 0.95, 9, sem), saida(Math.min(1, t * 8)), 1.6, '#ff8a2a')
      ctx.globalAlpha = 1
      clarao(ctx, p, R * 0.34, R * 0.16, MARFIM, 0.45 + t * 0.4, a)
    },
    duracaoDoChao: 2700, margemDoChao: { cima: 10, baixo: 14, lados: 10 },
    cena: (ms) => ms < 0
      ? { escuro: 0.55 * rampaDoTempo(ms, -420, -60) }
      : { escuro: 0.55 * (1 - rampaDoTempo(ms, EXP + 260, 1500)), tremor: 5 * batida(ms, EXP, 750), clarao: 0.6 * batida(ms, EXP, 260), corDoClarao: '#fff1cf' },
  },
})

// ---------------------------------------------------------------------------
// HYPER BEAM (feixe): energia pura comprimida num ponto ate faltar ar, e entao
// solta num feixe que atravessa o alvo e abre um sulco no chao.
// ---------------------------------------------------------------------------

const HB_SAI = 190, HB_BATE = 300, HB_FIM = 1010
const AMBAR = rampa('#ffffff', '#fff0a8', '#ff9d2f', '#b0217a')
const PO: Tons = ['#2c2033', '#5b4660', '#94798c', '#d8c2c4']
const PELE_HYPER: Pele = {
  contorno: '#3a0f3a', base: '#ff7a2a', meio: '#ffcf4a', nucleo: '#fffdf0', estrela: '#ffe48a', particula: 'impacto',
  acento: [...PO, '#b0217a', '#4d3524', '#7a583a', '#a98357', '#2a1c14'],
}
/** Quanto o feixe passa do alvo. */
const HB_ALEM = 92

function geometriaDoFeixe(c: ContextoVfx) {
  const b = boca(c, 13), longe = polar(c.alvo, c.angulo, HB_ALEM)
  const cabeca = saida(rampaDoTempo(c.ms, HB_SAI, HB_BATE + 40)), solta = rampaDoTempo(c.ms, HB_FIM - 130, HB_FIM + 90)
  return { b, ponta: mistura(b, longe, cabeca), raiz: mistura(b, longe, solta ** 2), cabeca, solta }
}

function hyperBeam(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const semVel = sortear(rng, 16 * 3), semSobra = sortear(rng, 22 * POR_BAFORADA), semDet = sortear(rng, 14 * POR_DETRITO), semAg = sortear(rng, 16 * POR_AGULHA)
  const { b, ponta, raiz, cabeca, solta } = geometriaDoFeixe(c)
  // Po arrancado atras do alvo, na direcao do feixe.
  estouro(ctx, ms, polar(alvo, angulo, 18), HB_BATE, semSobra, { R: 74, tam: 13, vida: 1350, sobe: 22, dir: angulo, abre: 1.5, tons: () => PO })
  detritos(ctx, ms, pe(alvo), HB_BATE, semDet, { vel: 0.38, tam: 3.6, vida: 1200, dir: angulo * 0.5 - Math.PI / 4, abre: 2.4, chao: alvo.y + 22, tons: ['#2a1c14', '#7a583a', '#a98357'] })
  if (cabeca > 0 && solta < 1) {
    const larg = 21 * (1 - solta ** 2) * (1 + 0.1 * Math.sin(ms * 0.06))
    for (const [cor, k] of [['#3a0f3a', 1.32], ['#ff7a2a', 1.08], ['#ffcf4a', 0.8], ['#fffdf0', 0.46]] as const) {
      ctx.strokeStyle = cor; ctx.lineCap = 'round'; ctx.lineWidth = larg * k
      ctx.beginPath(); ctx.moveTo(raiz.x, raiz.y); ctx.lineTo(ponta.x, ponta.y); ctx.stroke()
    }
    velocidade(ctx, b, polar(alvo, angulo, HB_ALEM), ((ms - HB_SAI) % 260) / 260, semVel, 34, ['#ff7a2a', '#fffdf0'])
  }
  agulhas(ctx, alvo, (ms - HB_BATE) / 220, semAg, 70, ['#b0217a', '#fffdf0'], angulo, 3.6)
}

function hyperBeamLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo, angulo, rng } = c
  const semF = sortear(rng, 40 * POR_FAISCA), semR = sortear(rng, 60), semFachos = sortear(rng, 30)
  const { b, ponta, raiz, cabeca, solta } = geometriaDoFeixe(c)
  // Ultimo aperto da esfera antes de soltar: encolhe, e o ar para.
  const aperto = janela(ms, 0, HB_SAI)
  if (aperto !== null) { clarao(ctx, b, 30 - 18 * aperto, 30 - 18 * aperto, AMBAR, 0.3 * (1 - aperto), 1); lente(ctx, b, 24 + 50 * aperto, AMBAR, aperto) }
  if (cabeca > 0 && solta < 1) {
    const forca = 1 - solta
    feixe(ctx, raiz, ponta, 34 * forca, ms, AMBAR, forca)
    const passo = Math.floor(ms / 66)
    for (const s of [1, -1]) descarga(ctx, zigue(polar(raiz, angulo + Math.PI / 2 * s, 9), polar(ponta, angulo + Math.PI / 2 * s, 13), 9, 9, semR, passo * 7 + s * 3), 1.1, AMBAR, 0.8 * forca)
    lente(ctx, b, 46 * forca, AMBAR, 0.9 * forca)
  }
  const bate = janela(ms, HB_BATE, 720)
  if (bate !== null) {
    const p = 1 - bate
    clarao(ctx, alvo, 54 + 6 * Math.sin(ms * 0.05), 48, AMBAR, 0.15 + bate * 0.5, 0.9 * p)
    fachos(ctx, alvo, 11, 96, ms * 0.0012, semFachos, AMBAR, 0.6 * p)
    lente(ctx, alvo, 110 * p + 20, AMBAR, p)
  }
  for (const [t0, R] of [[HB_BATE, 88], [HB_BATE + 170, 70], [HB_BATE + 340, 58]] as const) { const t = janela(ms, t0, 460); if (t !== null) onda(ctx, alvo, R, t, 13, AMBAR, 0.8, 0.8) }
  faiscas(ctx, ms, alvo, HB_BATE, semF.slice(0, 24 * POR_FAISCA), angulo, 2.6, 0.5, AMBAR, 720)
  faiscas(ctx, ms, alvo, HB_BATE + 330, semF.slice(24 * POR_FAISCA), angulo, 3.2, 0.42, AMBAR, 650)
  const fim = janela(ms, HB_FIM - 60, 420)
  if (fim !== null) clarao(ctx, polar(alvo, angulo, HB_ALEM * 0.7), 30 * (1 - fim), 30 * (1 - fim), AMBAR, 0.3 + fim * 0.6, 0.8 * (1 - fim))
}

/** O sulco: do meio do caminho ate onde o feixe se perde. */
const sulco = (c: ContextoVfx) => [mistura(pe(c.origem), pe(c.alvo), 0.45), polar(pe(c.alvo), c.angulo, HB_ALEM - 14)] as const

const HYPER_BEAM = magnifico({
  desenhar: hyperBeam, luz: hyperBeamLuz, pele: PELE_HYPER, duracao: 1050, cauda: 800, impactos: [HB_BATE],
  margem: { cima: 118, baixo: 118, lados: 118 },
  palco: {
    antecipa: ({ ctx, ms, duracao, rng, ...c }) => {
      const sem = sortear(rng, 14), t = ms / duracao, b = polar(c.origem, c.angulo, 13), r = 2 + 9 * saida(t) + Math.sin(ms * 0.05) * 1.1 * t
      for (const [cor, k] of [['#3a0f3a', 1.35], ['#ff7a2a', 1.1], ['#ffcf4a', 0.82], ['#fffdf0', 0.5]] as const) mancha(ctx, b, r, k, sem, cor, 1)
    },
    antecipaLuz: ({ ctx, ms, duracao, rng, ...c }) => {
      const sem = sortear(rng, 34 * 3), semR = sortear(rng, 40), t = ms / duracao, b = polar(c.origem, c.angulo, 13)
      convergeLuz(ctx, b, 82, t, sem, AMBAR, 1.6)
      clarao(ctx, b, 12 + 26 * t, 12 + 26 * t, AMBAR, 0.6 - 0.5 * t, 0.35 + 0.6 * t)
      const aro = janela(t, 0.35, 0.6)
      if (aro !== null) onda(ctx, b, 60 * (1 - aro) + 1, 0.35, 6, AMBAR, 0.8 * aro, 0.9)
      if (t > 0.5) { const passo = Math.floor(ms / 60); for (let i = 0; i < 3; i++) descarga(ctx, zigue(b, polar(b, semR[(passo + i * 5) % 40] * TAU, 26), 6, 4, semR, passo * 3 + i * 9), 0.8, AMBAR, t) }
    },
    chao: (c) => {
      const { ctx, ms, rng } = c, sem = sortear(rng, 20 * 3), k = rampaDoTempo(ms, HB_BATE - 40, HB_BATE + 260), some = 1 - rampaDoTempo(ms, 2000, 2450)
      if (k <= 0 || some <= 0) return
      const [a, z] = sulco(c)
      vala(ctx, a, z, k, 17 * some, sem, ['#3a0f3a', '#4d3524', '#7a583a'])
    },
    chaoLuz: (c) => {
      const { ctx, ms } = c, t = janela(ms, HB_SAI, 2100)
      if (t === null) return
      const [a, z] = sulco(c), k = saida(Math.min(1, t * 9)), frio = rampaDoTempo(ms, HB_FIM, 2300)
      rastro(ctx, mistura(a, z, k), a, 7, AMBAR, 0.8 * (1 - frio))
      if (ms < HB_FIM) clarao(ctx, pe(c.alvo), 78, 34, AMBAR, 0.5, 0.7)
    },
    duracaoDoChao: 2450, margemDoChao: { cima: 112, baixo: 112, lados: 112 },
    cena: (ms) => ms < 0
      ? { escuro: 0.62 * rampaDoTempo(ms, -600, -80), tinta: '#12061f' }
      : { escuro: 0.62 * (1 - rampaDoTempo(ms, HB_FIM - 100, 1650)), tinta: '#12061f', tremor: ms < HB_BATE ? 0.8 : Math.max(4.5 * batida(ms, HB_BATE, 500), ms < HB_FIM ? 1.3 : 0), clarao: 0.35 * batida(ms, HB_BATE, 160), corDoClarao: '#fff0c0' },
  },
})

export const REFERENCIA = { area: { explosion: EXPLOSION }, single: { hyper_beam: HYPER_BEAM } }
