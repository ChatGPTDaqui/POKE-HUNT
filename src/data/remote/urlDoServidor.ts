// Separado de servidor.ts pra a entrada da pagina (estadoAdiantado.ts) usar sem
// carregar os tipos e dependencias do jogo.
/** Vazia = sem servidor de autoridade (jogo local). */
export const BASE_DO_SERVIDOR = (import.meta.env.VITE_SERVIDOR_URL || '').replace(/\/$/, '')

// A Edge Function roda na regiao MAIS PERTO DO JOGADOR (sa-east-1 pra quem joga
// do Brasil), mas o banco fica em us-east-1. Cada ida da funcao ao PostgREST
// atravessava o continente: ~160-250 ms no gateway contra ~25 ms dentro do
// banco, e o flush faz ~13 idas em serie — 3 s de mediana medidos em producao em
// 12/10/2026. Fixar a funcao na regiao do banco troca essas 13 travessias por
// uma so, a do jogador ate a funcao.
//
// Query string (`forceFunctionRegion`) e nao o header `x-region`: header novo
// exigiria liberar no CORS da funcao (origens.ts) antes de o cliente mandar, e um
// cliente publicado antes da funcao quebraria todo request no preflight.
//
// So pra funcao hospedada no Supabase: o servidor local de desenvolvimento
// (localhost:8787) nao conhece o parametro.
const REGIAO_DO_BANCO = import.meta.env.VITE_SERVIDOR_REGIAO || 'us-east-1'

/** URL completa de uma rota do servico, ja fixada na regiao do banco. */
export function urlDoServidor(caminho: string, base = BASE_DO_SERVIDOR, regiao = REGIAO_DO_BANCO): string {
  const url = `${base}${caminho}`
  if (!regiao || !/\.supabase\.co\//.test(url)) return url
  return `${url}${url.includes('?') ? '&' : '?'}forceFunctionRegion=${encodeURIComponent(regiao)}`
}

export const ROTA_DO_ESTADO = '/estado?parcial=1'
/** O estado mais o flush da sessao que ficou aberta, num pedido so (estadoAdiantado.ts). */
export const ROTA_DA_ENTRADA = `${ROTA_DO_ESTADO}&continuar=1`
