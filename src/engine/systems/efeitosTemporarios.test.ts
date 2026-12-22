// O campo guardado no modulo nao pode ser o objeto do mundo: no cliente ele e
// rascunho do immer e vira proxy revogado depois do `produce` (travou a 9.44).
import { expect, it } from 'vitest'
import type { WorldState } from '../types'
import { bancoTem, campoAtivo, definirCampoAtual } from './efeitosTemporarios'

it('campo e banco sobrevivem ao rascunho revogado', () => {
  const campo = Proxy.revocable({ gravity: 5 }, {})
  const banco = Proxy.revocable({ traits: ['healer'], vivos: 2 }, {})
  definirCampoAtual({ campo: campo.proxy, banco: banco.proxy } as unknown as WorldState)
  campo.revoke()
  banco.revoke()
  expect(campoAtivo('gravity')).toBe(true)
  expect(campoAtivo('magic_room')).toBe(false)
  expect(bancoTem('healer')).toBe(true)
})
