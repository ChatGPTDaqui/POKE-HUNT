// Onde os visitantes param na demo. Sem isto o funil comecava na conta criada e
// quem desistia antes era invisivel (a perda que motivou a demo).
//
// Trajeto por visita (02/01/2027): numero aleatorio, sem ligacao com a conta.
//
// O contador diario e anonimo de verdade: vai so o NOME do passo (na chegada e na conta criada, tambem
// a origem e o tipo de aparelho), sem id, e o banco guarda um contador por dia. Cada passo conta uma vez por
// navegador.
import { supabase } from '@/lib/supabase'
import type { IdDoPasso } from './roteiro'
import { lerAcesso } from '@/features/metricas/origem'

export type MarcoDaDemo = IdDoPasso | 'abriu' | 'visual' | 'inicial' | 'conta-criada'

const CHAVE = 'poke-demo:funil'

/** Passos que so o trajeto por visita conhece; o contador diario nao os soma. */
export type MarcoSoDoTrajeto = 'carregada' | 'cadastro-aberto' | 'cadastro-fechado' | 'cadastro-erro'

const CHAVE_DA_VISITA = 'poke-demo:visita'
const UM_DIA = 24 * 60 * 60 * 1000
let visitaSemStorage: string | null = null

/** Numero aleatorio desta visita. Vale 24 h, como o progresso da demo. */
export function idDaVisita(agora = Date.now()): string {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_DA_VISITA) ?? 'null') as { id?: string; em?: number } | null
    if (v?.id && typeof v.em === 'number' && agora - v.em < UM_DIA) return v.id
    const id = crypto.randomUUID()
    localStorage.setItem(CHAVE_DA_VISITA, JSON.stringify({ id, em: agora }))
    return id
  } catch {
    return (visitaSemStorage ??= crypto.randomUUID())
  }
}

/** Registra o passo no trajeto da visita (o banco guarda so a primeira vez). Nunca derruba a demo. */
export function marcarTrajeto(marco: MarcoDaDemo | MarcoSoDoTrajeto, cargaMs?: number): void {
  try {
    const a = lerAcesso()
    const rpc = supabase.rpc.bind(supabase) as unknown as
      (nome: string, args: object) => PromiseLike<unknown>
    void Promise.resolve(rpc('marcar_trajeto_da_demo', {
      p_visita: idDaVisita(), p_passo: marco, p_origem: a.origem, p_aparelho: a.aparelho,
      p_carga_ms: cargaMs == null ? null : Math.round(cargaMs),
    })).catch(() => {})
  } catch { /* metrica nunca atrapalha o jogo */ }
}

export function marcarPasso(marco: MarcoDaDemo): void {
  marcarTrajeto(marco)
  try {
    const feitos: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    const lista = Array.isArray(feitos) ? feitos : []
    if (lista.includes(marco)) return
    localStorage.setItem(CHAVE, JSON.stringify([...lista, marco]))
  } catch { /* sem storage: conta de novo, e so um contador */ }
  // A RPC e mais nova que os tipos gerados do banco.
  const rpc = supabase.rpc.bind(supabase) as unknown as
    (nome: string, args: object) => PromiseLike<unknown>
  void Promise.resolve(rpc('marcar_passo_da_demo', { p_passo: marco })).catch(() => {})
  if (marco !== 'abriu' && marco !== 'conta-criada') return
  const a = lerAcesso()
  void Promise.resolve(rpc('marcar_origem', { p_passo: marco, p_origem: a.origem, p_aparelho: a.aparelho, p_modo: a.modo })).catch(() => {})
}
