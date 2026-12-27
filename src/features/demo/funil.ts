// Onde os visitantes param na demo. Sem isto o funil comecava na conta criada e
// quem desistia antes era invisivel (a perda que motivou a demo).
//
// Anonimo de verdade: vai so o NOME do passo (na chegada e na conta criada, tambem
// a origem e o tipo de aparelho), sem id, e o banco guarda um contador por dia. Cada passo conta uma vez por
// navegador.
import { supabase } from '@/lib/supabase'
import type { IdDoPasso } from './roteiro'
import { lerAcesso } from '@/features/metricas/origem'

export type MarcoDaDemo = IdDoPasso | 'abriu' | 'visual' | 'inicial' | 'conta-criada'

const CHAVE = 'poke-demo:funil'

export function marcarPasso(marco: MarcoDaDemo): void {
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
