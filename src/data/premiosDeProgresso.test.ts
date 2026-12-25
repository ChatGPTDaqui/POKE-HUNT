// Premios de progresso: os numeros do cliente e do SQL sao os mesmos. Tambem
// GERA o bloco de familias e o par `_dev`:
//
//   GERAR_PREMIOS=1 npx vitest run src/data/premiosDeProgresso.test.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIOMAS } from './biomas'
import { DESAFIOS_POR_DIA } from './ginasios'
import { FAMILIAS, TOTAL_DE_FAMILIAS, familiaDaEspecie } from './familias'
import { LEGENDARY_SPECIES_IDS } from './legendaries'
import { ALVO_DO_USO, ALVO_DO_USO_EM_EQUIPE, ABATES_PARA_CHOCAR, CHANCE_DO_CONTRATO, POKES_PARA_CONTRATO_DE_USO, RARIDADES_DO_OVO } from './ovos'
import { ITENS_SEGURAVEIS } from './itensSeguraveis'
import { CONQUISTAS } from './conquistas'
import { MOLDURAS_DE_MERITO } from './molduras'
import {
  DEGRAUS_DA_ESCOLHA, GRAUS_DO_DOMINIO, INSIGNIAS_DA_LIGA, INSIGNIAS_DA_METADE, PEDRAS_DO_PREMIO, TOTAL_DE_GRAUS_DO_DOMINIO, ULTRA_BALLS_DO_DOMINIO,
  contaParaODominio, familiasMaisPerto, grauDoDominio, grausDaConta, premiosAColetar, type EstadoDosPremios,
} from './premiosDeProgresso'
import { comEstagioLimpo, progressoPorBiomaDefault } from './progressoDeBioma'
import { SPECIES } from './pokes'
import { traitsDaEspecie } from './traits'

const PUBLIC = 'supabase/migrations/20261225180000_premios_de_progresso_public.sql'
const DEV = 'supabase/migrations/20261225180001_premios_de_progresso_dev.sql'
const INICIO = '-- FAMILIAS:INICIO'
const FIM = '-- FAMILIAS:FIM'
const ler = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n')
const lit = (s: string | null | undefined) => (s == null ? 'null' : `'${s.replace(/'/g, "''")}'`)

function blocoDasFamilias(): string {
  const linhas = Object.entries(FAMILIAS).flatMap(([base, membros]) => membros.map((m) => {
    const t = traitsDaEspecie(base)
    return `  ('premio', ${lit(m)}, ${lit(base)}, 1, array[${(t?.normais ?? []).map(lit).join(', ')}]::text[], ${lit(t?.oculta)})`
  })).sort()
  return [
    INICIO,
    "delete from public.ovo_catalogo where bioma = 'premio';",
    'insert into public.ovo_catalogo (bioma, species_id, base_id, peso, traits, trait_oculta) values',
    linhas.join(',\n') + ';',
    FIM,
  ].join('\n')
}
const atualizado = (sql: string) => sql.slice(0, sql.indexOf(INICIO)) + blocoDasFamilias() + sql.slice(sql.indexOf(FIM) + FIM.length)
const paraDev = (sql: string) => '-- Espelho de 20261225180000_premios_de_progresso_public.sql no schema `dev`. GERADO por src/data/premiosDeProgresso.test.ts.\n'
  + sql.replace(/public\./g, 'dev.').replace(/set search_path = public/g, 'set search_path = dev, public')

if (process.env.GERAR_PREMIOS === '1') {
  const novo = atualizado(ler(PUBLIC))
  writeFileSync(PUBLIC, novo, 'utf8')
  writeFileSync(DEV, paraDev(novo), 'utf8')
}
const SQL = ler(PUBLIC)

