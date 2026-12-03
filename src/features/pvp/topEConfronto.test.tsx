// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as rpc from '@/data/remote/pvpRpc'
import { TopDaLigaPvp } from './TopDaLigaPvp'
import { TelaDeConfronto } from './TelaDeConfronto'

vi.mock('@/data/remote/pvpRpc', () => ({ topDaLigaPvp: vi.fn(), cartaoPvp: vi.fn() }))

afterEach(() => { cleanup(); vi.clearAllMocks() })

const cartao = (userId: string, extra: Partial<rpc.CartaoPvp> = {}): rpc.CartaoPvp => ({
  userId, nome: userId, avatar: null, titulo: null, bot: false, divisao: 'ouro_3', pdl: 50, moldura: null, ...extra,
})

const MIGRATIONS = (['public', 'dev'] as const).map((s) => ({
  schema: s,
  sql: readFileSync(`supabase/migrations/2026120220000${s === 'public' ? 0 : 1}_pvp_top_e_confronto_${s}.sql`, 'utf8'),
}))

describe('migration do top e do cartão', () => {
  for (const { schema: S, sql } of MIGRATIONS) {
    it(`só leitura e sem anon (${S})`, () => {
      expect(sql).not.toMatch(/\b(insert|update|delete)\b/i)
      expect(sql).toContain(`revoke execute on function ${S}._cartao_pvp_json(uuid) from public, anon, authenticated;`)
      expect(sql).toContain(`revoke execute on function ${S}.cartao_pvp(uuid) from anon;`)
      expect(sql).toContain(`revoke execute on function ${S}.top_da_liga_pvp() from anon;`)
      expect(sql).toContain(`not exists (select 1 from ${S}.pvp_bots b where b.user_id = r.user_id)`)
      expect(sql).toContain('where l.pos <= 10')
    })
  }
})

function desenharTop(meuId: string) {
  render(<QueryClientProvider client={new QueryClient()}><TopDaLigaPvp meuId={meuId} /></QueryClientProvider>)
}

describe('Top da liga', () => {
  it('lista o top e destaca você', async () => {
    vi.mocked(rpc.topDaLigaPvp).mockResolvedValue({
      divisao: 'ouro_2', posicao: 2, total: 12,
      top: [{ ...cartao('Lance'), posicao: 1 }, { ...cartao('eu', { divisao: 'ouro_2' }), posicao: 2 }],
    })
    desenharTop('eu')
    const secao = await screen.findByRole('region', { name: 'Top Ouro' })
    expect(within(secao).getByText('você é o 2º de 12')).toBeTruthy()
    expect(within(secao).getByText('Lance')).toBeTruthy()
    const minha = within(secao).getByText('Você').closest('li')!
    expect(minha.getAttribute('aria-current')).toBe('true')
  })

  it('fora do top, a sua linha aparece no fim', async () => {
    vi.mocked(rpc.topDaLigaPvp).mockResolvedValue({
      divisao: 'prata_1', posicao: 14, total: 30, top: [{ ...cartao('Misty', { divisao: 'prata_3' }), posicao: 1 }],
    })
    vi.mocked(rpc.cartaoPvp).mockResolvedValue(cartao('eu', { divisao: 'prata_1', pdl: 3 }))
    desenharTop('eu')
    expect(await screen.findByText('14º')).toBeTruthy()
    expect(screen.getByText('Você')).toBeTruthy()
  })
})

describe('Tela de confronto', () => {
  it('mostra os dois lados com divisão; bot sem divisão', () => {
    render(<TelaDeConfronto confronto={{ eu: cartao('Rafa', { divisao: 'ouro_2' }), rival: cartao('Giovanni', { bot: true, divisao: null }) }} />)
    const tela = screen.getByRole('status', { name: 'Duelo: Rafa contra Giovanni' })
    expect(within(tela).getByText('Ouro II')).toBeTruthy()
    expect(within(tela).getByText('Treinador da arena')).toBeTruthy()
  })

  it('rival ainda carregando', () => {
    render(<TelaDeConfronto confronto={{ eu: cartao('Rafa'), rival: null }} />)
    expect(screen.getByLabelText('Rival carregando')).toBeTruthy()
  })

  it('sem confronto não desenha nada', () => {
    render(<TelaDeConfronto confronto={null} />)
    expect(screen.queryByRole('status')).toBeNull()
  })
})
