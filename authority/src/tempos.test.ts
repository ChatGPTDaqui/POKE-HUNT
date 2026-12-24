import { afterEach, describe, expect, it, vi } from 'vitest'
import { criarApp } from './appSessao.js'
import { cabecalhoDeTempos, cronometrar, nomeDaEtapa, type Tempo } from './tempos.js'
import type { Config } from './db.js'

const ORIGEM = 'https://jogo.exemplo'
const base: Config = { supabaseUrl: 'https://x', serviceRoleKey: 'k' }

afterEach(() => vi.restoreAllMocks())

describe('tempos por etapa', () => {
  it('nome da etapa nunca leva filtro nem id do jogador', () => {
    expect(nomeDaEtapa('players?user_id=eq.abc-123')).toBe('players')
    expect(nomeDaEtapa('rpc/abrir_janela_do_flush')).toBe('abrir_janela_do_flush')
  })

  it('anota etapa sincrona, assincrona e a que falha', async () => {
    const tempos: Tempo[] = []
    const cfg = { ...base, tempos }
    expect(cronometrar(cfg, 'a', () => 1)).toBe(1)
    expect(await cronometrar(cfg, 'b', async () => 2)).toBe(2)
    expect(() => cronometrar(cfg, 'c', () => { throw new Error('x') })).toThrow('x')
    await expect(cronometrar(cfg, 'd', async () => { throw new Error('y') })).rejects.toThrow('y')
    expect(tempos.map((t) => t.nome)).toEqual(['a', 'b', 'c', 'd'])
    expect(cabecalhoDeTempos([{ nome: 'a', ms: 1.26 }])).toBe('a;dur=1.3')
  })

  it('a resposta traz os tempos, legiveis pela origem do jogo, sem misturar requests', async () => {
    const app = criarApp({ ...base, origensPermitidas: [ORIGEM] })
    const pedir = () => app(new Request('https://x/saude', { headers: { origin: ORIGEM } }))
    await pedir()
    const r = await pedir()
    expect(r.headers.get('server-timing')).toMatch(/^total;dur=[\d.]+, n;dur=2\.0$/)
    expect(r.headers.get('access-control-expose-headers')).toBe('server-timing')
    expect(r.headers.get('timing-allow-origin')).toBe(ORIGEM)
  })
})
