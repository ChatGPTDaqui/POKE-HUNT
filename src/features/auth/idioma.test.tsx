// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TEXTOS, erroNoIdioma, escolherIdioma, idiomaInicial } from './idioma'
import { LoginPage } from './LoginPage'

describe('idioma das telas de entrada', () => {
  it('sem escolha salva o jogo abre em inglês; a escolha salva permanece', () => {
    localStorage.removeItem('poke.idioma')
    expect(idiomaInicial()).toBe('en')
    escolherIdioma('es')
    expect(idiomaInicial()).toBe('es')
    localStorage.removeItem('poke.idioma')
  })

  it('o idioma passado pelo site em ?lang= é salvo como escolha', () => {
    window.history.replaceState(null, '', '/?lang=pt')
    expect(idiomaInicial()).toBe('pt')
    window.history.replaceState(null, '', '/')
    expect(idiomaInicial()).toBe('pt')
    window.history.replaceState(null, '', '/?lang=xx')
    expect(idiomaInicial()).toBe('pt')
    window.history.replaceState(null, '', '/')
    localStorage.removeItem('poke.idioma')
  })

  it('os três idiomas têm os mesmos textos', () => {
    const chaves = Object.keys(TEXTOS.pt).sort()
    for (const id of ['en', 'es'] as const) {
      expect(Object.keys(TEXTOS[id]).sort()).toEqual(chaves)
      for (const k of chaves) {
        const pt = TEXTOS.pt[k as keyof typeof TEXTOS.pt]
        const outro = TEXTOS[id][k as keyof typeof TEXTOS.pt]
        expect(typeof outro, `${id}.${k}`).toBe(typeof pt)
        if (typeof pt === 'string') expect(outro, `${id}.${k}`).not.toBe('')
      }
      expect(TEXTOS[id].destaques).toHaveLength(TEXTOS.pt.destaques.length)
    }
  })

  it('traduz os erros conhecidos do servidor e deixa os outros como vieram', () => {
    expect(erroNoIdioma('Email ou senha incorretos.', 'en')).toBe('Wrong email or password.')
    expect(erroNoIdioma('Email ou senha incorretos.', 'pt')).toBe('Email ou senha incorretos.')
    expect(erroNoIdioma('algo raro', 'es')).toBe('algo raro')
  })

  it('a tela de login troca de idioma na hora', () => {
    act(() => escolherIdioma('pt'))
    render(<MemoryRouter><LoginPage /></MemoryRouter>)
    expect(screen.getByLabelText('Senha')).toBeTruthy()
    act(() => escolherIdioma('en'))
    expect(screen.getByLabelText('Password')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'English' }).getAttribute('aria-checked')).toBe('true')
    act(() => escolherIdioma('pt'))
  })
})
