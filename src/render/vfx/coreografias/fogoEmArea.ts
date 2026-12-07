// FOGO EM AREA refeito no MODELO DE CAMADAS DO EFFEKSEER (07/12/2026).
//
// Pedido do dono: pegar os golpes de fogo em area e recriar do zero usando o
// Effekseer (github.com/effekseer/Effekseer) como base. Decisoes dele:
//   - o Effekseer entra como MODELO, nao como runtime: o jogo continua Canvas 2D,
//     sem WebGL nem WASM; o que se traz e o jeito de montar um efeito;
//   - estilo "o que o Effekseer faz melhor": luz empilhada em blend aditivo;
//   - lote 1: Incinerate (T1), Heat Wave (T2), Eruption (T3) e Lava Plume.
//
// O MODELO: no Effekseer um efeito e uma ARVORE DE NOS, cada no um emissor com
// vida, curva de escala, cor pela vida e um modo de blend. Aqui cada golpe e uma
// lista de nos com tempo proprio (`janela`), em duas camadas:
//
//   corpo (desenhar)  blend NORMAL, pixelizado: linguas de fogo com contorno
//                     escuro (campoDeFogo), lava, fumaca, brasas. E o que le
//                     em cima da grama (o contorno ficou por isso, 28/09).
//   luz   (luz)       blend ADD, sem pixelizar (luz.ts): clarao no chao, onda
//                     de choque, pilar, rastro de cometa, fagulhas esticadas,
//                     halo nos focos. E o que da o brilho "de motor".
//
// Regras do dono que continuam valendo: area mostra o ALCANCE pela borda
// pegando fogo (29/09); nada desenhado no chao por baixo dos corpos no corpo
// pixelizado (a marca cobria as pernas — a luz soma, nao cobre).
//
// Os instantes de impacto sao os mesmos das versoes anteriores de proposito: a
// tabela gerada do motor (impactosDosGolpes) nao muda, e o servidor tambem nao.
import { fagulhasEmTraco, POR_FAGULHA } from '../acabamento'
import { entrada, limitar, saida } from '../primitivas'
import type { ContextoVfx, EntradaDeCoreografia, Pele, Ponto } from '../tipos'
import { ANGULO_DOURADO, escalaDaArea, interior, noChao } from './comum'
import {
  bolaDeFogo, CIMA, em, emitir, fumacaDoFim, incendio, LIMIAR_BRANCO_DA_AREA, linha,
  pintarBrasas, pintarChamas, pintarFumacaComBrasa, POR_CHAMA, sortear, TAU, type Viva,
} from './fogo'

// ---------------------------------------------------------------------------
// Tempo dos nos
// ---------------------------------------------------------------------------

/** Progresso 0..1 de um no que vive de `t0` por `dura` ms, ou null fora dele. */
function janela(ms: number, t0: number, dura: number): number | null {
  const t = (ms - t0) / dura
  return t < 0 || t > 1 ? null : t
}
/** Curva sobe-e-desce do Effekseer ("fade in / fade out") em 0..1. */
const sobeDesce = (t: number, sobe = 0.15, desce = 0.5) =>
  t < sobe ? t / sobe : t > 1 - desce ? (1 - t) / desce : 1

// ---------------------------------------------------------------------------
// Nos de LUZ (blend aditivo) — desenhados no buffer de luz.ts
// ---------------------------------------------------------------------------

/**
 * Teto da luz somada. Aditivo em cima de GRAMA soma verde: com 1,0 o clarao
 * virava disco branco-limao (primeira prova no lab, 07/12). O fundo da hunt e
 * claro; o Effekseer costuma rodar em fundo escuro.
 */
const INTENSIDADE = 0.55
/** Cor pela vida do fogo do Effekseer: branco -> amarelo -> laranja -> vermelho. */
const QUENTE = [[255, 250, 225], [255, 226, 120], [255, 140, 30], [200, 40, 12]] as const
function corDaVida(f: number, a: number): string {
  const x = limitar(f) * (QUENTE.length - 1), i = Math.min(QUENTE.length - 2, Math.floor(x)), u = x - i
  const c = QUENTE[i], d = QUENTE[i + 1]
  return `rgba(${(c[0] + (d[0] - c[0]) * u) | 0},${(c[1] + (d[1] - c[1]) * u) | 0},${(c[2] + (d[2] - c[2]) * u) | 0},${limitar(a * INTENSIDADE).toFixed(3)})`
}

