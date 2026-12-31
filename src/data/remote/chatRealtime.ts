// Chat Mundo sob RPC-everything: leitura+escrita RLS-direta (insert simples,
// sem invariante alem do dono da linha e do check de tamanho ja no banco) +
// Supabase Realtime no lugar do polling de 6s — mensagem de outro jogador
// chega via websocket, nao por reconsulta periodica.
import { supabase } from '@/lib/supabase'
import { ErroServidor } from './servidor'
import { assinarTopico, topico } from './aoVivo'
import { useAnuncioShinyStore } from '@/stores/anuncioShinyStore'
import type { AnexoChat, MensagemChat } from './servidor'
import type { CanalDoChat } from '@/data/chat'

const LIMITE_HISTORICO = 50
const LIMITE_DO_COMERCIO = 100

/**
 * O Chat Mundo so mostra as ultimas 3 horas. Uma conversa parada ha dias no
 * topo fazia o jogo parecer vazio; sem mensagem recente, o chat fica limpo.
 * E corte de EXIBICAO: as linhas continuam no banco.
 */
export const VIDA_DA_MENSAGEM_MS = 3 * 60 * 60 * 1000

export function mensagemAindaVisivel(criadaEm: string, agora = Date.now()): boolean {
  const t = Date.parse(criadaEm)
  return Number.isFinite(t) && agora - t < VIDA_DA_MENSAGEM_MS
}

/** O Comércio não expira: o anúncio fica até sair pelos mais novos. */
export async function lerChat(): Promise<{ mensagens: MensagemChat[] }> {
  const tabela = () => (supabase as unknown as { from: (t: string) => any }).from('chat_messages').select('*')
  const [mundo, comercio] = await Promise.all([
    tabela().eq('canal', 'mundo').gte('created_at', new Date(Date.now() - VIDA_DA_MENSAGEM_MS).toISOString())
      .order('created_at', { ascending: false }).limit(LIMITE_HISTORICO),
    tabela().eq('canal', 'comercio').order('created_at', { ascending: false }).limit(LIMITE_DO_COMERCIO),
  ])
  const erro = mundo.error ?? comercio.error
  if (erro) throw new ErroServidor(409, erro.message)
  const linhas = [...(mundo.data ?? []), ...(comercio.data ?? [])] as MensagemChat[]
  return { mensagens: linhas.sort((a, b) => a.created_at.localeCompare(b.created_at)) }
}

export async function enviarChat(body: string, anexos: AnexoChat[], canal: CanalDoChat = 'mundo'): Promise<void> {
  const { data: sessao } = await supabase.auth.getSession()
  const userId = sessao.session?.user.id
  if (!userId) throw new ErroServidor(401, 'sem sessão — faca login de novo')
  const { data: jogador } = await supabase.from('players').select('trainer_name').eq('user_id', userId).maybeSingle()
  const { error } = await supabase.from('chat_messages').insert({
    user_id: userId, trainer_name: jogador?.trainer_name ?? 'Treinador', body, anexos, canal,
  } as never)
  if (error) throw new ErroServidor(409, error.message)
}

/**
 * Assina o INSERT ao vivo. Devolve a funcao de cancelar a assinatura.
 *
 * Broadcast privado no topico do chat (ver data/remote/aoVivo.ts): o trigger
 * `avisar_chat_ao_vivo` manda a linha inteira, entao nao ha refetch.
 */
export function assinarChatAoVivo(aoChegar: (mensagem: MensagemChat) => void): () => void {
  return assinarTopico(topico('chat'), ({ evento, payload }) => {
    if (evento === 'INSERT') aoChegar(payload as unknown as MensagemChat)
    // Captura shiny de qualquer jogador (trigger `anunciar_shiny_ao_vivo`).
    if (evento === 'shiny' && payload && typeof payload.species_id === 'string') {
      useAnuncioShinyStore.getState().anunciar(String(payload.trainer_name ?? ''), payload.species_id)
    }
  })
}
