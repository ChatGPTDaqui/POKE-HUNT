// Marca que ESTE aparelho está online, para o "Jogar por aqui?" só aparecer
// quando há outro de fato jogando (RPC `tem_outro_aparelho_online`).
import { useEffect } from 'react'
import { presencaMarcadaHaMenosDe } from '@/data/remote/presencaPeloFlush'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

// O servidor considera online quem marcou ha menos de 3 minutos.
export const INTERVALO_DA_PRESENCA_MS = 90_000
/** Flush mais novo que isto dispensa o pedido. Somado ao intervalo, cabe nos 3 min. */
const FLUSH_RECENTE_MS = 60_000

export function usePresencaDoAparelho(): void {
  const userId = useAuthStore((s) => s.user?.id)
  const esperando = useAuthStore((s) => s.precisaConfirmarDispositivo)

  useEffect(() => {
    // Enquanto pergunta "Jogar por aqui?", este aparelho ainda não está jogando.
    if (!userId || esperando) return
    // Falha nunca chega ao jogo.
    const marcar = () => { void Promise.resolve(supabase.rpc('marcar_presenca')).catch(() => {}) }
    marcar()
    const relogio = setInterval(() => { if (!presencaMarcadaHaMenosDe(FLUSH_RECENTE_MS)) marcar() }, INTERVALO_DA_PRESENCA_MS)
    return () => clearInterval(relogio)
  }, [userId, esperando])
}
