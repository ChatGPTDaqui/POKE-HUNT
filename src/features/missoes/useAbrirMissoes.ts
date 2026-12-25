import { abaInicial, totalDePendencias } from '@/data/abasDeMissoes'
import { PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { useTrancas } from '@/features/primeirosPassos/useDesbloqueio'
import { usePassosStore } from '@/stores/passosStore'
import { useUiStore } from '@/stores/uiStore'
import { usePendenciasDeMissoes } from './pendenciasDeMissoes'

/** O atalho Missões abre na aba com prêmio a coletar; tocar de novo fecha. */
export function useAbrirMissoes(): { abertas: boolean; total: number; abrir: () => void } {
  const abertas = useUiStore((s) => s.currentScreen === 'missoes')
  const tranca = useTrancas()
  const pendencias = usePendenciasDeMissoes()
  const cadeiaDePassosAtiva = usePassosStore((s) => s.carregado
    && PRIMEIROS_PASSOS.some((p) => !s.reivindicados.has(p.id)))
  const abrir = () => {
    const ui = useUiStore.getState()
    if (abertas) return ui.closeScreen()
    ui.abrirMissoes(abaInicial(pendencias, ui.abaDeMissoes, (a) => tranca(a) != null,
      cadeiaDePassosAtiva ? 'objetivos' : undefined))
  }
  return { abertas, total: totalDePendencias(pendencias), abrir }
}
