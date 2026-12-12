import { expect, it } from 'vitest'
import { useAnuncioShinyStore } from './anuncioShinyStore'

it('anuncio de shiny entra na fila e passa', () => {
  const s = useAnuncioShinyStore.getState()
  s.anunciar('Vinny', 'zubat')
  s.anunciar('Ana', 'pidgey')
  expect(useAnuncioShinyStore.getState().atual).toMatchObject({ treinador: 'Vinny', especieId: 'zubat' })
  useAnuncioShinyStore.getState().proximo()
  expect(useAnuncioShinyStore.getState().atual?.treinador).toBe('Ana')
  useAnuncioShinyStore.getState().proximo()
  expect(useAnuncioShinyStore.getState().atual).toBeNull()
})
