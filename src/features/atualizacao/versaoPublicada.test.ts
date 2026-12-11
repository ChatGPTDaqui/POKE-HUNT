// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { entradaCarregada, entradaPublicada, haVersaoNova } from './versaoPublicada'

it('lê a entrada que a aba carregou', () => {
  document.head.innerHTML = '<script type="module" src="/build/index-abc.js"></script>'
  expect(entradaCarregada()).toBe('/build/index-abc.js')
  document.head.innerHTML = ''
  expect(entradaCarregada()).toBeNull()
})

it('só avisa quando a entrada publicada é outra', () => {
  expect(haVersaoNova('/build/a.js', '/build/b.js')).toBe(true)
  expect(haVersaoNova('/build/a.js', '/build/a.js')).toBe(false)
  expect(haVersaoNova(null, '/build/b.js')).toBe(false)
  expect(haVersaoNova('/build/a.js', null)).toBe(false)
})

it('lê o build-info publicado e tolera falha', async () => {
  expect(await entradaPublicada(async () => Response.json({ entry: '/build/b.js' }))).toBe('/build/b.js')
  expect(await entradaPublicada(async () => { throw new Error('rede') })).toBeNull()
})
