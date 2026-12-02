import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DIVISOES, aproveitamento, ligaDa, nivelDa, nomeDaDivisao, progressoNaDivisao, proximaDivisao } from './divisoes'

describe('divisões do ranqueado', () => {
  it('a ordem é a mesma do servidor', () => {
    const servidor = readFileSync('supabase/functions/jogo/servidor.js', 'utf8')
    const inicio = servidor.indexOf('"bronze_1"')
    const trecho = servidor.slice(inicio, servidor.indexOf('"mestre"', inicio) + 8)
    expect(trecho.match(/"[a-z_0-9]+"/g)!.map((s) => s.slice(1, -1))).toEqual([...DIVISOES])
  })

  it('nomes, ligas e marcas', () => {
    expect(nomeDaDivisao('bronze_1')).toBe('Bronze I')
    expect(nomeDaDivisao('ouro_2')).toBe('Ouro II')
    expect(nomeDaDivisao('mestre')).toBe('Mestre')
    expect(ligaDa('platina_3').id).toBe('platina')
    expect(nivelDa('diamante_3')).toBe(3)
    expect(nivelDa('mestre')).toBe(0)
    expect(ligaDa('desconhecida').id).toBe('bronze')
  })

  it('progresso de PDL até a próxima divisão', () => {
    expect(progressoNaDivisao('ouro_2', 64)).toEqual({ pct: 64, faltam: 36, proxima: 'ouro_3' })
    expect(progressoNaDivisao('bronze_1', -5)).toEqual({ pct: 0, faltam: 100, proxima: 'bronze_2' })
    expect(progressoNaDivisao('mestre', 340)).toEqual({ pct: 100, faltam: null, proxima: null })
    expect(proximaDivisao('diamante_3')).toBe('mestre')
  })

  it('aproveitamento', () => {
    expect(aproveitamento(48, 31)).toBe(61)
    expect(aproveitamento(0, 0)).toBeNull()
  })
})
