import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { BIOMAS } from '@/data/biomas'
import { ENCOUNTERS, POOL_POR_SALA } from '@/data/huntSpawnOverrides'
import { MAPS } from '@/data/maps'
import {
  estagioValido, grauDoProfundo, NIVEIS_DO_PROFUNDO, parseEstagioId, parseEstagioIdOuEspelho, quantidadeDeSalas,
} from '@/data/estagios'
import { conferirRegra, profundo, regraCumprida } from '@/data/pesadeloProfundo'
import { createPokeInstance } from '@/data/pokes'
import { RARITIES, rollRarity } from '@/data/rarity'
import {
  bloqueioDoEstagio, comEstagioLimpo, lerProgressoPorBioma, maiorEstagioLimpo, progressoPorBiomaDefault,
} from '@/data/progressoDeBioma'
import { buildMapWorld } from './simulation'
import { proximoEstagioLiberado, estagioAnterior } from './systems/salaSystem'
import { FORCA_DO_CHEFE, forcaDoInimigo } from './systems/forcaDoChefe'

describe('Pesadelo Profundo', () => {
  it('todo bioma tem os cinco graus, com 3 salas e o nivel da regua', () => {
    for (const b of BIOMAS) NIVEIS_DO_PROFUNDO.forEach((nivel, i) => {
      const id = `nightmare_${b.chave}_e${11 + i}`
      expect(MAPS[id]?.levelRange, id).toEqual([nivel, nivel + 9])
      expect(MAPS[id].continent).toBe('nightmare')
      expect(quantidadeDeSalas(id)).toBe(3)
      expect(grauDoProfundo(id)).toBe(i + 1)
      expect(Object.keys(POOL_POR_SALA[id]).length).toBeGreaterThan(0)
      for (const e of MAPS[id].enemyPool) {
        expect(ENCOUNTERS[e].minLevel, e).toBeGreaterThanOrEqual(nivel)
        expect(ENCOUNTERS[e].maxLevel, e).toBeLessThanOrEqual(nivel + 9)
      }
    })
  })

  it('so existe no Pesadelo', () => {
    expect(parseEstagioId('mata_e11')).toBeNull()
    expect(parseEstagioIdOuEspelho('mata_e11')).toBeNull()
    expect(parseEstagioIdOuEspelho('nightmare_mata_e16')).toBeNull()
    expect(estagioValido(11)).toBe(false)
    expect(MAPS.mata_e11).toBeUndefined()
    expect(grauDoProfundo('nightmare_mata_e10')).toBeNull()
  })

  it('o grau 1 pede o estagio 10, o seguinte pede o grau, e o save guarda os dois', () => {
    let p = progressoPorBiomaDefault()
    expect(bloqueioDoEstagio(p, 'mata', 11, true)).toMatch(/estágio 10/)
    p = comEstagioLimpo(p, 'mata', 10, true)
    expect(bloqueioDoEstagio(p, 'mata', 11, true)).toBeNull()
    expect(bloqueioDoEstagio(p, 'mata', 12, true)).toMatch(/grau 1/)
    p = lerProgressoPorBioma(comEstagioLimpo(p, 'mata', 11, true))
    expect(maiorEstagioLimpo(p, 'mata', true)).toBe(11)
    expect(maiorEstagioLimpo(lerProgressoPorBioma({ mata: 15 }), 'mata')).toBe(10)
  })

  it('ninguem entra nem troca de grau sozinho, mas recuar funciona', () => {
    const p = { ...progressoPorBiomaDefault(), nightmare_mata: 15 }
    expect(proximoEstagioLiberado('nightmare_mata_e10', p)).toBeNull()
    expect(proximoEstagioLiberado('nightmare_mata_e12', p)).toBeNull()
    expect(proximoEstagioLiberado('nightmare_mata_e9', p)).toBe('nightmare_mata_e10')
    expect(estagioAnterior('nightmare_mata_e11')).toBe('nightmare_mata_e10')
  })

  it('os inimigos nascem com a forca do grau, e o chefe soma as duas', () => {
    expect(forcaDoInimigo('nightmare_mata_e10', false)).toBe(1)
    expect(forcaDoInimigo('nightmare_mata_e11', true)).toBe(FORCA_DO_CHEFE * profundo('mata', 1).forca)
    const eu = createPokeInstance(createRng(1), 'charizard', 250, { rarity: 'legendary' })
    const w = buildMapWorld('nightmare_mata_e11', eu, { seed: 5, rng: createRng(5), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    expect(w.enemies.length).toBeGreaterThan(0)
    for (const e of w.enemies) {
      const cru = createPokeInstance(createRng(1), e.poke.speciesId, e.poke.level, {
        ivs: e.poke.ivs, rarity: e.poke.rarity, nature: e.poke.nature, isShiny: e.poke.isShiny, trait: e.poke.trait,
      })
      expect(e.poke.stats.hp).toBe(Math.round(cru.stats.hp * profundo('mata', 1).forca))
    }
  })

  it('a raridade dobra e a soma continua 100%', () => {
    const rng = createRng(9)
    const n = 60_000
    let acima = 0
    for (let i = 0; i < n; i++) if (rollRarity(rng, 2) !== 'comum') acima++
    expect(acima / n).toBeCloseTo(((100 - RARITIES.comum.weight) * 2) / 100, 1)
  })
})

describe('a regra de equipe do Lord', () => {
  const time = (...l: [string, number][]) => l.map(([speciesId, level]) => ({ speciesId, level }))
  const seis = time(['bulbasaur', 250], ['oddish', 240], ['bellsprout', 240], ['pikachu', 240], ['onix', 240], ['abra', 240])

  it('conta especies diferentes e tipo da casa', () => {
    expect(regraCumprida(profundo('mata', 1), seis, 0)).toBe(true)
    expect(regraCumprida(profundo('mata', 1), [...seis.slice(0, 5), seis[0]], 0)).toBe(false)
    expect(regraCumprida(profundo('mata', 4), seis, 0)).toBe(true)
    expect(regraCumprida(profundo('igneo', 2), seis, 0)).toBe(false)
  })

  it('recusa so quando o POKE em campo e o unico de maior nivel', () => {
    expect(regraCumprida(profundo('mata', 3), seis, 0)).toBe(false)
    expect(regraCumprida(profundo('mata', 3), seis, 1)).toBe(true)
    expect(regraCumprida(profundo('mata', 3), seis.slice(0, 1), 0)).toBe(false)
    expect(conferirRegra(profundo('mata', 5), seis, 0).map((i) => i.ok)).toEqual([true, true, false])
  })
})
