// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { createRng } from '@/core/rng'
import { createPokeInstance, SPECIES } from '@/data/pokes'
import PT from '@/data/descricoesDaPokedex/pt.json'
import EN from '@/data/descricoesDaPokedex/en.json'
import ES from '@/data/descricoesDaPokedex/es.json'
import { escolherIdioma } from '@/features/auth/idioma'
import { PokedexMenu } from '@/features/pokedex/PokedexMenu'
import { StatDetail } from './PokeStatDetail'
import { DescricaoDaEspecie } from './DescricaoDaEspecie'

afterEach(() => { cleanup(); escolherIdioma('pt') })

describe('descrição da espécie nas fichas', () => {
  it('segue o idioma do jogador, inclusive ao trocar com a ficha aberta', async () => {
    escolherIdioma('pt')
    render(<DescricaoDaEspecie speciesId="pikachu" />)
    expect(await screen.findByText(PT.pikachu)).toBeTruthy()
    act(() => escolherIdioma('en'))
    expect(await screen.findByText(EN.pikachu)).toBeTruthy()
    act(() => escolherIdioma('es'))
    const p = await screen.findByText(ES.pikachu)
    expect(p.getAttribute('translate')).toBe('no')
    expect(p.lang).toBe('es')
  })

  it('aparece no perfil do POKE e na ficha da Pokédex', async () => {
    escolherIdioma('pt')
    render(<StatDetail poke={createPokeInstance(createRng(1), 'eevee', 10)} weaknessSection={null} />)
    expect(await screen.findByText(PT.eevee)).toBeTruthy()
    cleanup()
    render(<PokedexMenu />)
    expect(SPECIES.bulbasaur).toBeTruthy()
    expect(await screen.findByText(PT.bulbasaur)).toBeTruthy()
  })
})
