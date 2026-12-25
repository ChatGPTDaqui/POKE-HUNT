// Substitui `servidor.acao(...)` (HTTP pro server Node/Edge) por chamadas RPC
// diretas no Postgres (`supabase.rpc(...)`), migracao RPC-everything.
//
// Diferenca de contrato com o server antigo: uma RPC devolve so `{ok, mensagem}`,
// nunca o estado inteiro do jogador. Por isso cada `tipo` de acao carrega o seu
// proprio refetch CIRURGICO (so as tabelas/colunas que aquela acao pode ter
// mudado) em vez de um `aplicarEstadoDoServidor` generico — decisao tomada com
// o usuario pra nao pagar o preco de reconsultar equipe+mochila+pokedex
// inteiros numa acao tao pequena quanto travar um item.
import { supabase } from '@/lib/supabase'
import { seSessaoAnteriorAoReset } from '@/lib/resetGlobal'
import { chaveDaMissao } from '@/data/missoes'
import { stoneItemId } from '@/data/stones'
import { ESTRELA_DE_NATAL } from '@/data/eventoDeNatal'
import { MENTA_DA_NATUREZA } from '@/data/mentaDaNatureza'
import type { ElementType } from '@/data/generated/types'
import { mochilaCarregada, useMochilaStore } from '@/stores/mochilaStore'
import { COLUNAS_DE_POKE, rowToPoke } from './playerMapper'
import { useGameStateStore, type GameStateData } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import type { PokeInstance } from '@/data/pokes'
import { ErroServidor } from './servidor'
// Estatico de proposito (PH-49): `gameStatePersistence.ts` ja importa
// `loadPlayerState`/`savePlayerState` estatico pra montar o `postgresStorage`
// do zustand na inicializacao do store — `playerRepository` cai no chunk
// principal de qualquer jeito. O `await import()` que existia aqui era
// INEFFECTIVE_DYNAMIC_IMPORT (aviso do build): nao criava split nenhum, so
// sugeria no codigo-fonte um limite de carregamento que nao existe de verdade.
import { loadPlayerState, descartarIdsConhecidos } from './playerRepository'

type Acao = { tipo: string } & Record<string, unknown>
type RespostaRpc = { data: unknown; error: { message: string; code?: string } | null }

function statusPorErrcode(code: string | undefined): number {
  // '28000' = nao autenticado, '42501' = sem permissao (checagem de dono
  // falhou). O resto cai em 409 — mesma semantica generica de "acao recusada"
  // que o server antigo usava pras mensagens de negocio (ouro insuficiente,
  // POKE travado, etc), que hoje vem prontas em portugues no `message` da RPC.
  if (code === '28000') return 401
  if (code === '42501') return 403
  return 409
}

async function userIdAtual(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const id = data.session?.user.id
  if (!id) throw new ErroServidor(401, 'sem sessão — faca login de novo')
  return id
}

function upsertPorUid<T extends { uid: string }>(lista: T[], item: T): T[] {
  const idx = lista.findIndex((p) => p.uid === item.uid)
  if (idx === -1) return [...lista, item]
  const copia = [...lista]
  copia[idx] = item
  return copia
}


/**
 * Leva para o POKE EM CAMPO o que uma acao de menu acabou de gravar nele.
 *
 * Sem isto, ensinar TM (ou qualquer acao que mude o POKE ativo durante a hunt)
 * so aparecia depois do F5: `syncActivePokeToGameState` (GameCanvas, 5 s)
 * copia o POKE do `worldStore` POR CIMA do `gameStateStore`, e a copia do
 * mundo nao sabia da mudanca — o refetch era desfeito em segundos.
 *
 * O servidor e a verdade da acao; do mundo fica so o que e AO VIVO: HP
 * (reclampado ao novo teto), status de combate, e nivel/EXP/atributos quando a
 * hunt ja esta a frente do que foi gravado (EXP ainda nao enviada no flush).
 */
