// Sugestões e melhorias enviadas pelo banner do reset. Gravadas por RPC
// (`enviar_sugestao`), que valida tamanho e limita 5 por jogador a cada 24 h.
import { supabase } from '@/lib/supabase'

const db = supabase as unknown as {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>
}

export const TAMANHO_MAXIMO_DA_SUGESTAO = 1000

export async function enviarSugestao(texto: string): Promise<void> {
  const { error } = await db.rpc('enviar_sugestao', { p_texto: texto })
  if (error) throw new Error(error.message)
}
