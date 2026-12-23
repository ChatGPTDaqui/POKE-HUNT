// Ginasios (23/10/2026): regras do cliente, equipe do lider NPC e o SQL
// concordando. Tambem GERA o catalogo da migration e o par `_dev`:
//
//   GERAR_GINASIOS=1 npx vitest run src/data/ginasios.test.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DESAFIOS_POR_DIA, FAIXAS_DE_GINASIO, MANDATO_EM_DIAS, MAXIMO_DA_MESMA_ESPECIE, REPASSE_DO_LIDER,
  TAMANHO_DA_EQUIPE_DE_GINASIO, TIPOS_DE_GINASIO, NOME_DO_LIDER_NPC, equipeNpc, idDoGinasio,
  motivoDeEquipeInvalida, motivoDeNivelInsuficiente, taxaDoDuelo, pokeDoGinasio, partesDoGinasio, type PokeDeGinasio,
} from './ginasios'
import { SPECIES } from './pokes'
import { SUFIXO_DO_TIPO } from './titulos'
import { nomeDoGinasio } from '@/features/ginasios/BrasaoDeGinasio'

const PUBLIC = 'supabase/migrations/20261023140000_ginasios_public.sql'
const DEV = 'supabase/migrations/20261023140001_ginasios_dev.sql'
const INICIO = '-- CATALOGO:INICIO'
const FIM = '-- CATALOGO:FIM'
// A migration de 23/10 guarda as taxas do dia dela; as atuais estao em JUSTO.
const TAXAS_DE_OUTUBRO: Record<number, number> = { 100: 50_000, 200: 150_000, 300: 400_000, 400: 1_000_000, 500: 2_500_000 }
const lit = (s: string) => `'${s.replace(/'/g, "''")}'`

function blocoDoCatalogo(): string {
  const ginasios: string[] = []
  const lideres: string[] = []
  for (const f of FAIXAS_DE_GINASIO) {
    for (const t of TIPOS_DE_GINASIO) {
      const id = idDoGinasio(t, f.nivel)
      ginasios.push(`  (${lit(id)}, ${lit(t)}::text, ${f.nivel}, ${TAXAS_DE_OUTUBRO[f.nivel]})`)
      lideres.push(`  (${lit(id)}, ${lit(NOME_DO_LIDER_NPC(t))}, ${lit(JSON.stringify(equipeNpc(t, f)))}::jsonb, now() + interval '${MANDATO_EM_DIAS} days')`)
    }
  }
  return [
    INICIO,
    'insert into public.ginasio (id, tipo, faixa, taxa) values',
    ginasios.join(',\n'),
    'on conflict (id) do update set taxa = excluded.taxa;',
    '-- Lider NPC so na PRIMEIRA vez: ginasio que ja tem lider (humano ou NPC) fica como esta.',
    'insert into public.ginasio_lider (ginasio_id, lider_nome, equipe, mandato_ate) values',
    lideres.join(',\n'),
    'on conflict (ginasio_id) do nothing;',
    FIM,
  ].join('\n')
}

