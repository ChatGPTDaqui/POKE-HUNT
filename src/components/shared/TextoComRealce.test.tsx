// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TextoComRealce } from './TextoComRealce'

describe('TextoComRealce', () => {
  it('pinta o nome, a EXP e o ouro sem mudar o texto', () => {
    const texto = 'Sentret [RARO] derrotado! +1.250 EXP, +40 ouro'
    const { container } = render(<TextoComRealce texto={texto} realce={{ texto: 'RARO', cor: '#60a5fa' }} />)
    expect(container.textContent).toBe(texto)
    const pintados = [...container.querySelectorAll<HTMLElement>('span[style]')].map((s) => [s.textContent, s.style.color])
    expect(pintados.slice(1)).toEqual([['+1.250 EXP', 'var(--color-exp)'], ['+40 ouro', 'var(--color-gold)']])
    expect(pintados[0][0]).toBe('RARO')
  })
})
