// Quanto cada etapa do request custou, no cabecalho `Server-Timing` da resposta.
//
// Existe porque a lentidao da entrada (flush de 0,8 a 7 s pelo MESMO caminho,
// medido em 24/12/2026) nao se explica de fora: sem a divisao por etapa, banco,
// simulacao e partida a frio sao o mesmo numero. So nome de tabela/RPC e
// milissegundos: nenhum filtro, id ou dado de jogador.
import type { Config } from './db.js'

export interface Tempo { nome: string; ms: number }

/** Anota quanto `fn` levou. Sem `cfg.tempos` (teste, script), so executa. */
export function cronometrar<T>(cfg: Config, nome: string, fn: () => T): T {
  const inicio = performance.now()
  const anotar = () => { cfg.tempos?.push({ nome, ms: performance.now() - inicio }) }
  let r: T
  try {
    r = fn()
  } catch (erro) {
    anotar()
    throw erro
  }
  if (r instanceof Promise) return r.finally(anotar) as T
  anotar()
  return r
}

/** `players?user_id=eq.…` vira `players`; `rpc/x` vira `x`. */
export function nomeDaEtapa(caminho: string): string {
  return caminho.split('?')[0].replace(/^rpc\//, '').replace(/[^\w-]/g, '_')
}

export function cabecalhoDeTempos(tempos: Tempo[]): string {
  return tempos.map((t) => `${t.nome};dur=${t.ms.toFixed(1)}`).join(', ')
}
