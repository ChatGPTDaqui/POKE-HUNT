// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { versaoCarregada, versaoPublicada, haVersaoNova } from './versaoPublicada'

it('lê a versão que a aba carregou', () => {
  document.head.innerHTML = '<meta name="poke-build" content="abc" />'
  expect(versaoCarregada()).toBe('abc')
  document.head.innerHTML = ''
  expect(versaoCarregada()).toBeNull()
})

it('só avisa quando a publicada é outra', () => {
  expect(haVersaoNova('a', 'b')).toBe(true)
  expect(haVersaoNova('a', 'a')).toBe(false)
  expect(haVersaoNova(null, 'b')).toBe(false)
  expect(haVersaoNova('a', null)).toBe(false)
})

it('lê o build-info publicado e tolera falha', async () => {
  expect(await versaoPublicada(async () => Response.json({ build: 'b' }))).toBe('b')
  expect(await versaoPublicada(async () => { throw new Error('rede') })).toBeNull()
})
