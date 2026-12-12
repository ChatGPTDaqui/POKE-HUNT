import { describe, expect, it, vi } from 'vitest'
import { anunciarCapturasConfirmadas } from './autoridade'
import { useToastStore } from '@/stores/toastStore'
import type { PokeInstance } from '@/data/pokes'

// Incidente de 11/12/2026: captura so pode ser anunciada depois de gravada.
describe('anunciarCapturasConfirmadas', () => {
  it('anuncia cada captura do servidor uma vez so, mesmo com retry', () => {
    const push = vi.fn()
    const original = useToastStore.getState().pushToast
    useToastStore.setState({ pushToast: push })
    try {
      const zubat = { uid: 'z-1', speciesId: 'zubat', rarity: 'legendary', isShiny: false } as PokeInstance
      anunciarCapturasConfirmadas([zubat])
      anunciarCapturasConfirmadas([zubat])
      expect(push).toHaveBeenCalledTimes(1)
      expect(push.mock.calls[0][0]).toMatch(/Zubat \[.+\] capturado! Foi para a mochila\./)
    } finally {
      useToastStore.setState({ pushToast: original })
    }
  })
})
