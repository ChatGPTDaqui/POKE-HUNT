import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BIOMAS } from './biomas'
import { ITEMS } from './items'
import { MAPS } from './maps'
import { ENCOUNTERS, STARTER_HUNT_ID } from './huntSpawnOverrides'
import { especialidadeNiveisDefault } from './especialidades'
import {
  CAPITULOS, ESPECIES_DA_ROTA_46, HUNT_ROTA_46, PRIMEIROS_PASSOS, aindaNaRota46, capitulosFechadosPor, chaveDoPasso,
  dicaDoPasso, jornadaConcluida, objetivosProntos, passoAtual, passoCumprido, precisaIr, situacaoDosCapitulos,
  situacaoDosPassos, type EstadoDosPassos,
} from './primeirosPassos'
import { PREFIXO_DO_PASSO } from '@/stores/passosStore'
import { avisaSobre, FAMILIA_STATUS } from '@/components/auto/estoqueBaixo'
import type { PokeInstance } from './pokes'

const MIGRATIONS = ['public', 'dev'].map(s => ({
  schema: s,
  sql: readFileSync(`supabase/migrations/2026122413000${s === 'public' ? 0 : 1}_jornada_do_novato_${s}.sql`, 'utf8'),
}))
const ANTIGA = readFileSync('supabase/migrations/20261010120000_primeiros_passos_public.sql', 'utf8')

const lista = (sql: string, nome: string) =>
  sql.match(new RegExp(`${nome}(?: constant)? text\\[\\] := array\\[([\\s\\S]*?)\\];`))![1].match(/'(\w+)'/g)!.map(x => x.slice(1, -1))
const bloco = (sql: string, id: string) =>
  sql.match(new RegExp(`when '${id}' then([\\s\\S]*?)(?=\\n    when |\\n    -- Cap|\\n    else|\\n  end case)`))?.[1]

const poke = (speciesId: string, level = 1) => ({ uid: speciesId + level, speciesId, level }) as unknown as PokeInstance

function estado(parcial: Partial<EstadoDosPassos> = {}): EstadoDosPassos {
  return {
    pokedexKills: {}, team: [poke('squirtle')], bagPokes: [], biomaProgress: {},
    missoesReivindicadas: {}, especialidades: especialidadeNiveisDefault(),
    trainer: { name: 'T', level: 1, exp: 0 }, ...parcial,
  }
}

/**
 * A MEDIDA de cada objetivo no SQL. Alvo e prêmio batendo não bastam: contar a
 * mochila onde o cliente conta a equipe recusaria um "Coletar" que a tela oferece.
 */
const MEDIDA: Record<string, string[]> = {
  primeiros_abates: ['sum(normal_kills + shiny_kills)', 'player_pokedex'],
  primeira_captura: ["location in ('team', 'bag')"],
  equipe_de_dois: ['count(*)', "location = 'team'"],
  treinador_5: ['v_player.trainer_level'],
  cinco_especies: ['count(distinct species_id)', 'normal_kills + shiny_kills > 0'],
  nivel_8: ['max(level)', "location = 'team'"],
  sair_da_rota: ['sum(normal_kills + shiny_kills)', 'species_id <> all (v_rota_46)'],
  treinador_10: ['v_player.trainer_level'],
  nivel_12: ['max(level)', "location = 'team'"],
  primeiro_lord: ['least(1, count(*))', 'unnest(v_biomas)', '::int, 0) >= 1'],
  equipe_de_quatro: ['count(*)', "location = 'team'"],
  primeira_evolucao: ["location in ('team', 'bag')", 'species_evolution_options', 'sp.evolves_to = pi.species_id'],
  dois_biomas: ['unnest(v_biomas)', '::int, 0) >= 1'],
  equipe_de_seis: ['count(*)', "location = 'team'"],
  primeira_especialidade: ['sum(dano_nivel + defesa_nivel)'],
  treinador_20: ['v_player.trainer_level'],
  tres_biomas: ['unnest(v_biomas)', '::int, 0) >= 1'],
  estagio_2: ['unnest(v_biomas)', '::int, 0) >= 2'],
}

