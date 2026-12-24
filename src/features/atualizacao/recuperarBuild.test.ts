// @vitest-environment jsdom
// Tela branca depois de deploy: o script do index.html precisa curar o cache.
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const html = fs.readFileSync(path.resolve(import.meta.dirname, '../../../index.html'), 'utf8')
const codigo = /<script id="recuperar-build">([\s\S]*?)<\/script>/.exec(html)![1]
const ENTRADA = 'https://jogo.test/build/index-abc.js'

function montar(respostas: string[]) {
  const reload = vi.fn()
  const ouvintes: Record<string, (e: unknown) => void> = {}
  const pedir = vi.fn((_url: string, _opcoes: RequestInit) => Promise.resolve({ ok: true, headers: new Headers({ 'content-type': respostas.length > 1 ? respostas.shift()! : respostas[0] }) }))
  document.body.innerHTML = `<script type="module" src="${ENTRADA}"></script>`
  new Function('fetch', 'location', 'addEventListener', 'performance', codigo)(
    pedir, { reload }, (tipo: string, f: (e: unknown) => void) => { ouvintes[tipo] = f }, { getEntriesByType: () => [] })
  return { reload, pedir, falhar: (alvo: unknown = document.querySelector('script')) => ouvintes.error({ target: alvo }), ouvintes }
}

describe('recuperar o build', () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers() })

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
