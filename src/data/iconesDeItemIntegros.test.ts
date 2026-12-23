// Os icones das tres Berries foram commitados sem os bytes \r (conversao de
// quebra de linha) e o navegador nao abria. A assinatura do PNG existe
// justamente pra denunciar isso.
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('todo icone de item e um PNG integro', () => {
  const dir = 'assets/item-icons'
  const ruins = readdirSync(dir).filter((f) => f.endsWith('.png'))
    .filter((f) => readFileSync(`${dir}/${f}`).subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
  expect(ruins).toEqual([])
})