export function refletirPokeNoMundo(poke: PokeInstance): void {
  if (useWorldStore.getState().arena) return // no duelo luta a copia do time
  const noMundo = useWorldStore.getState().player?.poke
  if (!noMundo || noMundo.uid !== poke.uid) return
  useWorldStore.getState().update((draft) => {
    if (!draft.player || draft.player.poke.uid !== poke.uid) return
    const atual = draft.player.poke
    const mundoAFrente = atual.speciesId === poke.speciesId && atual.level > poke.level
    const base = mundoAFrente ? { ...poke, level: atual.level, exp: atual.exp, stats: atual.stats } : poke
    draft.player.poke = {
      ...base,
      hp: Math.min(atual.hp, base.stats.hp),
      status: atual.status,
    }
  })
}

// --- refetches cirurgicos, um por "fatia" de dado afetada -------------------

async function refetchGold(): Promise<void> {
  const uid = await userIdAtual()
  const { data } = await supabase.from('players').select('gold, diamonds').eq('user_id', uid).maybeSingle()
  if (!data) return
  useGameStateStore.setState((s) => ({ wallet: { ...s.wallet, gold: data.gold, diamonds: data.diamonds } }))
}

async function refetchJogador(): Promise<void> {
  const uid = await userIdAtual()
  const { data } = await supabase
    .from('players')
    .select('gold, diamonds, unlocked_maps, auto_toggles, auto_pot_rules, auto_catch_config')
    .eq('user_id', uid)
    .maybeSingle()
  if (!data) return
  useGameStateStore.setState((s) => ({
    wallet: { ...s.wallet, gold: data.gold, diamonds: data.diamonds },
    unlockedMaps: data.unlocked_maps ?? s.unlockedMaps,
    autoToggles: (data.auto_toggles as GameStateData['autoToggles'] | null) ?? s.autoToggles,
    autoPotRules: (data.auto_pot_rules as unknown as GameStateData['autoPotRules'] | null) ?? s.autoPotRules,
    autoCatchConfig: (data.auto_catch_config as unknown as GameStateData['autoCatchConfig'] | null) ?? s.autoCatchConfig,
  }))
}

async function refetchItem(itemId: string): Promise<void> {
  const uid = await userIdAtual()
  const { data, error } = await supabase
    .from('player_items')
    .select('quantity, locked')
    .eq('user_id', uid)
    .eq('item_id', itemId)
    .maybeSingle()
  // `data == null` sem `error` e "o jogador nunca teve esse item" — zerar e
  // certo. `error` e falha de rede/query — zerar aqui apagaria um item real
  // da tela por causa de um problema transitorio, entao so loga e mantem.
  if (error) {
    console.error(`refetchItem(${itemId}) falhou, mantendo estado local`, error)
    return
  }
  useGameStateStore.setState((s) => {
    const lockedItems = { ...s.lockedItems }
    if (data?.locked) lockedItems[itemId] = true
    else delete lockedItems[itemId]
    return { items: { ...s.items, [itemId]: data?.quantity ?? 0 }, lockedItems }
  })
}

// Sem refetch de proposito: sucesso da RPC ja diz "reivindicada", sem
// ambiguidade nenhuma pra resolver com uma leitura a mais — mesmo raciocinio
// de `removerPokes` (mutacao local direta) pra `venderPokes`.
function marcarMissaoReivindicada(tipo: ElementType, speciesId: string): void {
  useGameStateStore.setState((s) => ({
    missoesReivindicadas: { ...s.missoesReivindicadas, [chaveDaMissao(tipo, speciesId)]: true },
  }))
}

async function refetchEspecialidade(tipo: string): Promise<void> {
  const uid = await userIdAtual()
  const { data, error } = await supabase
    .from('player_especialidades')
    .select('dano_nivel, defesa_nivel')
    .eq('user_id', uid)
    .eq('tipo', tipo)
    .maybeSingle()
  if (error) {
    console.error(`refetchEspecialidade(${tipo}) falhou, mantendo estado local`, error)
    return
  }
  useGameStateStore.setState((s) => ({
    especialidades: {
      ...s.especialidades,
      [tipo]: { dano: data?.dano_nivel ?? 0, defesa: data?.defesa_nivel ?? 0 },
    },
  }))
}