describe('Jornada do Novato: cliente e RPC concordam', () => {
  for (const { schema, sql } of MIGRATIONS) {
    it(`a RPC (${schema}) conhece os mesmos objetivos, e só eles`, () => {
      expect([...sql.matchAll(/\n    when '(\w+)' then/g)].map(m => m[1])).toEqual(PRIMEIROS_PASSOS.map(p => p.id))
    })
    it(`recompensa, alvo e medida da RPC (${schema}) batem com o cliente`, () => {
      expect(Object.keys(MEDIDA)).toEqual(PRIMEIROS_PASSOS.map(p => p.id))
      for (const p of PRIMEIROS_PASSOS) {
        const b = bloco(sql, p.id)
        expect(b, p.id).toBeTruthy()
        expect(b, p.id).toContain(`v_alvo := ${p.alvo};`)
        expect(b, p.id).toContain(`v_ouro := ${p.recompensa.ouro};`)
        expect(JSON.parse(b!.match(/v_itens := '(.*?)';/)![1]), p.id).toEqual(p.recompensa.itens)
        for (const trecho of MEDIDA[p.id]) expect(b, p.id).toContain(trecho)
      }
    })
    it(`biomas e elenco da Rota 46 da RPC (${schema}) são os do jogo`, () => {
      expect(lista(sql, 'v_biomas')).toEqual(BIOMAS.map(b => b.chave))
      expect(lista(sql, 'v_rota_46')).toEqual(ESPECIES_DA_ROTA_46)
    })
    it(`a RPC (${schema}) é fechada ao anônimo, idempotente e toca players sempre`, () => {
      expect(sql).toContain(`revoke all on function ${schema}.reivindicar_objetivo(text) from public;`)
      expect(sql).toContain(`revoke execute on function ${schema}.reivindicar_objetivo(text) from anon;`)
      expect(sql).toContain(`grant execute on function ${schema}.reivindicar_objetivo(text) to authenticated;`)
      expect(sql).toContain('perform pg_advisory_xact_lock(hashtext(v_user_id::text));')
      expect(sql).toContain("chave = 'passo:' || p_objetivo")
      expect(sql).toContain(`insert into ${schema}.recompensa_concedida (user_id, chave) values (v_user_id, 'passo:' || p_objetivo);`)
      expect(sql).toContain(`update ${schema}.players set gold = gold + v_ouro where user_id = v_user_id;`)
      expect(sql).not.toMatch(/if v_ouro > 0 then\s+update/)
    })
    it(`a RPC (${schema}) não exige ordem e não redefine a antiga`, () => {
      expect(sql).not.toContain('v_ordem')
      expect(sql).not.toMatch(/function \w+\.reivindicar_passo/)
    })
  }

  it('a do dev é a do public com o schema trocado', () => {
    const [pub, dev] = MIGRATIONS.map(m => m.sql)
    expect(dev.replace(/\bdev\./g, 'public.').replace('search_path = dev, public,', 'search_path = public,')).toBe(pub)
  })

  it('o cliente chama a RPC nova', () => {
    expect(readFileSync('src/data/remote/acoesRpc.ts', 'utf8')).toContain("rpc('reivindicar_objetivo', (a) => ({ p_objetivo: a.passoId }))")
  })

  it('objetivo que já existia paga o mesmo que pagava', () => {
    const antigos = PRIMEIROS_PASSOS.filter(p => bloco(ANTIGA, p.id))
    expect(antigos.map(p => p.id).sort()).toEqual([
      'equipe_de_dois', 'estagio_2', 'primeira_captura', 'primeira_especialidade', 'primeira_evolucao',
      'primeiro_lord', 'primeiros_abates', 'treinador_10', 'tres_biomas',
    ])
    for (const p of antigos) {
      const b = bloco(ANTIGA, p.id)!
      expect(b, p.id).toContain(`v_ouro := ${p.recompensa.ouro};`)
      expect(JSON.parse(b.match(/v_itens := '(.*?)';/)![1]), p.id).toEqual(p.recompensa.itens)
    }
  })

  it('todo item de recompensa existe no catálogo', () => {
    for (const p of PRIMEIROS_PASSOS) for (const i of p.recompensa.itens) expect(ITEMS[i.itemId], `${p.id}: ${i.itemId}`).toBeTruthy()
  })

  it('a chave gravada é a que o store lê', () => {
    expect(chaveDoPasso('')).toBe(PREFIXO_DO_PASSO)
  })

  it('o elenco da Rota 46 é o da hunt inicial', () => {
    expect(HUNT_ROTA_46).toBe(STARTER_HUNT_ID)
    expect([...ESPECIES_DA_ROTA_46].sort()).toEqual(MAPS[STARTER_HUNT_ID].enemyPool.map(e => ENCOUNTERS[e].speciesId).sort())
  })
})

