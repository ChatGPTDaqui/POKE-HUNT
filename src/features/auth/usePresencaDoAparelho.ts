// Marca que ESTE aparelho está online, para o "Jogar por aqui?" só aparecer
// quando há outro de fato jogando (RPC `tem_outro_aparelho_online`).
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

export const INTERVALO_DA_PRESENCA_MS = 60_000

export function usePresencaDoAparelho(): void {
  const userId = useAuthStore((s) => s.user?.id)
  const esperando = useAuthStore((s) => s.precisaConfirmarDispositivo)

  useEffect(() => {
    // Enquanto pergunta "Jogar por aqui?", este aparelho ainda não está jogando.
    if (!userId || esperando) return
    // Falha nunca chega ao jogo.
    const marcar = () => { void Promise.resolve(supabase.rpc('marcar_presenca')).catch(() => {}) }
    marcar()
    const relogio = setInterval(marcar, INTERVALO_DA_PRESENCA_MS)
    return () => clearInterval(relogio)
  }, [userId, esperando])
}
