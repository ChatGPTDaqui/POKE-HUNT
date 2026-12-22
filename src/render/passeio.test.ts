import { describe, expect, it } from 'vitest'
import { bloqueadoNoHospital as bloqueado, MOVEIS } from '@/data/chaoDoHospital'
import { CENA_HOSPITAL } from '@/data/hospital'
import { acharCaminho, Passeio, type CenaDePasseio } from './passeio'
import { linhaLivre } from './treinadorEmCampo'

const TAPETE = { x: CENA_HOSPITAL.tapete.x * 2000, y: CENA_HOSPITAL.tapete.y * 2000 }
const cena: CenaDePasseio = { largura: 2000, altura: 2000, inicio: TAPETE, velocidade: 560, bloqueado }

function andarAteParar(p: Passeio, dt = 1 / 60): void {
  for (let i = 0; i < 2000 && p.destino; i++) {
    p.avancar(dt)
    expect(bloqueado(p.pos.x, p.pos.y)).toBe(false)
  }
  expect(p.destino).toBeNull()
}

describe('chão do Hospital', () => {
  it('nasce em chão livre e nenhum móvel é pisável', () => {
    expect(bloqueado(TAPETE.x, TAPETE.y)).toBe(false)
    for (const m of MOVEIS) expect(bloqueado((m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2)).toBe(true)
  })

  it.each([
    ['porta EXIT', 1000, 1970], ['corredor da estante', 550, 880], ['piso quadriculado', 150, 1260],
    ['lado direito do balcão', 1700, 1060], ['entre as poltronas', 1550, 1220],
  ])('todo canto é alcançável a partir do tapete: %s', (_, x, y) => {
    const p = new Passeio(cena)
    p.irPara({ x, y })
    andarAteParar(p)
    expect(p.pos).toEqual({ x, y })
  })
})

describe('passeio do treinador', () => {
  it('contorna o móvel: nenhum trecho do caminho atravessa parede', () => {
    const de = { x: 1250, y: 1300 }, ate = { x: 1830, y: 1300 }
    expect(linhaLivre(de, ate, bloqueado)).toBe(false)
    const caminho = acharCaminho(cena, de, ate)
    let atual = de
    for (const ponto of caminho) {
      expect(linhaLivre(atual, ponto, bloqueado)).toBe(true)
      atual = ponto
    }
    expect(atual).toEqual(ate)
  })

  it.each([['balcão', 1000, 1000], ['fora da arte', -300, 5000]])('tocar em %s leva ao chão mais perto', (_, x, y) => {
    const p = new Passeio(cena)
    p.irPara({ x, y })
    andarAteParar(p)
    expect(bloqueado(p.pos.x, p.pos.y)).toBe(false)
    expect(p.pos).not.toEqual(TAPETE)
  })

  it('a tecla cancela o destino, para na parede e escorrega na diagonal', () => {
    const p = new Passeio(cena)
    p.irPara({ x: 1000, y: 1970 })
    p.dirigir(0, -1)
    expect(p.destino).toBeNull()
    for (let i = 0; i < 300; i++) p.avancar(1 / 60)
    const y = p.pos.y
    expect(p.avancar(1 / 60)).toBe(0)
    p.dirigir(1, -1)
    expect(p.avancar(1 / 60)).toBeGreaterThan(0)
    expect(p.pos.y).toBeCloseTo(y)
    p.dirigir(0, 0)
    expect(p.avancar(1 / 60)).toBe(0)
  })

  it('anda a mesma distância na reta e na diagonal, em qualquer taxa de quadros', () => {
    for (const [x, y] of [[1, 0], [1, 1]]) for (const quadros of [6, 24]) {
      const p = new Passeio({ ...cena, bloqueado: () => false })
      p.dirigir(x, y)
      let total = 0
      for (let i = 0; i < quadros; i++) total += p.avancar(0.4 / quadros)
      expect(total).toBeCloseTo(224)
    }
  })

  it('reiniciar volta ao ponto de entrada, de frente', () => {
    const p = new Passeio(cena)
    p.irPara({ x: 1000, y: 1970 })
    p.avancar(0.3)
    p.reiniciar()
    expect([p.pos, p.olhando, p.destino]).toEqual([TAPETE, { x: 0, y: 1 }, null])
  })
})
