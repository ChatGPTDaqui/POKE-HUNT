// Os desenhos, um por par vaga + nome. Todos sao LACO em funcao de `t` (nada
// tem fim: quem decide quando acaba e o estado) e deterministicos.
//
// Coordenada LOCAL: origem no pe do POKE, 1 unidade = 1 pixel do sprite.
// Cada desenho roda duas vezes, uma ATRAS do corpo (`frente: false`) e outra na
// FRENTE: o que orbita passa por tras de verdade.
//
// Contorno escuro em toda forma cheia: sem ele o efeito some na grama (a mesma
// licao do fogo, render/vfx/campoDeFogo.ts).
import type { Pele } from '../vfx/tipos'
import { DESENHOS_DA_CONDICAO } from './condicoes'
import { carimbarSigilo } from './sigilos'
import type { Corpo, Vaga } from './tipos'

type Ctx = CanvasRenderingContext2D
export interface Traco {
  c: Corpo
  /** Segundos, em passos de `PASSO_MS`. */
  t: number
  /** 1 a 3. */
  f: number
  /** 0 a 1: entrada e saida. Multiplica TAMANHO, nao so opacidade. */
  k: number
  pele: Pele
  frente: boolean
}

const TAU = Math.PI * 2
const fr = (v: number) => v - Math.floor(v)
/** Numero fixo por indice, 0..1: variedade sem sorteio. */
const acaso = (i: number, sal = 0) => fr(Math.sin(i * 127.1 + sal * 311.7) * 43758.5453)

function poligono(ctx: Ctx, pontos: readonly (readonly [number, number])[], cor: string, contorno?: string): void {
  ctx.beginPath()
  pontos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  if (contorno) { ctx.strokeStyle = contorno; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke() }
  ctx.fillStyle = cor
  ctx.fill()
}

/** Ponto quadrado de `n` px com contorno: a unidade minima que se le na grama. */
function pixel(ctx: Ctx, x: number, y: number, n: number, cor: string, contorno?: string): void {
  const px = Math.round(x - n / 2), py = Math.round(y - n / 2)
  if (contorno) { ctx.fillStyle = contorno; ctx.fillRect(px - 1, py, n + 2, n); ctx.fillRect(px, py - 1, n, n + 2) }
  ctx.fillStyle = cor
  ctx.fillRect(px, py, n, n)
}

function arco(ctx: Ctx, x: number, y: number, rx: number, ry: number, a0: number, a1: number, cor: string, w: number, contorno?: string): void {
  ctx.lineCap = 'butt'
  for (const [estilo, largura] of [[contorno, w + 2], [cor, w]] as const) {
    if (!estilo) continue
    ctx.strokeStyle = estilo; ctx.lineWidth = largura
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, a0, a1); ctx.stroke()
  }
}

/** Meia elipse de tras (cima) ou da frente (baixo): o anel abraca o corpo. */
function meiaVolta(frente: boolean): [number, number] {
  return frente ? [0, Math.PI] : [Math.PI, TAU]
}

/** Lingua curva: base larga, ponta inclinada. */
function lingua(ctx: Ctx, x: number, y: number, w: number, h: number, pende: number, cor: string): void {
  ctx.beginPath()
  ctx.moveTo(x - w, y)
  ctx.quadraticCurveTo(x - w * 0.9, y - h * 0.55, x + pende, y - h)
  ctx.quadraticCurveTo(x + w * 1.1, y - h * 0.45, x + w, y)
  ctx.quadraticCurveTo(x, y + w * 0.9, x - w, y)
  ctx.fillStyle = cor
  ctx.fill()
}

/** Pontos que sobem em volta do corpo e somem. */
function subir(tr: Traco, n: number, cada: (x: number, y: number, vida: number, i: number) => void, ritmo = 0.8): void {
  const { c, t, k } = tr
  for (let i = 0; i < n; i++) {
    const vida = fr(t * ritmo + acaso(i))
    const lado = (acaso(i, 1) * 2 - 1) * (c.meia + 4)
    cada(lado + Math.sin(t * 3 + i * 2) * 1.5, -vida * (c.alt + 8) * k, vida, i)
  }
}

