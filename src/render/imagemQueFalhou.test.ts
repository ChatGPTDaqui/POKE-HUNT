import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class ImagemFalsa {
  static todas: ImagemFalsa[] = []
  pedidos: string[] = []
  complete = false
  naturalWidth = 0
  onerror: (() => void) | null = null
  decode = vi.fn(async () => {})
  private ouvintes: Record<string, (() => void)[]> = {}
  constructor() { ImagemFalsa.todas.push(this) }
  set src(url: string) { this.pedidos.push(url); this.complete = false }
  addEventListener(tipo: string, f: () => void) { (this.ouvintes[tipo] ??= []).push(f) }
  terminar(tipo: 'load' | 'error') {
    this.complete = true
    if (tipo === 'error') this.onerror?.()
    for (const f of this.ouvintes[tipo] ?? []) f()
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
  ImagemFalsa.todas = []
  vi.stubGlobal('Image', ImagemFalsa)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('imagem que falhou por rede', () => {
  it('e pedida de novo, e para depois das tentativas previstas', async () => {
    const { primeImage, ESPERAS_DE_NOVA_TENTATIVA_MS } = await import('./sprites')
    const pronta = primeImage('/a.png')
    const img = ImagemFalsa.todas[0]!
    img.terminar('error')
    await pronta // a falha nao segura quem espera
    for (const [i, espera] of ESPERAS_DE_NOVA_TENTATIVA_MS.entries()) {
      vi.advanceTimersByTime(espera)
      expect(img.pedidos).toHaveLength(i + 2)
      img.terminar('error')
    }
    vi.advanceTimersByTime(600_000)
    expect(img.pedidos).toHaveLength(ESPERAS_DE_NOVA_TENTATIVA_MS.length + 1)
    expect(ImagemFalsa.todas).toHaveLength(1)
  })

  it('a versao decodificada so resolve depois do decode', async () => {
    const { primeImageDecodificada } = await import('./sprites')
    const pronta = primeImageDecodificada('/fundo.jpg')
    const img = ImagemFalsa.todas[0]!
    expect(img.decode).not.toHaveBeenCalled()
    img.terminar('load')
    await pronta
    expect(img.decode).toHaveBeenCalledTimes(1)
  })
})
