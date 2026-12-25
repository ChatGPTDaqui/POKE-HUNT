// SKY ATTACK, DOOM DESIRE e MOONBLAST: tres golpes que vem de cima.
import type { ContextoVfx, Pele, Ponto } from '../tipos'
import {
  agulhas, batida, clarao, cratera, cristal, descarga, em, entrada, faiscas, fita, janela, limitar, luzDe, magnifico, mistura,
  onda, pe, pilar, poeira, polar, rachaduras, ramos, rampa, rampaDoTempo, rastro, recuo, saida, sobeDesce, sombra, sortear, TAU,
  POR_AGULHA, POR_FAISCA, type Rampa, type Tons, type Familia,
} from './kit'

type Ctx = CanvasRenderingContext2D
const poli = (ctx: Ctx, cor: string, pts: readonly Ponto[]) => { ctx.fillStyle = cor; ctx.beginPath(); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill() }
/** Halo so POR FORA de `r0`: luz em volta de um corpo solido sem lavar o desenho dele. */
function halo(ctx: Ctx, p: Ponto, r0: number, r1: number, r: Rampa, f: number, a: number): void {
  if (a <= 0.01 || r1 <= r0 || r0 < 1) return
  const g = ctx.createRadialGradient(p.x, p.y, r0 * 0.9, p.x, p.y, r1)
  g.addColorStop(0, luzDe(r, f, 0)); g.addColorStop(0.12, luzDe(r, f, a)); g.addColorStop(0.5, luzDe(r, f + 0.3, a * 0.35)); g.addColorStop(1, luzDe(r, f + 0.5, 0))
  ctx.fillStyle = g; ctx.fillRect(p.x - r1, p.y - r1, r1 * 2, r1 * 2)
}
/** Brilho de quatro pontas em luz. */
function cintila(ctx: Ctx, p: Ponto, r: number, cor: string): void {
  if (r < 0.6) return
  ctx.fillStyle = cor; ctx.beginPath()
  for (let i = 0; i < 8; i++) { const q = polar(p, i / 8 * TAU, i % 2 ? r * 0.24 : r); ctx.lineTo(q.x, q.y) }
  ctx.closePath(); ctx.fill()
}

// ---------------------------------------------------------------------------
// SKY ATTACK: a luz sobe, abre asas no alto do campo, recolhe e mergulha em
// diagonal. No contato as asas se abrem de novo, desta vez como estouro.
// ---------------------------------------------------------------------------

const SK_SOBE = 230, SK_MERGULHA = 690, SK = 960
const AURORA = rampa('#ffffff', '#ffe2b8', '#ff8fa8', '#3d7fe0')
type Pluma = readonly [string, string, string, string]
const PLUMA: Pluma = ['#5c2340', '#f0708e', '#ffc58a', '#fffaf0']
const PLUMA_ALTA: Pluma = ['#5c2340', '#ffc58a', '#fff0cf', '#fffaf0']
const PELE_SKY: Pele = {
  contorno: '#5c2340', base: '#f0708e', meio: '#ffc58a', nucleo: '#fffaf0', estrela: '#fff0cf', particula: 'pena',
  acento: ['#5fb4ff', '#1f4f9c', '#25355e', '#46608f'],
}
/** Uma pena: raque clara, vexilo de duas cores e ponta arredondada. Aponta para +x. */
function pena(ctx: Ctx, p: Ponto, a: number, L: number, w: number, t: Pluma): void {
  if (L < 3 || w < 0.6) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a)
  const forma = (cor: string, e: number, corte = 1) => {
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-e, 0)
    ctx.bezierCurveTo(L * 0.25, -w * 0.9 - e, L * 0.8, -w - e, L + e, -w * 0.1); ctx.bezierCurveTo(L * 0.85, w * 0.75 * corte + e, L * 0.35, w * 0.7 * corte + e, -e, 0); ctx.fill()
  }
  forma(t[0], 1.1); forma(t[1], 0); forma(t[2], 0, -0.35)
  ctx.strokeStyle = t[3]; ctx.lineWidth = Math.max(1, w * 0.24); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 0.86, -w * 0.12); ctx.stroke()
  ctx.restore()
}
/**
 * Uma asa de luz: oito remiges em leque e cobertura por cima. `abre` 0 = colada
 * para tras, 1 = aberta. Local: a asa sai de `p` para o lado `s`, com "tras" em
 * `costas`.
 */
