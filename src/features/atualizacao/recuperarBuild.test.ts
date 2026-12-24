// @vitest-environment jsdom
// Tela branca depois de deploy: o script do index.html precisa curar o cache.
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const html = fs.readFileSync(path.resolve(import.meta.dirname, '../../../index.html'), 'utf8')
const codigo = /<script id="recuperar-build">([\s\S]*?)<\/script>/.exec(html)![1]
const ENTRADA = 'https://jogo.test/build/index-abc.js'

function montar(respostas: string[], responder: (url: string) => object | null = () => null) {
  const reload = vi.fn()
  const ouvintes: Record<string, (e: unknown) => void> = {}
  const pedir = vi.fn((url: string, _opcoes: RequestInit) => Promise.resolve(responder(url) ?? { ok: true, headers: new Headers({ 'content-type': respostas.length > 1 ? respostas.shift()! : respostas[0] }) }))
  document.body.innerHTML = `<script type="module" src="${ENTRADA}"></script>`
  new Function('fetch', 'location', 'addEventListener', 'performance', codigo)(
    pedir, { reload, pathname: '/jogo' }, (tipo: string, f: (e: unknown) => void) => { ouvintes[tipo] = f }, { getEntriesByType: () => [] })
  return { reload, pedir, falhar: (alvo: unknown = document.querySelector('script')) => ouvintes.error({ target: alvo }), ouvintes }
}

describe('recuperar o build', () => {
  beforeEach(() => { sessionStorage.clear(); document.head.innerHTML = ''; vi.useFakeTimers() })

  it('arquivo do jogo que falha e baixado por cima do cache, e a pagina recarrega', async () => {
    const m = montar(['application/javascript'])
    m.falhar()
    await vi.advanceTimersByTimeAsync(0)
    expect(m.pedir).toHaveBeenCalledWith(ENTRADA, { cache: 'reload' })
    expect(m.reload).toHaveBeenCalledTimes(1)
  })
  it('enquanto vier HTML no lugar do JS, espera', async () => {
    const m = montar(['text/html; charset=utf-8', 'text/html', 'application/javascript'])
    m.falhar()
    await vi.advanceTimersByTimeAsync(3000)
    expect(m.reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3000)
    expect(m.reload).toHaveBeenCalledTimes(1)
  })
  it('deploy no meio da carga: recarrega sem esperar os arquivos da versao velha', async () => {
    document.head.innerHTML = '<meta name="poke-build" content="velho" />'
    const NOVA = '/build/index-novo.js'
    const m = montar(['text/html'], (url) => (url === '/jogo'
      ? { ok: true, text: async () => `<meta name="poke-build" content="novo" /><script src="${NOVA}"></script>` }
      : url === NOVA ? { ok: true, headers: new Headers({ 'content-type': 'application/javascript' }) } : null))
    m.falhar()
    await vi.advanceTimersByTimeAsync(0)
    expect(m.pedir).not.toHaveBeenCalledWith(ENTRADA, expect.anything())
    expect(m.pedir).toHaveBeenCalledWith(NOVA, { cache: 'reload' })
    expect(m.reload).toHaveBeenCalledTimes(1)
  })
  it('nao entra em laco: 3 recargas em 5 minutos', async () => {
    let total = 0
    for (let i = 0; i < 6; i++) {
      const m = montar(['application/javascript'])
      m.ouvintes['vite:preloadError']({})
      await vi.advanceTimersByTimeAsync(0)
      total += m.reload.mock.calls.length
    }
    expect(total).toBe(3)
  })
  it('falha do download de fundo das telas nao recarrega', async () => {
    const m = montar(['application/javascript'])
    window.pokeBaixandoAoFundo = true
    try { m.ouvintes['vite:preloadError']({}) } finally { window.pokeBaixandoAoFundo = false }
    await vi.advanceTimersByTimeAsync(0)
    expect(m.pedir).not.toHaveBeenCalled()
  })
  it('ignora imagem quebrada e erro de codigo', async () => {
    const m = montar(['application/javascript'])
    m.falhar(document.createElement('img')); m.falhar(window)
    await vi.advanceTimersByTimeAsync(0)
    expect(m.pedir).not.toHaveBeenCalled()
  })
})