/** Pontos que caem pela frente do corpo. */
function cair(tr: Traco, n: number, cada: (x: number, y: number, vida: number, i: number) => void, ritmo = 0.75): void {
  const { c, t } = tr
  for (let i = 0; i < n; i++) {
    const vida = fr(t * ritmo + i / n)
    // Pelos lados: no meio cobriria o rosto.
    const x = (i % 2 ? 1 : -1) * (0.5 + 0.55 * ((i * 0.618) % 1)) * c.meia
    cada(x, -c.alt * 0.82 * (1 - vida * vida), vida, i)
  }
}

/** N pecas em orbita; so desenha as da metade pedida (frente ou tras). */
function orbitar(tr: Traco, n: number, raio: number, altura: number, giro: number, cada: (x: number, y: number, a: number, i: number) => void, achata = 0.28): void {
  for (let i = 0; i < n; i++) {
    const a = tr.t * giro + (i / n) * TAU
    if (Math.sin(a) >= 0 !== tr.frente) continue
    cada(Math.cos(a) * raio, altura + Math.sin(a) * raio * achata, a, i)
  }
}

const hexagono = (x: number, y: number, r: number, achata = 1): [number, number][] =>
  Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * TAU + Math.PI / 6) * r * achata, y + Math.sin((i / 6) * TAU + Math.PI / 6) * r])

/** Domo: arco inteiro por tras e so a borda de baixo na frente, pra nao lavar o POKE. */
function domo(ctx: Ctx, tr: Traco, w: number, folga = 5): void {
  const { c, k, pele, frente } = tr
  const cy = -c.alt * 0.46, rx = (c.meia + folga) * k, ry = (c.alt * 0.56 + folga) * k
  arco(ctx, 0, cy, rx, ry, ...meiaVolta(frente), pele.meio, w, pele.contorno)
  if (!frente) arco(ctx, 0, cy, rx - 1, ry - 1, Math.PI * 1.15, Math.PI * 1.45, pele.nucleo, 1)
}

/** Parede de vidro dos dois lados do corpo. */
function parede(ctx: Ctx, { c, t, k, pele, frente }: Traco, folga: number): void {
  const x = (frente ? 1 : -1) * (c.meia + folga), y0 = -c.alt * 0.92 * k, y1 = 2
  ctx.save()
  ctx.globalAlpha *= 0.62
  poligono(ctx, [[x - 2.5, y0 + 3], [x + 2.5, y0 - 1], [x + 2.5, y1 - 2], [x - 2.5, y1 + 2]], pele.base)
  ctx.restore()
  ctx.strokeStyle = pele.contorno; ctx.lineWidth = 2.6; ctx.stroke()
  ctx.strokeStyle = pele.meio; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.fillStyle = pele.nucleo; ctx.fillRect(x - 2, y0 + (y1 - y0) * fr(t * 0.5 + (frente ? 0 : 0.5)), 4, 2)
}

type Desenho = (ctx: Ctx, tr: Traco) => void