function asa(ctx: Ctx, p: Ponto, s: number, costas: number, abre: number, tam: number, bate = 0): void {
  if (tam < 6) return
  // Angulo medido a partir das costas, abrindo para o lado.
  const ang = (g: number) => costas + s * (g * Math.max(0.12, abre) + bate)
  const ombro = polar(p, ang(1.25), tam * 0.1), pulso = polar(ombro, ang(0.95), tam * 0.4 * (0.4 + 0.6 * abre))
  for (let i = 0; i < 8; i++) {
    const u = i / 7, raiz = mistura(ombro, pulso, 1 - u * 0.95)
    pena(ctx, raiz, ang(0.55 + 1.75 * u), tam * (0.94 - 0.5 * u ** 1.2), tam * 0.105, PLUMA)
  }
  for (let i = 0; i < 6; i++) { const u = i / 5; pena(ctx, mistura(pulso, ombro, u * 0.9), ang(0.7 + 1.5 * u), tam * (0.46 - 0.16 * u), tam * 0.095, PLUMA_ALTA) }
  fita(ctx, [polar(p, ang(1.2), 1), ombro, mistura(ombro, pulso, 0.55), pulso, polar(pulso, ang(0.6), tam * 0.22)], tam * 0.15, [['#5c2340', 1.3], ['#fff0cf', 1], ['#fffaf0', 0.5]], (u) => (1 - u) ** 0.5 * 0.9 + 0.1)
}
/** Onde a luz esta em cada momento, e para onde aponta. */
function voo(c: ContextoVfx) {
  const { ms, alvo, origem, angulo } = c, lado = Math.cos(angulo) >= 0 ? -1 : 1
  const alto = { x: alvo.x + lado * 62, y: alvo.y - 64 }, sobe = saida(rampaDoTempo(ms, 0, SK_SOBE)), cai = rampaDoTempo(ms, SK_MERGULHA, SK) ** 1.7
  // Antes de cair ela recua um pouco para tras: e o que da peso ao mergulho.
  const recua = Math.sin(Math.PI * rampaDoTempo(ms, 540, SK_MERGULHA + 90)) * 9, dir = Math.atan2(alvo.y - alto.y, alvo.x - alto.x)
  const p = ms < SK_SOBE ? mistura(origem, alto, sobe) : polar(mistura(alto, alvo, cai), dir + Math.PI, recua)
  return { alto, p, cai, dir, lado }
}

function skyAttack(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), semA = sortear(rng, 18 * POR_AGULHA), v = voo(c), chao = pe(alvo)
  if (ms > SK_SOBE - 40 && ms < SK + 20) {
    const abre = recuo(rampaDoTempo(ms, SK_SOBE - 40, 470)) * (1 - 0.86 * saida(rampaDoTempo(ms, 600, SK_MERGULHA + 60)))
    // Parada no alto olha para baixo; no mergulho as costas viram para tras do movimento.
    const vira = saida(rampaDoTempo(ms, 560, SK_MERGULHA + 40)), costas = -Math.PI / 2 + ((v.dir + Math.PI) - (v.lado > 0 ? 0 : TAU) - (-Math.PI / 2)) * vira * 1
    const tam = 56 * saida(rampaDoTempo(ms, SK_SOBE - 40, 400)), bate = Math.sin(ms * 0.012) * 0.1 * abre
    if (v.cai > 0.01) for (const [o, w] of [[0, 20], [-9, 8], [9, 7]] as const) {
      const cauda = polar(mistura(v.p, v.alto, Math.min(1, 1.1 * v.cai ** 0.6)), v.dir + Math.PI / 2, o * 1.6), cab = polar(v.p, v.dir + Math.PI / 2, o)
      fita(ctx, [cab, mistura(cab, cauda, 0.33), mistura(cab, cauda, 0.66), cauda], w, [['#1f4f9c', 1.25], ['#5fb4ff', 1], ['#ffc58a', 0.6], ['#fffaf0', 0.28]], (u) => 1 - u)
    }
    for (const s of [-1, 1]) asa(ctx, v.p, s, costas, abre, tam, bate)
    // O corpo e so um fuso de luz: nada de cabeca nem cauda desenhada.
    ctx.save(); ctx.translate(v.p.x, v.p.y); ctx.rotate(costas + Math.PI)
    for (const [cor, k] of [['#5c2340', 1.22], ['#ffc58a', 1], ['#fffaf0', 0.68]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(17 * k, 0); ctx.quadraticCurveTo(3, 7.5 * k, -13 * k, 0); ctx.quadraticCurveTo(3, -7.5 * k, 17 * k, 0); ctx.fill() }
    ctx.restore()
  }
  // Contato: as asas se abrem do chao, para fora, e se desfazem em penas.
  const t = janela(ms, SK, 480)
  if (t !== null) for (const s of [-1, 1]) asa(ctx, { x: alvo.x + s * (10 + 22 * saida(t)), y: alvo.y + 4 }, s, -Math.PI / 2, 0.5 + 0.55 * saida(Math.min(1, t * 2.4)), 74 * recuo(Math.min(1, t * 4)) * (1 - entrada(limitar((t - 0.35) / 0.65))), -0.08)
  poeira(ctx, chao, 74, (ms - SK) / 700, sem.slice(0, 33), 8, ['#46608f', '#5fb4ff', '#fff0cf', '#fffaf0'])
  agulhas(ctx, alvo, (ms - SK) / 230, semA, 80, ['#f0708e', '#fffaf0'], v.dir, TAU, 0.85)
  // Penas soltas: planam em zigue-zague, e a inclinacao acompanha o balanco.
  for (let i = 0; i < 12; i++) {
    const u = janela(ms, SK + 120 + sem[i] * 260, 1150)
    if (u === null) continue
    const x0 = (i / 11 - 0.5) * 2 * 66, fase = sem[i + 12] * TAU, x = alvo.x + x0 * saida(Math.min(1, u * 3)) + Math.sin(u * 9 + fase) * 9, y = alvo.y - 34 * saida(Math.min(1, u * 3.4)) * em(sem[i + 24], 0.4, 1.3) + 62 * u * u
    pena(ctx, { x, y }, Math.cos(u * 9 + fase) * 0.7 + (i % 2 ? 0.3 : 2.8), em(sem[i + 36], 9, 15) * (1 - entrada(u)), 3.4 * (1 - entrada(u)), i % 3 ? PLUMA : PLUMA_ALTA)
  }
}

