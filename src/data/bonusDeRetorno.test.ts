import { describe, expect, it } from 'vitest'
import { BONUS_DE_RETORNO, multiplicadorDoRetorno } from './bonusDeRetorno'

describe('multiplicadorDoRetorno', () => {
  const agora = Date.parse('2026-12-27T12:00:00Z')
  it('vale ate o prazo e some depois', () => {
    expect(multiplicadorDoRetorno('2026-12-27T12:00:01Z', agora)).toBe(BONUS_DE_RETORNO)
    expect(multiplicadorDoRetorno('2026-12-27T12:00:00Z', agora)).toBe(1)
  })
  it('sem bonus nao muda nada', () => {
    expect(multiplicadorDoRetorno(null, agora)).toBe(1)
    expect(multiplicadorDoRetorno(undefined, agora)).toBe(1)
  })
})
