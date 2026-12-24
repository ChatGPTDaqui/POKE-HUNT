// CHEFE CAIU NA TELA, O SERVIDOR ADIANTA (sugestão de jogador, 17/12/2026).
// O adiantamento é tempo emprestado, nunca dado: a âncora vai ao futuro na mesma
// medida, o próximo flush desconta, e pedir de novo não acumula.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Config } from './db.js'
import type { LinhaSessao } from './progresso.js'

const PATCHES: { caminho: string; patch: Record<string, unknown> }[] = []
class ParouNaLeitura extends Error {}

vi.mock('./db.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('./db.js')>()
  const { comSnapshotViaRest } = await import('./snapshotViaRest.testutil.js')
  return comSnapshotViaRest({
    ...real,
    atualizarRetornando: vi.fn(async (_c: unknown, caminho: string, patch: Record<string, unknown>) => {
      PATCHES.push({ caminho, patch })
      return caminho.startsWith('game_sessions') ? [{ id: 'sessao-1' }] : []
    }),
    atualizar: vi.fn(async () => {}),
    selecionar: vi.fn(async (_c: unknown, caminho: string) => { throw new ParouNaLeitura(caminho) }),
    selecionarTudo: vi.fn(async (_c: unknown, caminho: string) => { throw new ParouNaLeitura(caminho) }),
    chamarRpc: vi.fn(async () => ({ ok: true })),
    inserir: vi.fn(async () => []),
    apagar: vi.fn(async () => {}),
  })
})

const { aplicarFlush, ADIANTAMENTO_DO_CHEFE_SEGUNDOS } = await import('./progresso.js')

function sessao(segundosAtras: number): LinhaSessao {
  return {
    id: 'sessao-1', user_id: 'j', map_id: 'floresta', poke_uid: 'p', seed: 1, rng_state: 1, rng_draws: 0,
    last_flush_at: new Date(Date.now() - segundosAtras * 1000).toISOString(),
    simulated_seconds: 0, closed_at: null, flushing_since: null, sequence_index: 0, sequence_cleared: false,
    sala_indice: 0, sala_chave: null, sala_abates: 0, ciclos: 0, sala_protetor: null,
  }
}

async function ancora(linha: LinhaSessao, opcoes = {}): Promise<number> {
  await aplicarFlush({} as Config, 'j', linha, opcoes).catch(() => {})
  const claim = PATCHES.find((p) => p.caminho.startsWith('game_sessions'))!
  return new Date(String(claim.patch.last_flush_at)).getTime()
}

beforeEach(() => { PATCHES.length = 0 })

describe('adiantamento do chefe', () => {
  it('com o chefe caído, simula mesmo abaixo do piso e leva a âncora ao futuro', async () => {
    const antes = Date.now()
    const a = await ancora(sessao(3), { adiantarChefe: true })
    expect(a - antes).toBeGreaterThanOrEqual(ADIANTAMENTO_DO_CHEFE_SEGUNDOS * 1000 - 50)
    expect(ADIANTAMENTO_DO_CHEFE_SEGUNDOS).toBeLessThanOrEqual(20)
  })

  it('com adiantamento em aberto, pedir de novo não adianta mais (âncora fica)', async () => {
    const linha = sessao(-10)
    expect(await ancora(linha, { adiantarChefe: true })).toBe(new Date(linha.last_flush_at).getTime())
  })

  it('o flush normal seguinte desconta a dívida em vez de reancorar', async () => {
    const linha = sessao(-10)
    expect(await ancora(linha)).toBe(new Date(linha.last_flush_at).getTime())
  })

  it('relógio muito para trás continua reancorando', async () => {
    const linha = sessao(-3600)
    expect(await ancora(linha)).not.toBe(new Date(linha.last_flush_at).getTime())
  })

  it('sessão fechando nunca adianta', async () => {
    const antes = Date.now()
    expect(await ancora(sessao(30), { adiantarChefe: true, ignorarPiso: true })).toBeLessThan(antes + 1000)
  })
})