const SKY_ATTACK = magnifico({
  desenhar: skyAttack, pele: PELE_SKY, duracao: 1350, cauda: 1200, impactos: [SK],
  margem: { cima: 134, baixo: 62, lados: 122 },
  luz: (c) => {
    const { ctx, ms, alvo, origem, rng } = c, semF = sortear(rng, 30 * POR_FAISCA), semC = sortear(rng, 30), v = voo(c)
    if (ms < SK_SOBE + 60) { const a = 1 - rampaDoTempo(ms, SK_SOBE - 40, SK_SOBE + 60); rastro(ctx, v.p, mistura(origem, v.p, rampaDoTempo(ms, 90, SK_SOBE + 60)), 11, AURORA, a); clarao(ctx, v.p, 22, 22, AURORA, 0.1, a) }
    if (ms > SK_SOBE && ms < SK) {
      const nasce = janela(ms, SK_SOBE - 20, 320)
      if (nasce !== null) onda(ctx, v.alto, 62, nasce, 10, AURORA, 0.7, 0.9)
      clarao(ctx, v.p, 62, 56, AURORA, 0.45, 0.42 * rampaDoTempo(ms, SK_SOBE, 420) * (1 - v.cai))
      if (v.cai > 0) { rastro(ctx, v.p, v.alto, 26, AURORA, 0.5 * Math.min(1, v.cai * 3)); clarao(ctx, polar(v.p, v.dir, 12), 17, 17, AURORA, 0.2, 0.65 * v.cai) }
      for (let i = 0; i < 10; i++) { const u = (ms * 0.0016 + semC[i]) % 1; cintila(ctx, { x: v.p.x + (semC[i + 10] - 0.5) * 110 * (1 - v.cai), y: v.p.y + (semC[i + 20] - 0.6) * 60 * (1 - v.cai) + u * 14 }, 5 * Math.sin(Math.PI * u) * rampaDoTempo(ms, 300, 480) * (1 - v.cai), luzDe(AURORA, 0.2, 0.9)) }
    }
    // A coluna diagonal fica um instante acesa, afinando.
    const col = janela(ms, SK, 360)
    if (col !== null) {
      const g = ctx.createLinearGradient(alvo.x, alvo.y, v.alto.x, v.alto.y), n = v.dir + Math.PI / 2, w = 17 * (1 - col) ** 1.4
      g.addColorStop(0, luzDe(AURORA, 0.1, 0.9 * (1 - col))); g.addColorStop(1, luzDe(AURORA, 0.7, 0)); ctx.fillStyle = g
      ctx.beginPath(); for (const q of [polar(alvo, n, w), polar(v.alto, n, w * 0.4), polar(v.alto, n, -w * 0.4), polar(alvo, n, -w)]) ctx.lineTo(q.x, q.y); ctx.fill()
      clarao(ctx, alvo, 66, 56, AURORA, 0.08 + col * 0.6, 0.85 * (1 - col) ** 2.2)
    }
    faiscas(ctx, ms, alvo, SK, semF, -Math.PI / 2, 4.6, 0.44, AURORA, 760, { chao: alvo.y + 34 })
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, origem, rng }) => {
      const sem = sortear(rng, 24), t = ms / duracao
      for (let i = 0; i < 8; i++) {
        const u = t * 1.5 - sem[i] * 0.5
        if (u <= 0 || u >= 1) continue
        const a = i / 8 * TAU + u * 3
        pena(ctx, { x: origem.x + Math.cos(a) * (28 - 12 * u), y: origem.y + 14 + Math.sin(a) * 9 - 44 * u * u }, -Math.PI / 2 + Math.cos(a) * 0.6, 11 * sobeDesce(u, 0.2, 0.3), 3.2, i % 2 ? PLUMA : PLUMA_ALTA)
      }
    },
    antecipaLuz: ({ ctx, ms, duracao, origem }) => { const t = ms / duracao; clarao(ctx, origem, 22 + 18 * t, 24 + 20 * t, AURORA, 0.45 - 0.25 * t, 0.75 * t); clarao(ctx, pe(origem), 40 * t, 18 * t, AURORA, 0.55, 0.6 * t) },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), p = pe(alvo)
      // A sombra das asas cresce no chao antes de ela chegar.
      const vem = rampaDoTempo(ms, SK_MERGULHA - 100, SK)
      if (vem > 0 && ms < SK) { sombra(ctx, { x: p.x, y: p.y + 2 }, 12 + 12 * vem, '#25355e'); for (const s of [-1, 1]) poli(ctx, '#25355e', [{ x: p.x + s * 6, y: p.y - 4 }, { x: p.x + s * 46 * vem, y: p.y - 11 * vem }, { x: p.x + s * 38 * vem, y: p.y + 2 }, { x: p.x + s * 8, y: p.y + 8 }]) }
      const k = saida(rampaDoTempo(ms, SK, SK + 120)) * (1 - rampaDoTempo(ms, 2050, 2450))
      if (k <= 0.02) return
      rachaduras(ctx, ramos(p, 58, 8, sem), k, 2.4, '#25355e')
      // O chao guarda o leque: sulcos em forma de pena, dos dois lados.
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = s > 0 ? -0.5 + i * 0.24 : Math.PI + 0.5 - i * 0.24, L = (60 - Math.abs(i - 2) * 7) * k; fita(ctx, [0.2, 0.45, 0.7, 1].map((u) => polar(p, a, L * u, 0.6)), 7.5 * k, [['#46608f', 1.3], ['#25355e', 0.8]]) }
      cratera(ctx, p, 22, k, sem.slice(9), ['#1f4f9c', '#25355e', '#46608f', '#5fb4ff'])
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const p = pe(alvo), t = janela(ms, SK, 1100), o = janela(ms, SK, 540)
      if (t !== null) clarao(ctx, p, 66, 30, AURORA, 0.3 + t * 0.5, 0.75 * (1 - t))
      if (o !== null) onda(ctx, p, 92, o, 15, AURORA, 0.85)
    },
    duracaoDoChao: 2450, margemDoChao: { cima: 46, baixo: 46, lados: 96 },
    cena: (ms) => ms < 0
      ? { escuro: 0.5 * rampaDoTempo(ms, -480, -40), tinta: '#0d1840' }
      : { escuro: 0.5 + 0.12 * rampaDoTempo(ms, 200, 700) - 0.62 * rampaDoTempo(ms, SK + 150, 1650), tinta: '#0d1840', tremor: ms < SK ? 1.2 * rampaDoTempo(ms, SK_MERGULHA, SK) : 5 * batida(ms, SK, 600), clarao: 0.4 * batida(ms, SK, 170), corDoClarao: '#ffe6d0' },
  },
})

