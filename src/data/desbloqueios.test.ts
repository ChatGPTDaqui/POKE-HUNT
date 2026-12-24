import { describe, expect, it } from 'vitest'
import { DESBLOQUEIO_POR_TELA, passoQueLibera, telasQueOCapituloAbre, telasQueOPassoAbre, textoDoRequisito } from './desbloqueios'
import { PRIMEIROS_PASSOS } from './primeirosPassos'

const indice = (id: string) => PRIMEIROS_PASSOS.findIndex(p => p.id === id)

describe('cadeados dos menus', () => {
  it('todo cadeado aponta para um passo que existe', () => {
    for (const [tela, passo] of Object.entries(DESBLOQUEIO_POR_TELA)) expect(indice(passo), tela).toBeGreaterThanOrEqual(0)
  })

  it('nenhum passo pede um menu que ele mesmo (ou um depois dele) destranca', () => {
    for (const [i, p] of PRIMEIROS_PASSOS.entries()) {
      const libera = p.destino ? passoQueLibera(p.destino) : null
      if (libera) expect(indice(libera), `${p.id} pede ${p.destino}`).toBeLessThan(i)
    }
  })

  it('Equipe, Mochila, Hunt e Loja nunca ficam trancadas', () => {
    for (const tela of ['equipe', 'mochila', 'hunts', 'loja', 'pokedex', 'social', 'wiki', 'tutoriais', 'config']) {
      expect(passoQueLibera(tela), tela).toBeNull()
    }
  })

  it('o requisito cita o objetivo pelo nome e o capítulo dele', () => {
    expect(textoDoRequisito('equipe_de_dois')).toBe('Abre ao concluir o objetivo “Coloque um 2º POKE na Equipe” (Capítulo 1).')
    expect(textoDoRequisito('equipe_de_dois', true)).toBe('Cap. 1')
    expect(textoDoRequisito('primeiro_lord', false, true)).toContain('“Vença o seu primeiro Lord” (Capítulo 3)')
  })

  it('Mercado e Troca abrem no primeiro Lord, e não atrás do estágio 2', () => {
    expect(passoQueLibera('mercado')).toBe('primeiro_lord')
    expect(passoQueLibera('troca')).toBe('primeiro_lord')
    expect(telasQueOPassoAbre('estagio_2')).toEqual([])
  })

  it('o que os capítulos abrem é a lista inteira dos cadeados, sem repetir', () => {
    const nomes = [1, 2, 3, 4, 5].flatMap(telasQueOCapituloAbre)
    expect(nomes).toHaveLength(Object.keys(DESBLOQUEIO_POR_TELA).length)
    expect(new Set(nomes).size).toBe(nomes.length)
    expect(telasQueOCapituloAbre(1)).toEqual(['Contratos'])
  })
})
