// Pecas da SEGUNDA leva que servem a mais de um golpe. O que e de todos mora em kit.ts.
import type { EstadoDaCena, ParticulaDoTipo, Pele, Ponto } from '../tipos'
import { forma } from './investida'
import { batida, em, polar, rampaDoTempo, TAU, type Tons } from './kit'
type Ctx = CanvasRenderingContext2D

/** Pele a partir de [contorno, base, meio, estrela, nucleo]; o resto vai em `acento`. */
export const peleDe = (t: readonly string[], particula: ParticulaDoTipo, ...acento: (readonly string[])[]): Pele =>
  ({ contorno: t[0], base: t[1], meio: t[2], estrela: t[3], nucleo: t[4], particula, acento: acento.flat() })

/** A cena comum: escurece na intencao, treme e clareia nas batidas, e volta entre `solta` e `fim`. */
export const cenaDe = (o: { tinta: string; escuro: number; bate: readonly number[]; tremor: number; clarao: number; cor: string; solta: number; fim: number }) =>
  (ms: number): EstadoDaCena => ms < 0
    ? { escuro: o.escuro * rampaDoTempo(ms, -420, -60), tinta: o.tinta }
    : {
        escuro: o.escuro * (1 - rampaDoTempo(ms, o.solta, o.fim)), tinta: o.tinta, corDoClarao: o.cor,
        tremor: Math.max(...o.bate.map((t, i) => o.tremor * (i === o.bate.length - 1 ? 1 : 0.6) * batida(ms, t, 420))),
        clarao: o.clarao * Math.max(...o.bate.map((t, i) => (i === o.bate.length - 1 ? 1 : 0.4) * batida(ms, t, 150))),
      }

/** Pedra facetada inteira. `tons` = [contorno, sombra, meio, luz]. */
export function pedra(ctx: Ctx, p: Ponto, r: number, giro: number, tons: Tons): void {
  if (r < 1) return
  const v = [0.95, 0.8, 1, 0.86, 1, 0.78, 0.92].map((k, i) => polar(p, giro + i / 7 * TAU, r * k, 0.88)), m = { x: p.x - r * 0.12, y: p.y - r * 0.2 }
  forma(ctx, tons[0], v, 2.4); forma(ctx, tons[1], v)
  // A luz vem de cima na tela, seja qual for o giro.
  for (let i = 0; i < 7; i++) { const a = v[i], b = v[(i + 1) % 7], l = -((a.y + b.y) / 2 - p.y) - ((a.x + b.x) / 2 - p.x) * 0.5; if (l > -r * 0.15) forma(ctx, tons[l > r * 0.55 ? 3 : 2], [m, a, b]) }
}

/** Estrela de `n` pontas. `funda` = raio de dentro / raio de fora. */
export const estrela = (p: Ponto, R: number, n: number, funda: number, giro = 0, achata = 1, sem: readonly number[] = [0.5]): Ponto[] =>
  Array.from({ length: n * 2 }, (_, i) => polar(p, giro + i / (n * 2) * TAU, R * (i % 2 ? funda : em(sem[(i / 2) % sem.length | 0], 0.8, 1.2)), achata))

/** Punho fechado visto de FRENTE, `r` = meia largura. `tons` = [contorno, sombra, meio, luz, nucleo]. */
export function punhoDeFrente(ctx: Ctx, p: Ponto, r: number, giro: number, tons: readonly string[]): void {
  if (r < 2) return
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(giro); ctx.scale(r / 10, r / 10)
  const b = (cor: string, x: number, y: number, w: number, h: number, q: number) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(x, y, w, h, q); ctx.fill() }
  b(tons[0], -11.6, -9.6, 23.2, 19.8, 6)
  b(tons[1], -10, -4, 20, 12.6, 4.5)
  for (let i = 0; i < 4; i++) { b(tons[0], -10.4 + i * 5.1, -8.6, 5.4, 12, 2.6); b(tons[2], -9.9 + i * 5.1, -8.2, 4.4, 11, 2.2); b(tons[3], -9.6 + i * 5.1, -8, 3.6, 5, 1.8); b(tons[4], -9.1 + i * 5.1, -7.5, 2.2, 2, 1) }
  b(tons[0], -8, 1.6, 14.4, 6.4, 3); b(tons[2], -7.2, 2.4, 12.8, 4.6, 2.2); b(tons[3], -6.6, 2.6, 10, 2, 1)
  ctx.restore()
}