/**
 * CLARAO: luz redonda achatada no chao (ou no ar), degrade do miolo pra fora.
 * `f` = idade da cor (0 branco, 1 vermelho), `a` = intensidade.
 */
function clarao(ctx: CanvasRenderingContext2D, p: Ponto, rx: number, ry: number, f: number, a: number): void {
  if (a <= 0.01 || rx < 1) return
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, corDaVida(f, a))
  g.addColorStop(0.45, corDaVida(f + 0.25, a * 0.55))
  g.addColorStop(1, corDaVida(f + 0.5, 0))
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill()
  ctx.restore()
}

/**
 * ONDA DE CHOQUE no chao (tutorial 06 do Effekseer: anel que abre com easing e
 * afina). `t` 0..1 da vida; o raio abre com `saida`, a espessura e o brilho caem.
 */
function onda(ctx: CanvasRenderingContext2D, centro: Ponto, R: number, t: number, grosso: number, a = 1): void {
  const r = R * saida(t)
  if (r < 2) return
  const brilho = a * (1 - entrada(t))
  ctx.save()
  ctx.translate(centro.x, centro.y)
  ctx.scale(1, 0.45)
  // Duas passadas: a larga e fraca (o halo) e a fina e quente (a frente).
  for (const [k, al, f] of [[1, 0.3, 0.6], [0.3, 0.9, 0.3]] as const) {
    ctx.strokeStyle = corDaVida(f + t * 0.4, brilho * al)
    ctx.lineWidth = Math.max(1, grosso * k * (1 - t * 0.7)) / 0.45
    ctx.beginPath(); ctx.ellipse(0, 0, r, r, 0, 0, TAU); ctx.stroke()
  }
  ctx.restore()
}

/** PILAR de luz vertical (a coluna da erupcao vista por dentro). */
function pilar(ctx: CanvasRenderingContext2D, base: Ponto, altura: number, largura: number, a: number): void {
  if (a <= 0.01) return
  const g = ctx.createLinearGradient(base.x - largura, 0, base.x + largura, 0)
  g.addColorStop(0, corDaVida(0.6, 0)); g.addColorStop(0.5, corDaVida(0.05, a)); g.addColorStop(1, corDaVida(0.6, 0))
  ctx.fillStyle = g
  ctx.fillRect(base.x - largura, base.y - altura, largura * 2, altura)
  // Topo que se abre: um clarao no alto da coluna.
  clarao(ctx, { x: base.x, y: base.y - altura }, largura * 1.8, largura * 1.4, 0.2, a * 0.7)
}

/**
 * FAGULHAS ESTICADAS (renderer "Ribbon/Track" do Effekseer): cada uma e um
 * traco do tamanho da propria velocidade, com gravidade. `sem` = 4 por fagulha.
 */
const POR_FAISCA = 4
function faiscas(
  ctx: CanvasRenderingContext2D, ms: number, p: Ponto, t0: number, sem: readonly number[],
  dir: number, abre: number, vel: number, k = 1, vida = 420,
): void {
  ctx.lineCap = 'round'
  for (let i = 0; i + POR_FAISCA <= sem.length; i += POR_FAISCA) {
    const idade = ms - t0 - sem[i + 3] * 60
    if (idade < 0 || idade > vida) continue
    const f = idade / vida
    const a = dir + (sem[i] - 0.5) * abre, v = vel * em(sem[i + 1], 0.55, 1) * k
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v
    const g = 0.00045 * k
    const x = p.x + vx * idade, y = p.y + vy * idade + g * idade * idade
    // Fagulha que volta ao chao apaga (nao atravessa o chao da camera 3/4).
    if (y > p.y + 6) continue
    const cvx = vx, cvy = vy + 2 * g * idade
    const L = 26 * (1 - f * 0.6)
    ctx.strokeStyle = corDaVida(f * 0.9, 1 - entrada(f))
    ctx.lineWidth = em(sem[i + 2], 1, 1.8) * (1 - f * 0.5)
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - cvx * L, y - cvy * L); ctx.stroke()
  }
}

