// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn(() => Promise.resolve({}))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }))

const { idDaVisita, marcarPasso, marcarTrajeto } = await import('./funil')

const chamadas = (nome: string) => (rpc.mock.calls as unknown as [string, { p_passo: string; p_carga_ms?: number }][])
  .filter(([n]) => n === nome).map(([, a]) => a)

describe('trajeto da demo', () => {
  beforeEach(() => { localStorage.clear(); rpc.mockClear() })

  it('mantem o numero da visita por 24 h e troca depois', () => {
    const primeiro = idDaVisita(1000)
    expect(idDaVisita(1000 + 23 * 3600_000)).toBe(primeiro)
    expect(idDaVisita(1000 + 25 * 3600_000)).not.toBe(primeiro)
  })

  it('manda o passo com o tempo de carga arredondado', () => {
    marcarTrajeto('carregada', 1234.6)
    expect(chamadas('marcar_trajeto_da_demo')[0]).toMatchObject({ p_passo: 'carregada', p_carga_ms: 1235 })
    expect(chamadas('marcar_passo_da_demo')).toHaveLength(0)
  })

  it('passo ja contado no navegador ainda entra no trajeto', () => {
    marcarPasso('andar')
    marcarPasso('andar')
    expect(chamadas('marcar_passo_da_demo')).toHaveLength(1)
    expect(chamadas('marcar_trajeto_da_demo')).toHaveLength(2)
  })
})
