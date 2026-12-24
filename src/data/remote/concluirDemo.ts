// O que o visitante leva da demo pra conta (24/12/2026).
//
// A demo roda inteira no navegador, entao nada daqui e prova de nada: a RPC
// `concluir_demo` refaz os tetos e sorteia IV e natureza por conta propria. Os
// tetos se repetem DESTE lado por outro motivo — a tela de cadastro promete o
// que esta no payload, e prometer mais do que o servidor grava seria mentira.
// concluirDemo.test.ts compara os dois.
//
// O pendente fica no localStorage entre o fim da demo e a primeira hidratacao da
// conta (o cadastro recarrega a pagina). A chave fica FORA de `novo-poke-idle:`,
// que `lib/resetGlobal.ts` apaga num navegador que nunca viu o reset — ou seja,
// justamente o do visitante.
import { supabase } from '@/lib/supabase'
import { opcoesDeEvolucao, pokeExpForLevel, totalExpForLevel, SPECIES, type PokeInstance } from '@/data/pokes'
import { getEncounter } from '@/data/enemies'
import { STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { getMap } from '@/data/maps'
import { FORMATO_DE_AVATAR } from '@/data/avatares'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'
import type { PokedexKillCount, TrainerInfo } from '@/stores/gameStateDefaults'

export interface PayloadDaDemo {
  versao: 1
  inicial: string
  nivel: number
  exp: number
  capturas: string[]
  abates: Record<string, number>
  treinador: { nivel: number; exp: number }
  avatar: string | null
  skin: string | null
}

/** Os tetos da RPC. Mudou aqui, muda na migration (o teste reprova se nao). */
export const TETOS_DA_DEMO = {
  nivelMinimo: 5,
  nivelMaximo: 10,
  nivelDoTreinador: 10,
  capturas: 5,
  abatesPorEspecie: 20,
  abates: 60,
} as const

export const INICIAIS_DA_DEMO: readonly string[] = ['charmander', 'squirtle', 'bulbasaur']

/** As especies que a demo mostra: o elenco da primeira cacada. */
export function elencoDaDemo(): string[] {
  const pool = getMap(STARTER_HUNT_ID)?.enemyPool ?? []
  return [...new Set(pool.map((id) => getEncounter(id)?.speciesId).filter((id): id is string => !!id))]
}

function prender(valor: number, min: number, max: number): number {
  const n = Number.isFinite(valor) ? Math.floor(valor) : min
  return Math.min(Math.max(n, min), max)
}

/** EXP cumulativa dentro do nivel: nem abaixo da base, nem ja no proximo. */
function prenderExp(exp: number, nivel: number, curva: (nivel: number) => number): number {
  return prender(exp, curva(nivel), curva(nivel + 1) - 1)
}

/** `alvo` e a especie `base` ou alguma evolucao dela? */
function ehDaLinha(base: string, alvo: string): boolean {
  if (base === alvo) return true
  const especie = SPECIES[base]
  return !!especie && opcoesDeEvolucao(especie).some(({ to }) => ehDaLinha(to, alvo))
}

export function montarPayloadDaDemo(e: {
  team: PokeInstance[]
  bagPokes: PokeInstance[]
  pokedexKills: Record<string, PokedexKillCount>
  trainer: TrainerInfo
  avatar: string | null
  skin: string | null
  inicial: string
}): PayloadDaDemo {
  const T = TETOS_DA_DEMO
  const todos = [...e.team, ...e.bagPokes]
  const elenco = elencoDaDemo()

  const parceiro = todos.filter((p) => ehDaLinha(e.inicial, p.speciesId)).sort((a, b) => b.exp - a.exp)[0]
  const nivel = prender(parceiro?.level ?? T.nivelMinimo, T.nivelMinimo, T.nivelMaximo)

  // Caterpie, Weedle e Wurmple evoluem no Lv 7: quem evoluiu volta pra forma que
  // foi capturada, porque o servidor so conhece o elenco da rota.
  const capturas = [...new Set(
    todos.map((p) => elenco.find((id) => ehDaLinha(id, p.speciesId))).filter((id): id is string => !!id),
  )].slice(0, T.capturas)

  const abates: Record<string, number> = {}
  let restam: number = T.abates
  for (const id of elenco) {
    const feitos = (e.pokedexKills[id]?.normal ?? 0) + (e.pokedexKills[id]?.shiny ?? 0)
    const qtd = prender(feitos, 0, Math.min(T.abatesPorEspecie, restam))
    if (qtd > 0) abates[id] = qtd
    restam -= qtd
  }

  const nivelDoTreinador = prender(e.trainer.level, 1, T.nivelDoTreinador)
  return {
    versao: 1,
    inicial: e.inicial,
    nivel,
    exp: prenderExp(parceiro?.exp ?? 0, nivel, (n) => pokeExpForLevel(n, 'MEDIUM_SLOW')),
    capturas,
    abates,
    treinador: {
      nivel: nivelDoTreinador,
      exp: prenderExp(e.trainer.exp, nivelDoTreinador, (n) => totalExpForLevel(n, 'MEDIUM_SLOW')),
    },
    avatar: e.avatar && FORMATO_DE_AVATAR.test(e.avatar) ? e.avatar : null,
    skin: SKINS_DO_TREINADOR.some((s) => s.id === e.skin && s.desbloqueio.t === 'gratis') ? e.skin : null,
  }
}

// ---------------------------------------------------------------------------
// O pendente
// ---------------------------------------------------------------------------
const CHAVE = 'poke-demo:pendente'
/** O payload nao tem dono: num navegador compartilhado, a proxima conta nova o herdaria. */
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000

export function guardarDemo(p: PayloadDaDemo): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ em: Date.now(), payload: p }))
  } catch {
    // Storage bloqueado: a conta nasce sem o progresso e cai na escolha do inicial.
  }
}

