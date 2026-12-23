// @vitest-environment jsdom
// Tela de vitoria do destronar e relogio de luta (23/12/2026).
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { tempoDeLuta } from '@/data/ginasios'
import { createRng } from '@/core/rng'
import { createPokeInstance } from '@/data/pokes'
import { criarMundoArena, stepArena } from '@/engine/arena'
import { LIVE_SIM_STEP_SECONDS } from '@/engine/simulation'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import type { VitoriaDeDestronar } from './arena'
import { CartaoDoDestronar, situacaoNaDisputa } from './CartaoDoDestronar'

const base: VitoriaDeDestronar = { tipo: 'FLYING', faixa: 100, ticks: 4045, naFrente: true, melhorAntes: null, melhorAntesDe: null, mandatoAte: new Date(Date.now() + 30 * 3_600_000).toISOString() }
const casos: VitoriaDeDestronar[] = [
  base,
  { ...base, melhorAntes: 4405, melhorAntesDe: 'Ana' },
  { ...base, melhorAntes: 4405, melhorAntesDe: 'Eu' },
  { ...base, naFrente: false, melhorAntes: 3685, melhorAntesDe: 'Ana' },
  { ...base, naFrente: false, melhorAntes: 3685, melhorAntesDe: 'Eu' },
]
afterEach(() => cleanup())

describe('vitoria do destronar', () => {
  it('tempo em minutos, segundos e decimo', () => {
    expect(tempoDeLuta(4045)).toBe('1:07.4')
    expect(tempoDeLuta(59)).toBe('0:01.0')
    expect(tempoDeLuta(3599)).toBe('1:00.0')
  })

  it('diz onde a marca deixou o jogador, nos tres idiomas', () => {
    const textos = casos.map((c) => situacaoNaDisputa(c, 'Eu'))
    expect(new Set(textos).size).toBe(5)
    expect(textos[1]).toBe('Você tirou Ana da frente por 6.0 s.')
    for (const dic of [EN, ES]) for (const t of textos) {
      const r = criarTradutor(dic).traduzir(t)
      expect(r, t).toBeTruthy()
      expect(r).not.toBe(t)
    }
  })

  it('mostra o tempo oficial, o lider vencido e quando assume', () => {
    render(<CartaoDoDestronar vitoria={base} lider="Bia" aoSair={() => {}} />)
    expect(screen.getByLabelText('1:07.4')).toBeTruthy()
    expect(screen.getByText('Você venceu a equipe de Bia.')).toBeTruthy()
    expect(screen.getByText(/o ginásio é seu em 1d 6h/)).toBeTruthy()
  })
})

describe('tempo de luta', () => {
  it('nao conta a abertura nem a troca de POKE', () => {
    const poke = (id: string, nivel: number, n: number) => createPokeInstance(createRng(n), id, nivel, { uid: `${id}-${n}` })
    const w = criarMundoArena({ semente: 3, meuTime: [poke('dragonite', 90, 1)], rivalTime: [poke('rattata', 5, 2), poke('pidgey', 5, 3)], nomeDoRival: 'X' })
    stepArena(w, LIVE_SIM_STEP_SECONDS, { silent: true })
    expect(w.aberturaDoDuelo).toBeTruthy()
    expect(w.arena!.ticksDeLuta).toBe(0)
    let parado = 0
    while (w.arena!.resultado === 'lutando') {
      const antes = w.arena!.ticksDeLuta, trocando = w.arena!.trocaRival != null
      stepArena(w, LIVE_SIM_STEP_SECONDS, { silent: true })
      if (trocando) { expect(w.arena!.ticksDeLuta).toBe(antes); parado++ }
    }
    expect(parado).toBeGreaterThan(60)
    expect(w.arena!.ticksDeLuta).toBeGreaterThan(0)
    expect(w.arena!.ticksDeLuta).toBeLessThan(w.arena!.ticks - parado)
  })
})