/** RASTRO DE COMETA: traco largo e degradado atras do que cai. */
function rastro(ctx: CanvasRenderingContext2D, cabeca: Ponto, cauda: Ponto, largura: number, a: number): void {
  const g = ctx.createLinearGradient(cabeca.x, cabeca.y, cauda.x, cauda.y)
  g.addColorStop(0, corDaVida(0, a)); g.addColorStop(0.3, corDaVida(0.35, a * 0.7)); g.addColorStop(1, corDaVida(0.8, 0))
  ctx.strokeStyle = g
  ctx.lineCap = 'round'
  ctx.lineWidth = largura
  ctx.beginPath(); ctx.moveTo(cabeca.x, cabeca.y); ctx.lineTo(cauda.x, cauda.y); ctx.stroke()
}

// ---------------------------------------------------------------------------
// Nos de CORPO (pixelizados)
// ---------------------------------------------------------------------------

/**
 * FRENTE DE CHAMAS: linguas que nascem na frente de uma onda que abre do centro
 * ate a borda (`t0` -> `t0 + dura`). Cada leva solta uma lingua por raio;
 * as de tras ficam queimando um pouco e apagam — a onda deixa rastro de fogo.
 */
function frenteDeChamas(
  ms: number, centro: Ponto, R: number, t0: number, dura: number, raios: number,
  passo: number, sem: readonly number[], k: number, inclina = 0,
): Viva[] {
  const out: Viva[] = []
  const levas = Math.ceil(dura / passo)
  for (let l = 0; l <= levas; l++) {
    const quando = t0 + l * passo
    if (quando > ms) break
    const d = R * saida(Math.min(1, (quando - t0) / dura)) * 0.97
    for (let j = 0; j < raios; j++) {
      const s0 = sem[(l * raios + j) % sem.length], s1 = sem[(l * raios + j * 7 + 3) % sem.length]
      const ang = (j + s0 * 0.6) / raios * TAU
      const p = noChao(centro, ang, d)
      const vida = em(s1, 240, 340), idade = ms - quando
      if (idade > vida) continue
      // Lingua sobe e, com `inclina`, deita pra fora (o bafo do Heat Wave).
      const fora = Math.atan2(Math.sin(ang) * 0.45, Math.cos(ang))
      const a = CIMA * (1 - inclina) + fora * inclina
      const v = 0.05 * k
      out.push({ x: p.x + Math.cos(a) * v * idade, y: p.y - 4 + Math.sin(a) * v * idade, r: em(s0, 3.2, 4.4) * k, f: idade / vida, ang: a, semente: s0 * 9 })
    }
  }
  return out
}

/** Borda pegando fogo: o alcance da area (regra do dono, 29/09). */
function borda(
  ms: number, centro: Ponto, R: number, t0: number, fecha: number, dura: number, n: number,
  sem: readonly number[], k: number, chamas: Viva[], brasas: Viva[],
): void {
  const por = 9 * POR_CHAMA
  for (let i = 0; i < n; i++) {
    const u = i / n
    const lado = Math.min(u, 1 - u) * 2
    const acende = t0 + lado * fecha
    const f = incendio(ms, noChao(centro, Math.PI / 2 + u * TAU, R * 0.97), acende, acende + dura, sem.slice(i * por, (i + 1) * por), k)
    chamas.push(...f.chamas); brasas.push(...f.brasas)
  }
}
const POR_FOCO_DA_BORDA = 9 * POR_CHAMA

