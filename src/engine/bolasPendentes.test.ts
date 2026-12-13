import { describe, expect, it, beforeEach } from 'vitest'
import { registrarBola, resolverBolas, bolaPendente, limparBolas } from './bolasPendentes'

describe('bola espera o flush', () => {
  beforeEach(limparBolas)
  it('a bola mais antiga da especie capturada brilha; as outras escapam; as depois do envio esperam', () => {
    registrarBola('a', 'zubat', 1)
    registrarBola('b', 'zubat', 2)
    registrarBola('c', 'paras', 3)
    registrarBola('d', 'zubat', 20)
    resolverBolas(['zubat'], 10, 11)
    expect(bolaPendente('a')).toMatchObject({ resultado: true, resolvidaEm: 11 })
    expect(bolaPendente('b')?.resultado).toBe(false)
    expect(bolaPendente('c')?.resultado).toBe(false)
    expect(bolaPendente('d')?.resultado).toBeUndefined()
  })
})
