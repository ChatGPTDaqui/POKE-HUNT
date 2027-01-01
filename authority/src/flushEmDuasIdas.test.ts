// Flush comum: `entrar_no_flush` devolve sessao E janela tomada; nao pode sobrar
// leitura de sessao nem segundo claim, e os itens voltam a ser linhas inteiras.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const idas: string[] = []
let segundosAtras = 60
let argsDaEntrada: Record<string, unknown> = {}
const sessao = () => ({ id: 's1', last_flush_at: new Date(Date.now() - segundosAtras * 1000).toISOString(), sala_chave: 'grass', sala_indice: 0, sala_abates: 1, ciclos: 0 })

vi.mock('./auth.js', () => ({ autenticar: vi.fn(async () => ({ id: 'j1', aparelho: 'ap1' })) }))
vi.mock('./db.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./db.js')>()),
  selecionar: vi.fn(async (_c: unknown, caminho: string) => { idas.push(caminho); return [sessao()] }),
  atualizar: vi.fn(async () => {}),
  chamarRpc: vi.fn(async (_c: unknown, nome: string, args: Record<string, unknown>) => {
    idas.push(nome)
    if (nome === 'entrar_no_flush_com_base') {
      argsDaEntrada = args
      return { sessoes: [sessao()], janela: { player: { gold: 9 }, pokemon: [], items: [['ball', 2, true]], items_fora: ['lure'], entregas: [] } }
    }
    if (nome !== 'entrar_no_flush') return null
    argsDaEntrada = args
    return { sessoes: [sessao()], janela: segundosAtras >= 10 ? { player: null, items: [['potion', 3, false]], entregas: [] } : null }
  }),
}))

const { criarApp } = await import('./appSessao.js')
const { entrarNoFlush } = await import('./progresso.js')
const app = criarApp({ url: 'http://x', serviceKey: 'k', origensPermitidas: [] } as never)
const flush = (corpo: object) => app(new Request('http://x/sessao/flush', { method: 'POST', body: JSON.stringify(corpo) }))

beforeEach(() => { idas.length = 0; segundosAtras = 60; vi.spyOn(console, 'error').mockImplementation(() => {}) })

describe('flush em duas idas', () => {
  it('janela comum: uma leitura so, sem claim separado, com o aparelho marcado', async () => {
    await flush({ parcial: true, curta: true })
    expect(idas.filter((i) => i.startsWith('game_sessions') || i === 'abrir_janela_do_flush')).toEqual([])
    expect(idas[0]).toBe('entrar_no_flush')
    expect(argsDaEntrada).toMatchObject({ p_user: 'j1', p_min_s: 10, p_max_s: 1740, p_aparelho: 'ap1' })
  })

  it('janela curta: responde so com a entrada', async () => {
    segundosAtras = 3
    expect(await (await flush({ parcial: true, curta: true })).json()).toMatchObject({ curta: true })
    expect(idas).toEqual(['entrar_no_flush'])
  })

  it('pedido do chefe segue o caminho antigo', async () => {
    await flush({ parcial: true, chefe: true })
    expect(idas).not.toContain('entrar_no_flush')
    expect(idas).toContain('abrir_janela_do_flush')
  })

  it('com a base do aparelho, completa com ela so o que o banco disse ser igual', async () => {
    const { defaultGameStateData } = await import('#engine')
    const estado = { ...defaultGameStateData(), items: { potion: 3, ball: 1, lure: 4 }, lockedItems: {} }
    estado.wallet = { gold: 5, diamonds: 7 }
    const r = await entrarNoFlush({} as never, 'j1', 1800, undefined, estado)
    expect(argsDaEntrada.p_base).toMatchObject({ player: { gold: 5 }, items: { potion: [3, false], lure: [4, false] } })
    expect(r?.janela?.snapshot.player).toMatchObject({ gold: 9, diamonds: 7 })
    expect(r?.janela?.snapshot.items).toEqual([
      { user_id: 'j1', item_id: 'potion', quantity: 3, locked: false },
      { user_id: 'j1', item_id: 'ball', quantity: 2, locked: true },
    ])
  })

  it('base que nao da pra ler cai na leitura inteira', async () => {
    await entrarNoFlush({} as never, 'j1', 1800, undefined, { team: 'x' })
    expect(idas).toEqual(['entrar_no_flush'])
  })

  it('devolve os itens como linhas com user_id (o diff da gravacao precisa dele)', async () => {
    const r = await entrarNoFlush({} as never, 'j1', 1800)
    expect(r?.janela?.snapshot.items).toEqual([{ user_id: 'j1', item_id: 'potion', quantity: 3, locked: false }])
  })
})
