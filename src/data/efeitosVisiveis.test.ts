// A lista unica de efeitos (plano docs/planos/2026-12-06-buffs-debuffs-visual.md).
import { describe, it, expect } from 'vitest'
import { criarInimigoDeTeste } from '@/engine/testes/inimigoDeTeste'
import { darEstagio } from '@/engine/testes/estagioDeTeste'
import { TURNO_SEGUNDOS } from './abilities'
import { efeitosVisiveis, estaAcabando, fileiraNoCampo, PRAZO_ACABANDO_SEGUNDOS, type EfeitoVisivel } from './efeitosVisiveis'
import { setasDeEstagio, textoDoSelo } from './statLabels'

function poke() {
  return criarInimigoDeTeste({ counters: { entity: 1, effect: 1, pendingHit: 1 } }, 'pidgey', 10, { x: 0, y: 0 })
}

describe('setas de intensidade', () => {
  it('uma seta por degrau, ate tres', () => {
    expect(setasDeEstagio(1)).toBe('▲')
    expect(setasDeEstagio(2)).toBe('▲▲')
    expect(setasDeEstagio(6)).toBe('▲▲▲')
    expect(setasDeEstagio(-1)).toBe('▼')
    expect(setasDeEstagio(-4)).toBe('▼▼▼')
    expect(setasDeEstagio(0)).toBe('')
  })
  it('o selo e sigla mais setas: +1 e +2 nao saem iguais', () => {
    expect(textoDoSelo('atkFis', 1)).toBe('AtkF▲')
    expect(textoDoSelo('atkFis', 2)).toBe('AtkF▲▲')
    expect(textoDoSelo('speed', -1)).toBe('Vel▼')
  })
})

describe('efeitosVisiveis', () => {
  it('sem nada ativo, lista vazia', () => {
    expect(efeitosVisiveis(poke())).toEqual([])
    expect(efeitosVisiveis(null)).toEqual([])
  })

  it('condicao vem com a propria sigla e cor, nao a do tipo do POKE', () => {
    const p = poke()
    p.poke.status = { tipo: 'burn', turnosRestantes: null }
    p.statusVolatil = { tipo: 'confusion', turnosRestantes: 3 }
    const [quei, conf] = efeitosVisiveis(p)
    expect(quei).toMatchObject({ sigla: 'QUE', categoria: 'condicao', polaridade: 'ruim', prazo: null })
    expect(conf).toMatchObject({ sigla: 'CNF', prazo: 3 * TURNO_SEGUNDOS })
    expect(quei.cor).not.toBe(conf.cor)
  })

  it('atributo traz setas, porcentagem e o prazo da fonte que vence por ultimo', () => {
    const p = poke()
    darEstagio(p, 'atkFis', 2, { proprio: true, id: 'swords_dance' })
    darEstagio(p, 'speed', -1, { id: 'string_shot' })
    const lista = efeitosVisiveis(p)
    expect(lista.map((e) => e.sigla)).toEqual(['AtkF▲▲', 'Vel▼'])
    expect(lista[0]).toMatchObject({ polaridade: 'bom', detalhe: '+100%' })
    expect(lista[1]).toMatchObject({ polaridade: 'ruim', detalhe: '−33%' })
    expect(lista[0].prazo).toBeGreaterThan(0)
    expect(lista[0].fontes).toHaveLength(1)
  })

  it('estados que nunca tinham representacao entram como controle ou protecao', () => {
    const p = poke()
    p.seeded = { sourceId: 'x' }
    p.presoAte = 9
    p.silenciadoAte = 6
    p.escudos = { reflect: 12 }
    p.substitutoHp = 20
    const lista = efeitosVisiveis(p)
    const por = (id: string) => lista.find((e) => e.id === id)!
    expect(por('preso')).toMatchObject({ categoria: 'controle', polaridade: 'ruim', prazo: 9 })
    expect(por('semente')).toMatchObject({ categoria: 'controle', prazo: null })
    expect(por('provocado').categoria).toBe('controle')
    expect(por('reflect')).toMatchObject({ categoria: 'protecao', polaridade: 'bom', prazo: 12 })
    expect(por('substituto').detalhe).toBe('20 HP')
  })

  it('ordem: condicao, atributo, controle, protecao', () => {
    const p = poke()
    p.escudos = { lightScreen: 5 }
    p.seeded = { sourceId: 'x' }
    darEstagio(p, 'def', -1)
    p.poke.status = { tipo: 'poison', turnosRestantes: null }
    expect(efeitosVisiveis(p).map((e) => e.categoria)).toEqual(['condicao', 'atributo', 'controle', 'protecao'])
  })

  it('timer zerado nao conta como ativo', () => {
    const p = poke()
    p.silenciadoAte = 0
    p.escudos = { reflect: 0 }
    expect(efeitosVisiveis(p)).toEqual([])
  })
})

describe('fileiraNoCampo', () => {
  const ef = (id: string, categoria: EfeitoVisivel['categoria'], polaridade: EfeitoVisivel['polaridade'] = 'ruim') =>
    ({ id, categoria, polaridade }) as EfeitoVisivel

  it('so condicao e atributo ganham texto; o resto vira +N', () => {
    const f = fileiraNoCampo([ef('par', 'condicao'), ef('atk', 'atributo', 'bom'), ef('semente', 'controle'), ef('reflect', 'protecao', 'bom')])
    expect(f.etiquetas.map((e) => e.id)).toEqual(['par', 'atk'])
    expect(f.resto).toEqual({ quantos: 2, polaridade: 'ruim' })
  })

  it('nunca passa de quatro, contando o +N', () => {
    const lista = ['a', 'b', 'c', 'd', 'e'].map((id) => ef(id, 'atributo', 'bom'))
    const f = fileiraNoCampo(lista)
    expect(f.etiquetas).toHaveLength(3)
    expect(f.resto).toEqual({ quantos: 2, polaridade: 'bom' })
    expect(fileiraNoCampo(lista.slice(0, 4)).resto).toBeNull()
  })

  it('so protecao: o +N e bom', () => {
    expect(fileiraNoCampo([ef('reflect', 'protecao', 'bom')]).resto).toEqual({ quantos: 1, polaridade: 'bom' })
  })
})

it('acabando = dois ultimos turnos', () => {
  expect(estaAcabando({ prazo: PRAZO_ACABANDO_SEGUNDOS })).toBe(true)
  expect(estaAcabando({ prazo: PRAZO_ACABANDO_SEGUNDOS + 1 })).toBe(false)
  expect(estaAcabando({ prazo: null })).toBe(false)
})
