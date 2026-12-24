// `/estado` pedido no INICIO da pagina, em paralelo com o download do jogo. Sem
// isto a leitura so saia depois de o chunk do jogo baixar e montar.
//
// Vale uma vez, por pouco tempo e so pra conta que pediu: quem consome depois de
// trocar de conta, ou tarde demais, le de novo.
import { supabase } from '@/lib/supabase'
import { BASE_DO_SERVIDOR, ROTA_DO_ESTADO, urlDoServidor } from './urlDoServidor'

type Resposta = { estado: unknown; estadoParcial?: boolean }

const VALIDADE_MS = 15000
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
    resposta: fetch(urlDoServidor(ROTA_DO_ESTADO), {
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
  if (!pedido || Date.now() - pedido.em > VALIDADE_MS) return null
  const { data } = await supabase.auth.getSession()
  if (data.session?.user.id !== pedido.userId) return null
  const resposta = await pedido.resposta
  return resposta?.estado ? resposta : null
}
