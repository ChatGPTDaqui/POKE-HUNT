import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ITEMS } from './items'
import PREMIOS from './premiosDoDiario.json'
import {
  BONUS_DO_LOGIN, DIAS_DO_CALENDARIO, DIAS_ESPECIAIS, METAS_DO_DIA, TABELA_DO_LOGIN,
  diaDeBrasilia, msAteVirarODia, proximoEspecial, recompensaDaMeta, recompensaDoLogin,
} from './diario'

// A migration vigente do Diário (prêmios v2). Uma nova versão troca este nome.
const MIGRATIONS = (['public', 'dev'] as const).map(s => ({
  schema: s,
  sql: readFileSync(`supabase/migrations/2026120112000${s === 'public' ? 0 : 1}_diario_premios_v2_${s}.sql`, 'utf8'),
}))

describe('Diário: cliente e RPC concordam', () => {
  for (const { schema, sql } of MIGRATIONS) {
    it(`a tabela da RPC é a do cliente (${schema})`, () => {
      const literal = sql.match(/c_premios constant jsonb := '(.*?)';/)![1]
      expect(JSON.parse(literal)).toEqual(PREMIOS)
    })
    it(`a RPC aplica a regra como o cliente (${schema})`, () => {
      expect(sql).toContain("v_ouro := greatest((v_regra->>'piso')::bigint, v_base / (v_regra->>'divisor')::int);")
      expect(sql).toContain("v_regra := coalesce(c_premios->'login'->(v_k - 1), c_premios->'bonus');")
      expect(sql).toContain(`p_item not in ('login', ${METAS_DO_DIA.map(m => `'${m.id}'`).join(', ')})`)
    })
    it(`segurança (${schema}): sem escrita do cliente, dia de Brasília, toca players`, () => {
      expect(sql).not.toMatch(/grant [^;]*(insert|update)[^;]* to authenticated/)
      expect(sql).toContain(`revoke execute on function ${schema}.coletar_diario(text) from anon;`)
      expect(sql).toContain(`revoke execute on function ${schema}._sequencia_do_diario(uuid, date) from anon, authenticated;`)
      expect(sql).toContain(`update ${schema}.players set gold = gold + v_ouro, diamonds = diamonds + v_diamantes where user_id = v_user_id;`)
      expect(sql).toContain('pg_advisory_xact_lock')
    })
  }

  it('todo item de prêmio existe no catálogo', () => {
    const regras = [...TABELA_DO_LOGIN, BONUS_DO_LOGIN, ...Object.values(PREMIOS.metas)]
    for (const r of regras) for (const i of r.itens) {
      expect(ITEMS[i.itemId], i.itemId).toBeTruthy()
      expect(Number.isInteger(i.quantidade) && i.quantidade > 0).toBe(true)
    }
  })

  it('calendário de 28 dias, cada dia da semana com prêmio próprio', () => {
    expect(DIAS_DO_CALENDARIO).toBe(28)
    const semana = TABELA_DO_LOGIN.slice(0, 7).map(r => JSON.stringify(r))
    expect(new Set(semana).size).toBe(7)
  })

  it('semanas escalam e o prêmio da semana cresce até o dia 28', () => {
    const totalDeItens = (k: number) => recompensaDoLogin(k, 10).itens.reduce((n, i) => n + i.quantidade, 0)
    expect(totalDeItens(8)).toBeGreaterThan(totalDeItens(1))
    expect(totalDeItens(22)).toBeGreaterThan(totalDeItens(15))
    const especiais = DIAS_ESPECIAIS.map(k => recompensaDoLogin(k, 50))
    for (let i = 1; i < especiais.length; i++) {
      expect(especiais[i].ouro).toBeGreaterThan(especiais[i - 1].ouro)
      expect(especiais[i].diamantes!).toBeGreaterThan(especiais[i - 1].diamantes!)
    }
  })

  it('diamantes do mês ficam contidos (Mercado usa diamante como moeda)', () => {
    const doLogin = TABELA_DO_LOGIN.reduce((n, r) => n + r.diamantes, 0)
    const dasMetas = Object.values(PREMIOS.metas).reduce((n, r) => n + r.diamantes, 0) * 31
    expect(doLogin).toBeLessThanOrEqual(100)
    expect(doLogin + dasMetas).toBeLessThanOrEqual(140)
  })

  it('valores de referência', () => {
    expect(recompensaDoLogin(1, 10)).toEqual({ ouro: 400, itens: [{ itemId: 'great_ball', quantidade: 15 }] })
    expect(recompensaDoLogin(28, 300).ouro).toBe(480000)
    expect(recompensaDoLogin(28, 1).diamantes).toBe(40)
    expect(recompensaDoLogin(30, 10)).toEqual(recompensaDoLogin(29, 10))
    expect(recompensaDaMeta('meta_1000', 100).ouro).toBe(30000)
    expect(recompensaDaMeta('meta_100', 10)).toEqual({ ouro: 500, itens: [{ itemId: 'great_ball', quantidade: 20 }, { itemId: 'super_potion', quantidade: 10 }] })
  })

  it('próximo prêmio da semana', () => {
    expect(proximoEspecial(1)).toBe(7)
    expect(proximoEspecial(7)).toBe(7)
    expect(proximoEspecial(8)).toBe(14)
    expect(proximoEspecial(29)).toBeNull()
  })

  it('o dia vira à meia-noite de Brasília, não de UTC', () => {
    expect(diaDeBrasilia(new Date('2026-10-11T02:30:00Z'))).toBe('2026-10-10')
    expect(diaDeBrasilia(new Date('2026-10-11T03:30:00Z'))).toBe('2026-10-11')
    expect(msAteVirarODia(new Date('2026-10-11T02:30:00Z'))).toBe(30 * 60_000)
    expect(msAteVirarODia(new Date('2026-10-11T03:00:00Z'))).toBe(86_400_000)
  })
})
