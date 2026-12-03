// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BIOMA_POR_CHAVE } from '@/data/biomas'
import { quantidadeDeSalas, estagioId } from '@/data/estagios'
import { useGameStateStore } from '@/stores/gameStateStore'
import { elencoDoEstagio, resumoDasSalas } from './elencoDoEstagio'
import { CorredorDeSalas, GradeDeEspecies } from './SalasDoEstagio'

afterEach(cleanup)

const marinho = BIOMA_POR_CHAVE.marinho

describe('salas do estágio', () => {
  it('uma linha por sala, e só a última pede o Lord', () => {
    const salas = resumoDasSalas(marinho, 4)
    expect(salas).toHaveLength(quantidadeDeSalas(estagioId('marinho', 4)))
    expect(salas.at(-1)!.protetor).toBe('lord')
    expect(salas.slice(0, -1).every((s) => s.protetor === 'guardian')).toBe(true)
    expect(salas.every((s) => s.destaques.length > 0 && s.destaques.length <= 3)).toBe(true)
  })

  it('o elenco de uma sala soma 100% e cabe no do estágio', () => {
    const doEstagio = new Set(elencoDoEstagio(marinho, 4).map((e) => e.species.id))
    for (let i = 0; i < quantidadeDeSalas(estagioId('marinho', 4)); i++) {
      const sala = elencoDoEstagio(marinho, 4, null, false, i)
      expect(sala.reduce((s, e) => s + e.pct, 0)).toBeCloseTo(100, 1)
      for (const e of sala) expect(doEstagio.has(e.species.id)).toBe(true)
    }
  })

  it('o corredor seleciona e desmarca a sala', async () => {
    const salas = resumoDasSalas(marinho, 4)
    let escolhida: number | null = null
    render(<CorredorDeSalas salas={salas} cor="#4fc3f7" sala={null} onSala={(i) => { escolhida = i }} />)
    const ultima = salas.length
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Sala ${ultima}, sala do Lord`) }))
    expect(escolhida).toBe(ultima - 1)
  })

  it('POKE nunca derrotado aparece em cinza e é contado', () => {
    const elenco = elencoDoEstagio(marinho, 4).slice(0, 3)
    useGameStateStore.setState({ pokedexKills: { [elenco[0].species.id]: { normal: 3, shiny: 0 } } as never })
    render(<GradeDeEspecies elenco={elenco} ativo={null} />)
    expect(screen.getByText(/Em cinza: 2 POKEs/)).toBeTruthy()
    const grade = screen.getByRole('list', { name: 'POKEs que aparecem' })
    expect(within(grade).getByLabelText(`${elenco[1].species.name}, ainda não derrotado`)).toBeTruthy()
    expect(within(grade).getByLabelText(elenco[0].species.name)).toBeTruthy()
  })
})
