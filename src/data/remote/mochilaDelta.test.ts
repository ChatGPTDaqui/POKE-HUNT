// A releitura da mochila busca so o que mudou, e tem que terminar IGUAL ao banco:
// a tela vende em lote a partir desta lista.
import { beforeEach, describe, expect, it, vi } from 'vitest'

interface L { id: string; location: string; updated_at: string }
let banco: L[] = []
let copia: L[] | null = null
let linhasBaixadas = 0

vi.mock('./mochilaGuardada', () => ({
  lerMochilaGuardada: async () => copia,
  guardarMochila: async (_u: string, linhas: L[]) => { copia = linhas },
}))
vi.mock('./playerMapper', () => ({ rowToPoke: (r: L) => ({ uid: r.id }), COLUNAS_DE_POKE: 'id,location' }))
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
    from: () => {
      let filtro = (_: L) => true
      let colunas = ''
      const e = (f: (l: L) => boolean) => { const antes = filtro; filtro = (l) => antes(l) && f(l) }
      const q = {
        select: (c: string) => { colunas = c; return q },
        eq: (c: string, v: string) => { if (c === 'location') e((l) => l.location === v); return q },
        gte: (_: string, v: string) => { e((l) => l.updated_at >= v); return q },
        order: () => q,
        range: async (de: number, ate: number) => {
          const todas = banco.filter(filtro).sort((a, b) => (a.id < b.id ? -1 : 1))
          const data = todas.slice(de, ate + 1).map((l) => ({ ...l }))
          if (colunas !== 'id') linhasBaixadas += data.length
          return { data, error: null, count: todas.length }
        },
        then: (ok: (r: unknown) => void) => ok({ data: null, error: null, count: banco.filter(filtro).length }),
      }
      return q
    },
  },
}))

const { carregarMochilaRemota } = await import('./mochilaRemota')
const em = (minuto: number) => new Date(Date.UTC(2027, 0, 1, 0, minuto)).toISOString()
const linha = (n: number, minuto = 0): L => ({ id: `p${String(n).padStart(5, '0')}`, location: 'bag', updated_at: em(minuto) })
const ids = async () => (await carregarMochilaRemota()).map((p) => p.uid)
const noBanco = () => banco.filter((l) => l.location === 'bag').map((l) => l.id).sort()

beforeEach(async () => {
  banco = Array.from({ length: 2500 }, (_, i) => linha(i))
  banco.push(linha(9000, 60))
  copia = null
  await carregarMochilaRemota()
  linhasBaixadas = 0
})

describe('releitura da mochila', () => {
  it('sem mudanca, nao baixa a mochila de novo', async () => {
    expect(await ids()).toEqual(noBanco())
    expect(linhasBaixadas).toBe(1)
  })

  it('captura, mudanca e saida pra equipe chegam pelo delta', async () => {
    banco.push(linha(9001, 90))
    banco[3] = { ...banco[3], location: 'team', updated_at: em(91) }
    expect(await ids()).toEqual(noBanco())
    expect(linhasBaixadas).toBe(3)
  })

  it('POKE apagado some, mesmo sem aparecer no delta', async () => {
    banco.splice(10, 1200)
    expect(await ids()).toEqual(noBanco())
    expect(linhasBaixadas).toBeLessThan(5)
  })

  it('copia que nao fecha com o banco cai na leitura completa', async () => {
    copia = copia!.filter((l) => l.id !== 'p00007')
    expect(await ids()).toEqual(noBanco())
    expect(linhasBaixadas).toBeGreaterThan(2500)
  })
})
