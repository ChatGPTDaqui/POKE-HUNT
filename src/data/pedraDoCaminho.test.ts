// O cliente e o servidor precisam cobrar a MESMA pedra: o mapa do codigo e a
// migration sao escritos em lugares diferentes, e divergir tranca a evolucao.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PEDRA_DO_CAMINHO } from './pedraDoCaminho'
import { opcoesDeEvolucao, SPECIES } from './pokes'
import { STONE_ITEMS } from './stones'

const MIGRATIONS = [
  'supabase/migrations/20261218120100_pedras_da_franquia_public.sql',
  'supabase/migrations/20261218120101_pedras_da_franquia_dev.sql',
].map((p) => readFileSync(p, 'utf8'))

it.each(MIGRATIONS)('a migration grava os mesmos caminhos e nomes', (sql) => {
  const caminhos = Object.fromEntries(
    [...sql.matchAll(/\('(\w+)', '(\w+)', '([A-Z]+)'::/g)].map((m) => [`${m[1]}>${m[2]}`, m[3]]))
  expect(caminhos).toEqual(PEDRA_DO_CAMINHO)
  for (const item of Object.values(STONE_ITEMS)) {
    expect(sql).toContain(`('${item.id}', '${item.name}', '${item.description}')`)
  }
})

it('todo caminho existe no catalogo e e evolucao especial', () => {
  for (const chave of Object.keys(PEDRA_DO_CAMINHO)) {
    const [de, para] = chave.split('>')
    expect(opcoesDeEvolucao(SPECIES[de]).find((o) => o.to === para)?.isSpecial, chave).toBe(true)
  }
})