async function refetchTodosItens(): Promise<void> {
  const uid = await userIdAtual()
  const { data, error } = await supabase.from('player_items').select('item_id, quantity').eq('user_id', uid)
  if (error) {
    console.error('refetchTodosItens falhou, mantendo estado local', error)
    return
  }
  const items: Record<string, number> = {}
  for (const row of data ?? []) items[row.item_id] = row.quantity
  useGameStateStore.setState({ items })
}

async function refetchPoke(pokeId: string): Promise<void> {
  const { data, error } = await supabase.from('pokemon_instances').select(COLUNAS_DE_POKE).eq('id', pokeId).maybeSingle()
  if (error) {
    console.error(`refetchPoke(${pokeId}) falhou, mantendo estado local`, error)
    return
  }
  useGameStateStore.setState((s) => {
    if (!data) {
      // Vendido/removido: some das duas listas, seja onde estivesse.
      return { team: s.team.filter((p) => p.uid !== pokeId), bagPokes: s.bagPokes.filter((p) => p.uid !== pokeId) }
    }
    const poke = rowToPoke(data)
    refletirPokeNoMundo(poke)
    if (data.location === 'team') {
      return { team: upsertPorUid(s.team, poke), bagPokes: s.bagPokes.filter((p) => p.uid !== pokeId) }
    }
    // O POKE foi pra mochila. Sem a mochila carregada nao ha lista pra
    // atualizar — inserir nela faria a tela da Mochila mostrar UM POKE numa
    // conta de milhares. O `carregar()` do `mochilaStore` traz a verdade quando
    // a tela abrir.
    if (!mochilaCarregada()) return { team: s.team.filter((p) => p.uid !== pokeId) }
    return { bagPokes: upsertPorUid(s.bagPokes, poke), team: s.team.filter((p) => p.uid !== pokeId) }
  })
}

/**
 * Exportada desde a PH-164: coletar um anexo de POKE (`socialRealtime.ts`) cria
 * o POKE no SERVIDOR, e o cliente precisa do mesmo refetch que as acoes de
 * equipe ja usam. Reescrever a leitura la duplicaria a regra do
 * `order('team_slot')` abaixo, e uma copia que se desatualize poe o POKE errado
 * no campo.
 */
export async function refetchEquipeInteira(): Promise<void> {
  const uid = await userIdAtual()
  // `order('team_slot')` e obrigatorio: `definirAtivo` reordena os slots pra
  // trazer o POKE escolhido pro topo (slot 0), e o resto do app assume
  // `team[0]` = ativo (ver controller.ts#setActiveTeamIndex). Sem o order, o
  // Postgres devolve em ordem arbitraria e o campo so mostrava o POKE certo
  // depois de um F5 (que recarrega ordenado por outro caminho).
  const { data, error } = await supabase
    .from('pokemon_instances')
    .select(COLUNAS_DE_POKE)
    .eq('user_id', uid)
    .eq('location', 'team')
    .order('team_slot', { ascending: true })
  if (error) {
    console.error('refetchEquipeInteira falhou, mantendo estado local', error)
    return
  }
  const team = (data ?? []).map(rowToPoke)
  team.forEach(refletirPokeNoMundo)
  useGameStateStore.setState({ team })
}

function removerPokes(pokeIds: string[]): void {
  const idsFora = new Set(pokeIds)
  useGameStateStore.setState((s) => ({
    team: s.team.filter((p) => !idsFora.has(p.uid)),
    bagPokes: s.bagPokes.filter((p) => !idsFora.has(p.uid)),
  }))
  // Quem apagou as linhas foi a RPC, no servidor. Sem avisar o repositorio, o
  // diff de exclusao do proximo save leria estes ids como "sumiram do estado" e
  // mandaria um DELETE inutil — e uma venda em lote acima de
  // TETO_DE_REMOCAO_POR_SAVE abortaria a escrita inteira (PH-182).
  descartarIdsConhecidos(pokeIds)
}