describe('Jornada do Novato: capítulos', () => {
  it('cinco capítulos de 3 a 5 objetivos, em blocos seguidos e sem id repetido', () => {
    expect(CAPITULOS.map(c => c.numero)).toEqual([1, 2, 3, 4, 5])
    for (const c of CAPITULOS) {
      const n = PRIMEIROS_PASSOS.filter(p => p.capitulo === c.numero).length
      expect(n, c.titulo).toBeGreaterThanOrEqual(3)
      expect(n, c.titulo).toBeLessThanOrEqual(5)
    }
    const ordem = PRIMEIROS_PASSOS.map(p => p.capitulo)
    expect(ordem).toEqual([...ordem].sort())
    expect(new Set(PRIMEIROS_PASSOS.map(p => p.id)).size).toBe(PRIMEIROS_PASSOS.length)
  })

  it('nenhum objetivo nasce cumprido', () => {
    const inicial = estado({ team: [poke('squirtle', 5)] })
    expect(objetivosProntos(inicial, new Set())).toEqual([])
  })

  it('o capítulo fecha com a última coleta dele, seja qual for', () => {
    const cap1 = PRIMEIROS_PASSOS.filter(p => p.capitulo === 1).map(p => p.id)
    const antes = new Set(cap1.slice(1))
    expect(capitulosFechadosPor([cap1[0]], antes)).toEqual([1])
    expect(capitulosFechadosPor([cap1[1]], new Set([cap1[0]]))).toEqual([])
    // Já estava completo: não comemora de novo.
    expect(capitulosFechadosPor(['cinco_especies'], new Set(cap1))).toEqual([])
    expect(capitulosFechadosPor(PRIMEIROS_PASSOS.map(p => p.id), new Set())).toEqual([1, 2, 3, 4, 5])
  })

  it('o andamento por capítulo marca coletado, pronto e posição', () => {
    const s = estado({ pokedexKills: { rattata: { normal: 12, shiny: 0 } }, bagPokes: [poke('rattata')] })
    const [cap1] = situacaoDosCapitulos(s, new Set(['primeiros_abates']))
    expect(cap1.objetivos.map(o => [o.passo.id, o.coletado, o.pronto])).toEqual([
      ['primeiros_abates', true, false], ['primeira_captura', false, true],
      ['equipe_de_dois', false, false], ['treinador_5', false, false],
    ])
    expect(cap1.objetivos[1]).toMatchObject({ posicao: 2, total: 4 })
    expect(cap1).toMatchObject({ coletados: 1, completo: false })
  })

  it('conta antiga: passo que não existe mais não conta como jornada concluída', () => {
    const antigos = new Set([...PRIMEIROS_PASSOS.slice(0, -2).map(p => p.id), 'nivel_5', 'primeira_missao'])
    expect(antigos.size).toBe(PRIMEIROS_PASSOS.length)
    expect(jornadaConcluida(antigos)).toBe(false)
    expect(jornadaConcluida(new Set(PRIMEIROS_PASSOS.map(p => p.id)))).toBe(true)
  })
})

