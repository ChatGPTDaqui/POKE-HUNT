// Balao de ordem do treinador no duelo (23/12/2026).
import { describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { getAbility } from '@/data/abilities'
import { createPokeInstance } from '@/data/pokes'
import { criarMundoArena } from '@/engine/arena'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { DURACAO_DA_FALA, FalaDoTreinador, ordemDoTreinador } from './falaDoTreinador'

const poke = (id: string, n: number) => createPokeInstance(createRng(n), id, 50, { uid: `${id}-${n}` })
const mundo = () => criarMundoArena({ semente: 1, meuTime: [poke('gengar', 1)], rivalTime: [poke('pidgey', 3)], nomeDoRival: 'X' })
const golpe = getAbility('ember')!

function telaFalsa() {
  const textos: string[] = []
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (alvo, p) => p === 'fillText' ? (t: string) => { textos.push(t) }
      : p === 'measureText' ? (t: string) => ({ width: t.length * 5 }) : p in alvo ? alvo[p as 'globalAlpha'] : () => {},
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
  return { ctx, textos }
}

describe('fala do treinador', () => {
  it('quem abre o round fala ao agir; o outro, um pouco antes da vez', () => {
    const w = mundo(), fala = new FalaDoTreinador(), eu = w.player!.id, ele = w.enemies[0].id
    const ditas = () => { const t = telaFalsa(); fala.desenhar(t.ctx, { x: 0, y: 0 }, { x: 0, y: 0 }, true); return t.textos.join(' ') }
    w.rodadaDeDuelo = { numero: 1, ordem: [eu, ele], indice: 1, espera: 3, golpes: { [eu]: golpe, [ele]: golpe } }
    fala.atualizar(w, 0.01)
    expect(ditas()).toContain('Gengar')
    expect(ditas()).not.toContain('Pidgey')
    fala.atualizar(w, DURACAO_DA_FALA)
    expect(ditas()).toBe('')
    w.rodadaDeDuelo.espera = 0.5
    fala.atualizar(w, 0.01)
    expect(ditas()).toContain('Pidgey')
    // Uma vez por round.
    fala.atualizar(w, DURACAO_DA_FALA)
    fala.atualizar(w, 0.01)
    expect(ditas()).toBe('')
  })

  it('a frase muda com o momento da luta', () => {
    const w = mundo(), eu = w.player!, ele = w.enemies[0]
    const normal = [0, 1, 2].map((n) => ordemDoTreinador(eu, ele, golpe, n)!.join(' '))
    expect(new Set(normal).size).toBe(3)
    ele.poke.hp = 1
    expect(ordemDoTreinador(eu, ele, golpe, 0)![0]).toBe('Acaba com isso!')
    ele.poke.hp = ele.poke.stats.hp
    eu.poke.hp = 1
    expect(ordemDoTreinador(eu, ele, golpe, 0)![0]).toBe('Aguenta firme, Gengar!')
    eu.poke.status = { tipo: 'sleep' } as typeof eu.poke.status
    expect(ordemDoTreinador(eu, ele, golpe, 0)).toEqual(['Acorda, Gengar!'])
    expect(ordemDoTreinador(ele, eu, null, 0)).toBeNull()
  })

  it('toda frase sai em ingles e espanhol', () => {
    const aviso = vi.fn()
    for (const dic of [EN, ES]) {
      const t = criarTradutor(dic)
      for (const f of ['Acorda, Gengar!', 'Agora, Gengar!', 'Acaba com isso!', 'Aguenta firme, Gengar!', 'Use Ember!', 'Vai, Gengar!', 'Gengar, agora!']) {
        const r = t.traduzir(f)
        if (!r || (r === f && f !== 'Use Ember!')) aviso(f)
      }
    }
    expect(aviso.mock.calls).toEqual([])
  })
})