// ---------------------------------------------------------------------------
// DOOM DESIRE: um selo de aco se monta no alto, placa a placa, a pupila abre e
// uma agulha cai. Frio, exato, vertical.
// ---------------------------------------------------------------------------

const DD = 440, DD_SOLTA = 335
const SENTENCA = rampa('#ffffff', '#fff2c4', '#d9b45a', '#4c6a94')
const ACO: Tons = ['#141a2c', '#46526e', '#93a3be', '#e9f0fa']
const PELE_DOOM: Pele = {
  contorno: ACO[0], base: ACO[1], meio: ACO[2], nucleo: '#ffffff', estrela: '#fff2c4', particula: 'metal',
  acento: [ACO[3], '#d9b45a', '#7a5a20', '#2a3350'],
}
const ACHATA = 0.42
const lugarDoSelo = (alvo: Ponto): Ponto => ({ x: alvo.x, y: alvo.y - 72 })
/** Placa curva de aco vista de baixo para cima: face, aba de espessura e fio de luz. */
function placa(ctx: Ctx, c: Ponto, r0: number, r1: number, a0: number, a1: number, ouro: boolean): void {
  if (r1 - r0 < 1 || a1 - a0 < 0.02) return
  const n = 7, borda = (r: number, dy: number, e = 0) => Array.from({ length: n + 1 }, (_, i) => { const q = polar(c, a0 - e + (a1 - a0 + 2 * e) * i / n, r, ACHATA); return { x: q.x, y: q.y + dy } })
  poli(ctx, ACO[0], [...borda(r1 + 1.5, -1, 0.02), ...borda(r1 + 1.5, 5.6, 0.02).slice(-1), ...borda(r0 - 1.5, 5.6, 0.02).reverse()])
  poli(ctx, ACO[0], [...borda(r1 + 1.5, 5.6, 0.02), ...borda(r0 - 1.5, 0, 0.02).reverse()])
  poli(ctx, ouro ? '#7a5a20' : ACO[1], [...borda(r1, 0), ...borda(r1, 4.2).reverse()])
  poli(ctx, ouro ? '#7a5a20' : ACO[1], [...borda(r0, 0), ...borda(r0, 3.4).reverse()])
  poli(ctx, ouro ? '#d9b45a' : ACO[2], [...borda(r1, 0), ...borda(r0, 0).reverse()])
  poli(ctx, ouro ? '#fff2c4' : ACO[3], [...borda(r1 - 0.6, 0), ...borda(r1 - Math.max(1.6, (r1 - r0) * 0.3), 0).reverse()])
}
/** [raio de dentro, de fora, quantas placas, giro por ms, ouro]. */
const AROS = [[38, 50, 8, 0.0011, false], [26, 34.5, 6, -0.0019, true], [13, 22.5, 5, 0.003, false]] as const
function selo(ctx: Ctx, alvo: Ponto, ms: number, sem: readonly number[]): void {
  const c = lugarDoSelo(alvo), parte = rampaDoTempo(ms, 620, 1250)
  if (parte >= 1) return
  // De tras para a frente: a placa mais perto cobre a mais longe.
  const ps = AROS.flatMap(([r0, r1, n, giro, ouro], k) => Array.from({ length: n }, (_, i) => {
    const chega = rampaDoTempo(ms, k * 45 + i * 11, 150 + k * 50 + i * 11), trava = Math.min(ms, 300)
    return { r0, r1, ouro, a: (i / n) * TAU + giro * (trava - 300) * 1.6 + k * 0.4, meia: TAU / n / 2 - 0.05, fora: 46 * (1 - saida(chega)) + (26 + 30 * sem[(k * 8 + i) % 24]) * entrada(parte) * 1.4, sobe: 26 * entrada(parte) * em(sem[(k * 5 + i) % 24], 0.5, 1.3), viva: chega * (1 - entrada(parte)) }
  })).sort((x, y) => Math.sin(x.a) - Math.sin(y.a))
  for (const p of ps) {
    if (p.viva <= 0.05) continue
    const q = polar(c, p.a, p.fora, ACHATA), m = (p.r0 + p.r1) / 2, h = (p.r1 - p.r0) / 2 * Math.min(1, p.viva * 1.4)
    placa(ctx, { x: q.x, y: q.y - p.sobe }, m - h, m + h, p.a - p.meia * Math.min(1, p.viva * 1.2), p.a + p.meia * Math.min(1, p.viva * 1.2), p.ouro)
  }
}

