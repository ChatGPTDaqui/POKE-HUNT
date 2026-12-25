// Desfoque PRONTO: a aura de IV e a sombra da arena sem `shadowBlur` a cada quadro.
//
// Sem placa de video o navegador calcula o desfoque na CPU, por copia: seis IVs
// perfeitos custavam ~55 ms por quadro na cacada (25/12/2026). Aqui o desfoque
// e pintado uma vez por quadro da FOLHA e depois so carimbado.

export interface CamadaDeHalo { cor: string; blur: number }
export interface Recorte { sx: number; sy: number; sw: number; sh: number }
export interface Caixa { x: number; y: number; w: number; h: number }

interface Pronto { canvas: HTMLCanvasElement; folga: number; res: number; bytes: number }

/** Folha + quadro + tamanho + camadas. O mais antigo sai quando passa do teto. */
const prontos = new Map<string, Pronto>()
const TETO_DE_BYTES = 16 * 1024 * 1024
let bytes = 0
export const estatisticasDoHalo = { pintados: 0, reaproveitados: 0, bytes: () => bytes }

const numeros = new WeakMap<object, number>()
let proximo = 1
function numeroDe(img: object): number {
  let n = numeros.get(img)
  if (!n) numeros.set(img, n = proximo++)
  return n
}

function pintar(img: HTMLImageElement, r: Recorte, w: number, h: number, camadas: readonly CamadaDeHalo[], alfa: number, somar: boolean, res: number): Pronto | null {
  // O desfoque do canvas tem sigma = blur / 2; tres sigmas cobrem o halo inteiro.
  const folga = Math.ceil(Math.max(...camadas.map((c) => c.blur)) * 1.5) + 2
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((w + folga * 2) * res)
  canvas.height = Math.ceil((h + folga * 2) * res)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // So a sombra: a figura fica fora do canvas e a sombra cai dentro.
  const longe = canvas.width * 2
  ctx.globalAlpha = alfa
  if (somar) ctx.globalCompositeOperation = 'lighter'
  ctx.shadowOffsetX = longe
  for (const c of camadas) {
    ctx.shadowColor = c.cor
    ctx.shadowBlur = c.blur * res
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, folga * res - longe, folga * res, w * res, h * res)
  }
  estatisticasDoHalo.pintados++
  return { canvas, folga, res, bytes: canvas.width * canvas.height * 4 }
}

function guardar(chave: string, p: Pronto): void {
  prontos.set(chave, p)
  bytes += p.bytes
  for (const [k, velho] of prontos) {
    if (bytes <= TETO_DE_BYTES || k === chave) break
    prontos.delete(k)
    bytes -= velho.bytes
    // Safari so devolve a memoria do canvas quando ele encolhe.
    velho.canvas.width = velho.canvas.height = 0
  }
}

/**
 * Carimba em `caixa` (mundo) o halo do recorte `r` de `img`. `base` e o tamanho
 * SEM estica-e-achata: a chave nao muda enquanto o corpo se deforma. O `blur` e
 * em pixels de tela, como `shadowBlur`. Devolve false quando nao da (sem
 * `document`, contexto girado): quem chama desenha do jeito direto.
 */
export function carimbarHalo(
  ctx: CanvasRenderingContext2D, img: HTMLImageElement, r: Recorte, caixa: Caixa, base: { w: number; h: number },
  camadas: readonly CamadaDeHalo[], { alfa = 1, somar = false, res = 0.5 }: { alfa?: number; somar?: boolean; res?: number } = {},
): boolean {
  if (typeof document === 'undefined' || !camadas.length) return false
  const t = ctx.getTransform?.()
  if (!t || !(t.a > 0) || t.b !== 0 || t.c !== 0 || t.d !== t.a) return false
  const w = Math.round(base.w * t.a), h = Math.round(base.h * t.a)
  if (w <= 0 || h <= 0) return false
  const chave = `${numeroDe(img)}|${r.sx}|${r.sy}|${w}|${h}|${alfa}|${somar}|${camadas.map((c) => c.cor + c.blur).join()}`
  let p = prontos.get(chave)
  if (p) {
    estatisticasDoHalo.reaproveitados++
    prontos.delete(chave)
    prontos.set(chave, p)
  } else {
    p = pintar(img, r, w, h, camadas, alfa, somar, res) ?? undefined
    if (!p) return false
    guardar(chave, p)
  }
  const kx = caixa.w / w, ky = caixa.h / h
  ctx.save()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = somar ? 'lighter' : 'source-over'
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(p.canvas, caixa.x - p.folga * kx, caixa.y - p.folga * ky, (p.canvas.width / p.res) * kx, (p.canvas.height / p.res) * ky)
  ctx.restore()
  return true
}
