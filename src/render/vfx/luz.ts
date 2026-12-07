// Camada de LUZ dos golpes: o blend ADITIVO do Effekseer, no Canvas 2D.
//
// POR QUE EXISTE (fogo em area, 07/12/2026): o dono pediu os golpes de fogo em
// area refeitos "no estilo que o Effekseer faz melhor". O que o Effekseer faz
// melhor e EMPILHAR LUZ: clarao no chao, onda de choque, fagulhas esticadas e
// halo somados ao fundo (alpha blend = Add). O pixelizador nao serve pra isso —
// ele encaixa cada pixel na paleta e corta o alfa em "aceso ou apagado", e luz
// aditiva vive justamente do degrade e da transparencia.
//
// COMO: a coreografia pinta a luz num buffer onde 1 px = 1 unidade de mundo
// (a mesma grade do pixelizador e do sprite), sem encaixe de cor e sem limiar
// de alfa; o bitmap e carimbado na cena com `lighter` e sem suavizacao. O
// resultado continua na grade de pixel do jogo — so a cor e o alfa ficam
// livres. O CORPO do fogo (linguas com contorno escuro) continua pixelizado:
// testado em 28/09, fogo sem contorno some em cima da grama.
//
// Custo: nada de getImageData (o caro do pixelizador). O quadro e guardado por
// efeito e reaproveitado enquanto a versao (passo da coreografia) nao muda.
import type { Retangulo } from './pixelizador'

interface Guardado { canvas: HTMLCanvasElement; versao: string; w: number; h: number; visto: number }
const guardados = new Map<string, Guardado>()
const sobra: HTMLCanvasElement[] = []
const ESQUECER_APOS = 3
let quadroAtual = 0

/** Chamado uma vez por quadro (pelo `novoQuadroDoPixelizador`). */
export function novoQuadroDaLuz(): void {
  quadroAtual++
  for (const [id, g] of guardados) {
    if (quadroAtual - g.visto > ESQUECER_APOS) { sobra.push(g.canvas); guardados.delete(id) }
  }
}

function canvasCom(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const c = sobra.pop() ?? document.createElement('canvas')
  if (c.width < w) c.width = w
  if (c.height < h) c.height = h
  return c
}

function carimbarSomando(destino: CanvasRenderingContext2D, fonte: HTMLCanvasElement, x: number, y: number, w: number, h: number): void {
  const op = destino.globalCompositeOperation, suavizar = destino.imageSmoothingEnabled
  destino.globalCompositeOperation = 'lighter'
  destino.imageSmoothingEnabled = false
  destino.drawImage(fonte, 0, 0, w, h, x, y, w, h)
  destino.globalCompositeOperation = op
  destino.imageSmoothingEnabled = suavizar
}

/**
 * Pinta `pintar` (coordenadas de mundo) como LUZ somada em `destino`, dentro de
 * `ret`. Sem `document` (testes em node) nao desenha e devolve false.
 */
export function desenharLuz(
  destino: CanvasRenderingContext2D, ret: Retangulo,
  pintar: (ctx: CanvasRenderingContext2D) => void, guarda: { id: string; versao: string },
): boolean {
  const x = Math.floor(ret.x), y = Math.floor(ret.y)
  const w = Math.ceil(ret.x + ret.w) - x, h = Math.ceil(ret.y + ret.h) - y
  if (w <= 0 || h <= 0) return false
  const anterior = guardados.get(guarda.id)
  if (anterior && anterior.versao === guarda.versao && Math.abs(anterior.w - w) <= 2 && Math.abs(anterior.h - h) <= 2) {
    anterior.visto = quadroAtual
    carimbarSomando(destino, anterior.canvas, x, y, anterior.w, anterior.h)
    return true
  }
  const canvas = anterior?.canvas ?? canvasCom(w, h)
  if (!canvas) return false
  if (canvas.width < w) canvas.width = w
  if (canvas.height < h) canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip()
  ctx.setTransform(1, 0, 0, 1, -x, -y)
  // A luz se soma DENTRO do buffer tambem: dois claroes no mesmo lugar ficam
  // mais brancos, como no Effekseer.
  ctx.globalCompositeOperation = 'lighter'
  pintar(ctx)
  ctx.restore()
  guardados.set(guarda.id, { canvas, versao: guarda.versao, w, h, visto: quadroAtual })
  carimbarSomando(destino, canvas, x, y, w, h)
  return true
}
