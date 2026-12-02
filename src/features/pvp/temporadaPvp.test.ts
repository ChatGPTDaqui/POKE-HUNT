import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DIVISOES, MOLDURAS, diasAte, nomeDaTemporada } from './divisoes'

const MIGRATIONS = (['public', 'dev'] as const).map((s) => ({
  schema: s,
  sql: readFileSync(`supabase/migrations/2026120218000${s === 'public' ? 0 : 1}_pvp_temporadas_${s}.sql`, 'utf8'),
}))

describe('temporadas do PvP: migration', () => {
  for (const { schema: S, sql } of MIGRATIONS) {
    it(`escada e molduras iguais às do cliente (${S})`, () => {
      const escada = sql.match(/array\[('bronze_1'.*?'mestre')\]::text\[\]/)![1]
      expect(escada.split(', ').map((d) => d.slice(1, -1))).toEqual([...DIVISOES])
      const limiares = [...sql.matchAll(/\('(prata|ouro|platina|diamante|mestre)', (\d+)\)/g)].slice(0, 5)
      expect(limiares.map((m) => m[1])).toEqual([...MOLDURAS])
      for (const m of limiares) expect(DIVISOES[Number(m[2])].startsWith(m[1])).toBe(true)
    })

    it(`segurança (${S}): cliente só lê o que é dele e não vira temporada`, () => {
      expect(sql).not.toMatch(/grant [^;]*(insert|update|delete)[^;]* to authenticated/)
      expect(sql).toContain(`revoke execute on function ${S}.virar_temporada_pvp() from public, anon, authenticated;`)
      expect(sql).toContain(`revoke execute on function ${S}._pvp_rank_registrar_pico() from public, anon, authenticated;`)
      expect(sql).toContain(`revoke execute on function ${S}.equipar_moldura_pvp(text) from anon;`)
      expect(sql).toContain("raise exception 'Moldura ainda bloqueada.'")
      expect(sql.match(/enable row level security/g)).toHaveLength(3)
    })

    it(`virada (${S}): uma liga abaixo, PDL zerado, cron do próprio schema`, () => {
      expect(sql).toContain(`[${S}._indice_divisao_pvp(divisao) - 3 + 1]`)
      expect(sql).toContain('pdl = 0')
      expect(sql).toContain(`perform cron.schedule('pvp-temporada-${S}', '5 3 1 * *', 'select ${S}.virar_temporada_pvp();')`)
      expect(sql).toContain("if exists (select 1 from pg_extension where extname = 'pg_cron')")
      expect(sql).toContain("at time zone 'America/Sao_Paulo', 'YYYY-MM'")
      expect(sql).toContain('after insert or update of divisao')
    })
  }
})

describe('temporadas do PvP: cliente', () => {
  it('nome do mês e dias restantes', () => {
    expect(nomeDaTemporada('2026-12')).toBe('Dezembro')
    expect(nomeDaTemporada('2027-03')).toBe('Março')
    const agora = new Date('2026-12-02T15:00:00Z')
    expect(diasAte('2027-01-01T03:00:00Z', agora)).toBe(30)
    expect(diasAte('2026-12-02T20:00:00Z', agora)).toBe(1)
    expect(diasAte('2026-12-01T00:00:00Z', agora)).toBe(0)
  })
})