export const DESENHOS: Record<Exclude<Vaga, 'orbita'>, Record<string, Desenho>> = {
  // ATRAS DO CORPO ----------------------------------------------------------------
  aura: {
    // Blaze, Guts, Endure: brasas que sobem rente ao corpo.
    chama: (ctx, tr) => subir(tr, 5, (x, y, v, i) => { if ((i % 2 === 0) === tr.frente) pixel(ctx, x, y, v < 0.6 ? 2 : 1, i % 2 ? tr.pele.nucleo : tr.pele.meio, tr.pele.contorno) }),
    // Solar Power: losangos de energia que piscam.
    essencia: (ctx, tr) => subir(tr, 5, (x, y, v, i) => {
      if ((i % 2 === 0) !== tr.frente) return
      const r = 1 + 2.4 * Math.sin(v * Math.PI)
      poligono(ctx, [[x, y - r * 1.4], [x + r, y], [x, y + r * 1.4], [x - r, y]], i % 2 ? tr.pele.nucleo : tr.pele.meio, tr.pele.contorno)
    }, 0.55),
    // Torrent: ondas que incham em volta.
    mare(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      if (frente) return subir(tr, 4, (x, y) => pixel(ctx, x, y, 2, pele.nucleo, pele.contorno), 0.7)
      for (let i = 0; i < 3; i++) {
        const v = fr(t * 0.5 + i / 3)
        arco(ctx, 0, -c.alt * (0.15 + 0.75 * v), (c.meia + 5) * k, 6 * k, Math.PI, TAU, v < 0.5 ? pele.meio : pele.base, 2.4 * (1 - v) + 0.6, pele.contorno)
      }
    },
    // Overgrow: folhas que sobem girando.
    folhagem(ctx, tr) {
      const { pele, frente, t } = tr
      subir(tr, 8, (x, y, v, i) => {
        if ((i % 2 === 0) !== frente) return
        const a = t * 3 + i, r = 3.6 * Math.sin(v * Math.PI) + 0.6
        poligono(ctx, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.sin(a) * r * 0.5, y - Math.cos(a) * r * 0.5], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x - Math.sin(a) * r * 0.5, y + Math.cos(a) * r * 0.5]], i % 3 ? pele.meio : pele.base, pele.contorno)
      }, 0.6)
    },
    // Swarm: pontos que zanzam rapido, sem subir.
    enxame(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      for (let i = 0; i < 9; i++) {
        const a = t * (2.4 + acaso(i) * 2) + i * 1.7
        if (Math.sin(a) >= 0 !== frente) continue
        pixel(ctx, Math.cos(a) * (c.meia + 3 + 4 * acaso(i, 2)) * k, -c.alt * (0.2 + 0.75 * acaso(i, 3)) + Math.sin(t * 8 + i) * 2, 2, i % 2 ? pele.meio : pele.nucleo, pele.contorno)
      }
    },
    // Sand Force: poeira em espiral.
    redemoinho(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      const [a0] = meiaVolta(frente)
      for (let i = 0; i < 4; i++) {
        const v = i / 3, r = (c.meia * (0.75 + 0.5 * v) + 3) * k
        const g = fr(t * 0.9 + i * 0.3) * Math.PI
        arco(ctx, 0, -c.alt * v * 0.9 - 2, r, r * 0.26, a0 + Math.max(0, g - 0.9), a0 + g, i % 2 ? pele.meio : pele.base, 1.8, pele.contorno)
      }
    },
    // Destiny Bond, Grudge: fogo-fatuo escuro, lento, um de cada lado.
    sombras(ctx, tr) {
      const lento = { ...tr, t: tr.t * 0.45 }
      subir(lento, 4, (x, y, v, i) => {
        if ((i % 2 === 0) !== tr.frente || v > 0.9) return
        lingua(ctx, x, y, 3.4, 8 * Math.sin(v * Math.PI) + 2, 1.5, tr.pele.contorno)
        lingua(ctx, x, y - 1, 1.9, 5 * Math.sin(v * Math.PI) + 1, 1, tr.pele.meio)
      })
    },
  },

  // NOS PES -----------------------------------------------------------------------
  chao: {
    // Tailwind, Swift Swim: rajadas que correm em volta dos pes e riscos que sobem.
    vento(ctx, tr) {
      const { c, t, f, k, pele, frente } = tr
      const [a0] = meiaVolta(frente)
      for (let i = 0; i < 1 + f; i++) {
        const r = (c.meia + 4 + i * 3) * k
        const g = fr(t * (1.3 + f * 0.2) + i * 0.37) * (Math.PI + 1.7)
        arco(ctx, 0, -1 - i * 5, r, r * 0.34, a0 + Math.max(0, g - 1.7), a0 + Math.min(Math.PI, g), i % 2 ? pele.nucleo : pele.meio, 2.6, pele.contorno)
      }
    },
    // Preso: elos fechados em volta das pernas, com um puxao de vez em quando.
    grilhao(ctx, tr) {
      const { c, t, k, pele } = tr
      const aperto = 1 - 0.1 * Math.max(0, Math.sin(t * 5)) * (fr(t * 0.5) < 0.4 ? 1 : 0)
      orbitar(tr, 10, (c.meia + 3) * aperto * k, -c.alt * 0.2, 0.25, (x, y, a, i) => {
        const deitado = i % 2 === 0
        const w = deitado ? 3.4 : 1.6
        ctx.fillStyle = pele.contorno; ctx.beginPath(); ctx.ellipse(x, y, w + 1, 3, 0, 0, TAU); ctx.fill()
        ctx.fillStyle = Math.sin(a) > 0.5 ? pele.nucleo : pele.meio; ctx.beginPath(); ctx.ellipse(x, y, w, 2, 0, 0, TAU); ctx.fill()
      })
    },
    // Leech Seed: gavinhas que sobem pelas pernas e a vida que escorre pra terra.
    vinha(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      if (!frente) return
      for (const lado of [-1, 1]) {
        for (const [cor, w] of [[pele.contorno, 3.6], [pele.base, 1.8]] as const) {
          ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath()
          for (let j = 0; j <= 8; j++) {
            const v = j / 8
            const x = lado * (c.meia * (0.95 - 0.35 * v) + Math.sin(v * 9 + t * 1.4) * 2)
            if (j) ctx.lineTo(x, -c.alt * 0.42 * v * k); else ctx.moveTo(x, 1)
          }
          ctx.stroke()
        }
        pixel(ctx, lado * c.meia * 0.62, -c.alt * 0.42 * k, 3, pele.meio, pele.contorno)
      }
      cair(tr, 3, (x, y) => pixel(ctx, x * 0.7, y * 0.6, 2, '#ff6b6b', pele.contorno), 0.5)
    },
    // Ingrain, Aqua Ring, Rain Dish: anel no chao e gotas de vida subindo.
    regeneracao(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      const r = (c.meia + 4) * k
      arco(ctx, 0, 0, r, r * 0.34, ...meiaVolta(frente), pele.meio, 1.6, pele.contorno)
      subir(tr, 5, (x, y, v, i) => {
        if ((i % 2 === 0) !== frente || v > 0.85) return
        ctx.fillStyle = pele.contorno; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 5, 3); ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 5)
        ctx.fillStyle = pele.nucleo; ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3)
      }, 0.45)
      if (frente) pixel(ctx, Math.cos(t * 1.8) * r, Math.abs(Math.sin(t * 1.8)) * r * 0.34, 2, pele.nucleo)
    },
    // Magnet Rise, Telekinesis: aneis finos que empurram pra cima.
    ima(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      for (let i = 0; i < 3; i++) {
        const v = fr(t * 0.7 + i / 3), r = (c.meia + 4) * (1 - 0.45 * v) * k
        if (v < 0.85) arco(ctx, 0, 3 - v * c.alt * 0.4, r, r * 0.32, ...meiaVolta(frente), i ? pele.meio : pele.nucleo, 1.3, pele.contorno)
      }
    },
    // Mist: bruma baixa que rola.
    nevoa(ctx, tr) {
      const { c, t, k, pele } = tr
      orbitar(tr, 9, (c.meia + 5) * k, -2, 0.5, (x, y, _a, i) => {
        const r = 4 + Math.sin(t * 1.3 + i * 2)
        ctx.fillStyle = pele.meio; ctx.beginPath(); ctx.ellipse(x, y, r + 1, r * 0.7 + 1, 0, 0, TAU); ctx.fill()
        ctx.fillStyle = pele.nucleo; ctx.beginPath(); ctx.ellipse(x, y - 0.5, r, r * 0.7, 0, 0, TAU); ctx.fill()
      })
    },
    // Follow Me: alvo pintado no chao, fechando.
    alvo(ctx, tr) {
      const { c, t, f, k, pele, frente } = tr
      const r = (c.meia + 6) * k
      arco(ctx, 0, 0, r, r * 0.36, ...meiaVolta(frente), pele.meio, 1.8, pele.contorno)
      const v = fr(t * (0.5 + 0.15 * f))
      const r2 = r * (1.35 - 0.75 * v)
      arco(ctx, 0, 0, r2, r2 * 0.36, ...meiaVolta(frente), pele.nucleo, 1.2, pele.contorno)
    },
    // Spotlight: facho que desce e poca de luz.
    holofote(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      const r = (c.meia + 6) * k
      if (!frente) {
        ctx.globalAlpha *= 0.42 + 0.06 * Math.sin(t * 3)
        poligono(ctx, [[-4, -c.alt - 18], [4, -c.alt - 18], [r, 0], [-r, 0]], pele.nucleo)
      }
      arco(ctx, 0, 0, r, r * 0.36, ...meiaVolta(frente), pele.meio, 1.6, pele.contorno)
    },
    // Mean Look, Block, Spider Web: teia de sombra debaixo dos pes.
    teia(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      if (frente) return
      const r = (c.meia + 8) * k
      for (const [cor, w] of [[pele.contorno, 3], [pele.meio, 1.2]] as const) {
        ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath()
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.2
          ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.42)
        }
        for (const e of [0.55, 0.9 + 0.06 * Math.sin(t * 2)]) {
          for (let i = 0; i <= 8; i++) {
            const a = (i / 8) * TAU + 0.2
            if (i) ctx.lineTo(Math.cos(a) * r * e, Math.sin(a) * r * 0.42 * e); else ctx.moveTo(Math.cos(a) * r * e, Math.sin(a) * r * 0.42 * e)
          }
        }
        ctx.stroke()
      }
    },
  },

  // EM VOLTA ----------------------------------------------------------------------
  cupula: {
    // Sturdy: placas que giram devagar em volta do peito.
    placas(ctx, tr) {
      const { c, f, k, pele } = tr
      orbitar(tr, 1 + f, (c.meia + 7) * k, -c.alt * 0.38, 0.9, (x, y, a) => {
        const achata = 0.5 + 0.5 * Math.abs(Math.sin(a)), r = 5 + f * 0.4
        poligono(ctx, hexagono(x, y, r, achata), pele.base, pele.contorno)
        // Bisel: metade de cima clara, risco de luz na quina.
        const h = hexagono(x, y, r - 1.2, achata)
        poligono(ctx, [h[2], h[3], h[4], h[5]], pele.meio)
        poligono(ctx, [h[3], h[4], [x, y - r * 0.35], [h[3][0], y - r * 0.1]], pele.nucleo)
      }, 0.5)
    },
    // Safeguard: veu fino com um brilho que corre.
    veu(ctx, tr) {
      const { c, t, f, k, pele, frente } = tr
      domo(ctx, tr, 0.8 + f * 0.4)
      const a = t * 1.7
      if (Math.sin(a) >= 0 === frente) {
        const x = Math.cos(a) * (c.meia + 5) * k, y = -c.alt * 0.46 + Math.sin(a) * (c.alt * 0.56 + 5) * k
        poligono(ctx, [[x, y - 3.4], [x + 1.2, y], [x, y + 3.4], [x - 1.2, y]], pele.nucleo, pele.contorno)
      }
    },
    // Reflect (laranja, por dentro) e Light Screen (amarelo, por fora): cabem juntas.
    parede: (ctx, tr) => parede(ctx, tr, 5),
    parede_externa: (ctx, tr) => parede(ctx, tr, 11),
    // Protect, Magic Coat: domo fechado e grosso, com faces.
    domo(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      domo(ctx, tr, 2.4, 6)
      if (frente) return
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + ((i + 0.5) / 5) * Math.PI
        const brilho = Math.sin(t * 4 - i * 1.1) > 0.4
        poligono(ctx, hexagono(Math.cos(a) * (c.meia + 4) * k, -c.alt * 0.46 + Math.sin(a) * (c.alt * 0.56 + 4) * k, 3.6), brilho ? pele.nucleo : pele.base, pele.contorno)
      }
    },
    // Spiky Shield: domo com pontas pra fora.
    espinhos(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU
        if (Math.sin(a) >= 0 !== frente) continue
        const cx = Math.cos(a), cy = Math.sin(a), rx = (c.meia + 4) * k, ry = (c.alt * 0.56 + 4) * k
        const h = 6 + Math.sin(t * 5 + i * 2)
        const bx = cx * rx, by = -c.alt * 0.46 + cy * ry
        poligono(ctx, [[bx - cy * 2.4, by + cx * 2.4], [bx + cx * h, by + cy * h], [bx + cy * 2.4, by - cx * 2.4]], i % 2 ? pele.meio : pele.base, pele.contorno)
      }
      domo(ctx, tr, 1.6, 4)
    },
    // Wide Guard, Quick Guard: arco baixo e largo na frente.
    arco(ctx, tr) {
      const { c, t, k, pele, frente } = tr
      if (!frente) return
      const r = (c.meia + 8) * k
      for (let i = 0; i < 2; i++) arco(ctx, 0, -c.alt * 0.18 - i * 5, r - i * 2, r * 0.3, 0.12 * Math.PI, 0.88 * Math.PI, i ? pele.nucleo : pele.meio, 2, pele.contorno)
      const a = (0.15 + 0.7 * fr(t * 0.8)) * Math.PI
      pixel(ctx, Math.cos(a) * r, -c.alt * 0.18 + Math.sin(a) * r * 0.3, 2, '#ffffff')
    },
    // Transform, Ally Switch: contornos fantasma que saem pros lados.
    miragem(ctx, tr) {
      const { c, t, f, k, pele, frente } = tr
      if (frente) return
      for (let i = 0; i < 1 + f; i++) {
        const v = fr(t * 0.6 + i / (1 + f)), d = (2 + 10 * v) * k
        if (v > 0.9) continue
        for (const lado of [-1, 1]) {
          const a = lado > 0 ? 0 : Math.PI
          arco(ctx, lado * d, -c.alt * 0.46, c.meia * 0.9, c.alt * 0.5, a - 0.95, a + 0.95, v < 0.45 ? pele.meio : pele.base, 1.8 - v, pele.contorno)
        }
      }
    },
    // Multiscale, Marvel Scale: escamas em arco que acendem em sequencia.
    escamas(ctx, tr) {
      const { c, t, k, pele } = tr
      orbitar(tr, 8, (c.meia + 4) * k, -c.alt * 0.4, 0.35, (x, y, _a, i) => {
        const aceso = Math.floor(t * 5) % 8 === i
        ctx.fillStyle = pele.contorno; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI); ctx.fill(); ctx.fillRect(x - 3.4, y - 2, 6.8, 2)
        ctx.fillStyle = aceso ? pele.nucleo : pele.meio; ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI); ctx.fill(); ctx.fillRect(x - 2.3, y - 1, 4.6, 1)
      })
    },
    // Leaf Guard: folhas em guarda.
    folhas(ctx, tr) {
      const { c, k, pele } = tr
      orbitar(tr, 5, (c.meia + 5) * k, -c.alt * 0.42, 0.8, (x, y) => {
        poligono(ctx, [[x, y - 5], [x + 2.6, y], [x, y + 4], [x - 2.6, y]], pele.meio, pele.contorno)
        ctx.fillStyle = pele.base; ctx.fillRect(Math.round(x), Math.round(y) - 3, 1, 6)
      })
    },
  },

  // ATRIBUTOS: setas rente ao corpo, pra cima ou pra baixo. O QUE mudou esta na
  // etiqueta e na placa do instante; o corpo so diz "mais forte" ou "mais fraco".
  setas: {
    sobe: (ctx, tr) => setas(ctx, tr, 1, 3),
    desce: (ctx, tr) => setas(ctx, tr, -1, 7),
  },

  // CONDICOES (condicoes.ts)
  condicao: DESENHOS_DA_CONDICAO,

  // A HABILIDADE PASSIVA: um sinal curto. `t` aqui vai de 0 a 1 ---------------------
  presenca: {
    raio(ctx, { c, t, pele, frente }) {
      if (!frente || fr(t * 5) > 0.6) return
      const s = Math.floor(t * 5)
      for (const lado of [-1, 1]) {
        const x = lado * (c.meia * 0.8 + acaso(s, lado) * 4), y = -c.alt * (0.3 + 0.5 * acaso(s, 5 + lado))
        for (const [cor, w] of [[pele.contorno, 3], [pele.nucleo, 1.2]] as const) {
          ctx.strokeStyle = cor; ctx.lineWidth = w
          ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 3 * lado, y - 1); ctx.lineTo(x - lado, y + 1); ctx.lineTo(x + 2 * lado, y + 5); ctx.stroke()
        }
      }
    },
    brasa: particulas((ctx, x, y, _r, p, i) => pixel(ctx, x, y, 2, i % 2 ? p.nucleo : p.meio, p.contorno)),
    bolha: particulas((ctx, x, y, r, p) => { arco(ctx, x, y, r + 1.2, r + 1.2, 0, TAU, p.meio, 1.2, p.contorno); pixel(ctx, x - 1, y - 1, 1, p.nucleo) }),
    gota: particulas((ctx, x, y, _r, p) => poligono(ctx, [[x, y - 4], [x + 2, y], [x, y + 2], [x - 2, y]], p.meio, p.contorno), -1),
    esporo: particulas((ctx, x, y, _r, p, i) => pixel(ctx, x + Math.sin(y * 0.3 + i) * 3, y, 2, i % 2 ? p.meio : p.nucleo, p.contorno), 0.6),
    folha: particulas((ctx, x, y, _r, p) => poligono(ctx, [[x - 3, y + 1], [x, y - 2], [x + 3, y - 1], [x, y + 2]], p.meio, p.contorno)),
    gas: particulas((ctx, x, y, r, p) => {
      ctx.fillStyle = p.contorno; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, TAU); ctx.fill()
      ctx.fillStyle = p.meio; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.fill()
    }, 0.6),
    poeira: particulas((ctx, x, y, r, p) => pixel(ctx, x * 1.2, y * 0.3, 1 + Math.round(r), p.meio, p.contorno)),
    fogo_fatuo: particulas((ctx, x, y, r, p) => { lingua(ctx, x, y, 3, 8 + r, 1, p.contorno); lingua(ctx, x, y - 1, 1.8, 5 + r, 1, p.meio) }, 0.7),
    lasca: particulas((ctx, x, y, _r, p) => poligono(ctx, [[x - 2, y - 2], [x + 3, y], [x - 1, y + 3]], p.meio, p.contorno), -1),
    // Reflexo que varre o corpo de baixo pra cima.
    brilho(ctx, { c, t, pele, frente }) {
      if (!frente) return
      const x = (t * 2 - 1) * c.meia, y = -c.alt * (0.15 + 0.6 * t), r = 5 * Math.sin(t * Math.PI)
      if (r > 0.8) poligono(ctx, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], pele.nucleo, pele.contorno)
    },
    // Uma placa aparece e some no ombro.
    placa(ctx, { c, t, pele, frente }) {
      if (!frente) return
      const r = 6 * Math.min(1, Math.sin(t * Math.PI) * 1.6)
      if (r < 1) return
      for (const lado of [-1, 1]) {
        poligono(ctx, hexagono(lado * c.meia * 0.85, -c.alt * 0.42, r, 0.7), pele.meio, pele.contorno)
        poligono(ctx, hexagono(lado * c.meia * 0.85, -c.alt * 0.42, r * 0.5, 0.7), pele.nucleo)
      }
    },
    onda(ctx, { c, t, pele, frente }) {
      const r = c.meia * (0.7 + 0.75 * t)
      arco(ctx, 0, -c.alt * 0.42, r, r * 0.4, ...meiaVolta(frente), t < 0.5 ? pele.nucleo : pele.meio, 1.8 * (1 - t) + 0.4, pele.contorno)
    },
    brisa(ctx, { c, t, pele, frente }) {
      const [a0] = meiaVolta(frente)
      const g = t * (Math.PI + 1.2), r = c.meia + 4
      arco(ctx, 0, -c.alt * 0.2, r, r * 0.3, a0 + Math.max(0, g - 1.2), a0 + Math.min(Math.PI, g), pele.nucleo, 1.8, pele.contorno)
    },
    // Levitate, Suction Cups: aneis debaixo dos pes.
    flutua(ctx, { c, t, pele, frente }) {
      for (const d of [0, 0.35]) {
        const v = t - d
        if (v > 0 && v < 0.65) { const r = c.meia * (0.5 + v); arco(ctx, 0, 2, r, r * 0.32, ...meiaVolta(frente), pele.meio, 1.4, pele.contorno) }
      }
    },
    // Pressure, Stall, Heavy Metal: aneis que descem e batem no chao.
    peso(ctx, { c, t, pele, frente }) {
      const v = Math.min(1, t * 1.6), r = c.meia + 4 + (t > 0.62 ? (t - 0.62) * 14 : 0)
      arco(ctx, 0, -c.alt * 0.8 * (1 - v * v), r, r * 0.32, ...meiaVolta(frente), pele.meio, 2.2, pele.contorno)
    },
    // Infiltrator, Shadow Tag: a sombra do chao cresce.
    sombra(ctx, { c, t, pele, frente }) {
      if (frente) return
      const r = (c.meia + 7) * Math.sin(t * Math.PI)
      if (r < 1) return
      ctx.fillStyle = pele.contorno; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.4, 0, 0, TAU); ctx.fill()
      arco(ctx, 0, 0, r, r * 0.4, 0, TAU, pele.meio, 1.2)
    },
    // Protean, Moody: cores que se sucedem.
    prisma(ctx, { c, t, pele, frente }) {
      const cores = ['#ff8c1a', '#ffd400', '#7ed957', '#5fb3f5', '#c46ee0']
      cores.forEach((cor, i) => {
        const a = t * TAU + (i / 5) * TAU
        if (Math.sin(a) >= 0 === frente) pixel(ctx, Math.cos(a) * (c.meia + 4), -c.alt * 0.45 + Math.sin(a) * c.alt * 0.2, 2, cor, pele.contorno)
      })
    },
    cruz: sigiloQueSurge('mais'), olho: sigiloQueSurge('olho'), mira: sigiloQueSurge('mira'), estrela: sigiloQueSurge('estrela'),
    raiva: sigiloQueSurge('raiva'), troca: sigiloQueSurge('troca'), coracao: sigiloQueSurge('coracao'), fruta: sigiloQueSurge('fruta'),
  },
}

