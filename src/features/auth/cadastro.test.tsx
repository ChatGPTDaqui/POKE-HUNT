// @vitest-environment jsdom
// O cadastro tem três campos (nome, e-mail, senha): o botão de mostrar a senha
// substitui a confirmação, e o envio fica travado desde a consulta do nome.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }))

import { AuthForm } from './AuthForm'
import { TEXTOS, escolherIdioma } from './idioma'

const t = TEXTOS.pt
function montar(onSubmit = vi.fn(async () => ({ error: null })), aoConcluir = vi.fn()) {
  act(() => escolherIdioma('pt'))
  const tela = render(
    <MemoryRouter>
      <AuthForm
        titulo={t.criarConta} descricao="" rotuloAcao={t.criarConta} pedirNomeTreinador
        onSubmit={onSubmit} aoConcluir={aoConcluir} rodape={{ texto: '', linkTexto: t.entrar, para: '/login' }}
      />
    </MemoryRouter>,
  )
  fireEvent.change(screen.getByLabelText(t.nomeTreinador), { target: { value: 'Ash_99' } })
  fireEvent.change(screen.getByLabelText(t.email), { target: { value: 'ash@teste.local' } })
  fireEvent.change(screen.getByLabelText(t.senha), { target: { value: 'pikachu25' } })
  return { ...tela, onSubmit, aoConcluir }
}

afterEach(() => { cleanup(); rpc.mockReset() })

describe('cadastro', () => {
  it('pede só nome, e-mail e senha, nesta ordem', () => {
    const { container } = montar()
    expect([...container.querySelectorAll('input')].map((i) => i.id)).toEqual(['nick', 'email', 'senha'])
    expect(screen.getByLabelText(t.senha).getAttribute('autocomplete')).toBe('new-password')
    expect(screen.getByText(t.dicaSenha(8))).toBeTruthy()
  })

  it.each(['pt', 'en', 'es'] as const)('avisa dos termos e da privacidade em %s', (idioma) => {
    montar()
    act(() => escolherIdioma(idioma))
    const { legal } = TEXTOS[idioma]
    for (const [nome, url] of [[legal.termos, legal.termosUrl], [legal.privacidade, legal.privacidadeUrl]]) {
      const link = screen.getByRole('link', { name: nome })
      expect(link.getAttribute('href')).toBe(url)
      expect(link.getAttribute('target')).toBe('_blank')
    }
  })

  it('o botão mostra e oculta a senha sem enviar o formulário', () => {
    const { onSubmit } = montar()
    const senha = screen.getByLabelText(t.senha) as HTMLInputElement
    fireEvent.click(screen.getByLabelText(t.mostrarSenha))
    expect(senha.type).toBe('text')
    fireEvent.click(screen.getByLabelText(t.ocultarSenha))
    expect(senha.type).toBe('password')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('trava o botão já durante a consulta do nome, e conclui depois', async () => {
    let responder!: (r: { data: boolean; error: null }) => void
    rpc.mockReturnValue(new Promise((r) => { responder = r }))
    const { onSubmit, aoConcluir } = montar()
    const botao = screen.getByRole('button', { name: t.criarConta }) as HTMLButtonElement
    fireEvent.click(botao)
    expect(botao.disabled).toBe(true)
    await act(async () => responder({ data: true, error: null }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('ash@teste.local', 'pikachu25', 'Ash_99')
    expect(aoConcluir).toHaveBeenCalledOnce()
  })

  it('nome em uso avisa, não cria a conta e destrava o botão', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    const { onSubmit } = montar()
    const botao = screen.getByRole('button', { name: t.criarConta }) as HTMLButtonElement
    await act(async () => { fireEvent.click(botao) })
    expect(screen.getByRole('alert').textContent).toBe(t.erroNickEmUso('Ash_99'))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(botao.disabled).toBe(false)
  })
})