// Defesa do ginasio + rotacao (23/10/2026): public escrito a mao, dev derivado daqui.
const DEFESA = 'supabase/migrations/20261023160000_defesa_de_ginasio_e_rotacao_public.sql'
const DEFESA_DEV = 'supabase/migrations/20261023160001_defesa_de_ginasio_e_rotacao_dev.sql'
const defesaDev = () => paraDev(readFileSync(DEFESA, 'utf8'), '20261023160000_defesa_de_ginasio_e_rotacao_public.sql')
// Aviso ao lider (Social) + contadores das conquistas (24/10/2026): mesmo esquema.
const AVISOS = 'supabase/migrations/20261024120000_ginasio_avisos_e_contadores_public.sql'
const AVISOS_DEV = 'supabase/migrations/20261024120001_ginasio_avisos_e_contadores_dev.sql'
const avisosDev = () => paraDev(readFileSync(AVISOS, 'utf8'), '20261024120000_ginasio_avisos_e_contadores_public.sql')
// Equipe do desafiante (24/10/2026): mesmo esquema.
const DESAFIANTE = 'supabase/migrations/20261024140000_equipe_do_desafiante_public.sql'
const DESAFIANTE_DEV = 'supabase/migrations/20261024140001_equipe_do_desafiante_dev.sql'
const desafianteDev = () => paraDev(readFileSync(DESAFIANTE, 'utf8'), '20261024140000_equipe_do_desafiante_public.sql')
// Historico do ginasio (24/10/2026): mesmo esquema.
const HISTORICO = 'supabase/migrations/20261024160000_historico_do_ginasio_public.sql'
const HISTORICO_DEV = 'supabase/migrations/20261024160001_historico_do_ginasio_dev.sql'
const historicoDev = () => paraDev(readFileSync(HISTORICO, 'utf8'), '20261024160000_historico_do_ginasio_public.sql')
// Mural de lideres (24/10/2026): mesmo esquema.
const MURAL = 'supabase/migrations/20261024180000_mural_de_lideres_public.sql'
const MURAL_DEV = 'supabase/migrations/20261024180001_mural_de_lideres_dev.sql'
const muralDev = () => paraDev(readFileSync(MURAL, 'utf8'), '20261024180000_mural_de_lideres_public.sql')

// Ginasio justo (23/12/2026): nivel minimo, taxas novas e tempo so de luta.
const JUSTO = 'supabase/migrations/20261223150000_ginasio_justo_public.sql'
const JUSTO_DEV = 'supabase/migrations/20261223150001_ginasio_justo_dev.sql'
const justoDev = () => paraDev(readFileSync(JUSTO, 'utf8'), '20261223150000_ginasio_justo_public.sql')

// Tatica por vaga no ginasio e no PvP (23/12/2026): mesmo esquema.
const TATICA = 'supabase/migrations/20261223210000_tatica_nos_duelos_public.sql'
const TATICA_DEV = 'supabase/migrations/20261223210001_tatica_nos_duelos_dev.sql'
const taticaDev = () => paraDev(readFileSync(TATICA, 'utf8'), '20261223210000_tatica_nos_duelos_public.sql')

function paraDev(sql: string, origem = '20261023140000_ginasios_public.sql'): string {
  return `-- Espelho de ${origem} no schema \`dev\`. GERADO por src/data/ginasios.test.ts.\n`
    + sql.replace(/public\./g, 'dev.').replace(/set search_path = public/g, 'set search_path = dev, public')
}

function sqlAtualizado(): string {
  const atual = readFileSync(PUBLIC, 'utf8')
  return atual.slice(0, atual.indexOf(INICIO)) + blocoDoCatalogo() + atual.slice(atual.indexOf(FIM) + FIM.length)
}

if (process.env.GERAR_GINASIOS === '1') {
  const novo = sqlAtualizado()
  writeFileSync(PUBLIC, novo, 'utf8')
  writeFileSync(DEV, paraDev(novo), 'utf8')
  writeFileSync(DEFESA_DEV, defesaDev(), 'utf8')
  writeFileSync(AVISOS_DEV, avisosDev(), 'utf8')
  writeFileSync(DESAFIANTE_DEV, desafianteDev(), 'utf8')
  writeFileSync(HISTORICO_DEV, historicoDev(), 'utf8')
  writeFileSync(MURAL_DEV, muralDev(), 'utf8')
  writeFileSync(JUSTO_DEV, justoDev(), 'utf8')
  writeFileSync(TATICA_DEV, taticaDev(), 'utf8')
}
const SQL = readFileSync(PUBLIC, 'utf8')

