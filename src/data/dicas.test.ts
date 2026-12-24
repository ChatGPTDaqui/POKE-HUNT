import { describe, expect, it } from 'vitest'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { SUB_BIOMA_ESPECIES } from './generated/subBiomas.generated'
import { ABATES_POR_SALA, BIOMAS, ESTAGIOS_PARA_O_LANCE } from './biomas'
import { FIM_DO_NATAL_MS } from './eventoDeNatal'
import { TAMANHO_DA_EQUIPE_DE_GINASIO } from './ginasios'
import { SHINY_CHANCE_BASE, SHINY_STAT_MULTIPLIER } from './pokes'
import { TYPED_AOE_LEVEL } from './typedAoeMoves'
import { DICAS, proximaDica, ROTULO_DA_DICA, type SituacaoDaDica } from './dicas'

const S: SituacaoDaDica = { nivel: 30, equipe: 6, mochila: 3, bolas: 5, revives: 2, autoCatch: true, autoRevive: true, natal: false }
const texto = (id: string) => DICAS.find((d) => d.id === id)!.texto

describe('dicas', () => {
  it('curtas, sem id repetido e traduzidas', () => {
    expect(new Set(DICAS.map((d) => d.id)).size).toBe(DICAS.length)
    expect(DICAS.filter((d) => d.texto.length > 100).map((d) => d.id)).toEqual([])
    expect(DICAS.filter((d) => d.tipo === 'aviso' && !d.quando).map((d) => d.id)).toEqual([])
    // Frase inteira no dicionario: um padrao generico traduziria so um pedaco.
    const chave = (x: string) => x.replace(/\d+(?:[.,]\d+)*/g, '#')
    const todos = [...DICAS.map((d) => d.texto), ...Object.values(ROTULO_DA_DICA)]
    expect(todos.filter((x) => !(chave(x) in EN) || !(chave(x) in ES))).toEqual([])
  })
  it('o numero que a dica cita e o do jogo', () => {
    expect(texto('shiny-chance')).toContain(`1 em ${Math.round(1 / SHINY_CHANCE_BASE)}`)
    expect(texto('shiny-forca')).toContain(`${Math.round((SHINY_STAT_MULTIPLIER - 1) * 100)}%`)
    expect(texto('sala-30')).toContain(`${ABATES_POR_SALA - 1} POKEs comuns. O ${ABATES_POR_SALA}º`)
    expect(texto('golpe-em-area')).toContain(`nível ${TYPED_AOE_LEVEL}`)
    expect(texto('lance')).toContain(`estágio ${ESTAGIOS_PARA_O_LANCE} `)
    expect(texto('ginasios')).toContain(`${TAMANHO_DA_EQUIPE_DE_GINASIO} POKEs`)
    expect(new Date(FIM_DO_NATAL_MS - 1).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' })).toBe('31 de dezembro')
  })
  it('os iniciais citados so vivem mesmo em salas especiais', () => {
    const elenco = (chaves: string[]) => new Set(chaves.flatMap((c) => (SUB_BIOMA_ESPECIES as Record<string, readonly string[]>)[c] ?? []))
    const comuns = elenco(BIOMAS.flatMap((b) => b.subBiomas.map((s) => s.chave)))
    const especiais = elenco(BIOMAS.flatMap((b) => (b.especiais ?? []).map((s) => s.chave)))
    for (const id of ['bulbasaur', 'charmander', 'squirtle', 'eevee', 'porygon']) {
      expect(comuns.has(id)).toBe(false)
      expect(especiais.has(id)).toBe(true)
    }
  })
  it('aviso da situacao vem primeiro, uma vez por visita', () => {
    const semBola = { ...S, bolas: 0 }
    expect(proximaDica(semBola, 'pausa', {}, new Set(), 0).id).toBe('sem-pokebola')
    expect(proximaDica(semBola, 'pausa', {}, new Set(['sem-pokebola']), 0).tipo).not.toBe('aviso')
    expect(proximaDica(S, 'pausa', {}, new Set(), 0).tipo).not.toBe('aviso')
  })
  it('passa por todas antes de repetir, e a derrota tem as dela', () => {
    const vistas: Record<string, number> = {}
    const total = DICAS.filter((d) => (d.tipo === 'dica' || d.tipo === 'curiosidade') && (!d.quando || d.quando(S))).length
    for (let i = 0; i < total; i++) { const d = proximaDica(S, 'pausa', vistas, new Set(), 0.5); expect(vistas[d.id]).toBeUndefined(); vistas[d.id] = 1 }
    expect(proximaDica(S, 'derrota', vistas, new Set(), 0).tipo).toBe('derrota')
  })
  it('conta nova nao le sobre o que ainda nao tem', () => {
    const novo = { ...S, nivel: 1, bolas: 0, revives: 0, autoCatch: false, equipe: 1, mochila: 0 }
    for (let i = 0; i < 40; i++) expect(['lance', 'ginasios', 'especialidades', 'sem-revive']).not.toContain(proximaDica(novo, 'pausa', {}, new Set(), i / 40).id)
  })
})