describe('SQL e cliente concordam', () => {
  it('familias e par dev em dia (rode GERAR_PREMIOS=1)', () => {
    expect(SQL).toBe(atualizado(SQL))
    expect(ler(DEV)).toBe(paraDev(SQL))
  })

  it('dominio: graus, premios e conquistas', () => {
    const [a, b, c, d] = GRAUS_DO_DOMINIO
    expect(SQL).toContain(`(c.valor >= ${a})::int + (c.valor >= ${b})::int + (c.valor >= ${c})::int + (c.valor >= ${d})::int`)
    expect(SQL).toContain(`case v_grau when 1 then ${a} when 2 then ${b} else ${c} end`)
    expect(SQL).toContain(`v_item := 'ultra_ball'; v_qtd := ${ULTRA_BALLS_DO_DOMINIO};`)
    expect(SQL.split(`v_qtd := ${PEDRAS_DO_PREMIO};`)).toHaveLength(3)
    const alvo = (id: string) => (CONQUISTAS.find((q) => q.id === id)!.regra as { alvo: number }).alvo
    expect([alvo('dominio_dez'), alvo('dominio_vinte_e_cinco'), alvo('dominio_da_metade'), alvo('dominio_total')])
      .toEqual([0.1, 0.25, 0.5, 1].map((p) => Math.ceil(TOTAL_DE_GRAUS_DO_DOMINIO * p)))
  })

  it('biomas: a pedra e a do tipo-casa', () => {
    for (const b of BIOMAS) expect(SQL).toContain(`when '${b.chave}' then '${b.tipo.toLowerCase()}'`)
  })

  it('ligas e ovos', () => {
    expect(SQL).toContain(`v_alvo::int) >= ${INSIGNIAS_DA_METADE}`)
    expect(SQL).toContain(`_insignias_da_liga(p_user, 100) >= ${INSIGNIAS_DA_LIGA}`)
    expect(SQL).toContain(`select ${DESAFIOS_POR_DIA} + case when public._insignias_da_liga(p_user, 300) >= ${INSIGNIAS_DA_LIGA}`)
    expect(SQL).toContain(`case v_ovo when 'raro' then ${ABATES_PARA_CHOCAR.raro} else ${ABATES_PARA_CHOCAR.ultra} end`)
  })

  it('contratos de uso: chance, alvos e minimo de POKEs', () => {
    let soma = 0
    for (const r of RARIDADES_DO_OVO.slice(0, 4)) { soma += CHANCE_DO_CONTRATO[r]; expect(SQL).toContain(`v_sorteio < ${soma} then '${r}'`) }
    const caso = (t: Record<string, number>) => `case v_raridade when 'comum' then ${t.comum} when 'incomum' then ${t.incomum} when 'raro' then ${t.raro} when 'ultra' then ${t.ultra} else ${t.legendary} end`
    expect(SQL).toContain(caso(ALVO_DO_USO))
    expect(SQL).toContain(caso(ALVO_DO_USO_EM_EQUIPE))
    expect(SQL).toContain(`location in ('team', 'bag')) >= ${POKES_PARA_CONTRATO_DE_USO};`)
  })

  it('itens epicos ficam fora da escolha', () => {
    const epicos = Object.values(ITENS_SEGURAVEIS).filter((i) => !DEGRAUS_DA_ESCOLHA.includes(i.degrau)).map((i) => `'${i.id}'`)
    const lista = /p_escolha in \(([^)]*)\)/.exec(SQL)![1].split(', ')
    expect(lista.sort()).toEqual(epicos.sort())
  })

  it('molduras de merito', () => {
    for (const m of MOLDURAS_DE_MERITO) {
      expect(SQL).toContain(`when '${m.conquista}' then '${m.id}'`)
      expect(CONQUISTAS.some((c) => c.id === m.conquista), m.conquista).toBe(true)
    }
  })
})

describe('familias', () => {
  it('junta todas as evolucoes e deixa as lendarias de fora', () => {
    expect(familiaDaEspecie('espeon')).toBe('eevee')
    expect(familiaDaEspecie('bellossom')).toBe('oddish')
    expect(familiaDaEspecie('charizard')).toBe('charmander')
    const todas = Object.values(FAMILIAS).flat()
    expect(todas).toHaveLength(Object.keys(SPECIES).length - LEGENDARY_SPECIES_IDS.length)
    expect(Object.keys(FAMILIAS)).toHaveLength(TOTAL_DE_FAMILIAS)
    for (const [base, membros] of Object.entries(FAMILIAS)) expect(membros, base).toContain(base)
  })
})

describe('o que ha para coletar', () => {
  const vazio: EstadoDosPremios = { coletados: [], dominio: {}, insignias: {}, niveis: {} }
  it('nada em conta nova', () => expect(premiosAColetar(progressoPorBiomaDefault(), vazio)).toEqual([]))

  it('retroativo, uma vez so', () => {
    let p = comEstagioLimpo(progressoPorBiomaDefault(), 'mata', 10)
    p = comEstagioLimpo(comEstagioLimpo(p, 'mata', 10, true), 'mata', 11, true)
    const chaves = (e: EstadoDosPremios) => premiosAColetar(p, e).map((x) => x.chave)
    const e = { ...vazio, insignias: { 100: 9, 200: 8 }, dominio: { oddish: 2_500, inexistente: 9_999 } }
    expect(chaves(e)).toEqual(['bioma:mata', 'pesadelo:mata', 'profundo:mata:1', 'insignias:100', 'dominio:oddish:1', 'dominio:oddish:2'])
    expect(chaves({ ...e, coletados: ['bioma:mata', 'dominio:oddish:1'] })).toEqual(['pesadelo:mata', 'profundo:mata:1', 'insignias:100', 'dominio:oddish:2'])
  })

  it('graus, barra e as tres familias mais perto', () => {
    expect([0, 499, 500, 5_999, 12_000].map(grauDoDominio)).toEqual([0, 0, 1, 2, 4])
    const d = { oddish: 12_000, pidgey: 490, eevee: 600, abra: 5_900, onix: 1 }
    expect(grausDaConta(d)).toBe(4 + 0 + 1 + 2)
    expect(familiasMaisPerto(d).map((f) => f.base)).toEqual(['abra', 'pidgey', 'eevee'])
    expect(contaParaODominio(100, 50)).toBe(true)
    expect(contaParaODominio(100, 49)).toBe(false)
  })
})
