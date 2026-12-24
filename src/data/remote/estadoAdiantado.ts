// `/estado` pedido no INICIO da pagina, em paralelo com o download do jogo. Sem
// isto a leitura so saia depois de o chunk do jogo baixar e montar.
//
// O mesmo pedido ja continua a hunt que ficou aberta: a resposta traz `continuacao`
// quando o servidor fez o flush junto, e `consumirContinuacao` a entrega ao boot.
//
// Vale uma vez, por pouco tempo e so pra conta que pediu: quem consome depois de
// trocar de conta, ou tarde demais, le de novo.
import { supabase } from '@/lib/supabase'
import { BASE_DO_SERVIDOR, ROTA_DA_ENTRADA, urlDoServidor } from './urlDoServidor'

type Resposta = {
  estado: unknown
  estadoParcial?: boolean
  continuacao?: Record<string, unknown> & { bagDaJanela?: unknown[] }
}

const VALIDADE_MS = 15000
/** O mundo comeca onde o flush parou: velho demais, melhor pedir outro. */
const VALIDADE_DA_CONTINUACAO_MS = 10000
let continuacao: { em: number; userId: string; resposta: Record<string, unknown> } | null = null
let adiantado: { userId: string; em: number; resposta: Promise<Resposta | null> } | null = null

/** As paginas de onde quem tem sessao cai direto no jogo. */
const PAGINAS = new Set(['/', '/jogo', '/login'])

/** Devolve se ha sessao indo pro jogo, pra quem chama ja baixar o chunk dele. */
export async function adiantarEstado(): Promise<boolean> {
  if (!BASE_DO_SERVIDOR || !PAGINAS.has(window.location.pathname)) return false
  // Link de e-mail (troca de senha, confirmacao): a sessao dele nao vai pro jogo.
  if (window.location.hash.includes('access_token')) return false
  // Progresso da demo entra na conta ANTES da primeira leitura (concluirDemo.ts).
  if (localStorage.getItem('poke-demo:pendente')) return false
  const { data } = await supabase.auth.getSession()
  const sessao = data.session
  if (!sessao) return false
  adiantado = {
    userId: sessao.user.id,
    em: Date.now(),
    resposta: fetch(urlDoServidor(ROTA_DA_ENTRADA), {
      signal: AbortSignal.timeout(VALIDADE_MS),
      headers: { Authorization: `Bearer ${sessao.access_token}`, 'content-type': 'application/json' },
    }).then(async (r) => (r.ok ? ((await r.json()) as Resposta) : null)).catch(() => null),
  }
  return true
}

/** A leitura adiantada, se ainda serve. `null` = leia normalmente. */
export async function consumirEstadoAdiantado(): Promise<Resposta | null> {
  const pedido = adiantado
  adiantado = null
  continuacao = null
  if (!pedido || Date.now() - pedido.em > VALIDADE_MS) return null
  const { data } = await supabase.auth.getSession()
  if (data.session?.user.id !== pedido.userId) return null
  const resposta = await pedido.resposta
  if (!resposta?.estado) return null
  const { continuacao: flush, ...leitura } = resposta
  if (flush) {
    const { bagDaJanela, ...resto } = flush
    // Copia: a hidratacao fica com o original, e os dois viram estado de store.
    const estado = { ...(structuredClone(leitura.estado) as object), bagPokes: bagDaJanela ?? [] }
    continuacao = { em: Date.now(), userId: pedido.userId, resposta: { ...resto, estado, estadoParcial: true } }
  }
  return leitura
}

/** O flush que ja veio com a leitura adiantada, no formato de `/sessao/flush`. */
export async function consumirContinuacao<T>(): Promise<T | null> {
  const guardada = continuacao
  continuacao = null
  if (!guardada || Date.now() - guardada.em > VALIDADE_DA_CONTINUACAO_MS) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id === guardada.userId ? (guardada.resposta as T) : null
}
