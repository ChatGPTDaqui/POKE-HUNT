import { describe, expect, it } from 'vitest'
import { origemDaVisita, tipoDeAparelho } from './origem'

describe('origem da visita', () => {
  it('etiqueta vence o endereço anterior', () => {
    expect(origemDaVisita('?de=itch.io', 'https://pokeinspiration.pages.dev/')).toBe('itch.io')
    expect(origemDaVisita('?utm_source=Reddit', '')).toBe('reddit')
  })
  it('guarda só o nome do site', () => {
    expect(origemDaVisita('', 'https://www.google.com/search?q=segredo')).toBe('google.com')
    expect(origemDaVisita('', '')).toBe('direto')
    expect(origemDaVisita('', 'https://pokeinspiration.pages.dev/wiki/')).toBe('site')
  })
})

describe('tipo de aparelho', () => {
  it('separa celular, tablet e PC', () => {
    expect(tipoDeAparelho('Mozilla/5.0 (Linux; Android 14) Mobile Safari', 5)).toBe('celular')
    expect(tipoDeAparelho('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile', 5)).toBe('celular')
    expect(tipoDeAparelho('Mozilla/5.0 (Linux; Android 14; SM-X200) Safari', 5)).toBe('tablet')
    expect(tipoDeAparelho('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe('tablet')
    expect(tipoDeAparelho('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe('pc')
  })
})