describe('Jornada do Novato: andamento', () => {
  it('conta nova começa no primeiro objetivo, sem nada cumprido', () => {
    const s = situacaoDosPassos(estado(), new Set())
    expect(s.atual?.id).toBe('primeiros_abates')
    expect(s).toMatchObject({ progresso: 0, pronto: false, prontos: [] })
    expect(s.destaque).toMatchObject({ posicao: 1, total: 4 })
  })

  it('o objetivo fica pronto quando o save cumpre, e só avança depois de coletado', () => {
    const s = estado({ pokedexKills: { rattata: { normal: 8, shiny: 0 }, pidgey: { normal: 3, shiny: 0 } } })
    expect(situacaoDosPassos(s, new Set())).toMatchObject({ indice: 0, progresso: 10, pronto: true })
    expect(situacaoDosPassos(s, new Set(['primeiros_abates'])).atual?.id).toBe('primeira_captura')
    expect(passoAtual(s, new Set())).toMatchObject({ atual: { id: 'primeiros_abates' }, pronto: true })
  })

  it('coleta fora de ordem: um pronto lá na frente passa na frente do atual', () => {
    const s = estado({ trainer: { name: 'T', level: 10, exp: 0 } })
    const r = situacaoDosPassos(s, new Set())
    expect(r.atual?.id).toBe('primeiros_abates')
    expect(r.pronto).toBe(false)
    expect(r.prontos.map(p => p.id)).toEqual(['treinador_5', 'treinador_10'])
    expect(r.destaque).toMatchObject({ passo: { id: 'treinador_5' }, pronto: true })
    // Coletados os dois, volta a mostrar o atual.
    const depois = situacaoDosPassos(s, new Set(['treinador_5', 'treinador_10']))
    expect(depois.prontos).toEqual([])
    expect(depois.destaque?.passo.id).toBe('primeiros_abates')
  })

  it('veterano vê o que já cumpriu pronto para coletar', () => {
    const veterano = estado({ team: [poke('wartortle', 30), poke('pidgeotto', 25)], trainer: { name: 'V', level: 40, exp: 0 } })
    expect(situacaoDosPassos(veterano, new Set(['primeiros_abates'])).destaque?.pronto).toBe(true)
    expect(passoCumprido('primeira_evolucao', veterano, new Set())).toBe(true)
    expect(passoCumprido('treinador_10', veterano, new Set())).toBe(true)
  })

  it('o inicial sozinho não conta como captura', () => {
    expect(passoCumprido('primeira_captura', estado(), new Set())).toBe(false)
    expect(passoCumprido('primeira_captura', estado({ bagPokes: [poke('rattata')] }), new Set())).toBe(true)
  })

  it('o primeiro Lord vale em qualquer bioma, e o do Pesadelo não conta', () => {
    expect(passoCumprido('primeiro_lord', estado({ biomaProgress: { marinho: 1 } }), new Set())).toBe(true)
    expect(passoCumprido('primeiro_lord', estado({ biomaProgress: { nightmare_marinho: 1 } }), new Set())).toBe(false)
    expect(passoCumprido('dois_biomas', estado({ biomaProgress: { marinho: 3 } }), new Set())).toBe(false)
  })

  it('sair da Rota 46: só conta espécie de fora do elenco dela', () => {
    expect(passoCumprido('sair_da_rota', estado({ pokedexKills: { rattata: { normal: 90, shiny: 1 } } }), new Set())).toBe(false)
    expect(passoCumprido('sair_da_rota', estado({ pokedexKills: { tentacool: { normal: 2, shiny: 1 } } }), new Set())).toBe(true)
  })

  it('na Rota 46 a dica de sair diz que ela ficou pequena e para onde ir', () => {
    const p = PRIMEIROS_PASSOS.find(x => x.id === 'sair_da_rota')!
    expect(dicaDoPasso(p, HUNT_ROTA_46)).toMatch(/ficou pequena.*Abra Hunt.*Mata.*Marinho.*Águas Interiores/)
    expect(dicaDoPasso(p, null)).toBe(p.dica)
    expect(precisaIr(p, HUNT_ROTA_46)).toBe(true)
    // O que se cumpre em qualquer caçada não manda sair dela.
    expect(precisaIr(PRIMEIROS_PASSOS[0], HUNT_ROTA_46)).toBe(false)
    expect(precisaIr(PRIMEIROS_PASSOS[0], null)).toBe(true)
  })

  it('jornada toda coletada devolve atual nulo', () => {
    expect(situacaoDosPassos(estado(), new Set(PRIMEIROS_PASSOS.map(p => p.id)))).toMatchObject({ atual: null, destaque: null, prontos: [] })
  })

  it('o selo de início é da Rota 46 até os 10 primeiros abates', () => {
    expect(aindaNaRota46({})).toBe(true)
    expect(aindaNaRota46({ rattata: { normal: 10, shiny: 0 } })).toBe(false)
  })
})

describe('aviso de estoque das curas de status', () => {
  it('não avisa de cura que o jogador nunca teve, e avisa depois que ele teve', () => {
    const id = `${FAMILIA_STATUS}sleep`
    expect(avisaSobre(id, 0)).toBe(false)
    expect(avisaSobre(id, 3)).toBe(true)
    expect(avisaSobre(id, 0)).toBe(true)
    expect(avisaSobre('poke_ball', 0)).toBe(true)
  })
})
