// O que está pronto pra coletar em cada aba da janela Missões. Vira o selo do
// atalho único e decide a aba em que a janela abre.
import { useNovidades } from '@/features/novidades/novidades'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePassosStore } from '@/stores/passosStore'
import { objetivosProntos } from '@/data/primeirosPassos'
import { progressoDoContrato, type Contrato, type Ovo } from '@/data/ovos'
import { useMuralStore } from '@/data/remote/muralRpc'
import { usePremiosProntosDoDiario } from '@/features/primeirosPassos/Diario'
import { usePendentesDeTreinador } from '@/features/primeirosPassos/FaixaDoTreinador'
import { usePremiosAColetar } from './PremiosDeProgresso'
import type { PendenciasDeMissoes } from '@/data/abasDeMissoes'

type Kills = Record<string, { normal?: number; shiny?: number } | undefined>

/**
 * Contratos prontos (cumpridos e nao entregues) + ovos prontos pra chocar
 * (20/10/2026). O mural chega por `useCarregarPendencias`.
 */
export function contratosProntos(kills: Kills, contratos: readonly Contrato[], ovos: readonly Ovo[]): number {
  const cumpridos = contratos.filter((c) => !c.reivindicado && progressoDoContrato(c, kills[c.speciesId]) >= c.alvo).length
  return cumpridos + ovos.filter((o) => o.abatesRestantes <= 0).length
}

export function usePendenciasDeMissoes(): PendenciasDeMissoes {
  const diario = usePremiosProntosDoDiario()
  const carregado = usePassosStore((s) => s.carregado)
  const reivindicados = usePassosStore((s) => s.reivindicados)
  const objetivos = useGameStateStore((s) => (carregado ? objetivosProntos(s, reivindicados).length : 0))
  const premios = usePremiosAColetar().length
  const deTreinador = usePendentesDeTreinador().length
  return { diario, objetivos: objetivos + premios + deTreinador }
}

/** Selos dos atalhos que têm tela própria: Contratos e Especialidades. */
export function usePendenciasDosAtalhos(): Partial<Record<string, number>> {
  const contratos = useMuralStore((s) => s.mural?.contratos)
  const tasks = useGameStateStore((s) => contratosProntos(s.pokedexKills as Kills, contratos ?? [], s.ovos))
  // Patente nova de Especialidade (17/12/2026): some ao abrir a aba.
  const especialidades = useNovidades().especialidades.length
  return { tasks, especialidades }
}