function doomDesire({ ctx, ms, alvo, rng }: ContextoVfx): void {
  const sem = sortear(rng, 60), semA = sortear(rng, 16 * POR_AGULHA), c = lugarDoSelo(alvo), p = pe(alvo)
  selo(ctx, alvo, ms, sem)
  // A agulha: fina, facetada, com guarda de ouro. Fica cravada um instante e se parte.
  const cai = rampaDoTempo(ms, DD_SOLTA, DD) ** 1.8, parte = rampaDoTempo(ms, DD + 170, DD + 480)
  if (cai > 0 && parte < 1) {
    const ponta = { x: alvo.x, y: em(cai, c.y + 6, p.y + 3) }, comp = 62 * Math.min(1, cai * 3)
    if (parte === 0) {
      cristal(ctx, { x: ponta.x, y: ponta.y - comp }, Math.PI / 2, comp, 8.5, [ACO[0], ACO[1], ACO[2], '#ffffff'])
      const g = { x: ponta.x, y: ponta.y - comp }
      for (const [cor, k] of [[ACO[0], 1.25], ['#d9b45a', 1], ['#fff2c4', 0.45]] as const) poli(ctx, cor, [{ x: g.x, y: g.y - 9 * k }, { x: g.x + 4 * k, y: g.y - 1 }, { x: g.x + 13 * k, y: g.y }, { x: g.x + 4 * k, y: g.y + 3 * k }, { x: g.x, y: g.y + 7 * k }, { x: g.x - 4 * k, y: g.y + 3 * k }, { x: g.x - 13 * k, y: g.y }, { x: g.x - 4 * k, y: g.y - 1 }])
    } else for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, d = saida(parte); cristal(ctx, { x: ponta.x + s * (3 + 30 * d * em(sem[i], 0.5, 1)), y: ponta.y - 10 - i * 10 - 22 * d }, Math.PI / 2 + s * d * em(sem[i + 6], 0.5, 2), 15 * (1 - parte), 6 * (1 - parte), [ACO[0], ACO[1], ACO[2], '#ffffff']) }
  }
  agulhas(ctx, alvo, (ms - DD) / 230, semA, 72, ['#7a5a20', '#ffffff'], 0, TAU, 0.5)
  // Estilhacos de aco: sobem em leque estreito e caem de ponta.
  for (let i = 0; i < 12; i++) {
    const u = (ms - DD) / 780
    if (u < 0 || u >= 0.86) break
    const a = -Math.PI / 2 + (i / 11 - 0.5) * 2.3, v = em(sem[i + 20], 60, 108), x = alvo.x + Math.cos(a) * v * u, y = p.y + Math.sin(a) * v * u * 1.5 + 128 * u * u
    cristal(ctx, { x, y }, Math.atan2(Math.sin(a) * 1.5 + 2.13 * u, Math.cos(a)), em(sem[i + 32], 7, 13) * (1 - u ** 3), 4.6 * (1 - u ** 3), [ACO[0], ACO[1], i % 3 ? ACO[2] : '#d9b45a', '#ffffff'])
  }
}
/** O selo copiado no chao: dois aros e uma estrela de oito linhas. */
function linhasDoSelo(p: Ponto, R: number): Ponto[][] {
  const roda = (r: number) => Array.from({ length: 41 }, (_, i) => polar(p, i / 40 * TAU, r, 0.45))
  return [roda(R), roda(R * 0.82), roda(R * 0.34), ...[0, 1].map((k) => Array.from({ length: 5 }, (_, i) => polar(p, (i / 4 + k / 8) * TAU, R * 0.82, 0.45)))]
}

