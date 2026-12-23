// Tatica: o POKE do jogador usa buff/debuff/status quando compensa. Passa pelo
// `updateCombat` de verdade, que e onde a escolha acontece no jogo.
import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { getAbility, isDamagingAbility } from '@/data/abilities'
import { createPokeInstance } from '@/data/pokes'
import { buildMapWorld } from '../simulation'
import { criarInimigoDeTeste } from '../testes/inimigoDeTeste'
import { updateCombat } from './combatSystem'

const PASSO = 1 / 60

function cenario(golpes: string[], { hpDoAlvo, tatica = true, alvo = 'rattata' }: { hpDoAlvo: number; tatica?: boolean; alvo?: string }) {
  const rng = createRng(31)
  const poke = createPokeInstance(rng, 'spearow', 25)
  poke.unlockedAbilities = [...new Set([...poke.unlockedAbilities, ...golpes])]
  poke.activeAbilities = golpes
  const world = buildMapWorld('campo_aberto_e1', poke, { seed: 0, rng, counters: { entity: 1, effect: 1, pendingHit: 1 } })
  world.tatica = tatica
  const player = world.player!
  const enemy = criarInimigoDeTeste(world, alvo, 25, { x: player.x, y: player.y })
  enemy.poke.stats = { ...enemy.poke.stats, hp: hpDoAlvo }
  enemy.poke.hp = hpDoAlvo
  enemy.targetId = player.id
  world.enemies = [enemy]
  player.state = 'engaged'
  player.targetId = enemy.id
  return { world, player, enemy }
}

function usados({ world, player }: ReturnType<typeof cenario>, segundos: number): string[] {
  const lista: string[] = []
  let antes = 0
  for (let t = 0; t < segundos / PASSO; t++) {
    updateCombat(world, PASSO, { silent: true })
    if (player.globalCooldown > antes + 0.5 && player.lastUsedAbilityId) lista.push(player.lastUsedAbilityId)
    antes = player.globalCooldown
  }
  return lista
}
const ehApoio = (id: string) => !isDamagingAbility(getAbility(id)!)

describe('Tatica', () => {
  it('desligada: nunca usa golpe sem dano', () => {
    const escolhas = usados(cenario(['leer', 'peck'], { hpDoAlvo: 600, tatica: false }), 40)
    expect(escolhas.length).toBeGreaterThan(3)
    expect(escolhas.some(ehApoio)).toBe(false)
  })

  it('luta longa: usa o debuff e continua atacando', () => {
    const escolhas = usados(cenario(['leer', 'peck'], { hpDoAlvo: 600 }), 40)
    expect(escolhas).toContain('leer')
    expect(escolhas.filter((id) => id === 'peck').length).toBeGreaterThan(escolhas.filter(ehApoio).length)
  })

  it('nao repete o debuff com o efeito ainda cheio', () => {
    const escolhas = usados(cenario(['leer', 'peck'], { hpDoAlvo: 99999 }), 11)
    expect(escolhas.filter((id) => id === 'leer')).toHaveLength(1)
  })

  it('renova o debuff quando ele esta para vencer', () => {
    const escolhas = usados(cenario(['leer', 'peck'], { hpDoAlvo: 99999 }), 60)
    expect(escolhas.filter((id) => id === 'leer').length).toBeGreaterThan(1)
  })

  it('alvo quase derrotado: so ataca', () => {
    expect(usados(cenario(['leer', 'peck'], { hpDoAlvo: 5 }), 3)[0]).toBe('peck')
  })

  it('escolha do slot (arena) vence a Tatica', () => {
    const c = cenario(['leer', 'peck'], { hpDoAlvo: 600 })
    c.player.poke.rotacaoDeGolpes = false
    expect(usados(c, 40).some(ehApoio)).toBe(false)
  })

  it('decidir nao mexe na luta: os estagios so mudam quando o golpe acerta', () => {
    const c = cenario(['leer', 'peck'], { hpDoAlvo: 600 })
    updateCombat(c.world, PASSO, { silent: true })
    expect(c.enemy.estagios.def ?? 0).toBe(0)
  })

  it('funciona dentro do draft do immer, como na tela, e escolhe o mesmo golpe', () => {
    // Dois mundos iguais: o immer congela o que recebe.
    const { world } = cenario(['leer', 'peck'], { hpDoAlvo: 600 })
    const naTela = produce(cenario(['leer', 'peck'], { hpDoAlvo: 600 }).world, (draft) => { updateCombat(draft, PASSO, { silent: true }) })
    updateCombat(world, PASSO, { silent: true })
    expect(naTela.player!.lastUsedAbilityId).toBe('leer')
    expect(world.player!.lastUsedAbilityId).toBe('leer')
  })

  it('clima vale pelos proximos inimigos da sala, mesmo com cada um caindo em poucos golpes', () => {
    const c = cenario(['ember', 'sunny_day'], { hpDoAlvo: 25, alvo: 'rattata' })
    c.world.sala = { indice: 0, chave: 'grass', abates: 2, ciclos: 0 }
    expect(usados(c, 3)[0]).toBe('sunny_day')
    expect(c.world.clima?.tipo).toBe('sol')
  })

  it('ultimo inimigo da sala: nao gasta o turno com clima que vai sumir', () => {
    const c = cenario(['ember', 'sunny_day'], { hpDoAlvo: 8, alvo: 'rattata' })
    c.world.sala = { indice: 0, chave: 'grass', abates: 29, ciclos: 0 }
    expect(usados(c, 3)[0]).toBe('ember')
  })

  it('arena: vale a escolha da vaga, dos dois lados, e nao a chave da cacada', () => {
    const semEscolha = cenario(['leer', 'peck'], { hpDoAlvo: 600 })
    semEscolha.player.poke.rotacaoDeGolpes = false
    expect(usados(semEscolha, 40).some(ehApoio)).toBe(false)

    const comTatica = cenario(['leer', 'peck'], { hpDoAlvo: 600, tatica: false })
    comTatica.player.poke.rotacaoDeGolpes = false
    comTatica.player.poke.tatica = true
    expect(usados(comTatica, 40)).toContain('leer')
  })
})