/** `f` setas de cada lado, em fila. `folga` separa a fila que sobe da que desce. */
function setas(ctx: Ctx, tr: Traco, rumo: 1 | -1, folga: number): void {
  if (!tr.frente) return
  const { c, t, f, k, pele } = tr
  for (const lado of [-1, 1]) {
    for (let i = 0; i < f; i++) {
      // Meio ciclo entre os lados: nunca some tudo de uma vez.
      const v = fr(t * 0.62 - i * 0.2 + (lado > 0 ? 0.5 : 0))
      if (v > 0.8) continue
      const x = Math.round(lado * (c.meia + folga)), y = Math.round(-c.alt * (rumo > 0 ? 0.08 + 0.95 * v : 0.95 - 0.9 * v))
      seta(ctx, x, y, rumo, k * Math.min(1, v * 8, (0.8 - v) * 8), pele)
    }
  }
}

/** Divisa de 7x5 px com contorno: a mesma forma na placa do instante e no corpo. */
export function seta(ctx: Ctx, x: number, y: number, rumo: 1 | -1, k: number, pele: Pele): void {
  if (k < 0.3) return
  for (const [cor, d] of [[pele.contorno, 1], [pele.meio, 0]] as const) {
    ctx.fillStyle = cor
    for (let i = -2; i <= 2; i++) ctx.fillRect(x + i - d, y + rumo * Math.abs(i) - d, 1 + d * 2, 2 + d * 2)
  }
  ctx.fillStyle = pele.nucleo
  ctx.fillRect(x, y, 1, 1)
}