export function esquecerDemo(): void {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    // Sem storage nao ha o que esquecer.
  }
}

function pareceUmPayload(p: unknown): p is PayloadDaDemo {
  if (!p || typeof p !== 'object') return false
  const d = p as Partial<PayloadDaDemo>
  return d.versao === 1 && typeof d.inicial === 'string' && INICIAIS_DA_DEMO.includes(d.inicial)
    && typeof d.nivel === 'number' && typeof d.exp === 'number'
    && Array.isArray(d.capturas) && !!d.abates && typeof d.abates === 'object'
    && !!d.treinador && typeof d.treinador === 'object'
}

export function lerDemoPendente(): PayloadDaDemo | null {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return null
    const { em, payload } = JSON.parse(bruto) as { em?: unknown; payload?: unknown }
    if (typeof em === 'number' && Date.now() - em < VALIDADE_MS && pareceUmPayload(payload)) return payload
  } catch {
    // Storage indisponivel ou JSON quebrado: vale o mesmo que nao ter nada.
  }
  esquecerDemo()
  return null
}

// ---------------------------------------------------------------------------
// A entrega
// ---------------------------------------------------------------------------
type RespostaDaRpc = { data: unknown; error: { message: string; code?: string } | null; status?: number }
const db = supabase as unknown as {
  rpc: (nome: string, params: Record<string, unknown>) => { abortSignal: (s: AbortSignal) => PromiseLike<RespostaDaRpc> }
}

// O jogador esta olhando a tela de carregamento: pior caso de ~20 s, e o jogo
// abre mesmo assim. Repetir e seguro porque a RPC tem marcador proprio.
const TIMEOUT_MS = 6000
const ESPERA_ENTRE_TENTATIVAS_MS = [400, 1200]
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type ResultadoDaEntrega = 'nada' | 'ok' | 'recusado' | 'falhou'

async function tentar(payload: PayloadDaDemo): Promise<'ok' | 'recusado' | 'transitoria' | 'falhou'> {
  let r: RespostaDaRpc
  try {
    r = await db.rpc('concluir_demo', { p_payload: payload }).abortSignal(AbortSignal.timeout(TIMEOUT_MS))
  } catch {
    return 'transitoria'
  }
  if (!r.error) return 'ok'
  console.warn('[demo] o servidor não aceitou o progresso da demo', r.status, r.error.code, r.error.message)
  // Recusa definitiva: a conta ja tem POKE, ou a RPC ainda nao existe neste
  // servidor. Tentar de novo a cada abertura so atrasaria o jogo.
  if (r.error.code === 'P0001' || r.error.code === 'PGRST202' || r.status === 404) return 'recusado'
  // O postgrest-js devolve status 0 quando nao houve resposta nenhuma.
  const status = r.status ?? 0
  return status === 0 || status === 408 || status === 425 || status === 429 || status >= 500 ? 'transitoria' : 'falhou'
}

async function entregar(payload: PayloadDaDemo): Promise<ResultadoDaEntrega> {
  for (let i = 0; i <= ESPERA_ENTRE_TENTATIVAS_MS.length; i++) {
    if (i > 0) await dormir(ESPERA_ENTRE_TENTATIVAS_MS[i - 1])
    const r = await tentar(payload)
    if (r === 'transitoria') continue
    if (r !== 'falhou') esquecerDemo()
    return r
  }
  return 'falhou'
}

let emVoo: Promise<ResultadoDaEntrega> | null = null

/** Grava na conta logada a demo que ficou pendente neste navegador. Nunca rejeita. */
export function entregarDemoPendente(): Promise<ResultadoDaEntrega> {
  // O StrictMode monta o boot duas vezes: a segunda espera a mesma entrega.
  if (emVoo) return emVoo
  const payload = lerDemoPendente()
  if (!payload) return Promise.resolve('nada')
  emVoo = entregar(payload).finally(() => { emVoo = null })
  return emVoo
}
