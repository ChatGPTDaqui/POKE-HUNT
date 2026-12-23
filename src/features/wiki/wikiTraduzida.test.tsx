// @vitest-environment jsdom
// A Wiki inteira tem tradução: abre cada aba, junta os textos que o jogador lê
// e reprova o que aparecer em português para quem joga em inglês ou espanhol.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { WikiMenu } from './WikiMenu'

vi.mock('@/components/shared/IconeDeItemNaGrade', () => ({ IconeDeItemNaGrade: () => null }))
afterEach(cleanup)

const ABAS = [
  ['Começando'], ['Mundo', 'Como funciona'], ['Mundo', 'Biomas e sub-biomas'],
  ['Combate', 'Tipos'], ['Combate', 'Em campo'], ['Combate', 'Dano'], ['Combate', 'Status'], ['Combate', 'Natureza'],
  ['Progresso', 'Progressão'], ['Progresso', 'Raridade e Shiny'], ['Jogadores'],
]

function textosDaWiki(): string[] {
  const { container } = render(<WikiMenu />)
  const textos = new Set<string>()
  for (const caminho of ABAS) {
    for (const nome of caminho) fireEvent.click(screen.getAllByText(nome).find((e) => e.closest('button'))!)
    const andar = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const t = n.nodeValue!.replace(/\s+/g, ' ').trim()
      if (/[A-Za-zÀ-ÿ]{2}|^[eo]$/.test(t)) textos.add(t)
    }
  }
  return [...textos]
}

// Texto que é igual nos três idiomas (nomes próprios e de golpe) não entra no
// dicionário. O sinal de português é acento ou palavra comum da língua.
// Termos do jogo em minúscula que valem nos três idiomas.
const IGUAIS = new Set(['idle', 'shiny', 'escrow'])
const PORTUGUES = /[ãõçáéíóúâêô]|\b(de|do|da|que|um|uma|os|as|no|na|com|para|pra|por|seu|sua|dos|das|não|mais|ou|em)\b/i

/**
 * Faltou traduzir: sem entrada, ou um padrão genérico deixou um pedaço em
 * português. `janela` = quantas palavras seguidas iguais acusam: o espanhol tem
 * frases curtas idênticas ao português, então pede uma janela maior.
 */
function faltou(texto: string, traduzido: string | null, janela: number): boolean {
  if (traduzido == null) return (/^[a-zà-ÿ]/.test(texto) && !IGUAIS.has(texto)) || PORTUGUES.test(texto) || texto.split(' ').length >= 3
  const palavras = texto.split(' ')
  return palavras.some((_, i) => {
    const trecho = palavras.slice(i, i + janela)
    return trecho.length === janela && PORTUGUES.test(trecho.join(' ')) && traduzido.includes(trecho.join(' '))
  })
}

it('todo texto da Wiki tem inglês e espanhol', () => {
  const textos = textosDaWiki()
  expect(textos.length).toBeGreaterThan(300)
  for (const [idioma, dic, janela] of [['en', EN, 4], ['es', ES, 10]] as const) {
    const t = criarTradutor(dic)
    expect(textos.filter((x) => faltou(x, t.traduzir(x), janela)), idioma).toEqual([])
  }
})