const DOOM_DESIRE = magnifico({
  desenhar: doomDesire, pele: PELE_DOOM, duracao: 1000, cauda: 950, impactos: [DD],
  margem: { cima: 128, baixo: 56, lados: 96 },
  luz: ({ ctx, ms, alvo, rng }) => {
    const semF = sortear(rng, 26 * POR_FAISCA), c = lugarDoSelo(alvo), p = pe(alvo)
    // A pupila acende e o fio de mira toca o alvo antes da agulha.
    const mira = rampaDoTempo(ms, 230, DD_SOLTA), apaga = 1 - rampaDoTempo(ms, DD + 40, DD + 420)
    if (mira > 0 && apaga > 0) {
      clarao(ctx, c, 14 + 20 * mira, 7 + 9 * mira, SENTENCA, 0.05, 0.95 * mira * apaga)
      if (ms < DD) { ctx.fillStyle = luzDe(SENTENCA, 0.3, 0.7 * mira); ctx.fillRect(c.x - 0.7, c.y, 1.4, (p.y - c.y) * mira) }
    }
    const t = janela(ms, DD, 520)
    if (t !== null) {
      pilar(ctx, { x: p.x, y: p.y + 4 }, p.y - c.y + 4, 15 * (1 - t) ** 1.6 + 1, SENTENCA, 0.95 * (1 - t))
      clarao(ctx, alvo, 40, 40, SENTENCA, 0.1 + t * 0.6, 0.85 * (1 - t) ** 2)
    }
    faiscas(ctx, ms, p, DD, semF, -Math.PI / 2, 2.4, 0.46, SENTENCA, 680, { chao: p.y + 22 })
  },
  palco: {
    antecipaLuz: ({ ctx, ms, duracao, alvo }) => {
      // O circulo da sentenca se risca no chao, em volta do alvo, como ponta de compasso.
      const t = ms / duracao, p = pe(alvo), k = saida(rampaDoTempo(t, 0.1, 0.95))
      if (k < 0.04) return
      const R = 44, risco = Array.from({ length: 33 }, (_, i) => polar(p, -Math.PI / 2 + i / 32 * k * TAU, R, 0.45))
      descarga(ctx, risco, 0.9, SENTENCA, 0.85); clarao(ctx, risco[32], 8, 8, SENTENCA, 0, 0.95)
    },
    chao: ({ ctx, ms, alvo, rng }) => {
      const sem = sortear(rng, 60), p = pe(alvo), some = 1 - rampaDoTempo(ms, 1500, 2050), k = saida(rampaDoTempo(ms, DD, DD + 110))
      if (ms < DD) { const v = rampaDoTempo(ms, 60, 330); sombra(ctx, { x: p.x, y: p.y + 2 }, 15 * v, '#2a3350'); ctx.strokeStyle = '#2a3350'; ctx.lineWidth = 5 * v; for (const l of linhasDoSelo(p, 38 * v).slice(0, 3)) { ctx.beginPath(); for (const q of l) ctx.lineTo(q.x, q.y); ctx.stroke() } return }
      if (k <= 0.02) return
      ctx.lineJoin = 'round'
      for (const [cor, w] of [[ACO[0], 4.6], [ACO[1], 2.4]] as const) { ctx.strokeStyle = cor; ctx.lineWidth = w * some; if (w * some > 0.7) for (const l of linhasDoSelo(p, 50 * k)) { ctx.beginPath(); for (const q of l) ctx.lineTo(q.x, q.y); ctx.stroke() } }
      cratera(ctx, p, 13, k * some, sem.slice(9), [ACO[0], '#2a3350', ACO[1], ACO[2]])
    },
    chaoLuz: ({ ctx, ms, alvo }) => {
      const p = pe(alvo), t = janela(ms, DD, 1250), o = janela(ms, DD, 480)
      if (t !== null) { for (const l of linhasDoSelo(p, 50 * saida(Math.min(1, t * 11)))) descarga(ctx, l, 0.9, SENTENCA, 0.75 * (1 - t) ** 1.3); clarao(ctx, p, 58, 26, SENTENCA, 0.35 + t * 0.4, 0.6 * (1 - t)) }
      if (o !== null) onda(ctx, p, 86, o, 12, SENTENCA, 0.8)
      if (ms < DD) descarga(ctx, linhasDoSelo(p, 44)[0], 0.8, SENTENCA, 0.7)
    },
    duracaoDoChao: 2050, margemDoChao: { cima: 40, baixo: 42, lados: 88 },
    cena: (ms) => ms < 0
      ? { escuro: 0.62 * rampaDoTempo(ms, -480, -40), tinta: '#080d1c' }
      : { escuro: 0.62 * (1 - rampaDoTempo(ms, 750, 1350)), tinta: '#080d1c', tremor: ms < DD ? 0.7 * batida(ms % 90, 0, 60) * (ms < 300 ? 1 : 0) : 4.8 * batida(ms, DD, 480), clarao: 0.4 * batida(ms, DD, 150), corDoClarao: '#fff6d8' },
  },
})

// ---------------------------------------------------------------------------
// MOONBLAST: a lua cheia sobe ao lado de quem usa, recua e e atirada. No
// contato ela se abre em petalas e po de prata.
// ---------------------------------------------------------------------------

