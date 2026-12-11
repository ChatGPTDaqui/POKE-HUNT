// Reset global do servidor, do lado do navegador (11/12/2026).
//
// O banco guarda quando foi o ultimo reset (`reset_global.reset_em`). Aqui:
// (1) na abertura, se este navegador ainda nao viu esse reset, apaga o que o
// jogo guarda localmente (tutoriais vistos, setas, skin, ultima hunt, save
// antigo) — preferencias de tela e idioma ficam; (2) se uma escrita for
// recusada por ser de sessao anterior ao reset, sai da conta e recarrega, em
// vez de a aba velha ficar tentando regravar o estado antigo.
import { supabase } from '@/lib/supabase'

const CHAVE_VISTO = 'poke:reset-visto'
const PREFERENCIAS = new Set([
  'novo-poke-idle:hud-scale',
  'novo-poke-idle:vidro-fosco',
  'novo-poke-idle:vida-no-cenario',
  'novo-poke-idle:chat-aba',
  'novo-poke-idle:chat-aberto',
])

/** Chaves do jogo que um reset apaga. Exportada para teste. */
export function chavesDoJogo(chaves: string[]): string[] {
  return chaves.filter((k) =>
    (k.startsWith('novo-poke-idle:') && !PREFERENCIAS.has(k)) || k === 'poke:ultima-hunt')
}

export function limparSeHouveReset(resetEm: string | null, storage: Storage = localStorage): boolean {
  if (!resetEm) return false
  try {
    if (storage.getItem(CHAVE_VISTO) === resetEm) return false
    const todas = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => k != null)
    for (const k of chavesDoJogo(todas)) storage.removeItem(k)
    storage.setItem(CHAVE_VISTO, resetEm)
    return true
  } catch {
    return false
  }
}

export async function verificarResetGlobal(): Promise<void> {
  try {
    const { data } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { maybeSingle: () => Promise<{ data: { reset_em: string } | null }> } }
    }).from('reset_global').select('reset_em').maybeSingle()
    limparSeHouveReset(data?.reset_em ?? null)
  } catch {
    // Sem rede: tenta de novo na proxima abertura.
  }
}

let saindo = false
/** Chame com a mensagem de erro de qualquer escrita. */
export function seSessaoAnteriorAoReset(mensagem: string | undefined | null): void {
  if (saindo || !mensagem?.includes('anterior ao reset')) return
  saindo = true
  void supabase.auth.signOut().finally(() => window.location.reload())
}