/** So pra escolherStarter/reiniciarJogo: os 2 casos em que TUDO muda de fato. */
async function refetchTudo(): Promise<void> {
  const uid = await userIdAtual()
  const resultado = await loadPlayerState(uid, useGameStateStore.getState() as GameStateData)
  if (resultado) useGameStateStore.setState(resultado.data)
  // `loadPlayerState` le SO a equipe desde a PH-182, entao ele nao traz mochila
  // nenhuma — `bagPokes` sai daqui vazio por construcao. Invalidar e o que
  // marca esse vazio como "nao lido" em vez de "nao tem", e o que forca a
  // leitura paginada de verdade na proxima abertura da tela. Nos dois casos que
  // usam isto — inicial e reset — a mochila esta vazia de fato, mas o desenho
  // nao pode depender disso.
  useMochilaStore.getState().invalidar()
}

// --- despacho por tipo de acao -----------------------------------------------

interface Despacho {
  chamar: (acao: Acao) => Promise<RespostaRpc>
  aoSucesso: (acao: Acao) => Promise<void>
}

// `database.types.ts` so conhece as funcoes do schema `public` (geradas antes
// desta migracao). As RPCs novas vivem em `dev` (temporario — promover pra
// `public` e decisao separada, ver _Architecture.md) e o gerador nao sabe
// delas ainda. Cast local em vez de regenerar o arquivo inteiro no meio da
// migracao — regenerar de novo na promocao seria retrabalho duplicado.
type RpcDinamica = (nome: string, params: Record<string, unknown>) => Promise<RespostaRpc>
const rpcDinamica = supabase.rpc.bind(supabase) as unknown as RpcDinamica

function rpc(nome: string, params: (acao: Acao) => Record<string, unknown>): Despacho['chamar'] {
  return (acao) => rpcDinamica(nome, params(acao))
}