const MB_LANCA = 270, MB = 560, R_LUA = 25
const LUAR = rampa('#ffffff', '#ffdcf2', '#c9a4f5', '#4a3a9c')
const PEROLA: Tons = ['#3a2a63', '#a287cf', '#f3cfe6', '#fff6fb']
const PELE_MOON: Pele = {
  contorno: PEROLA[0], base: '#c9a4f5', meio: PEROLA[2], nucleo: PEROLA[3], estrela: '#ffdcf2', particula: 'estrela',
  acento: [PEROLA[1], '#7560ad', '#f79acb'],
}
/** [longitude, latitude, raio] de cada cratera na esfera. */
const CRATERAS = [[0.2, -0.35, 0.24], [1.3, 0.3, 0.3], [2.3, -0.5, 0.18], [3.1, 0.15, 0.27], [4.2, -0.2, 0.2], [5.1, 0.45, 0.25], [5.7, -0.6, 0.15], [2.6, 0.7, 0.16], [0.7, 0.75, 0.14]] as const
/** A lua: esfera com terminador, mares e crateras que giram com ela. */
function lua(ctx: Ctx, p: Ponto, R: number, giro: number): void {
  if (R < 2) return
  const bola = (cor: string, x: number, y: number, r: number) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(p.x + x * R, p.y + y * R, r, 0, TAU); ctx.fill() }
  bola(PEROLA[0], 0, 0, R + 1.6)
  ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.clip()
  bola('#7560ad', 0, 0, R); bola(PEROLA[1], -0.1, -0.12, R * 0.98); bola(PEROLA[2], -0.2, -0.22, R * 0.92); bola(PEROLA[3], -0.34, -0.38, R * 0.55)
  for (const [lon, lat, r] of CRATERAS) {
    const c = Math.cos(lon + giro)
    if (c < 0.12) continue
    const x = p.x + Math.sin(lon + giro) * Math.cos(lat) * R, y = p.y + Math.sin(lat) * R
    // Beira clara embaixo a direita, buraco lavanda: a luz vem de cima e da esquerda.
    for (const [cor, o, k] of [[PEROLA[3], 0.05, 1.08], [PEROLA[1], 0, 1], ['#7560ad', -0.05, 0.6]] as const) { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(x + o * R, y + o * R, Math.max(0.5, r * R * c * k), r * R * k, 0, 0, TAU); ctx.fill() }
  }
  ctx.restore()
}
/** Onde ela nasce: de lado para o golpe, sempre do lado de cima, para nunca tapar o alvo. */
function berco({ origem, angulo }: Pick<ContextoVfx, 'origem' | 'angulo'>): Ponto {
  const n = angulo + (Math.sin(angulo + Math.PI / 2) <= 0.01 ? 1 : -1) * Math.PI / 2, q = polar(origem, n, 36)
  return { x: q.x, y: q.y - 14 }
}
function trajeto(c: ContextoVfx): { p: Ponto; u: number } {
  const b = berco(c), tras = polar(b, c.angulo + Math.PI, 13), u = rampaDoTempo(c.ms, MB_LANCA, MB) ** 1.9
  if (c.ms < MB_LANCA) return { p: mistura(b, tras, saida(rampaDoTempo(c.ms, 0, MB_LANCA))), u: 0 }
  const m = polar(mistura(tras, c.alvo, 0.4), Math.atan2(b.y + 14 - c.origem.y, b.x - c.origem.x), 14), v = 1 - u
  return { p: { x: tras.x * v * v + 2 * m.x * u * v + c.alvo.x * u * u, y: tras.y * v * v + 2 * m.y * u * v + c.alvo.y * u * u }, u }
}
function petala(ctx: Ctx, p: Ponto, a: number, L: number, w: number): void {
  if (L < 3 || w < 1) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a)
  for (const [cor, k, e] of [[PEROLA[0], 1, 1.4], ['#f79acb', 1, 0], [PEROLA[2], 0.8, 0], [PEROLA[3], 0.5, 0]] as const) {
    const l = L * k + e, m = w * k + e
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-e, 0); ctx.bezierCurveTo(l * 0.3, -m * 1.1, l * 0.85, -m * 1.1, l, -m * 0.12); ctx.lineTo(l * 0.9, 0); ctx.lineTo(l, m * 0.12); ctx.bezierCurveTo(l * 0.85, m * 1.1, l * 0.3, m * 1.1, -e, 0); ctx.fill()
  }
  ctx.restore()
}

function moonblast(c: ContextoVfx): void {
  const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), semA = sortear(rng, 16 * POR_AGULHA)
  if (ms < MB + 25) {
    const { p, u } = trajeto(c), aperta = 1 + 0.06 * Math.sin(Math.min(1, ms / MB_LANCA) * Math.PI)
    if (u > 0.03) {
      const tras = trajeto({ ...c, ms: Math.max(MB_LANCA, ms - 95) }).p, meio = trajeto({ ...c, ms: Math.max(MB_LANCA, ms - 48) }).p
      fita(ctx, [p, mistura(p, meio, 0.5), meio, mistura(meio, tras, 0.5), tras], R_LUA * 1.9, [[PEROLA[0], 1.06], [PEROLA[1], 0.98], ['#f79acb', 0.72], [PEROLA[2], 0.42]], (q) => (1 - q) ** 0.8)
    }
    lua(ctx, p, R_LUA * aperta, 0.4 + ms * 0.0016 + u * 3.4)
  }
  // Oito petalas de luar: abrem coladas no contato, soltam e giram para fora.
  const t = janela(ms, MB, 740)
  if (t !== null) for (const camada of [0, 1]) for (let i = 0; i < 8; i++) {
    const a = (i + camada * 0.5 + 0.25 + (sem[i + camada * 8 + 20] - 0.5) * 0.9 * t) / 8 * TAU + (camada ? -0.7 : 0.9) * t * t, abre = recuo(Math.min(1, t * 5)), solta = limitar((t - 0.2) / 0.8), some = 1 - entrada(limitar((t - 0.3) / 0.7))
    petala(ctx, polar(alvo, a, 7 + 9 * camada + 54 * saida(solta) * em(sem[i + camada * 8], 0.45, 1.08), 0.88), a + (sem[i + 16] - 0.5) * 3 * solta, (camada ? 30 : 42) * abre * some, (camada ? 7 : 10) * some)
  }
  // Cascas da lua, que caem com a face de fora ainda clara.
  for (let i = 0; i < 9; i++) {
    const u = (ms - MB) / 760
    if (u < 0 || u >= 1) break
    const a = i / 9 * TAU + sem[i + 30], v = em(sem[i + 40], 46, 84), r = em(sem[i + 50], 4.5, 8.5) * (1 - u ** 3), q = { x: alvo.x + Math.cos(a) * v * saida(u), y: alvo.y + Math.sin(a) * v * 0.7 * saida(u) - 22 * u + 58 * u * u }, g = a + u * 5 * (i % 2 ? 1 : -1)
    fita(ctx, Array.from({ length: 9 }, (_, j) => polar(q, g + (j / 8 - 0.5) * 2.5, r)), r * 1.1, [[PEROLA[0], 1.4], [PEROLA[1], 1], [PEROLA[3], 0.5]])
  }
  agulhas(ctx, alvo, (ms - MB) / 220, semA, 78, ['#f79acb', '#fff6fb'], 0, TAU, 0.88)
}

