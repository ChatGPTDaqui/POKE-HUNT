// Sugestão de jogador (15/12/2026): o que a auto-venda vendia no servidor não
// aparecia em lugar nenhum. O resumo do flush passa a listar as vendidas, e o
// cliente avisa cada uma no chat, uma vez só.
import { beforeEach, expect, it } from 'vitest'
import { useToastStore } from '@/stores/toastStore'
import { anunciarVendasAutomaticas } from './autoridade'

beforeEach(() => useToastStore.setState({ toasts: [] } as never))

const vendida = (uid: string) => ({ uid, speciesId: 'rattata', level: 1, isShiny: false, rarity: 'comum' as const, ouro: 120 })

it('avisa a captura vendida, com o ouro que rendeu', () => {
  anunciarVendasAutomaticas([vendida('v1')])
  const textos = useToastStore.getState().toasts.map((t) => t.message)
  expect(textos).toEqual(['Rattata [COMUM] capturado e vendido pela auto-venda: +120 de ouro.'])
})

it('não repete o aviso quando a mesma resposta é reaplicada', () => {
  anunciarVendasAutomaticas([vendida('v2')])
  anunciarVendasAutomaticas([vendida('v2')])
  expect(useToastStore.getState().toasts).toHaveLength(1)
})