/** Gota de LAVA: contorno escuro, corpo vermelho-escuro e miolo que esfria com `f`. */
function gotaDeLava(ctx: CanvasRenderingContext2D, p: Ponto, r: number, f: number, pele: Pele): void {
  const escuro = pele.acento?.[0] ?? pele.contorno
  ctx.fillStyle = escuro; ctx.beginPath(); ctx.arc(p.x, p.y, r + 1, 0, TAU); ctx.fill()
  ctx.fillStyle = f < 0.6 ? pele.base : pele.contorno; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill()
  if (f < 0.8) { ctx.fillStyle = f < 0.35 ? pele.nucleo : pele.meio; ctx.beginPath(); ctx.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.5, 0, TAU); ctx.fill() }
}

// ---------------------------------------------------------------------------
// A1 — INCINERATE (800 ms, bate aos 200)
// Faisca no pe de quem usa -> onda de choque rasteira com uma frente de chamas
// em cima -> a borda acende -> brasas.
// ---------------------------------------------------------------------------

const INC_ONDA = 60, INC_ABRE = 380

function incinerate(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, pele, rng } = c
  const k = escalaDaArea(R)
  const semFrente = sortear(rng, 64)
  const semBorda = sortear(rng, 16 * POR_FOCO_DA_BORDA)
  const semFagulhas = sortear(rng, 14 * POR_FAGULHA)
  const chamas = frenteDeChamas(ms, centro, R, INC_ONDA, INC_ABRE, 14, 34, semFrente, k * 0.8)
  const brasas: Viva[] = []
  borda(ms, centro, R, INC_ONDA + INC_ABRE * 0.8, 120, 240, 16, semBorda, k * 0.5, chamas, brasas)
  chamas.sort((p, q) => p.y - q.y)
  pintarChamas(ctx, chamas, pele, ms, LIMIAR_BRANCO_DA_AREA)
  fagulhasEmTraco(ctx, { x: centro.x, y: centro.y + 12 }, CIMA, 2.4, ms / 420, semFagulhas, pele, k * 0.8)
  pintarBrasas(ctx, brasas, pele)
}

function incinerateLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, rng } = c
  const k = escalaDaArea(R)
  const semFaiscas = sortear(rng, 18 * POR_FAISCA)
  const chao = { x: centro.x, y: centro.y + 12 }
  // Ignicao no pe: clarao branco curto.
  const ig = janela(ms, 0, 260)
  if (ig !== null) clarao(ctx, chao, 26 * k, 14 * k, ig * 0.6, sobeDesce(ig, 0.2, 0.7))
  // Onda de choque rasteira que carrega a frente de chamas.
  const t = janela(ms, INC_ONDA, INC_ABRE + 160)
  if (t !== null) onda(ctx, chao, R, Math.min(1, t * (INC_ABRE + 160) / INC_ABRE), 9 * k)
  // Brilho que a frente deixa no chao.
  const g = janela(ms, INC_ONDA, 640)
  if (g !== null) clarao(ctx, chao, R * saida(Math.min(1, g * 1.6)), R * 0.45 * saida(Math.min(1, g * 1.6)), 0.6, 0.3 * sobeDesce(g, 0.1, 0.6))
  faiscas(ctx, ms, chao, 160, semFaiscas, CIMA, Math.PI * 1.6, 0.22, k)
}

// ---------------------------------------------------------------------------
// A2 — HEAT WAVE (1500 ms, bate aos 350)
// Bafo quente: uma FAIXA de calor larga sai de quem usa e varre a area; as
// linguas deitam pra fora em cima dela; tremor de calor sobe; a borda acende;
// o chao fica em brasa e esfria.
// ---------------------------------------------------------------------------

const HW_SAI = 80, HW_VARRE = 760

function heatWave(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, pele, rng } = c
  const k = escalaDaArea(R)
  const semFrente = sortear(rng, 80)
  const semBorda = sortear(rng, 20 * POR_FOCO_DA_BORDA)
  const semFumaca = sortear(rng, 10 * POR_CHAMA)
  const chamas = frenteDeChamas(ms, centro, R, HW_SAI, HW_VARRE, 18, 40, semFrente, k * 0.85, 0.55)
  const brasas: Viva[] = []
  borda(ms, centro, R, HW_SAI + HW_VARRE * 0.85, 220, 420, 20, semBorda, k * 0.6, chamas, brasas)
  chamas.sort((p, q) => p.y - q.y)
  const fumaca = fumacaDoFim(ms, centro, 820, 1300, semFumaca, k * 1.2)
  pintarFumacaComBrasa(ctx, fumaca, pele)
  pintarChamas(ctx, chamas, pele, ms, LIMIAR_BRANCO_DA_AREA)
  pintarBrasas(ctx, brasas, pele)
}

function heatWaveLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, rng } = c
  const k = escalaDaArea(R)
  const semTremor = sortear(rng, 24 * 3)
  const chao = { x: centro.x, y: centro.y + 12 }
  // O bafo: anel LARGO e macio (o halo da onda) — e a faixa de calor.
  const t = janela(ms, HW_SAI, HW_VARRE + 200)
  if (t !== null) {
    const u = Math.min(1, t * (HW_VARRE + 200) / HW_VARRE)
    onda(ctx, chao, R, u, 30 * k, 0.6)
    onda(ctx, chao, R * 0.8, u, 12 * k, 0.35)
  }
  // Calor que fica no chao depois da passagem e esfria (cor anda pro vermelho).
  const g = janela(ms, HW_SAI + 120, 1250)
  if (g !== null) clarao(ctx, chao, R * 1.02, R * 0.47, 0.55 + g * 0.35, 0.3 * sobeDesce(g, 0.25, 0.6))
  // Tremor de calor: tracos curtos ondulando pra cima (a distorcao do Effekseer
  // sem ler o fundo — distorcao de verdade exige ler a tela, caro no Canvas 2D).
  ctx.lineWidth = 1
  for (let i = 0; i + 3 <= semTremor.length; i += 3) {
    const q = janela(ms, HW_SAI + 200 + semTremor[i + 2] * 700, 520)
    if (q === null) continue
    const p = noChao(centro, semTremor[i] * TAU, R * Math.sqrt(semTremor[i + 1]) * 0.9)
    const y = p.y - 6 - q * 26 * k
    ctx.strokeStyle = corDaVida(0.5, 0.35 * sobeDesce(q, 0.3, 0.5))
    ctx.beginPath()
    for (let s = 0; s <= 6; s++) {
      const x = p.x - 7 + s * 2.4, yy = y + Math.sin(s * 1.6 + ms / 60 + i) * 1.6
      if (s) ctx.lineTo(x, yy); else ctx.moveTo(x, yy)
    }
    ctx.stroke()
  }
}

// ---------------------------------------------------------------------------
// A3 — ERUPTION (1800 ms, bate de 500 a 1040, uma vez por bola)
// Carga: o chao embaixo de quem usa acende. Coluna de fogo com pilar de luz e
// onda de choque. Dez bolas-cometa caem pela area inteira (espiral de Vogel),
// cada uma com clarao, mini-onda e fagulhas onde pousa. Borda acende. Fumaca.
// ---------------------------------------------------------------------------

const ERUPCAO_BOLAS = 10
const ERUPCAO_SUBIDA = 260
/** Quando cada bola cai — os `impactos` do tier (mesmos instantes de antes). */
export const ERUPCAO_POUSOS = Array.from({ length: ERUPCAO_BOLAS }, (_, i) => 500 + i * 60)

/** Geometria da erupcao: sorteada na MESMA ordem no corpo e na luz. */
function pousosDaErupcao(centro: Ponto, R: number, sem: readonly number[]): Ponto[] {
  return Array.from({ length: ERUPCAO_BOLAS }, (_, i) => {
    const a = i * ANGULO_DOURADO + (sem[i * 2] - 0.5) * 0.5
    const d = R * 0.9 * Math.sqrt((i + 0.5 + (sem[i * 2 + 1] - 0.5) * 0.6) / ERUPCAO_BOLAS)
    return noChao(centro, a, d)
  })
}
const topoDaErupcao = (centro: Ponto, k: number): Ponto => ({ x: centro.x, y: centro.y - 44 * k })