/** Quatro particulas espalhadas que sobem (`rumo` > 0) ou descem uma vez so. */
function particulas(cada: (ctx: Ctx, x: number, y: number, r: number, pele: Pele, i: number) => void, rumo = 1): Desenho {
  return (ctx, { c, t, pele, frente }) => {
    for (let i = 0; i < 5; i++) {
      const v = t * 1.35 - i * 0.07
      if ((i % 2 === 0) !== frente || v <= 0 || v >= 1) continue
      const x = ((i + 0.5) / 5 * 2 - 1) * (c.meia + 2)
      const y = rumo > 0 ? -c.alt * (0.15 + 0.75 * v * rumo) : -c.alt * (0.9 - 0.8 * v * -rumo)
      cada(ctx, x, y, 1.6 * Math.sin(v * Math.PI), pele, i)
    }
  }
}

/** Sigilo que salta do ombro, para e some. */
function sigiloQueSurge(nome: string): Desenho {
  return (ctx, { c, t, pele, frente }) => {
    if (!frente || t < 0.06 || t > 0.94) return
    const sobe = Math.min(1, t * 5)
    carimbarSigilo(ctx, nome, -(c.meia + 3), -c.alt * (0.4 + 0.25 * sobe * (2 - sobe)), [pele.contorno, pele.base, pele.meio, pele.nucleo])
  }
}
