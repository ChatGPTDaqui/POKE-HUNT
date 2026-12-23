// Efeitos do LUGAR: salas, terrenos, esportes e armadilhas. Ficam no chao, por
// baixo de todo mundo, numa elipse em volta do POKE do jogador — o combate
// acontece ali, e pintar o mapa inteiro disputaria com o clima.
import type { Pele } from '../vfx/tipos'
import type { EfeitoDeCampo } from './estados'

type Ctx = CanvasRenderingContext2D
export const RAIO_DO_CAMPO = 74
const ACHATA = 0.46
const TAU = Math.PI * 2
const fr = (v: number) => v - Math.floor(v)

/** Pontos fixos espalhados na elipse (espiral do girassol), sem o miolo. */
function espalhar(n: number, cada: (x: number, y: number, i: number) => void): void {
  for (let i = 0; i < n; i++) {
    const r = RAIO_DO_CAMPO * Math.sqrt((i + 2.5) / (n + 2.5)) * 0.94, a = i * 2.39996
    cada(Math.cos(a) * r, Math.sin(a) * r * ACHATA, i)
  }
}

function anel(ctx: Ctx, r: number, cor: string, w: number, contorno: string, tracejado?: number[], desloca = 0): void {
  for (const [c, lw] of [[contorno, w + 2], [cor, w]] as const) {
    ctx.strokeStyle = c; ctx.lineWidth = lw
    ctx.setLineDash(tracejado ?? []); ctx.lineDashOffset = desloca
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(0.1, r), Math.max(0.1, r * ACHATA), 0, 0, TAU); ctx.stroke()
  }
  ctx.setLineDash([])
}

