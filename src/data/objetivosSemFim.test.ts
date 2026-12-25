import { describe, expect, it } from 'vitest'
import { metaMaisPerto, metasSemFim } from './objetivosSemFim'

const premios = (x = {}) => ({ coletados: [], dominio: {}, insignias: {}, niveis: {}, ...x })

describe('metas de longo prazo', () => {
  it('escolhe a mais perto do proximo degrau', () => {
    const m = metasSemFim({ progresso: { nightmare_mata: 12 }, especialidades: {}, pesadeloAberto: true,
      premios: premios({ niveis: { 100: 5, 150: 1 }, insignias: { 100: 18, 200: 3 } }) })
    expect(m.find((x) => x.id === 'lv100')).toMatchObject({ atual: 5, alvo: 6 })
    expect(m.find((x) => x.id === 'profundo')).toMatchObject({ atual: 2, alvo: 5 })
    expect(m.find((x) => x.id === 'insignias')).toMatchObject({ atual: 21, alvo: 36 })
    expect(metaMaisPerto(m)?.id).toBe('lv100')
  })
  it('sem servidor sobra a Especialidade, e o Profundo so aparece com o Pesadelo aberto', () => {
    expect(metasSemFim({ progresso: {}, especialidades: {}, pesadeloAberto: false, premios: null }).map((x) => x.id)).toEqual(['especialidades'])
  })
  it('escada completa nao vira sugestao', () => {
    const m = metasSemFim({ progresso: {}, especialidades: {}, pesadeloAberto: false, premios: premios({ niveis: { 100: 40, 150: 9, 250: 6 } }) })
    expect(m.find((x) => x.id === 'lv100')).toMatchObject({ atual: 12, alvo: 12 })
    expect(metaMaisPerto(m)?.id).not.toMatch(/^lv/)
  })
})
