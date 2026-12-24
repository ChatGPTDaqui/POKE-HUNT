// @vitest-environment jsdom
//
// A porta da demo (24/12/2026): a RPC `concluir_demo` e o montador do cliente
// precisam ter os MESMOS tetos e as mesmas tabelas — o que a tela promete e o
// que o servidor grava. O SQL nao importa nada do cliente, entao e este arquivo
// que amarra os dois.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { createPokeInstance, pokeExpForLevel, totalExpForLevel, SPECIES } from '@/data/pokes'
import { getEncounter } from '@/data/enemies'
import { MAPS, STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { NATURE_LIST } from '@/data/natures'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'
import { FORMATO_DE_AVATAR } from '@/data/avatares'
import { STARTER_LEVEL } from '@/engine/simulation'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: (nome: string, params: unknown) => ({ abortSignal: () => rpc(nome, params) }) },
}))

import {
  elencoDaDemo, entregarDemoPendente, esquecerDemo, guardarDemo, INICIAIS_DA_DEMO, lerDemoPendente,
  montarPayloadDaDemo, TETOS_DA_DEMO, type PayloadDaDemo,
} from './concluirDemo'

const MIGRATIONS = import.meta.glob('/supabase/migrations/*concluir_demo*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>

const arquivo = (schema: 'public' | 'dev') => Object.entries(MIGRATIONS).find(([n]) => n.endsWith(`_${schema}.sql`))![1]
const numeros = (sql: string, nome: string) =>
  sql.match(new RegExp(`${nome} constant int\\[\\] := array\\[([^\\]]+)\\]`))![1].split(',').map(Number)
const textos = (sql: string, nome: string) =>
  [...sql.match(new RegExp(`${nome} constant text\\[\\] := array\\[([^\\]]+)\\]`))![1].matchAll(/'([^']+)'/g)].map((m) => m[1])
const listaEm = (sql: string, antes: string) =>
  [...sql.match(new RegExp(`${antes} not in \\(([^)]+)\\)`))![1].matchAll(/'([^']+)'/g)].map((m) => m[1])
const constante = (sql: string, nome: string) => Number(sql.match(new RegExp(`${nome} constant int := (\\d+);`))![1])

const ROTA = [...new Set(MAPS[STARTER_HUNT_ID].enemyPool.map((id) => getEncounter(id)!.speciesId))]
const ATE_11 = Array.from({ length: 11 }, (_, i) => i + 1)

describe('migration concluir_demo', () => {
  it('o par public/dev tem carimbo N e N+1 e o MESMO corpo', () => {
    const nomes = Object.keys(MIGRATIONS).sort()
    expect(nomes).toHaveLength(2)
    const [a, b] = nomes.map((n) => Number(n.match(/(\d{14})_/)![1]))
    expect(b).toBe(a + 1)
    const esperado = arquivo('public')
      .replaceAll('public.', 'dev.')
      .replace('search_path = public, pg_temp', 'search_path = dev, public, pg_temp')
    expect(arquivo('dev')).toBe(esperado)
  })

  it('so quem esta logado executa, com search_path fixo', () => {
    for (const schema of ['public', 'dev'] as const) {
      const sql = arquivo(schema)
      expect(sql).toMatch(/security definer set search_path = /)
      expect(sql).toContain(`revoke all on function ${schema}.concluir_demo(jsonb) from public;`)
      expect(sql).toContain(`revoke execute on function ${schema}.concluir_demo(jsonb) from anon;`)
      expect(sql).toContain(`grant execute on function ${schema}.concluir_demo(jsonb) to authenticated;`)
      expect(sql.match(/grant /g)).toHaveLength(1)
    }
  })

  it('confere sessao, trava, marcador e POKE existente nesta ordem', () => {
    const sql = arquivo('public')
    const pontos = [
      "raise exception 'nao autenticado'", 'pg_advisory_xact_lock(hashtext(v_user_id::text))',
      "chave = 'demo:v1'", "raise exception 'voce ja tem um POKE'", 'insert into public.pokemon_instances',
      "values (v_user_id, 'demo:v1')",
    ].map((t) => sql.indexOf(t))
    expect(pontos.every((p) => p > 0)).toBe(true)
    expect(pontos).toEqual([...pontos].sort((a, b) => a - b))
  })

  it('as tabelas de EXP sao as do jogo', () => {
    const sql = arquivo('public')
    for (const id of INICIAIS_DA_DEMO) {
      expect(numeros(sql, 'c_exp_inicial')).toEqual(ATE_11.map((n) => pokeExpForLevel(n, SPECIES[id].growthCurve)))
    }
    expect(numeros(sql, 'c_exp_treinador')).toEqual(ATE_11.map((n) => totalExpForLevel(n, 'MEDIUM_SLOW')))
  })

  it('iniciais, elenco, naturezas, skins e formato do avatar sao os do cliente', () => {
    const sql = arquivo('public')
    expect(listaEm(sql, 'v_inicial').sort()).toEqual([...INICIAIS_DA_DEMO].sort())
    expect(textos(sql, 'c_rota').sort()).toEqual([...ROTA].sort())
    expect(elencoDaDemo().sort()).toEqual([...ROTA].sort())
    expect(textos(sql, 'c_naturezas')).toEqual(NATURE_LIST.map((n) => n.key))
    expect(listaEm(sql, 'v_skin').sort())
      .toEqual(SKINS_DO_TREINADOR.filter((s) => s.desbloqueio.t === 'gratis').map((s) => s.id).sort())
    expect(sql).toContain(`v_avatar !~ '${FORMATO_DE_AVATAR.source}'`)
  })

  it('a EXP de base da captura no Lv 1 segue a curva da especie', () => {
    expect(arquivo('public')).toContain("case when v_species.growth_curve = 'MEDIUM_FAST' then 1 else 0 end")
    for (const id of ROTA) {
      const { growthCurve } = SPECIES[id]
      expect(pokeExpForLevel(1, growthCurve), id).toBe(growthCurve === 'MEDIUM_FAST' ? 1 : 0)
    }
  })

  it('os tetos sao os mesmos dos dois lados', () => {
    const sql = arquivo('public')
    const T = TETOS_DA_DEMO
    expect(T.nivelMinimo).toBe(STARTER_LEVEL)
    expect(constante(sql, 'c_max_capturas')).toBe(T.capturas)
    expect(constante(sql, 'c_max_abates_por_especie')).toBe(T.abatesPorEspecie)
    expect(constante(sql, 'c_max_abates')).toBe(T.abates)
    expect(sql).toContain(
      `v_nivel := least(greatest(coalesce(v_num, ${T.nivelMinimo}), ${T.nivelMinimo}), ${T.nivelMaximo})::int;`)
    expect(sql).toContain(
      `v_nivel_treinador := least(greatest(coalesce(v_num, 1), 1), ${T.nivelDoTreinador})::int;`)
  })

  it('captura vai pra Mochila com origem propria, e nenhum ouro ou item sai daqui', () => {
    const sql = arquivo('public')
    expect(sql).toMatch(/v_user_id, v_id, 'bag', null, 1,/)
    expect(sql).toContain("v_nome_treinador, v_natureza, 'captura'")
    expect(sql).toContain("v_nome_treinador, 'inicial'")
    expect(sql).not.toMatch(/player_items|\bgold\b|diamonds/)
    expect(sql).toContain(`auto_toggles = auto_toggles || '{"autoCatch": true}'::jsonb`)
  })
})

const rng = createRng(7)
const poke = (id: string, level: number, exp?: number) => {
  const p = createPokeInstance(rng, id, level)
  return exp === undefined ? p : { ...p, exp }
}
const base = {
  team: [poke('charmander', 6)], bagPokes: [], pokedexKills: {},
  trainer: { name: 'Visitante', level: 2, exp: 20 }, avatar: 'red', skin: 'may', inicial: 'charmander',
}

describe('montarPayloadDaDemo', () => {
  it('leva o que o visitante fez quando cabe nos tetos', () => {
    expect(montarPayloadDaDemo({
      ...base,
      team: [poke('charmander', 7, 330), poke('pidgey', 2)],
      bagPokes: [poke('sentret', 1), poke('pidgey', 3)],
      pokedexKills: { rattata: { normal: 3, shiny: 1 }, sentret: { normal: 2, shiny: 0 } },
    })).toEqual({
      versao: 1, inicial: 'charmander', nivel: 7, exp: 330,
      capturas: ['pidgey', 'sentret'], abates: { rattata: 4, sentret: 2 },
      treinador: { nivel: 2, exp: 20 }, avatar: 'red', skin: 'may',
    })
  })

  it('prende nivel e EXP, mesmo com o inicial ja evoluido', () => {
    const p = montarPayloadDaDemo({
      ...base, team: [poke('charmeleon', 18)], trainer: { name: 'V', level: 25, exp: 999_999 },
    })
    expect(p.inicial).toBe('charmander')
    expect([p.nivel, p.exp]).toEqual([10, pokeExpForLevel(11, 'MEDIUM_SLOW') - 1])
    expect(p.treinador).toEqual({ nivel: 10, exp: totalExpForLevel(11, 'MEDIUM_SLOW') - 1 })
  })

  it('EXP abaixo da base do nivel sobe pra base; sem o inicial em maos vale o Lv 5', () => {
    expect(montarPayloadDaDemo({ ...base, team: [poke('charmander', 6, 0)] }).exp).toBe(233)
    const p = montarPayloadDaDemo({ ...base, team: [], trainer: { name: 'V', level: NaN, exp: NaN } })
    expect([p.nivel, p.exp]).toEqual([5, 176])
    expect(p.treinador).toEqual({ nivel: 1, exp: 0 })
  })

  it('captura evoluida volta pra forma da rota; de fora da rota nao entra; no maximo 5 distintas', () => {
    expect(montarPayloadDaDemo({
      ...base, bagPokes: [poke('metapod', 7), poke('caterpie', 1), poke('pikachu', 3)],
    }).capturas).toEqual(['caterpie'])
    expect(montarPayloadDaDemo({ ...base, bagPokes: ROTA.map((id) => poke(id, 1)) }).capturas).toEqual(ROTA.slice(0, 5))
  })

  it('abates respeitam o teto por especie e o total', () => {
    const p = montarPayloadDaDemo({
      ...base,
      pokedexKills: { ...Object.fromEntries(ROTA.map((id) => [id, { normal: 50, shiny: 0 }])), pikachu: { normal: 9, shiny: 0 } },
    })
    expect(Object.values(p.abates)).toEqual([20, 20, 20])
    expect(p.abates.pikachu).toBeUndefined()
  })

  it('avatar fora do formato e skin de conquista viram nulo', () => {
    const p = montarPayloadDaDemo({ ...base, avatar: '<script>', skin: 'lance' })
    expect([p.avatar, p.skin]).toEqual([null, null])
  })
})

const PAYLOAD: PayloadDaDemo = montarPayloadDaDemo(base)
const CHAVE = 'poke-demo:pendente'

beforeEach(() => {
  localStorage.clear()
  rpc.mockReset()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('o pendente no navegador', () => {
  it('guarda, le e esquece', () => {
    expect(lerDemoPendente()).toBeNull()
    guardarDemo(PAYLOAD)
    expect(lerDemoPendente()).toEqual(PAYLOAD)
    esquecerDemo()
    expect(lerDemoPendente()).toBeNull()
  })

  it('vence em 7 dias', () => {
    vi.useFakeTimers()
    guardarDemo(PAYLOAD)
    vi.advanceTimersByTime(7 * 86_400_000 - 1)
    expect(lerDemoPendente()).toEqual(PAYLOAD)
    vi.advanceTimersByTime(1)
    expect(lerDemoPendente()).toBeNull()
    expect(localStorage.getItem(CHAVE)).toBeNull()
  })

  it.each(['{quebrado', 'null', '{}', JSON.stringify({ em: Date.now(), payload: { versao: 2 } })])(
    'conteudo invalido vale como nada: %s', (texto) => {
      localStorage.setItem(CHAVE, texto)
      expect(lerDemoPendente()).toBeNull()
      expect(localStorage.getItem(CHAVE)).toBeNull()
    })

  it('storage indisponivel nao derruba nada', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(() => guardarDemo(PAYLOAD)).not.toThrow()
    expect(lerDemoPendente()).toBeNull()
    await expect(entregarDemoPendente()).resolves.toBe('nada')
  })
})

describe('entregarDemoPendente', () => {
  const OK = { data: { ok: true, repetido: false }, error: null, status: 200 }
  const erro = (status: number, code = '') => ({ data: null, error: { message: 'x', code }, status })

  /** Entrega com o relogio falso, pra nao esperar o intervalo entre tentativas. */
  async function entregar() {
    vi.useFakeTimers()
    guardarDemo(PAYLOAD)
    const p = entregarDemoPendente()
    await vi.runAllTimersAsync()
    return p
  }

  it('sem pendente nao chama o servidor', async () => {
    expect(await entregarDemoPendente()).toBe('nada')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('manda o payload e apaga o pendente, na primeira vez ou repetido', async () => {
    rpc.mockResolvedValueOnce(OK)
    expect(await entregar()).toBe('ok')
    expect(rpc).toHaveBeenCalledWith('concluir_demo', { p_payload: PAYLOAD })
    expect(lerDemoPendente()).toBeNull()

    rpc.mockResolvedValueOnce({ data: { ok: true, repetido: true }, error: null, status: 200 })
    expect(await entregar()).toBe('ok')
    expect(lerDemoPendente()).toBeNull()
  })

  it.each([[400, 'P0001'], [404, 'PGRST202'], [404, '']])(
    'recusa definitiva (%s %s) apaga sem repetir', async (status, code) => {
      rpc.mockResolvedValue(erro(status, code))
      expect(await entregar()).toBe('recusado')
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(lerDemoPendente()).toBeNull()
    })

  it('falha de rede e 5xx repetem; passando, conta como ok', async () => {
    rpc.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(erro(503)).mockResolvedValueOnce(OK)
    expect(await entregar()).toBe('ok')
    expect(rpc).toHaveBeenCalledTimes(3)
    expect(lerDemoPendente()).toBeNull()
  })

  it('tres falhas transitorias desistem e guardam pra proxima abertura', async () => {
    rpc.mockResolvedValue(erro(0))
    expect(await entregar()).toBe('falhou')
    expect(rpc).toHaveBeenCalledTimes(3)
    expect(lerDemoPendente()).toEqual(PAYLOAD)
  })

  it('sessao recusada nao repete, mas mantem o pendente', async () => {
    rpc.mockResolvedValue(erro(403, '42501'))
    expect(await entregar()).toBe('falhou')
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(lerDemoPendente()).toEqual(PAYLOAD)
  })

  it('duas chamadas ao mesmo tempo fazem uma entrega so', async () => {
    rpc.mockResolvedValue(OK)
    guardarDemo(PAYLOAD)
    expect(await Promise.all([entregarDemoPendente(), entregarDemoPendente()])).toEqual(['ok', 'ok'])
    expect(rpc).toHaveBeenCalledTimes(1)
  })
})
