// A troca refeita (31/12/2026): os dois schemas recebem a mesma mudança, e a ficha
// guardada na oferta não leva dado interno do dono.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const ler = (s: string) => readFileSync(`supabase/migrations/${s}`, 'utf8').replace(/\r/g, '')
const publico = ler('20261231200000_troca_mostra_a_ficha_public.sql')
const dev = ler('20261231200001_troca_mostra_a_ficha_dev.sql')
const igualar = (s: string) => s.replace(/\bpublic\b/g, 'X').replace(/\bdev\b/g, 'X')

describe('migration da troca com ficha', () => {
  it('public e dev são o mesmo código', () => expect(igualar(dev)).toBe(igualar(publico)))
  it('a ficha sai sem dono, origem nem vínculo', () => {
    for (const campo of ['user_id', 'origem', 'vinculado']) expect(publico).toMatch(new RegExp(`- '${campo}'|'${campo}'`))
  })
  it('minha_troca só atende quem está logado', () => {
    expect(publico).toMatch(/revoke [^;]*minha_troca\(\)[^;]*from public, anon/i)
    expect(publico).toMatch(/grant execute on function public\.minha_troca\(\) to authenticated/i)
  })
})