describe('ginasios: catalogo e SQL', () => {
  it('o catalogo gravado e o que o jogo gera (rode GERAR_GINASIOS=1)', () => {
    expect(SQL).toBe(sqlAtualizado())
    expect(readFileSync(DEV, 'utf8')).toBe(paraDev(SQL))
    expect(readFileSync(DEFESA_DEV, 'utf8')).toBe(defesaDev())
    expect(readFileSync(AVISOS_DEV, 'utf8')).toBe(avisosDev())
    expect(readFileSync(DESAFIANTE_DEV, 'utf8')).toBe(desafianteDev())
    expect(readFileSync(HISTORICO_DEV, 'utf8')).toBe(historicoDev())
    expect(readFileSync(MURAL_DEV, 'utf8')).toBe(muralDev())
    expect(readFileSync(JUSTO_DEV, 'utf8')).toBe(justoDev())
    expect(readFileSync(TATICA_DEV, 'utf8')).toBe(taticaDev())
  })

  // `$$` vira `$` num String.replace de JS (ja derrubou duas migrations).
  it('todo corpo de funcao abre e fecha com $$', () => {
    for (const sql of [SQL, readFileSync(DEFESA, 'utf8'), readFileSync(AVISOS, 'utf8'), readFileSync(DESAFIANTE, 'utf8'), readFileSync(HISTORICO, 'utf8'), readFileSync(MURAL, 'utf8'), readFileSync(JUSTO, 'utf8')]) {
      expect((sql.match(/^as \$\$$/gm) ?? []).length).toBe((sql.match(/^(end;?\n)?\$\$;$/gm) ?? []).length)
      expect(sql).not.toMatch(/^as \$$/m)
    }
  })

  it('o nome do ginasio no aviso e o mesmo da tela', () => {
    const sql = readFileSync(AVISOS, 'utf8')
    for (const t of TIPOS_DE_GINASIO) expect(sql, t).toContain(`when '${t}' then '${SUFIXO_DO_TIPO[t]}'`)
    for (const f of FAIXAS_DE_GINASIO) expect(sql, f.liga).toContain(`when '${f.nivel}' then '${f.liga}'`)
    expect(nomeDoGinasio('FIRE')).toBe(`Ginásio ${SUFIXO_DO_TIPO.FIRE}`)
  })

  it('90 ginasios, 18 tipos x 5 faixas', () => {
    expect(TIPOS_DE_GINASIO).toHaveLength(18)
    expect(FAIXAS_DE_GINASIO.map((f) => f.nivel)).toEqual([100, 200, 300, 400, 500])
    expect((SQL.match(/^ {2}\('[A-Z]+_\d00', '[A-Z]+'::text, \d00, \d+\)/gm) ?? []).length).toBe(90)
  })

  it('taxas atuais batem com o SQL: a base do nivel 100 dobra a cada liga', () => {
    const sql = readFileSync(JUSTO, 'utf8')
    const base = (coluna: string) => Number(new RegExp(`${coluna} = (\\d+) \\* power\\(2, faixa / 100 - 1\\)`).exec(sql)?.[1])
    for (const f of FAIXAS_DE_GINASIO) {
      expect(f.taxa, f.liga).toBe(base(' taxa') * 2 ** (f.nivel / 100 - 1))
      expect(f.taxaDestronar, f.liga).toBe(base('taxa_destronar') * 2 ** (f.nivel / 100 - 1))
      expect(taxaDoDuelo(f, 'insignia')).toBe(f.taxa)
      expect(taxaDoDuelo(f, 'destronar')).toBe(f.taxaDestronar)
    }
  })

  it('nivel minimo: basta um POKE abaixo pra recusar, com o mesmo texto do SQL', () => {
    expect(motivoDeNivelInsuficiente([100, 100, 100, 100, 100, 100], 100)).toBeNull()
    expect(motivoDeNivelInsuficiente([400, 400, 400, 400, 400, 199], 200)).toBe('Os 6 POKEs precisam estar no nível 200 ou acima.')
    expect(readFileSync(JUSTO, 'utf8')).toContain("format('Os 6 POKEs precisam estar no nível %s ou acima.', p_nivel)")
  })

  it('limites batem com o SQL', () => {
    expect(SQL).toContain(`v_n <> ${TAMANHO_DA_EQUIPE_DE_GINASIO}`)
    expect(SQL).toContain(`having count(*) > ${MAXIMO_DA_MESMA_ESPECIE}`)
    expect(SQL).toContain(`dia = v_dia) >= ${DESAFIOS_POR_DIA}`)
    expect(SQL).toContain(`floor(v_d.taxa * ${REPASSE_DO_LIDER})`)
    expect(SQL).toContain(`interval '${MANDATO_EM_DIAS} days'`)
  })
})