function eruption(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, pele, rng } = c
  const k = escalaDaArea(R)
  const semAlvos = sortear(rng, ERUPCAO_BOLAS * 2)
  const semColuna = sortear(rng, 30 * POR_CHAMA)
  const semBolas = Array.from({ length: ERUPCAO_BOLAS }, () => sortear(rng, 10 * POR_CHAMA))
  const semFogo = Array.from({ length: ERUPCAO_BOLAS }, () => sortear(rng, 6 * POR_CHAMA))
  const semFumaca = sortear(rng, 12 * POR_CHAMA)
  const semBorda = sortear(rng, 18 * POR_FOCO_DA_BORDA)
  const semFagulhas = Array.from({ length: ERUPCAO_BOLAS }, () => sortear(rng, 5 * POR_FAGULHA))
  const chao = { x: centro.x, y: centro.y + 12 }
  const topo = topoDaErupcao(centro, k)
  const pousos = pousosDaErupcao(centro, R, semAlvos)

  // Coluna: linguas rapidas pra cima, com arrasto (a lava subindo).
  const chamas = emitir(ms, 120, 560, 22, 2, semColuna, POR_CHAMA, s => {
    const a = CIMA + em(s[0], -0.1, 0.1), v = em(s[1], 0.22, 0.32) * k
    return { x: chao.x + em(s[2], -3, 3) * k, y: chao.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, arrasto: 0.975, vida: em(s[3], 380, 520), r: em(s[4], 3.4, 4.6) * k }
  })
  const brasas: Viva[] = []
  for (let i = 0; i < ERUPCAO_BOLAS; i++) {
    const sai = ERUPCAO_SUBIDA + i * 60, cai = ERUPCAO_POUSOS[i]
    const trajeto = linha(topo, pousos[i], 24 * k)
    chamas.push(...bolaDeFogo(ms, sai, cai, t => trajeto((t - sai) / (cai - sai)), 3.2 * k, semBolas[i]))
    const f = incendio(ms, { x: pousos[i].x, y: pousos[i].y - 6 }, cai, cai + 220, semFogo[i], k * 0.8)
    chamas.push(...f.chamas); brasas.push(...f.brasas)
  }
  borda(ms, centro, R, ERUPCAO_POUSOS[0], 300, 520, 18, semBorda, k * 0.6, chamas, brasas)
  chamas.sort((p, q) => p.y - q.y)
  const fumaca = fumacaDoFim(ms, topo, 480, 1100, semFumaca, k * 1.3)
  pintarFumacaComBrasa(ctx, fumaca, pele)
  pintarChamas(ctx, chamas, pele, ms, LIMIAR_BRANCO_DA_AREA)
  pousos.forEach((p, i) => fagulhasEmTraco(ctx, p, CIMA, 1.3, (ms - ERUPCAO_POUSOS[i]) / 360, semFagulhas[i], pele, k * 0.45))
  pintarBrasas(ctx, brasas, pele)
}

function eruptionLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, rng } = c
  const k = escalaDaArea(R)
  const semAlvos = sortear(rng, ERUPCAO_BOLAS * 2)
  const semFaiscas = Array.from({ length: ERUPCAO_BOLAS }, () => sortear(rng, 6 * POR_FAISCA))
  const semColuna = sortear(rng, 14 * POR_FAISCA)
  const chao = { x: centro.x, y: centro.y + 12 }
  const topo = topoDaErupcao(centro, k)
  const pousos = pousosDaErupcao(centro, R, semAlvos)

  // Carga: o chao embaixo de quem usa acende e pulsa.
  const carga = janela(ms, 0, 700)
  if (carga !== null) {
    const pulso = 0.8 + 0.2 * Math.sin(ms / 35)
    clarao(ctx, chao, (14 + 30 * saida(Math.min(1, carga * 2))) * k, (8 + 14 * saida(Math.min(1, carga * 2))) * k, 0.3, 0.8 * pulso * sobeDesce(carga, 0.3, 0.4))
  }
  // Pilar de luz da coluna + onda de choque quando ela estoura.
  const col = janela(ms, 120, 620)
  if (col !== null) pilar(ctx, chao, (chao.y - topo.y) * saida(Math.min(1, col * 2.5)), 8 * k, 0.75 * sobeDesce(col, 0.1, 0.5))
  const choque = janela(ms, 140, 600)
  if (choque !== null) onda(ctx, chao, R * 0.75, choque, 14 * k, 0.8)
  faiscas(ctx, ms, chao, 140, semColuna, CIMA, 0.9, 0.3, k, 520)
  // Cometas: rastro + cabeca acesa; no pouso, clarao + mini-onda + fagulhas.
  for (let i = 0; i < ERUPCAO_BOLAS; i++) {
    const sai = ERUPCAO_SUBIDA + i * 60, cai = ERUPCAO_POUSOS[i]
    const trajeto = linha(topo, pousos[i], 24 * k)
    const voo = janela(ms, sai, cai - sai)
    if (voo !== null) {
      const cab = trajeto(voo), cau = trajeto(Math.max(0, voo - 0.35))
      rastro(ctx, cab, cau, 5 * k, 0.8)
      clarao(ctx, cab, 9 * k, 9 * k, 0, 0.9)
    }
    const pouso = janela(ms, cai, 420)
    if (pouso !== null) {
      clarao(ctx, pousos[i], 22 * k * saida(Math.min(1, pouso * 3)), 11 * k * saida(Math.min(1, pouso * 3)), 0.2 + pouso * 0.6, 0.85 * (1 - pouso))
      onda(ctx, pousos[i], 18 * k, pouso, 4 * k, 0.55)
    }
    faiscas(ctx, ms, pousos[i], cai, semFaiscas[i], CIMA, 2.2, 0.16, k * 0.8, 360)
  }
  // O chao inteiro em brasa depois das bolas, esfriando.
  const resto = janela(ms, 560, 1150)
  if (resto !== null) clarao(ctx, chao, R * 1.02, R * 0.47, 0.55 + resto * 0.35, 0.28 * sobeDesce(resto, 0.25, 0.65))
}

// ---------------------------------------------------------------------------
// LAVA PLUME (1100 ms, bate aos 220) — efeito proprio, fora da familia Explosao
// "Torches everything around it in an inferno of scarlet flames."
// Respiros de lava se abrem pelo chao da area (do centro pra fora); cada um
// cospe um geiser de gotas de lava que sobem e caem de volta, com chama
// escarlate em volta. Luz vermelha no respiro, fagulhas, chao em brasa.
// ---------------------------------------------------------------------------

const LP_CONTATO = 220
const LP_RESPIROS = 11

const LAVA: Pele = {
  contorno: '#3a0806', base: '#c81e10', meio: '#ff5a1a', nucleo: '#ffd27a', estrela: '#ff5a1a', particula: 'chama',
  acento: ['#1e1a22', '#3e3844', '#5e5766'],
}

/** Quando o respiro `i` (a distancia `d`) abre: do centro pra borda. */
const abreEm = (d: number, R: number) => LP_CONTATO - 140 + (d / R) * 220

function lavaPlume(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, rng } = c
  const pele = LAVA
  const k = escalaDaArea(R)
  const respiros = interior(centro, R, LP_RESPIROS, 0.4)
  const semFogo = respiros.map(() => sortear(rng, 8 * POR_CHAMA))
  const semGotas = respiros.map(() => sortear(rng, 5 * 3))
  const semBorda = sortear(rng, 16 * POR_FOCO_DA_BORDA)
  const chamas: Viva[] = [], brasas: Viva[] = []
  respiros.forEach(({ p, d }, i) => {
    const t0 = abreEm(d, R)
    const f = incendio(ms, { x: p.x, y: p.y - 4 }, t0, t0 + 300, semFogo[i], k * 0.75)
    chamas.push(...f.chamas); brasas.push(...f.brasas)
  })
  borda(ms, centro, R, LP_CONTATO + 120, 200, 320, 16, semBorda, k * 0.55, chamas, brasas)
  chamas.sort((p, q) => p.y - q.y)
  pintarChamas(ctx, chamas, pele, ms, LIMIAR_BRANCO_DA_AREA)
  // Geiser: 5 gotas por respiro em balistica (sobe, cai de volta, esfria).
  respiros.forEach(({ p, d }, i) => {
    const t0 = abreEm(d, R) + 40
    const s = semGotas[i]
    for (let j = 0; j < 5; j++) {
      const idade = ms - t0 - j * 35
      const vida = em(s[j * 3], 480, 640)
      if (idade < 0 || idade > vida) continue
      const vx = em(s[j * 3 + 1], -0.05, 0.05) * k, vy = -em(s[j * 3 + 2], 0.2, 0.28) * k
      const g = 0.0009 * k
      const x = p.x + vx * idade, y = p.y - 6 + vy * idade + g * idade * idade
      if (y > p.y) continue
      gotaDeLava(ctx, { x, y }, em(s[j * 3 + 2], 1.4, 2.2) * k * 0.8, idade / vida, pele)
    }
  })
  pintarBrasas(ctx, brasas, pele)
}

