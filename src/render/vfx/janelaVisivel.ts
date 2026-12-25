// O que a camera esta mostrando, para o golpe nao pintar fora da tela.
//
// Um golpe de area ocupa ~400 unidades e o celular mostra 156: mais da metade
// do bitmap era pintada, pixelizada e carimbada fora da vista (24/12/2026).
import type { Retangulo } from './pixelizador'

let janela: Retangulo | null = null
let larguraDaTela = Infinity
/** O Renderer diz a cada quadro. `null` (labs, testes) = sem recorte. */
export function definirJanelaDoVfx(j: Retangulo | null, larguraEmPx = Infinity): void { janela = j; larguraDaTela = larguraEmPx }

/** Celular (pela tela, e nao pelo zoom: o duelo afasta a camera): as camadas do golpe se revezam em vez de repintar no mesmo quadro. */
export const telaEstreita = (): boolean => larguraDaTela < 560

/** Degrau do recorte: com a camera andando, o bitmap guardado so se refaz a cada degrau. */
const DEGRAU = 16

/**
 * A parte de `ret` que aparece, com folga de ate um degrau. `corte` entra na
 * versao do bitmap guardado: o recorte mudou, o desenho e outro. `null` = nada a mostrar.
 */
export function recortarNaJanela(ret: Retangulo, j: Retangulo | null = janela): { ret: Retangulo; corte: string } | null {
  if (!j) return { ret, corte: '' }
  const fora = (v: number) => Math.floor(Math.max(0, v) / DEGRAU) * DEGRAU
  const e = fora(j.x - ret.x), c = fora(j.y - ret.y)
  const d = fora(ret.x + ret.w - j.x - j.w), b = fora(ret.y + ret.h - j.y - j.h)
  const w = ret.w - e - d, h = ret.h - c - b
  return w <= 0 || h <= 0 ? null : { ret: { x: ret.x + e, y: ret.y + c, w, h }, corte: `|${e}|${c}|${d}|${b}` }
}
