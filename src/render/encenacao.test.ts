import { describe, expect, it } from 'vitest'
import { getAbility } from '@/data/abilities'
import { resolveBattleAnim } from '@/data/battleSprites'
import { comPeso, trechoDaPose } from '@/engine/partitura'
import { tempoDoGolpe } from '@/engine/tempoDoGolpe'
import type { EnemyEntity, FraseEmCena, PlayerEntity, WorldState } from '@/engine/types'
import { alcanceDoGolpe, Encenacao, quadroDoGolpe, trancoDaCamera } from './encenacao'

const Q = 1 / 60
type Corpo = Omit<PlayerEntity, 'kind'> & Omit<EnemyEntity, 'kind'>
const tempo = tempoDoGolpe(getAbility('blaze_kick')!, true)

function corpo(id: string, x: number, extra: object = {}): Corpo {
  return {
    id, x, y: 0, radius: 16, facing: { x: 1, y: 0 }, attackAnimTimer: 0, flashTimer: 0, battleAnim: null,
    poke: { speciesId: 'blaziken', hp: 10, stats: { hp: 10 } }, ...extra,
  } as unknown as Corpo
}
const frase = (idade: number, extra: Partial<FraseEmCena> = {}): FraseEmCena => ({
  n: 1, partitura: comPeso(tempo.partitura, 'forte'), idade, angulo: 0, distancia: 40, alvoId: 'b', tipo: 'FIRE', ...extra,
})
const mundo = (a: Corpo, b: Corpo, encarada = true) =>
  ({ player: a, enemies: [b], mapDef: { encarada } }) as unknown as WorldState

describe('encenacao', () => {
  it('no contato, quem bate encosta no alvo sem ficar em cima dele', () => {
    const a = corpo('a', 0, { frase: frase(tempo.impacto), attackAnimTimer: 1 })
    const c = new Encenacao().encenar(mundo(a, corpo('b', 40)), Q, false).get('a')!
    expect(c.dx).toBeCloseTo(alcanceDoGolpe(40, 0), 0)
    expect(40 - c.dx).toBeGreaterThanOrEqual(19)
  })

  it('a frase inteira roda sem teletransporte, nos dois corpos', () => {
    const e = new Encenacao()
    const a = corpo('a', 0), b = corpo('b', 40)
    const p = comPeso(tempo.partitura, 'forte')
    let antes: { a: number; b: number } | null = null
    for (let t = 0; t < p.duracao / 1000; t += Q) {
      a.frase = frase(t); a.attackAnimTimer = Math.max(0, tempo.pose - t)
      const idade = t - tempo.impacto
      b.impactoVisual = idade >= 0 ? { grau: 3, angulo: 0, idade, pulsos: 1, intervalo: 0, frase: p } : undefined
      const cena = e.encenar(mundo(a, b), Q, false)
      const agora = { a: cena.get('a')!.dx, b: cena.get('b')!.dx }
      if (antes) {
        expect(Math.abs(agora.a - antes.a)).toBeLessThan(8)
        // Inclui a tremida da pausa (2,2 px pra cada lado).
        expect(Math.abs(agora.b - antes.b)).toBeLessThan(8)
      }
      antes = agora
    }
    expect(Math.abs(antes!.a)).toBeLessThan(0.5)
  })

  it('quem esta no proprio golpe ignora o que levou; depois acusa', () => {
    const p = { ...comPeso(tempo.partitura, 'forte'), pausas: [] }
    const levou = { grau: 3 as const, angulo: 0, idade: 0.2, pulsos: 1, intervalo: 0, frase: p }
    const parado = { frase: frase(0, { angulo: null, partitura: tempoDoGolpe(getAbility('earthquake')!, false).partitura }), attackAnimTimer: 1 }
    const batendo = corpo('b', 40, { ...parado, impactoVisual: { ...levou, adiado: true } })
    expect(new Encenacao().encenar(mundo(corpo('a', 0), batendo, false), Q, false).get('b')!.dx).toBe(0)
    const livre = corpo('b', 40, { impactoVisual: levou })
    expect(new Encenacao().encenar(mundo(corpo('a', 0), livre, false), Q, false).get('b')!.dx).toBeGreaterThan(5)
  })

  it('golpe novo no meio de um recuo desliza em vez de pular', () => {
    const e = new Encenacao()
    const p = { ...comPeso(tempo.partitura, 'forte'), pausas: [] }
    const b = corpo('b', 40, { impactoVisual: { grau: 3, angulo: 0, idade: 0.3, pulsos: 1, intervalo: 0, frase: p } })
    const antes = e.encenar(mundo(corpo('a', 0), b, false), Q, false).get('b')!.dx
    b.frase = frase(0, { angulo: Math.PI }); b.attackAnimTimer = 1
    const depois = e.encenar(mundo(corpo('a', 0), b, false), Q, false).get('b')!.dx
    expect(antes).toBeGreaterThan(8)
    expect(Math.abs(depois - antes)).toBeLessThan(4)
  })

  it('movimento reduzido: ninguem sai do lugar, a energia continua visivel', () => {
    const a = corpo('a', 0, { frase: frase(0.5), attackAnimTimer: 1 })
    const c = new Encenacao().encenar(mundo(a, corpo('b', 40)), Q, true).get('a')!
    expect([c.dx, c.dy, c.salto, c.sx, c.sy]).toEqual([0, 0, 0, 1, 1])
    expect(c.brilho!.alpha).toBeGreaterThan(0)
  })

  it('a arte de ataque so anda pra frente e cabe na folha', () => {
    const p = comPeso(tempo.partitura, 'forte')
    for (const [especie, pose] of [['blaziken', 'Attack'], ['charizard', 'Shoot'], ['persian', 'Attack']] as const) {
      const arte = resolveBattleAnim(especie, pose)!
      let antes = 0
      for (let t = 0; t < p.fim; t += 10) {
        const trecho = trechoDaPose(p, t)
        const k = quadroDoGolpe(especie, arte, trecho)
        expect(k).toBeGreaterThanOrEqual(antes)
        expect(k).toBeLessThan(arte.durations.length)
        antes = k
      }
    }
  })

  it('a camera so treme no golpe que derruba', () => {
    const i = { grau: 3 as const, angulo: 0, idade: 0, pulsos: 1, intervalo: 0 }
    expect(trancoDaCamera([{ ...i, frase: comPeso(tempo.partitura, 'forte') }])).toEqual({ dx: 0, dy: 0 })
    expect(trancoDaCamera([{ ...i, frase: comPeso(tempo.partitura, 'climax') }]).dx).toBe(3)
  })
})
