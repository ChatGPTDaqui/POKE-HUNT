// Flush com janela abaixo do piso nao credita nada: pra quem declara `curta`,
// ele custa UMA ida ao banco. Quem nao declara (aba antiga) espera `estado`.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const idas: string[] = []
let segundosAtras = 3
class Seguiu extends Error {}

vi.mock('./auth.js', () => ({ autenticar: vi.fn(async () => ({ id: 'j1' })) }))
vi.mock('./db.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('./db.js')>()
  return {
    ...real,
    selecionar: vi.fn(async (_c: unknown, caminho: string) => {
      idas.push(caminho)
      return [{
        id: 's1', last_flush_at: new Date(Date.now() - segundosAtras * 1000).toISOString(),
        sala_chave: 'grass', sala_indice: 2, sala_abates: 27, ciclos: 1,
      }]
    }),
    atualizar: vi.fn(async () => {}),
    chamarRpc: vi.fn(async (_c: unknown, nome: string) => {
      if (nome !== 'abrir_janela_do_flush') return null
      idas.push('claim')
      throw new Seguiu()
    }),
  }
})

const { criarApp } = await import('./appSessao.js')
const app = criarApp({ url: 'http://x', serviceKey: 'k', origensPermitidas: [] } as never)
const flush = (corpo: object) => app(new Request('http://x/sessao/flush', { method: 'POST', body: JSON.stringify(corpo) }))

beforeEach(() => { idas.length = 0; segundosAtras = 3; vi.spyOn(console, 'error').mockImplementation(() => {}) })

describe('flush curto', () => {
  it('responde sem estado, com a sala, numa ida so ao banco', async () => {
    const r = await (await flush({ parcial: true, curta: true })).json()
    expect(r).toMatchObject({ curta: true, segundosCreditados: 0, sala: { abates: 27, indice: 2, chave: 'grass', ciclos: 1 } })
    expect(r).not.toHaveProperty('estado')
    expect(idas).toHaveLength(1)
  })

  it.each([
    ['cliente antigo', { parcial: true }, 3],
    ['pedido do chefe', { parcial: true, curta: true, chefe: true }, 3],
    ['janela util', { parcial: true, curta: true }, 30],
  ])('%s segue o caminho completo', async (_nome, corpo, s) => {
    segundosAtras = s
    await flush(corpo)
    expect(idas).toContain('claim')
  })
})