function lavaPlumeLuz(c: ContextoVfx): void {
  const { ctx, ms, alvo: centro, raio: R, rng } = c
  const k = escalaDaArea(R)
  const respiros = interior(centro, R, LP_RESPIROS, 0.4)
  const semFaiscas = respiros.map(() => sortear(rng, 4 * POR_FAISCA))
  const chao = { x: centro.x, y: centro.y + 12 }
  respiros.forEach(({ p, d }, i) => {
    const t0 = abreEm(d, R)
    // O respiro acende vermelho por baixo antes do geiser (aviso), estoura e esfria.
    const v = janela(ms, t0 - 80, 620)
    if (v !== null) clarao(ctx, p, 16 * k, 8 * k, 0.45 + v * 0.4, 0.9 * sobeDesce(v, 0.2, 0.6))
    const col = janela(ms, t0, 300)
    if (col !== null) pilar(ctx, p, 30 * k * saida(Math.min(1, col * 2)), 3.5 * k, 0.5 * (1 - col))
    faiscas(ctx, ms, { x: p.x, y: p.y - 4 }, t0, semFaiscas[i], CIMA, 1.2, 0.2, k * 0.8, 380)
  })
  const g = janela(ms, LP_CONTATO, 820)
  if (g !== null) clarao(ctx, chao, R * 1.02, R * 0.47, 0.55 + g * 0.35, 0.3 * sobeDesce(g, 0.2, 0.6))
}

// ---------------------------------------------------------------------------

/** Nome do golpe-vitrine de cada tier de area (o que o lab mostra). */
export const VITRINE_DO_FOGO_EM_AREA = { 1: 'incinerate', 2: 'heat_wave', 3: 'eruption' } as const

export const FOGO_AREA: Record<1 | 2 | 3, EntradaDeCoreografia> = {
  1: { desenhar: incinerate, luz: incinerateLuz, duracao: { 1: 800 }, alcance: 60, margem: { cima: 40, baixo: 50, lados: 40 }, impactos: { 1: [200] } },
  2: { desenhar: heatWave, luz: heatWaveLuz, duracao: { 2: 1500 }, alcance: 132, margem: { cima: 62, baixo: 30, lados: 30 }, impactos: { 2: [350] } },
  3: { desenhar: eruption, luz: eruptionLuz, duracao: { 3: 1800 }, alcance: 264, margem: { cima: 84, baixo: 40, lados: 32 }, impactos: { 3: ERUPCAO_POUSOS } },
}

const TIERS = [1, 2, 3, 4] as const
/** Golpes de fogo em area com efeito proprio (fora da vitrine do tier). */
export const FOGO_EM_AREA_POR_GOLPE: Record<string, EntradaDeCoreografia> = {
  lava_plume: {
    desenhar: lavaPlume, luz: lavaPlumeLuz, pele: LAVA,
    duracao: Object.fromEntries(TIERS.map(t => [t, 1100])),
    impactos: Object.fromEntries(TIERS.map(t => [t, [LP_CONTATO]])),
    alcance: 60, margem: { cima: 70, baixo: 24, lados: 24 },
  },
}