describe('ginasios: regras', () => {
  it('equipe do lider NPC: 6 do tipo, valida, no teto da faixa', () => {
    for (const f of FAIXAS_DE_GINASIO) {
      for (const t of TIPOS_DE_GINASIO) {
        const e = equipeNpc(t, f)
        expect(motivoDeEquipeInvalida(e.map((p) => p.species_id), t), `${t} ${f.nivel}`).toBeNull()
        expect(e.every((p) => p.level === f.nivel)).toBe(true)
      }
    }
  })

  it('valida tamanho, repeticao e tipo', () => {
    const seis = ['charizard', 'arcanine', 'rapidash', 'magmar', 'flareon', 'ninetales'].filter((s) => SPECIES[s])
    while (seis.length < 6) seis.push('charizard')
    expect(motivoDeEquipeInvalida(seis.slice(0, 5), null)).toMatch(/6 POKEs/)
    expect(motivoDeEquipeInvalida(['pidgey', 'pidgey', 'pidgey', 'rattata', 'rattata', 'spearow'], null)).toMatch(/2 vezes/)
    expect(motivoDeEquipeInvalida(['pidgey', 'pidgey', 'rattata', 'rattata', 'spearow', 'spearow'], 'FIRE')).toMatch(/FIRE/)
    expect(motivoDeEquipeInvalida(['pidgey', 'pidgey', 'rattata', 'rattata', 'spearow', 'spearow'], null)).toBeNull()
  })

  it('acima do teto, os atributos saem do teto; golpes continuam os do nivel real', () => {
    const p: PokeDeGinasio = {
      species_id: 'charizard', level: 160, iv: [20, 20, 20, 20, 20, 20], rarity: 'comum',
      is_shiny: false, nature: null, active_abilities: null, golpes_de_maquina: null,
    }
    const noTeto = pokeDoGinasio(p, 100, 'x')!
    const semTeto = pokeDoGinasio({ ...p, level: 100 }, 100, 'y')!
    expect(noTeto.level).toBe(100)
    expect(noTeto.stats).toEqual(semTeto.stats)
    expect(noTeto.unlockedAbilities.length).toBeGreaterThanOrEqual(semTeto.unlockedAbilities.length)
  })

  it('a vaga da defesa leva Rotacao/Inteligente pro POKE da arena', () => {
    const base: PokeDeGinasio = {
      species_id: 'charizard', level: 100, iv: [20, 20, 20, 20, 20, 20], rarity: 'comum',
      is_shiny: false, nature: null, active_abilities: null, golpes_de_maquina: null,
    }
    expect(pokeDoGinasio({ ...base, rotacao: true }, 100, 'a')!.rotacaoDeGolpes).toBe(true)
    expect(pokeDoGinasio({ ...base, tatica: true }, 100, 'a')!.tatica).toBe(true)
    expect(pokeDoGinasio(base, 100, 'a')!.tatica).toBe(false)
    expect(pokeDoGinasio(base, 100, 'b')!.rotacaoDeGolpes).toBe(false)
  })

  it('id do ginasio ida e volta', () => {
    expect(partesDoGinasio(idDoGinasio('FIRE', 300))).toMatchObject({ tipo: 'FIRE', faixa: { nivel: 300 } })
    expect(partesDoGinasio('XYZ_100')).toBeNull()
  })
})
