import { expect, it } from 'vitest'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { avisoDaTaxa } from './avisoDaTaxa'

it('contra o lider do jogo nao sobra "Se voce perder" sem complemento', () => {
  expect(avisoDaTaxa(50_000, false)).toBe('Taxa de 50.000 de ouro, que não volta. Conta 1 dos 2 desafios de hoje.')
  expect(avisoDaTaxa(50_000, true)).toBe('Taxa de 50.000 de ouro, que não volta. Se você perder, 30% vão para o líder. Conta 1 dos 2 desafios de hoje.')
})

it('os dois textos saem traduzidos, com os numeros no lugar', () => {
  expect(criarTradutor(EN).traduzir(avisoDaTaxa(50_000, false))).toBe("Fee of 50.000 gold, which doesn't come back. Counts 1 of today's 2 challenges.")
  expect(criarTradutor(EN).traduzir(avisoDaTaxa(50_000, true))).toContain('If you lose, 30% goes to the leader.')
  expect(criarTradutor(ES).traduzir(avisoDaTaxa(50_000, false))).toContain('Cuenta 1 de los 2 desafíos')
  expect(criarTradutor(ES).traduzir(avisoDaTaxa(50_000, true))).toContain('Si pierdes, el 30%')
})
