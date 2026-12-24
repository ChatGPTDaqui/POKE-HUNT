// Cloudflare Pages so entrega a SPA nas rotas listadas em public/_redirects.
// Rota nova que nao entre la abre pelo menu e da 404 ao recarregar.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const ler = (arquivo: string) => readFileSync(new URL(arquivo, import.meta.url), 'utf8')

describe('rotas do app no Cloudflare Pages', () => {
  const regras = ler('../public/_redirects').split('\n').map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/))

  it('toda rota do App.tsx esta no _redirects', () => {
    const rotas = [...ler('./App.tsx').matchAll(/path="(\/[^"]+)"/g)].map((m) => m[1])
    expect(rotas.length).toBeGreaterThan(3)
    expect(regras.map((r) => r[0]).sort()).toEqual(rotas.flatMap((r) => [r, `${r}/`]).sort())
    // `/index.html` como destino vira 308 pra Home (medido no wrangler).
    expect(new Set(regras.map((r) => r.slice(1).join(' ')))).toEqual(new Set(['/ 200']))
  })

  it('nao ha catch-all: arquivo inexistente precisa ser 404', () => {
    expect(regras.filter(([de]) => de.includes('*'))).toEqual([])
  })
})