const DESPACHO: Record<string, Despacho> = {
  ensinarTm: {
    chamar: rpc('ensinar_tm', a => ({ p_item_id: a.itemId, p_poke_id: a.pokeUid })),
    aoSucesso: async a => { await Promise.all([refetchItem(a.itemId as string), refetchPoke(a.pokeUid as string)]) },
  },
  // `itemId` null = so tirar. `itemAnterior` e so pro refetch do que voltou.
  segurarItem: {
    chamar: rpc('segurar_item', a => ({ p_poke_id: a.pokeUid, p_item_id: a.itemId ?? null })),
    aoSucesso: async a => {
      const ids = [a.itemId, a.itemAnterior].filter((i): i is string => typeof i === 'string')
      await Promise.all([...ids.map(refetchItem), refetchPoke(a.pokeUid as string)])
    },
  },
  // Evento de Natal. O sorteio fica gravado no servidor; quem le e mostra e
  // features/bag/SorteioDeIvs.
  sortearIvs: {
    chamar: rpc('sortear_ivs', a => ({ p_poke_id: a.pokeUid })),
    aoSucesso: async () => { await refetchItem(ESTRELA_DE_NATAL) },
  },
  resolverIvs: {
    chamar: rpc('resolver_ivs', a => ({ p_poke_id: a.pokeUid, p_aceitar: a.aceitar })),
    aoSucesso: async a => { if (a.aceitar) await refetchPoke(a.pokeUid as string) },
  },
  // Herbalista do Hospital (features/herbalista).
  trocarNatureza: {
    chamar: rpc('trocar_natureza', a => ({ p_poke_id: a.pokeUid, p_natureza: a.natureza ?? null, p_custo: a.custo })),
    aoSucesso: async a => { await Promise.all([refetchPoke(a.pokeUid as string), refetchItem(MENTA_DA_NATUREZA), refetchGold()]) },
  },
  comprarItem: {
    chamar: rpc('comprar_item', (a) => ({ p_item_id: a.itemId, p_qtd: a.qtd })),
    aoSucesso: async (a) => { await Promise.all([refetchGold(), refetchItem(a.itemId as string)]) },
  },
  venderItem: {
    chamar: rpc('vender_item', (a) => ({ p_item_id: a.itemId, p_qtd: a.qtd })),
    aoSucesso: async (a) => { await Promise.all([refetchGold(), refetchItem(a.itemId as string)]) },
  },
  subirNivelEspecialidade: {
    // `especialidadeTipo`, e nao `tipo`: `acao.tipo` JA e o discriminador do
    // despacho ('subirNivelEspecialidade') — usar o mesmo nome pro tipo
    // elemental sobrescreveria o dispatch key silenciosamente.
    chamar: rpc('subir_nivel_especialidade', (a) => ({ p_tipo: a.especialidadeTipo, p_trilha: a.trilha })),
    aoSucesso: async (a) => {
      const especialidadeTipo = a.especialidadeTipo as ElementType
      await Promise.all([
        refetchGold(),
        refetchItem(stoneItemId(especialidadeTipo)),
        refetchEspecialidade(especialidadeTipo),
      ])
    },
  },
  venderTodosItens: {
    chamar: rpc('vender_todos_itens', () => ({})),
    aoSucesso: async () => { await Promise.all([refetchGold(), refetchTodosItens()]) },
  },
  reivindicarMissao: {
    // `missaoTipo`, e nao `tipo`: `acao.tipo` JA e o discriminador do despacho
    // ('reivindicarMissao') — mesmo cuidado de `subirNivelEspecialidade`.
    chamar: rpc('reivindicar_missao', (a) => ({ p_tipo: a.missaoTipo, p_species_id: a.speciesId })),
    aoSucesso: async (a) => {
      marcarMissaoReivindicada(a.missaoTipo as ElementType, a.speciesId as string)
      await refetchGold()
    },
  },
  coletarDiario: {
    chamar: rpc('coletar_diario', (a) => ({ p_item: a.item })),
    aoSucesso: async () => { await Promise.all([refetchGold(), refetchTodosItens()]) },
  },
  reivindicarNiveisDeTreinador: {
    chamar: rpc('reivindicar_niveis_de_treinador', () => ({})),
    aoSucesso: async () => { await Promise.all([refetchGold(), refetchTodosItens()]) },
  },
  coletarPremioDeProgresso: {
    chamar: rpc('coletar_premio_de_progresso', (a) => ({ p_chave: a.chave, p_escolha: a.escolha })),
    aoSucesso: async () => { await Promise.all([refetchTodosItens(), import('./muralRpc').then((m) => m.refetchOvos())]) },
  },
  reivindicarPasso: {
    chamar: rpc('reivindicar_objetivo', (a) => ({ p_objetivo: a.passoId })),
    aoSucesso: async () => { await Promise.all([refetchGold(), refetchTodosItens()]) },
  },
  usarItem: {
    chamar: rpc('usar_item', (a) => ({ p_item_id: a.itemId })),
    aoSucesso: async (a) => { await Promise.all([refetchItem(a.itemId as string), refetchEquipeInteira()]) },
  },
  venderPokes: {
    chamar: rpc('vender_pokes', (a) => ({ p_poke_ids: a.pokeUids })),
    aoSucesso: async (a) => {
      const ids = a.pokeUids as string[]
      removerPokes(ids)
      await refetchGold()
    },
  },
  curarEquipe: {
    chamar: rpc('curar_equipe', () => ({})),
    aoSucesso: async () => { await Promise.all([refetchGold(), refetchEquipeInteira()]) },
  },
  evoluirPoke: {
    // PH-139: `p_alvo` diz QUAL destino, quando a especie tem mais de um. A
    // RPC valida contra a lista da especie — mandar a escolha do cliente sem
    // lista branca no servidor deixaria evoluir Tyrogue em Mewtwo.
    chamar: rpc('evoluir_poke', (a) => ({ p_poke_id: a.pokeUid, p_alvo: a.alvo ?? null })),
    aoSucesso: async (a) => { await Promise.all([refetchPoke(a.pokeUid as string), refetchTodosItens()]) },
  },
  definirAtivo: {
    // O caller manda `indice` (posicao na equipe local, ver controller.ts
    // moveTeamIndexToFront) — a RPC espera `poke_id` (mesmo padrao de
    // ownership-por-id de todas as outras). Resolve aqui em vez de mudar a
    // RPC ja testada: le a equipe local, pega o uid na posicao pedida.
    chamar: (a) => {
      const indice = Number(a.indice)
      const poke = useGameStateStore.getState().team[indice]
      if (!poke) return Promise.resolve({ data: null, error: { message: 'indice fora da equipe' } })
      return rpcDinamica('definir_ativo', { p_poke_id: poke.uid })
    },
    aoSucesso: async () => { await refetchEquipeInteira() },
  },
  reordenarEquipe: {
    // Manda a ordem COMPLETA, nao o par (de, para): a RPC valida que a lista
    // cobre a equipe inteira sem repetir, e o resultado nao depende de quantas
    // vezes a chamada rode. Um par obrigaria os dois lados a deduzir o resto da
    // fila a partir de estados que podem ja ter divergido.
    chamar: rpc('reordenar_equipe', (a) => ({ p_ordem: a.ordem })),
    aoSucesso: async () => { await refetchEquipeInteira() },
  },
  tirarDaEquipe: {
    chamar: rpc('tirar_da_equipe', (a) => ({ p_poke_id: a.pokeUid })),
    aoSucesso: async (a) => { await refetchPoke(a.pokeUid as string) },
  },
  porNaEquipe: {
    chamar: rpc('por_na_equipe', (a) => ({ p_poke_id: a.pokeUid })),
    aoSucesso: async (a) => { await refetchPoke(a.pokeUid as string) },
  },
  alternarTravaPoke: {
    chamar: rpc('alternar_trava_poke', (a) => ({ p_poke_id: a.pokeUid })),
    aoSucesso: async (a) => { await refetchPoke(a.pokeUid as string) },
  },
  alternarTravaItem: {
    chamar: rpc('alternar_trava_item', (a) => ({ p_item_id: a.itemId })),
    aoSucesso: async (a) => { await refetchItem(a.itemId as string) },
  },
  alternarHabilidade: {
    chamar: rpc('alternar_habilidade', (a) => ({ p_poke_id: a.pokeUid, p_ability_id: a.abilityId })),
    aoSucesso: async (a) => { await refetchPoke(a.pokeUid as string) },
  },
  definirGolpesAtivos: {
    chamar: rpc('definir_golpes_ativos', (a) => ({ p_poke_id: a.pokeUid, p_ability_ids: a.abilityIds })),
    aoSucesso: async (a) => { await refetchPoke(a.pokeUid as string) },
  },
  desbloquearHunt: {
    chamar: rpc('desbloquear_hunt', (a) => ({ p_map_id: a.mapId })),
    aoSucesso: async () => { await refetchJogador() },
  },
  definirNomeDoTreinador: {
    chamar: rpc('definir_nome_do_treinador', (a) => ({ p_nome: a.nome })),
    aoSucesso: async () => { await refetchJogador() },
  },
  configurarAuto: {
    // Sem refetch de proposito: `configurar_auto` e passthrough puro (o SQL so
    // grava o patch que o client ja mandou, nada computado do lado do
    // servidor). Um `refetchJogador()` aqui reescreve autoToggles/
    // autoPotRules/autoCatchConfig com objetos NOVOS (mesmo valor, referencia
    // diferente) — o `useEffect` do AutoPanel que observa essas referencias
    // dispara nesse refetch, manda o patch de novo, refetch de novo: loop
    // infinito de configurar_auto sem teto (achado ao vivo em producao,
    // 2026-08-13, centenas de chamadas em segundos).
    chamar: rpc('configurar_auto', (a) => ({ p_patch: a.patch })),
    aoSucesso: async () => {},
  },
  escolherStarter: {
    chamar: rpc('escolher_starter', (a) => ({ p_species_id: a.speciesId })),
    aoSucesso: async () => { await refetchTudo() },
  },
  reiniciarJogo: {
    chamar: rpc('reiniciar_jogo', () => ({})),
    aoSucesso: async () => { await refetchTudo() },
  },
}

/** Substitui `servidor.acao(acao)`. Chama a RPC certa, sincroniza so o que mudou. */
export async function executarAcaoRpc(acao: Acao): Promise<{ mensagem?: string }> {
  const despacho = DESPACHO[acao.tipo]
  if (!despacho) throw new ErroServidor(400, `ação desconhecida: ${acao.tipo}`)
  const { data, error } = await despacho.chamar(acao)
  if (error) {
    seSessaoAnteriorAoReset(error.message)
    throw new ErroServidor(statusPorErrcode(error.code), error.message)
  }
  await despacho.aoSucesso(acao)
  const resultado = data as { mensagem?: string } | null
  return { mensagem: resultado?.mensagem ?? undefined }
}
