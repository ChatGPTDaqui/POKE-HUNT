// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { CampoNumerico } from './CampoNumerico'

afterEach(cleanup)

function Teste({ min = 1, max = 99 }: { min?: number; max?: number }) {
  const [n, setN] = useState(70)
  return <><CampoNumerico aria-label="hp" min={min} max={max} valor={n} aoMudar={setN} /><output>{n}</output></>
}

it('apaga tudo e digita 20 sem o campo repor o mínimo', () => {
  render(<Teste />)
  const campo = screen.getByLabelText('hp') as HTMLInputElement
  fireEvent.change(campo, { target: { value: '' } })
  expect(campo.value).toBe('')
  fireEvent.change(campo, { target: { value: '2' } })
  fireEvent.change(campo, { target: { value: '20' } })
  expect(campo.value).toBe('20')
  expect(screen.getByRole('status').textContent).toBe('20')
})

it('ao sair, vazio volta ao valor real e fora do limite é ajustado', () => {
  render(<Teste min={10} />)
  const campo = screen.getByLabelText('hp') as HTMLInputElement
  fireEvent.change(campo, { target: { value: '' } })
  fireEvent.blur(campo)
  expect(campo.value).toBe('70')
  fireEvent.change(campo, { target: { value: '5' } })
  fireEvent.blur(campo)
  expect(campo.value).toBe('10')
  fireEvent.change(campo, { target: { value: '500' } })
  expect(campo.value).toBe('99')
})
