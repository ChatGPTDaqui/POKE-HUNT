import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ARVORES, DIAS_DA_PROVA_FINAL, META_DO_DIA, PONTOS_POR_ARVORE, PORCENTO_DO_MARCO, contadoresDasProvas, diaDaProva, efeitosDasProfissoes,
  impedimentoDoTalento, lerProfissoes, marcoDaCamada, precoDoPonto, precoDoProximoPonto, profissoesVazias, reembolsoDoReset, talentosDaCamada,
  arredondarPorSorteio, type EstadoDasProfissoes,
} from './profissoes'
import { titulosDisponiveis, todosOsTitulos } from './titulos'

const cheia = (id: string): EstadoDasProfissoes => ({
  ...profissoesVazias(), talentos: Object.fromEntries(ARVORES.find((a) => a.id === id)!.talentos.map((t) => [t.id, t.max])),
})
const semProvas = [Infinity, Infinity, Infinity]

describe('profissoes', () => {
  it('cada arvore tem 60 pontos e os marcos caem em 35%, 60% e 100%', () => {
    for (const a of ARVORES) {
      let soma = 0
      for (const c of [1, 2, 3] as const) {
        soma += talentosDaCamada(a, c).reduce((s, t) => s + t.max, 0) + marcoDaCamada(a, c).max
        expect(Math.round((soma / PONTOS_POR_ARVORE) * 100), `${a.id} ${c}`).toBe(PORCENTO_DO_MARCO[c])
      }
    }
  })

  it('a primeira arvore custa ~421 milhoes e a segunda, mais de quatro vezes isso', () => {
    const soma = (de: number, ate: number) => { let s = 0; for (let n = de; n <= ate; n++) s += precoDoPonto(n); return s }
    expect(Math.round(soma(1, 60) / 1e6)).toBe(421)
    expect(soma(61, 120) / soma(1, 60)).toBeGreaterThan(4)
    expect(precoDoProximoPonto(cheia('mentor'))).toBe(precoDoPonto(61))
  })

  it('o Mentor completo paga 25% e abre a segunda vaga', () => {
    const e = { ...cheia('mentor'), aprendizes: ['a', 'b'] }
    expect(efeitosDasProfissoes(e)).toMatchObject({ expDoAprendiz: 0.25, aprendizes: ['a', 'b'], aprendizNoBau: 0.9 })
    expect(efeitosDasProfissoes({ ...e, talentos: { m_licao: 1 } })).toMatchObject({ expDoAprendiz: 0.05, aprendizes: ['a'] })
  })

  it('sem ponto nenhum nao ha efeito', () => expect(efeitosDasProfissoes(profissoesVazias())).toBeNull())

  it('marco pede a etapa cheia e a prova; a etapa seguinte pede o marco', () => {
    const e = { ...profissoesVazias(), talentos: { m_licao: 8, m_caderno: 6, m_exemplo: 5 } as Record<string, number> }
    expect(impedimentoDoTalento(e, 'm_pratica', 1e12, semProvas)).toBe('pontos')
    e.talentos.m_exemplo = 6
    expect(impedimentoDoTalento(e, 'm_pratica', 1e12, [299, 0, 0])).toBe('prova')
    expect(impedimentoDoTalento(e, 'm_pratica', 1e12, [300, 0, 0])).toBeNull()
    expect(impedimentoDoTalento(e, 'm_licao2', 1e12, semProvas)).toBe('camada')
    e.talentos.m_pratica = 1
    expect(impedimentoDoTalento(e, 'm_licao2', 1e12, semProvas)).toBeNull()
    expect(impedimentoDoTalento(e, 'm_licao2', 0, semProvas)).toBe('ouro')
    expect(impedimentoDoTalento(e, 'm_licao', 1e12, semProvas)).toBe('completo')
  })

  it('reset devolve 70% do que foi pago', () => expect(reembolsoDoReset({ ...profissoesVazias(), pago: { mentor: 101 } }, 'mentor')).toBe(70))

  it('jsonb estranho vira estado valido', () => {
    expect(lerProfissoes(null)).toEqual(profissoesVazias())
    expect(lerProfissoes({ talentos: { m_licao: 99, nada: 3 }, aprendizes: ['a', 1, 'b', 'c'], iv: 'forca' }))
      .toMatchObject({ talentos: { m_licao: 8 }, aprendizes: ['a', 'b'], iv: null })
  })

  it('provas: so conta arvore com ponto, e o dia so na reta final', () => {
    const agora = Date.UTC(2026, 11, 30, 2) // 23h do dia 29 em Sao Paulo
    const janela = { vitorias: 20, capturas: 3, comAprendiz: true, comOvo: true, niveisDoAprendiz: 2 }
    expect(diaDaProva(agora)).toBe('2026-12-29')
    expect(contadoresDasProvas(null, janela, agora)).toEqual({})
    expect(contadoresDasProvas(efeitosDasProfissoes({ ...profissoesVazias(), talentos: { m_licao: 1 } }), janela, agora))
      .toEqual({ 'prof:mentor:1': 20, 'prof:mentor:2': 2 })
    const reta = cheia('pesquisador'); delete reta.talentos.p_amuleto
    expect(contadoresDasProvas(efeitosDasProfissoes(reta), janela, agora))
      .toEqual({ 'prof:pesquisador:1': 3, 'prof_dia:pesquisador:2026-12-29': 3 })
    expect(contadoresDasProvas(efeitosDasProfissoes(cheia('pesquisador')), janela, agora)).toEqual({ 'prof:pesquisador:1': 3 })
  })

  it('a fracao que sobra vira sorteio', () => {
    expect(arredondarPorSorteio(10.5, 0.4)).toBe(11)
    expect(arredondarPorSorteio(10.5, 0.6)).toBe(10)
    expect(arredondarPorSorteio(10, 0)).toBe(10)
  })

  it('titulo so com o marco ativo', () => {
    const meus = titulosDisponiveis({}, undefined, { ...profissoesVazias(), talentos: { c_temperamento: 1 } })
    expect(meus.map((t) => t.nome)).toEqual(['Cuidador'])
    expect(todosOsTitulos().filter((t) => t.origem === 'profissao')).toHaveLength(9)
  })

  for (const [schema, n] of [['public', 0], ['dev', 1]] as const) {
    it(`o SQL (${schema}) tem o mesmo catalogo, os mesmos precos e as mesmas provas`, () => {
      const sql = readFileSync(`supabase/migrations/2026122912000${n}_profissoes_${schema}.sql`, 'utf8')
      const linhas = [...sql.matchAll(/^ {2}\('(\w+)', '(\w+)', (\d), (\d+), (true|false)\)/gm)].map((m) => m.slice(1).join())
      expect(linhas).toEqual(ARVORES.flatMap((a) => a.talentos.map((t) => [t.id, a.id, t.camada, t.max, Boolean(t.marco)].join())))
      expect(sql).toContain('round(37 * power((v_pontos + 1)::numeric, 1.5))::bigint * 1000')
      for (const a of ARVORES) a.provas.forEach((p, i) => expect(sql).toContain(`when '${a.id}${i + 1}' then ${p.alvo}`))
      expect(ARVORES.every((a) => a.provas[2].alvo === DIAS_DA_PROVA_FINAL)).toBe(true)
      expect(sql).toContain(`when 'pesquisador' then ${META_DO_DIA.pesquisador} else ${META_DO_DIA.mentor} end`)
      expect(META_DO_DIA.criador).toBe(META_DO_DIA.mentor)
      const outro = schema === 'dev' ? /\bpublic\./ : /\bdev\./
      expect(sql).not.toMatch(outro)
    })
  }
})