/** Moldura das "salas": quadrado deitado em perspectiva, girando. */
function sala(ctx: Ctx, t: number, p: Pele, giro: number, lados: number): void {
  for (const [r, cor, w, g] of [[RAIO_DO_CAMPO, p.meio, 2, giro], [RAIO_DO_CAMPO * 0.78, p.base, 1.2, -giro]] as const) {
    for (const [c, lw] of [[p.contorno, w + 2], [cor, w]] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath()
      for (let i = 0; i <= lados; i++) {
        const a = t * g + (i / lados) * TAU
        const x = Math.cos(a) * r, y = Math.sin(a) * r * ACHATA
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
  }
}

function pontinho(ctx: Ctx, x: number, y: number, n: number, cor: string, contorno: string): void {
  const px = Math.round(x), py = Math.round(y)
  ctx.fillStyle = contorno; ctx.fillRect(px - 1, py - 1, n + 2, n + 2)
  ctx.fillStyle = cor; ctx.fillRect(px, py, n, n)
}

export const DESENHOS_DO_CAMPO: Record<string, (ctx: Ctx, t: number, p: Pele, forca: number) => void> = {
  // Relogio que anda ao contrario: a ordem dos golpes inverteu.
  trick_room(ctx, t, p) {
    sala(ctx, t, p, -0.35, 4)
    for (const [v, r] of [[-1.6, 0.6], [-0.3, 0.4]] as const) {
      for (const [c, w] of [[p.contorno, 4], [p.nucleo, 1.6]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0)
        ctx.lineTo(Math.cos(t * v) * RAIO_DO_CAMPO * r, Math.sin(t * v) * RAIO_DO_CAMPO * r * ACHATA); ctx.stroke()
      }
    }
  },
  magic_room(ctx, t, p) {
    sala(ctx, t, p, 0.3, 6)
    espalhar(6, (x, y, i) => { if (Math.sin(t * 3 + i * 2) > 0) pontinho(ctx, x, y, 2, p.nucleo, p.contorno) })
  },
  wonder_room(ctx, t, p) {
    // Duas setas que se perseguem em volta: Defesa e Defesa Especial trocadas.
    sala(ctx, t, p, 0.3, 5)
    for (const inicio of [0, Math.PI]) {
      const a = t * 0.8 + inicio, r = RAIO_DO_CAMPO * 0.55
      for (const [c, w] of [[p.contorno, 4.6], [p.nucleo, 2.2]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, 0, r, r * ACHATA, 0, a, a + 2.2); ctx.stroke()
      }
      const x = Math.cos(a + 2.3) * r, y = Math.sin(a + 2.3) * r * ACHATA
      pontinho(ctx, x - 2, y - 2, 4, p.nucleo, p.contorno)
    }
  },
  // Aneis que caem pro centro.
  gravity(ctx, t, p) {
    for (let i = 0; i < 4; i++) {
      const v = fr(t * 0.45 + i / 4)
      anel(ctx, RAIO_DO_CAMPO * (1 - v), v > 0.5 ? p.nucleo : p.meio, 1.6 + v, p.contorno)
    }
  },
  grassy_terrain(ctx, t, p) {
    anel(ctx, RAIO_DO_CAMPO, p.base, 1.6, p.contorno)
    espalhar(26, (x, y, i) => {
      const v = Math.sin(t * 2 + x * 0.06) * 2, h = 5 + (i % 3) * 2
      for (const [c, w] of [[p.contorno, 3.4], [i % 2 ? p.meio : p.base, 1.6]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath()
        ctx.moveTo(x - 2, y - h * 0.8); ctx.lineTo(x, y); ctx.lineTo(x + v, y - h); ctx.stroke()
      }
    })
  },
  electric_terrain(ctx, t, p) {
    anel(ctx, RAIO_DO_CAMPO, p.meio, 1.8, p.contorno, [14, 7], -t * 40)
    const s = Math.floor(t * 7)
    for (let i = 0; i < 4; i++) {
      const a = (s * 1.7 + i * 1.9) % TAU, r = RAIO_DO_CAMPO * (0.45 + 0.4 * fr(s * 0.37 + i * 0.29))
      const x = Math.cos(a) * r, y = Math.sin(a) * r * ACHATA
      for (const [c, w] of [[p.contorno, 3.4], [p.nucleo, 1.4]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath()
        ctx.moveTo(x, y - 7); ctx.lineTo(x + 4, y - 2); ctx.lineTo(x - 1, y - 1); ctx.lineTo(x + 3, y + 5); ctx.stroke()
      }
    }
  },
  water_sport(ctx, t, p) {
    espalhar(7, (x, y, i) => {
      const v = fr(t * 0.6 + i * 0.31), r = 2 + 9 * v
      ctx.strokeStyle = p.contorno; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, r, r * ACHATA, 0, 0, TAU); ctx.stroke()
      ctx.strokeStyle = v < 0.5 ? p.nucleo : p.meio; ctx.lineWidth = 1.2; ctx.stroke()
    })
    anel(ctx, RAIO_DO_CAMPO, p.meio, 1.4, p.contorno, [5, 6], t * 8)
  },
  mud_sport(ctx, t, p) {
    anel(ctx, RAIO_DO_CAMPO, p.base, 1.4, p.contorno, [5, 6], t * 5)
    espalhar(9, (x, y, i) => {
      const r = 4.5 + (i % 3) * 1.5
      ctx.fillStyle = p.contorno; ctx.beginPath(); ctx.ellipse(x, y, r + 1, r * ACHATA + 1, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = p.base; ctx.beginPath(); ctx.ellipse(x, y, r, r * ACHATA, 0, 0, TAU); ctx.fill()
      const v = fr(t * 0.7 + i * 0.23)
      if (v < 0.6) pontinho(ctx, x - 1, y - Math.sin((v / 0.6) * Math.PI) * 5 - 1, 2, p.meio, p.contorno)
    })
  },
  ion_deluge(ctx, t, p) {
    anel(ctx, RAIO_DO_CAMPO, p.base, 1.2, p.contorno, [2, 9], -t * 24)
    espalhar(12, (x, y, i) => { const v = fr(t * 0.5 + i * 0.27); if (v < 0.85) pontinho(ctx, x, y - v * 16, 2, i % 2 ? p.nucleo : p.meio, p.contorno) })
  },
  // Armadilhas: uma camada a mais, mais pecas no chao.
  spikes(ctx, _t, p, forca) {
    espalhar(5 + forca * 4, (x, y) => {
      ctx.fillStyle = p.contorno; ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x, y - 7); ctx.lineTo(x + 5, y + 2); ctx.fill()
      ctx.fillStyle = p.meio; ctx.beginPath(); ctx.moveTo(x - 3, y + 1); ctx.lineTo(x, y - 5); ctx.lineTo(x + 3, y + 1); ctx.fill()
      ctx.fillStyle = p.nucleo; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 3, 1, 3)
    })
  },
  toxic_spikes(ctx, t, p, forca) {
    espalhar(4 + forca * 4, (x, y, i) => {
      ctx.fillStyle = p.contorno; ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x, y - 6); ctx.lineTo(x + 4, y + 2); ctx.fill()
      ctx.fillStyle = p.base; ctx.beginPath(); ctx.moveTo(x - 2.5, y + 1); ctx.lineTo(x, y - 4); ctx.lineTo(x + 2.5, y + 1); ctx.fill()
      const v = fr(t * 0.6 + i * 0.37)
      if (v < 0.7) pontinho(ctx, x - 1, y - 6 - v * 8, 2, p.meio, p.contorno)
    })
  },
  stealth_rock(ctx, t, p) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3, x = Math.cos(a) * RAIO_DO_CAMPO * 0.9, chao = Math.sin(a) * RAIO_DO_CAMPO * 0.9 * ACHATA
      const y = chao - 7 + Math.sin(t * 2 + i) * 2, r = 4 + (i % 3)
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.ellipse(x, chao + 2, r, r * 0.35, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = p.contorno; ctx.beginPath(); ctx.moveTo(x - r - 1, y + 1); ctx.lineTo(x - 1, y - r - 2); ctx.lineTo(x + r + 1, y - 1); ctx.lineTo(x + 1, y + r + 1); ctx.fill()
      ctx.fillStyle = p.base; ctx.beginPath(); ctx.moveTo(x - r, y + 1); ctx.lineTo(x - 1, y - r); ctx.lineTo(x + r, y - 1); ctx.lineTo(x + 1, y + r - 1); ctx.fill()
      ctx.fillStyle = p.nucleo; ctx.beginPath(); ctx.moveTo(x - r + 1, y); ctx.lineTo(x - 1, y - r + 1); ctx.lineTo(x + 1, y - 1); ctx.fill()
    }
  },
  sticky_web(ctx, t, p) {
    const raios = 10, treme = 1 + 0.015 * Math.sin(t * 3)
    for (const [c, w] of [[p.contorno, 2.6], [p.nucleo, 1]] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath()
      for (let i = 0; i < raios; i++) {
        const a = (i / raios) * TAU
        ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * RAIO_DO_CAMPO, Math.sin(a) * RAIO_DO_CAMPO * ACHATA)
      }
      for (const e of [0.35, 0.62, 0.9]) {
        for (let i = 0; i < raios; i++) {
          const a0 = (i / raios) * TAU, a1 = ((i + 1) / raios) * TAU, m = (a0 + a1) / 2, r = RAIO_DO_CAMPO * e * treme
          ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r * ACHATA)
          ctx.quadraticCurveTo(Math.cos(m) * r * 0.86, Math.sin(m) * r * 0.86 * ACHATA, Math.cos(a1) * r, Math.sin(a1) * r * ACHATA)
        }
      }
      ctx.stroke()
    }
  },
}

/** Armadilhas e um efeito de sala cabem juntos; duas salas viram riscos cruzados. */
export function campoNaLotacao(lista: readonly EfeitoDeCampo[]): EfeitoDeCampo[] {
  const armadilha = (e: EfeitoDeCampo) => ['spikes', 'toxic_spikes', 'stealth_rock', 'sticky_web'].includes(e.id)
  return [...lista.filter((e) => !armadilha(e)).slice(-2), ...lista.filter(armadilha).slice(0, 2)]
}