const MOONBLAST = magnifico({
  desenhar: moonblast, pele: PELE_MOON, duracao: 1150, cauda: 1050, impactos: [MB],
  margem: { cima: 92, baixo: 88, lados: 92 },
  luz: (c) => {
    const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 34 * 4)
    if (ms < MB) {
      const { p, u } = trajeto(c)
      halo(ctx, p, R_LUA, R_LUA * 2.3, LUAR, 0.25, 0.75)
      // Po de prata que a lua larga pelo caminho.
      for (let i = 0; i < 12 && u > 0; i++) { const q = trajeto({ ...c, ms: Math.max(MB_LANCA, ms - 25 - i * 13) }).p; cintila(ctx, { x: q.x + (sem[i] - 0.5) * 40, y: q.y + (sem[i + 20] - 0.5) * 40 }, 5.5 * (1 - i / 13) * em(sem[i + 40], 0.5, 1), luzDe(LUAR, i / 12, 0.95)) }
    }
    const t = janela(ms, MB, 300), o = janela(ms, MB, 560)
    if (t !== null) clarao(ctx, alvo, 66, 60, LUAR, 0.12 + t * 0.6, 0.85 * (1 - t) ** 2.2)
    if (o !== null) onda(ctx, alvo, 86, o, 12, LUAR, 0.8, 0.88)
    // Poeira prateada: explode, para no ar e desce devagar cintilando.
    for (let i = 0; i < 34; i++) {
      const u = janela(ms, MB + sem[i * 4] * 90, em(sem[i * 4 + 1], 900, 1500))
      if (u === null) continue
      const a = i * 2.4, d = em(sem[i * 4 + 2], 22, 82) * saida(Math.min(1, u * 2.6)), pisca = 0.55 + 0.45 * Math.sin(ms * 0.016 + i * 2.3)
      cintila(ctx, { x: alvo.x + Math.cos(a) * d + Math.sin(ms * 0.003 + i) * 4, y: alvo.y + Math.sin(a) * d * 0.75 + 26 * u * u }, em(sem[i * 4 + 3], 2.4, 6) * pisca * (1 - u) ** 0.6, luzDe(LUAR, u * 0.8, 1 - u ** 2))
    }
  },
  palco: {
    antecipa: ({ ctx, ms, duracao, ...c }) => {
      const t = ms / duracao, b = berco(c)
      lua(ctx, { x: b.x, y: b.y + 14 * (1 - saida(t)) }, R_LUA * saida(rampaDoTempo(t, 0.05, 0.95)), 0.4 - 1.6 * (1 - t))
    },
    antecipaLuz: ({ ctx, ms, duracao, rng, ...c }) => {
      const sem = sortear(rng, 30), t = ms / duracao, b = berco(c), R = R_LUA * saida(rampaDoTempo(t, 0.05, 0.95)), p = { x: b.x, y: b.y + 14 * (1 - saida(t)) }
      if (R > 2) halo(ctx, p, R, R * 2.3, LUAR, 0.25, 0.75 * t)
      clarao(ctx, c.origem, 22, 24, LUAR, 0.55, 0.45 * t)
      for (let i = 0; i < 10; i++) { const u = (t * 1.7 + sem[i]) % 1, a = sem[i + 10] * TAU + u * 1.4; cintila(ctx, polar(p, a, 54 - 26 * u), 4.6 * Math.sin(Math.PI * u) * Math.min(1, t * 2), luzDe(LUAR, 0.2, 0.9)) }
    },
    chao: (c) => {
      const { ctx, ms, alvo, rng } = c, sem = sortear(rng, 60), p = pe(alvo), k = saida(rampaDoTempo(ms, MB, MB + 110)) * (1 - rampaDoTempo(ms, 1850, 2250))
      if (ms < MB) { const { p: q, u } = trajeto(c); sombra(ctx, { x: q.x, y: em(u, c.origem.y + 16, p.y + 2) }, 15 + 7 * u, '#3a2a63'); return }
      if (k <= 0.02) return
      // Terreno lunar: uma cratera grande e as filhas em volta.
      for (let i = 0; i < 6; i++) cratera(ctx, polar(p, i / 6 * TAU + 0.5 + sem[i] * 0.7, em(sem[i + 6], 38, 56), 0.5), em(sem[i + 12], 5, 12), k, sem.slice(i), [PEROLA[0], '#7560ad', PEROLA[1], PEROLA[2]])
      cratera(ctx, p, 28, k, sem.slice(11), [PEROLA[0], '#7560ad', PEROLA[1], PEROLA[2]])
    },
    chaoLuz: ({ ctx, ms, alvo }) => { const t = janela(ms, MB, 1300); if (t !== null) clarao(ctx, pe(alvo), 70, 31, LUAR, 0.4 + t * 0.4, 0.8 * (1 - t)) },
    duracaoDoChao: 2250, margemDoChao: { cima: 38, baixo: 38, lados: 78 },
    cena: (ms) => ms < 0
      ? { escuro: 0.6 * rampaDoTempo(ms, -500, -40), tinta: '#120a34' }
      : { escuro: 0.6 * (1 - rampaDoTempo(ms, 850, 1450)), tinta: '#120a34', tremor: ms < MB ? 0 : 4.6 * batida(ms, MB, 500), clarao: 0.38 * batida(ms, MB, 170), corDoClarao: '#ffdcf2' },
  },
})

export const CEU: Familia = { single: { sky_attack: SKY_ATTACK, doom_desire: DOOM_DESIRE, moonblast: MOONBLAST }, area: {} }
