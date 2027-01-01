// Router MINIMO da Edge Function de sessao — extraido de app.ts na migracao
// RPC-everything (ver _Architecture.md, secao "Sessao ao vivo"). So as rotas
// que dependem de simulacao real (`stepWorld`/`aplicarFlush`), que nao roda em
// `plpgsql`. Mercado/acoes/social/ranking/reset viraram RPC (`dev.*`) e nao
// passam mais por aqui — ver as ~20 funcoes ja criadas.
import { autenticar } from './auth.js'
import { cabecalhoDeTempos, cronometrar, type Tempo } from './tempos.js'
import { ErroHttp, selecionar, inserir, atualizar, chamarRpc, type Config } from './db.js'
import { resolverPvp } from './appPvp.js'
import { resolverGinasio } from './appGinasio.js'
import { coletarBau, prepararBau } from './bauOffline.js'
import { criarEstadoDoJogador } from './estadoDoJogador.js'
import { devolverEntregas } from './entregas.js'
import {
  entrarNoFlush,
  aplicarFlush, carregarEstado, comEstadoParaEscrita, gravarEstado, janelaRepresada,
  FLUSH_OCUPADO, type ResultadoFlush, type LinhaSessao, type LinhaSalaProtetor,
} from './progresso.js'
import {
  MAPS, randomSeed, createEmptySummary, createRng, novaSala, temSalas, climaDaSala,
  parseEstagioIdOuEspelho, bloqueioDoEstagio, bloqueioDoLance, LANCE_MAP_ID, grupoLiberado, diferenca,
  type ProgressoPorBioma, type SalaAtiva,
} from '#engine'

function json(dado: unknown, status = 200): Response {
  return new Response(JSON.stringify(dado), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

// O jogo e servido de outra origem (o app Vite), entao precisa de CORS. A lista
// de origens permitidas e explicita: `*` com `Authorization` liberado deixaria
// qualquer site do mundo chamar isto com o token do jogador.
function corsHeaders(origem: string | null, permitidas: string[]): Record<string, string> {
  if (!origem || !permitidas.includes(origem)) return {}
  return {
    'access-control-allow-origin': origem,
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-max-age': '86400',
    'access-control-expose-headers': 'server-timing',
    'timing-allow-origin': origem,
  }
}

export interface OpcoesApp extends Config {
  origensPermitidas: string[]
}

export function criarApp(cfgDoServico: OpcoesApp) {
  let atendidos = 0
  return async function handler(req: Request): Promise<Response> {
    const tempos: Tempo[] = []
    // Copia por request: os tempos de dois requests no mesmo isolate nao se misturam.
    const cfg: OpcoesApp = { ...cfgDoServico, tempos }
    const inicio = performance.now()
    const cors = corsHeaders(req.headers.get('origin'), cfg.origensPermitidas)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const url = new URL(req.url)
    const ordem = ++atendidos
    let resposta: Response
    try {
      resposta = await rotear(cfg, req, url)
    } catch (erro) {
      if (erro instanceof ErroHttp) {
        resposta = json({ erro: erro.message }, erro.status)
      } else {
        console.error('erro nao tratado:', erro)
        // `await`, nao fire-and-forget: a Edge Function pode matar o isolate
        // assim que a resposta e devolvida, entao um `void` sem esperar
        // arriscava o report nunca terminar. `.catch` mudo de proposito —
        // reportar o erro nunca pode virar outro erro (se o banco esta fora
        // do ar, e exatamente isso que estamos tentando registrar).
        await chamarRpc(cfg, 'registrar_evento_auditoria', {
          p_rota: url.pathname, p_mensagem: String(erro), p_contexto: { origem_execucao: 'server' },
        }).catch(() => {})
        resposta = json({ erro: 'erro interno' }, 500)
      }
    }
    for (const [k, v] of Object.entries(cors)) resposta.headers.set(k, v)
    // `n` = quantos requests este isolate ja atendeu: 1 e partida a frio.
    tempos.push({ nome: 'total', ms: performance.now() - inicio }, { nome: 'n', ms: ordem })
    resposta.headers.set('server-timing', cabecalhoDeTempos(tempos))
    return resposta
  }
}

/**
 * O cliente sabe lidar com um `estado` que traz so as capturas da janela em
 * `bagPokes`, em vez da mochila inteira?
 *
 * Isto e uma trava de COMPATIBILIDADE, nao uma opcao de produto: uma aba aberta
 * antes deste deploy faz `setState(estado)` cru e ficaria com a Mochila vazia na
 * tela ate o proximo F5. Ela declara `{"parcial":true}` no corpo; cliente antigo
 * manda corpo vazio e continua recebendo o estado inteiro.
 *
 * Custo de ler o corpo: nenhum — as duas rotas que usam isto nao tinham corpo.
 * Corpo ausente/invalido cai em `false`, o lado seguro.
 */
async function lerCorpoDoFlush(req: Request): Promise<{ parcial: boolean; chefe: boolean; curta: boolean; base?: object }> {
  const corpo = (await req.json().catch(() => null)) as { parcial?: unknown; chefe?: unknown; curta?: unknown; base?: unknown } | null
  // `base`: o ultimo estado que o aparelho recebeu. So decide o que OMITIR da
  // resposta e da leitura, nunca vale como estado do jogador.
  const base = corpo?.base && typeof corpo.base === 'object' && !Array.isArray(corpo.base) ? corpo.base : undefined
  return { parcial: corpo?.parcial === true, chefe: corpo?.chefe === true, curta: corpo?.curta === true, base }
}
async function aceitaEstadoParcial(req: Request): Promise<boolean> {
  return (await lerCorpoDoFlush(req)).parcial
}

async function rotear(cfg: OpcoesApp, req: Request, url: URL): Promise<Response> {
  // Schema ecoado aqui pra CI confirmar pos-deploy que `jogo-dev` esta mesmo
  // rodando com JOGO_SCHEMA_DEV=dev (nao com o fallback ou, pior, com o
  // schema de outra function por engano de secret) -- ver docs/15,
  // "Mudanca necessaria no gate da Parte 2".
  if (url.pathname === '/saude') return json({ ok: true, schema: cfg.schema ?? 'public' })

  // Toda rota abaixo exige um jogador autenticado.
  const jogador = await cronometrar(cfg, 'auth', () => autenticar(cfg, req))

  if (url.pathname === '/sessao/abrir' && req.method === 'POST') {
    return abrirSessao(cfg, jogador.id, req)
  }
  if (url.pathname === '/sessao/flush' && req.method === 'POST') {
    const corpo = await lerCorpoDoFlush(req)
    return flush(cfg, jogador.id, corpo.parcial, corpo.chefe, corpo.curta, jogador.aparelho, corpo.base)
  }
  if (url.pathname === '/sessao/fechar' && req.method === 'POST') {
    return fechar(cfg, jogador.id, await aceitaEstadoParcial(req))
  }
  if (url.pathname === '/farm-offline/coletar' && req.method === 'POST') {
    return coletarFarmOffline(cfg, jogador.id)
  }
  if (url.pathname === '/sessao/avancar-sala' && req.method === 'POST') {
    return avancarSala(cfg, jogador.id, await aceitaEstadoParcial(req))
  }
  if (url.pathname === '/pvp/resolver' && req.method === 'POST') {
    return resolverPvp(cfg, jogador.id, req)
  }
  if (url.pathname === '/ginasio/resolver' && req.method === 'POST') {
    return resolverGinasio(cfg, jogador.id, req)
  }
  if (url.pathname === '/estado' && req.method === 'GET') {
    // Le E LIQUIDA as entregas pendentes do Mercado (uso interno, ver
    // entregas.ts — nenhuma RPC client-facing escreve mais na fila, mas o
    // que sobrou de antes ainda precisa ser assentado).
    //
    // So grava quando ha o que gravar (entrega recem-carimbada). Sem isso,
    // TODO carregamento de pagina fazia uma escrita inutil (regravava o
    // snapshot identico ao que acabou de ler) que so aumentava a chance de
    // colidir com um flush em andamento — metade do que causava progresso
    // regredindo em recarga perto do tique de 30s.
    // `?parcial=1`: o cliente busca a mochila por conta propria (direto no
    // PostgREST, quando abre uma tela que a usa) e nao quer os megabytes dela
    // aqui. Medido: numa conta de 456 POKEs, 97,8% desta resposta era mochila.
    // Sem o parametro, responde completo — cliente antigo depende disso.
    const parcial = url.searchParams.get('parcial') === '1'
    if (parcial && url.searchParams.get('continuar') === '1') {
      const juntos = await estadoComContinuacao(cfg, jogador.id)
      if (juntos) return juntos
    }
    return comEstadoParaEscrita(cfg, jogador.id, async ({ estado, pokeIdsNoLoad, playerUpdatedAt, entregas, linhasNoLoad }) => {
      if (entregas.length) await gravarEstado(cfg, jogador.id, estado, pokeIdsNoLoad, playerUpdatedAt, linhasNoLoad)
      return json({ estado, estadoParcial: parcial })
    }, { comBag: !parcial, comMissoes: true })
  }
  return json({ erro: 'rota desconhecida' }, 404)
}

/**
 * Sem flush ha mais que isto, a sessao esta ABANDONADA (PH-277).
 *
 * O cliente flusha a cada 30s e nunca deixa passar mais que
 * `INTERVALO_FLUSH_MAX_MS` (90s, autoridade.ts) enquanto a aba esta viva —
 * qualquer evento volta o intervalo pro piso, e `visibilitychange` dispara um
 * flush sozinho. Meia hora e 20x o teto: nao existe sessao viva desse lado.
 *
 * NAO E MAIS APERTADO DE PROPOSITO. O custo de fechar cedo demais e real e cai
 * no jogador: fechar a sessao perde a POSICAO NAS SALAS (`sala`, `ciclos`), e
 * quem voltar de um notebook que dormiu 10 minutos recomecaria no ciclo 1, sala
 * 1. 30 minutos deixa esse caso inteiro de fora e ainda pega o que a PH-277
 * mediu no banco: linhas paradas ha 4 horas e ha 1 dia e 6 horas.
 *
 * O tempo abandonado NAO E CREDITADO, e isso e o ponto — nao um efeito
 * colateral. Ele nunca foi simulado por ninguem, exatamente como a orfa que
 * `sessaoAberta` ja fechava sem creditar. Hoje `FARM_OFFLINE_PAUSADO` faria o
 * descarte de qualquer jeito; o dia em que ele voltar a `false` e o dia em que
 * a sessao esquecida viraria horas de credito retroativo, com a assimetria
 * injusta de premiar quem fecha a aba de qualquer jeito e nao quem sai pela
 * porta.
 *
 * O GEMEO DESTE NUMERO E SQL: `fechar_sessoes_inativas()` usa o mesmo limite
 * (migration `20260830010000`), porque o caminho de acesso so alcanca quem
 * volta — sessao de quem nunca mais aparece precisa do cron. `limiteDeSessao
 * Inativa.test.ts` reprova se os dois se separarem.
 */
export const SESSAO_INATIVA_SEGUNDOS = 30 * 60

/**
 * A sessao aberta do jogador — e no maximo UMA.
 *
 * O indice unico parcial `game_sessions_abertas` garante isso desde a migration
 * `20260809180000`. A varredura abaixo continua existindo como defesa em
 * profundidade e como conserto de dado legado: uma orfa nascida antes do indice
 * (ou num ambiente sem a migration) seria flushada mais tarde e creditaria de
 * novo um periodo que a sessao vencedora ja pagou — o exploit de duplicacao que
 * aquela migration descreve. Fechar sem creditar e o certo: o tempo dela ja foi
 * pago pela outra.
 *
 * PH-277: a MESMA regra passa a valer pra sessao ABANDONADA. Ela e devolvida
 * como `null`, e nao reaproveitada, entao o chamador abre uma nova — o que
 * significa que o intervalo esquecido nunca chega a `aplicarFlush`.
 */
async function sessaoAberta(cfg: Config, userId: string, jaLidas?: LinhaSessao[]): Promise<LinhaSessao | null> {
  // PH-241: `sala_protetor(*)` embutido via PostgREST — `session_id` e
  // PRIMARY KEY da tabela filha, entao o embed vem como objeto UNICO (ou
  // `null`), nao array. `protetorDaLinha` (progresso.ts) le daqui.
  const linhas = jaLidas ?? await selecionar<LinhaSessao>(
    cfg,
    `game_sessions?user_id=eq.${userId}&closed_at=is.null&select=*,sala_protetor(*)&order=started_at.desc`,
  )
  for (const orfa of linhas.slice(1)) await fecharLinhaDeSessao(cfg, orfa.id)

  const atual = linhas[0]
  if (!atual) return null
  if (sessaoAbandonada(atual)) {
    // `sairDaHunt` e nao `fecharLinhaDeSessao`: `current_map_id` tem que ser
    // limpo junto, senao o cliente volta pra dentro de uma hunt sem sessao e
    // fica caçando sem creditar nada — o mesmo cuidado que a saida normal toma.
    await sairDaHunt(cfg, userId, atual.id)
    return null
  }
  return atual
}

/** Passou de `SESSAO_INATIVA_SEGUNDOS` sem nenhum flush? */
export function sessaoAbandonada(
  sessao: Pick<LinhaSessao, 'last_flush_at'>,
  agora = Date.now(),
): boolean {
  const desde = new Date(sessao.last_flush_at).getTime()
  // Data invalida (coluna nula/torta) nao pode virar "abandonada": `NaN` em
  // qualquer comparacao e `false`, e e esse o resultado que se quer — na duvida
  // a sessao continua viva e o caminho normal decide.
  return agora - desde > SESSAO_INATIVA_SEGUNDOS * 1000
}

async function fecharLinhaDeSessao(cfg: Config, sessaoId: string): Promise<void> {
  await atualizar(cfg, `game_sessions?id=eq.${sessaoId}`, { closed_at: new Date().toISOString() })
}

/**
 * Fecha a linha da sessao E tira o jogador da hunt.
 *
 * `current_map_id` tem que ser limpo junto: e ele que faz o cliente voltar pra
 * hunt no proximo carregamento. Deixar a coluna apontando pra um mapa sem
 * sessao poe o jogador dentro de uma cacada que nao credita nada.
 */
async function sairDaHunt(cfg: Config, userId: string, sessaoId: string): Promise<void> {
  await fecharLinhaDeSessao(cfg, sessaoId)
  await atualizar(cfg, `players?user_id=eq.${userId}`, { current_map_id: null })
}

/**
 * Mensagem de bloqueio (ou `null` se liberado) do gate de ENTRADA.
 *
 * O EIXO DO GATE MUDOU NA PH-430, e este e o coracao da mudanca. Ate aqui ele
 * era SEQUENCIAL ENTRE BIOMAS: o mapId dizia qual bioma, o `grupo` (o
 * `continent`) dizia qual faixa, e a regra era "o indice deste bioma em
 * `ORDEM_DOS_BIOMAS` tem que caber no progresso daquela faixa" — vencer o Lord
 * do bioma N liberava o N+1 (PH-207/226/227).
 *
 * Com os 12 biomas nascendo abertos esse eixo deixa de existir. A regra agora e
 * o ESTAGIO DENTRO DO BIOMA: o estagio 1 de qualquer bioma esta sempre
 * liberado, e o estagio N pede o N-1 limpo NAQUELE bioma. Progresso de um bioma
 * nao libera nada em outro.
 *
 * O `grupo` SAIU DA ASSINATURA. Ele existia pra escolher qual das tres faixas
 * do progresso consultar, e nao ha mais faixa no progresso. O gate de
 * `continent` (o que o Campeao Lance libera) continua existindo e e checado
 * ANTES deste, no chamador — sao duas travas diferentes, e so uma mudou.
 *
 * Pura de proposito: testavel isolada, sem precisar mockar `db.js`/HTTP inteiro
 * so pra exercitar uma regra de negocio. E `bloqueioDoEstagio` e literalmente a
 * MESMA funcao que o menu chama (`HuntMenu.tsx#bloqueioDeBiomaClient`) — antes
 * os dois lados reimplementavam a regra e repetiam a string a mao, com um
 * comentario em cada arquivo pedindo que ninguem os deixasse divergir.
 *
 * PH-523: o espelho do Pesadelo (`parseEstagioIdOuEspelho`) agora passa por
 * este MESMO gate — sequencial, estagio N pede N-1 limpo —, so que contra o
 * progresso PROPRIO dele (`pesadelo: true`, ver `progressoDeBioma.ts`). Antes
 * o parser estrito devolvia `null` pra `nightmare_*` e o comentario dizia
 * "cada uma tem o gate proprio dela" — mas nenhum gate proprio existia, e as
 * 120 hunts do Pesadelo entravam sem checagem nenhuma de sequencia.
 */
export function bloqueioDeBiomaPendente(
  mapId: string, progresso: ProgressoPorBioma,
): string | null {
  const doMapa = parseEstagioIdOuEspelho(mapId)
  // Hunt sem estagio — a inicial, as BOSS, a do Lance — nao e barrada por
  // esta regra.
  if (!doMapa) return null
  return bloqueioDoEstagio(progresso, doMapa.bioma, doMapa.estagio, doMapa.pesadelo)
}

/**
 * Quanto tempo depois de fechada uma sessao ainda vale como "a hunt que o
 * jogador estava jogando" pra efeito de herdar a sala (PH-266).
 *
 * O caso que isto cobre e o F5: o boot ASSENTA a sessao (fecha) e reentra logo
 * em seguida, entao o `closed_at` da sessao anterior tem segundos de idade. Os
 * 5 minutos sao folga pra boot lento, aba que voltou do sono e o assentamento
 * de quem fechou a aba (que so fecha a sessao no carregamento seguinte).
 *
 * Nao e uma janela de imunidade: quem sai da hunt e volta DEPOIS disso recomeca
 * no ciclo 1, sala 1, como sempre foi.
 */
const JANELA_DE_HERANCA_DE_SALA_MS = 5 * 60 * 1000

/**
 * A sala em que a hunt parou, quando esta abertura e uma REENTRADA (PH-266).
 *
 * O BUG: `/sessao/abrir` sempre gravava `sala_indice: 0, sala_abates: 0,
 * ciclos: 0` e sorteava uma sala inicial. Como o boot fecha a sessao pendente
 * antes de reentrar (bootDaSessao.ts), um F5 no meio da sala 7 devolvia o
 * jogador pra sala 1 do ciclo 1 — progresso de sala perdido por recarregar a
 * pagina.
 *
 * ISTO NAO AFROUXA O ANTI-REROLL. O que a nota do topo de salaSystem.ts protege
 * e o jogador RE-SORTEAR salas ate cair a que ele quer; herdar a sala em que ele
 * ja estava e o oposto disso — ele fica exatamente onde parou, sem sorteio novo.
 *
 * Tres condicoes, todas verificadas AQUI e nao no cliente:
 *  - a intencao veio marcada como reentrada (`retomando`);
 *  - a ultima sessao do jogador NESTE mapa (nao em qualquer um);
 *  - fechada ha menos de `JANELA_DE_HERANCA_DE_SALA_MS`.
 *
 * O protetor pendente vem junto de proposito. Sem ele, dar F5 no meio da luta
 * contra um Guardian herdaria a sala e APAGARIA o protetor — trocando a perda
 * de progresso por um jeito de se livrar do bicho, que e pior.
 */
export interface HerancaDeSala {
  sala: SalaAtiva
  protetor: LinhaSalaProtetor | null
}

/**
 * A REGRA, separada do acesso ao banco — mesmo motivo de
 * `bloqueioDeBiomaPendente` ser pura: da pra exercitar "sessao velha demais",
 * "sem sala" e "protetor junto" sem mockar db.js/HTTP inteiro.
 *
 * `agoraMs` entra por parametro pra o teste nao depender do relogio real.
 */
export function herancaDaLinha(
  ultima: LinhaSessao | undefined, agoraMs: number,
): HerancaDeSala | null {
  if (!ultima?.sala_chave) return null
  // Sessao ainda ABERTA nao chega aqui na pratica (quem chama ja fechou a
  // anterior), mas tratar `closed_at` nulo como "agora" e o certo: e a sessao
  // mais recente possivel.
  if (ultima.closed_at) {
    const fechadaEm = Date.parse(ultima.closed_at)
    if (!Number.isFinite(fechadaEm)) return null
    if (agoraMs - fechadaEm > JANELA_DE_HERANCA_DE_SALA_MS) return null
  }
  return {
    sala: {
      indice: Number(ultima.sala_indice ?? 0),
      chave: ultima.sala_chave,
      abates: Number(ultima.sala_abates ?? 0),
      ciclos: Number(ultima.ciclos ?? 0),
    },
    protetor: ultima.sala_protetor ?? null,
  }
}

async function salaHerdada(
  cfg: Config, userId: string, mapId: string,
): Promise<HerancaDeSala | null> {
  // `map_id=eq.` no filtro, e nao na regra: herdar so vale pra MESMA hunt, e
  // deixar isso no `where` evita trazer a sessao de outro mapa so pra
  // descartar depois.
  const linhas = await selecionar<LinhaSessao>(
    cfg,
    `game_sessions?user_id=eq.${userId}&map_id=eq.${encodeURIComponent(mapId)}`
    + '&select=*,sala_protetor(*)&order=started_at.desc&limit=1',
  )
  return herancaDaLinha(linhas[0], Date.now())
}

async function abrirSessao(cfg: Config, userId: string, req: Request): Promise<Response> {
  const corpo = (await req.json().catch(() => null)) as {
    mapId?: string; pokeUid?: string; retomando?: unknown
  } | null
  const mapId = corpo?.mapId
  const pokeUid = corpo?.pokeUid
  // `=== true` e nao coercao: corpo do cliente, e qualquer string nao-vazia
  // ("false" inclusive) viraria verdadeiro.
  const retomando = corpo?.retomando === true
  if (!mapId || !pokeUid) throw new ErroHttp(400, 'mapId e pokeUid sao obrigatorios')

  if (!MAPS[mapId]) throw new ErroHttp(400, 'hunt desconhecida')

  // `comBag: false`: esta rota so olha `team`, `unlockedMaps` e
  // `unlockedContinents`. Nao devolve estado nenhum pro cliente, entao nao ha
  // nem a questao de parcial — ler a mochila (ou a Pokedex) aqui era desperdicio.
  const estado = await carregarEstado(cfg, userId, { comBag: false, comDex: false })
  const poke = estado.team.find((p) => p.uid === pokeUid)
  if (!poke) throw new ErroHttp(403, 'este POKE nao esta na sua equipe')
  if (poke.hp <= 0) {
    throw new ErroHttp(409, 'Seu POKE esta desmaiado. Cure na Enfermeira antes de cacar.')
  }
  const temCusto = MAPS[mapId].unlockCost != null
  if (temCusto && !estado.unlockedMaps.includes(mapId)) {
    throw new ErroHttp(403, 'hunt nao desbloqueada')
  }
  // `continent` e o GRUPO DE GATE da hunt — sobraram DOIS (`biomas`, aberto, e
  // `nightmare`, premio do Lance; ver data/biomas.ts). Ele deixou de ser regiao
  // quando as hunts viraram biomas tematicos, e encolheu de novo na PH-432,
  // quando o gate de estagio passou a responder o que as faixas respondiam.
  //
  // PH-447: A PERGUNTA PASSOU POR `grupoLiberado`, e nao mais por
  // `unlockedContinents.includes(grupo)` na mao. Esta linha, do jeito antigo,
  // trancou o jogo INTEIRO em producao: a PH-434 renomeou o grupo aberto de
  // `faixa1`/`faixa2` pra `biomas`, nenhuma migration reescreveu
  // `players.unlocked_continents`, e as 8 linhas do banco nao continham
  // `'biomas'` — 403 em toda hunt, inclusive a Rota 46 inicial e o estagio 1
  // de todo bioma. O grupo que nasce aberto agora e liberado por DEFINICAO; a
  // lista da linha decide so o que o Lance concede, que e o unico gate real.
  const grupo = MAPS[mapId].continent
  if (!grupoLiberado(grupo, estado.unlockedContinents)) {
    throw new ErroHttp(403, 'Derrote o Campeao Lance para acessar esta area.')
  }
  // PH-430: gate de ESTAGIO (era sequencial entre biomas, PH-207/226/227) —
  // sem isto, qualquer jogador chama esta rota direto (curl/devtools) com o
  // mapId de um estagio ainda bloqueado e entra mesmo assim. Regra do
  // projeto: limite de negocio so no cliente vira bypass.
  const bloqueio = bloqueioDeBiomaPendente(mapId, estado.biomaProgress)
  if (bloqueio) throw new ErroHttp(403, bloqueio)

  // PH-432: o Campeao Lance ganhou gate de ENTRADA, e ele nao tinha nenhum.
  // O `continent` dele nascia aberto, entao o duelo de Lv 55-65 estava
  // disponivel no dia 1 — o que existia era so o gate do que ele CONCEDE.
  if (mapId === LANCE_MAP_ID) {
    const doLance = bloqueioDoLance(estado.biomaProgress)
    if (doLance) throw new ErroHttp(403, doLance)
  }

  const anterior = await sessaoAberta(cfg, userId)
  if (anterior) {
    // `ignorarPiso` (PH-278): a sessao anterior morre na linha seguinte — nao ha
    // proximo flush pra herdar tempo represado, entao aqui o piso viraria descarte.
    await aplicarFlush(cfg, userId, anterior, { ignorarPiso: true })
    await fecharLinhaDeSessao(cfg, anterior.id)
  }

  const semente = randomSeed()
  // A SALA INICIAL SAI DAQUI, e nao do primeiro flush.
  //
  // Ela nascia lazy, dentro do `buildMapWorld` da primeira janela — ou seja, ~30
  // segundos depois de o jogador entrar. Nesse intervalo o cliente exibia a sala
  // que a predicao dele sorteou, e quando a do servidor chegava o sub-bioma
  // trocava (hoje com aviso na tela, antes em silencio) logo depois da entrada.
  // Decidindo aqui, os dois lados comecam com a MESMA sala: o cliente recebe a
  // dela na resposta e constroi o mundo com ela.
  //
  // O `rng` avanca junto e e gravado avancado: a sequencia da sessao continua
  // sendo uma so, e o sorteio da sala inicial faz parte dela.
  const rng = createRng(semente)
  // PH-266: numa REENTRADA (F5), a sala nao e sorteada — e a mesma em que a
  // hunt parou. Ver `salaHerdada`. O `rng` fica sem consumir o sorteio nesse
  // caso, o que e correto: a sequencia desta sessao e nova de qualquer jeito
  // (semente nova), e a sala herdada nao saiu dela.
  const heranca = retomando && temSalas(mapId) ? await salaHerdada(cfg, userId, mapId) : null
  const salaInicial = heranca?.sala ?? (temSalas(mapId) ? novaSala(rng, mapId, 0, 0) : null)
  let criada: LinhaSessao
  try {
    ;[criada] = await inserir<LinhaSessao>(cfg, 'game_sessions', {
      user_id: userId,
      map_id: mapId,
      poke_uid: pokeUid,
      seed: semente,
      rng_state: rng.state,
      rng_draws: rng.draws,
      sala_indice: salaInicial?.indice ?? 0,
      sala_chave: salaInicial?.chave ?? null,
      // Os abates e o ciclo acompanham a sala herdada: sem eles o jogador
      // voltaria pra sala certa com a quota zerada, e a sala 7 com 29 abates
      // viraria sala 7 com 0 — perda de progresso mais silenciosa que a que
      // esta issue veio consertar.
      sala_abates: heranca?.sala.abates ?? 0,
      ciclos: heranca?.sala.ciclos ?? 0,
    }, { retornar: true })
  } catch {
    const vencedora = await sessaoAberta(cfg, userId)
    if (!vencedora) throw new ErroHttp(409, 'nao foi possivel abrir a sessao — tente de novo')
    // Corrida: outra aba abriu a sessao primeiro. A sala que vale e a DELA, e a
    // que este request sorteou nunca foi gravada.
    return json({
      sessaoId: vencedora.id,
      mapId: vencedora.map_id,
      iniciadaEm: vencedora.last_flush_at,
      sala: vencedora.sala_chave
        ? {
            indice: Number(vencedora.sala_indice ?? 0),
            chave: vencedora.sala_chave,
            abates: Number(vencedora.sala_abates ?? 0),
            ciclos: Number(vencedora.ciclos ?? 0),
          }
        : null,
    })
  }

  // PH-266: o protetor pendente atravessa a reentrada junto com a sala. A
  // linha e por SESSAO (`session_id` e PK de `sala_protetor`), entao a sessao
  // nova precisa da propria copia — inclusive o `hp_atual`, senao dar F5 no meio
  // da luta curaria o Guardian de graca.
  //
  // Falha aqui NAO derruba a abertura: o pior caso e o jogador voltar a sala
  // certa sem o protetor, que e exatamente o comportamento de antes desta issue.
  // Derrubar a entrada na hunt por causa disso seria trocar um problema pequeno
  // por um grande.
  if (heranca?.protetor) {
    const { session_id: _antiga, ...camposDoProtetor } = heranca.protetor
    await inserir(cfg, 'sala_protetor', { ...camposDoProtetor, session_id: criada.id })
      .catch(() => {})
  }

  await atualizar(cfg, `players?user_id=eq.${userId}`, {
    current_map_id: mapId,
    // `sessaoId`/`semDesmaioDesde`/`consumidos`: a amostra do farm offline
    // (bauOffline.ts) pertence a ESTA sessao e comeca limpa.
    perf_stats: {
      gold: 0, xp: 0, mobs: 0, shinys: 0, since: Date.now(),
      sessaoId: criada.id, semDesmaioDesde: Date.now(), consumidos: {},
      // Sobrevive a sessao nova: o bau ainda nao coletado.
      bauPendente: estado.perfStats?.bauPendente,
    },
  })
  // PH-140: o clima da sala inicial vai junto. O cliente NAO consegue derivar
  // o dele — a semente da sessao nunca sai do servidor (e ela que decide shiny,
  // IV, raridade e crit; ver core/rng.ts). Sem este campo, os dois lados
  // sorteariam climas diferentes e o jogador levaria dano de areia sob um ceu
  // que a tela dele mostra limpo.
  const climaInicial = climaDaSala(semente, salaInicial)
  return json({
    sessaoId: criada.id, mapId, iniciadaEm: criada.last_flush_at,
    sala: salaInicial, clima: climaInicial,
  })
}

async function flush(cfg: Config, userId: string, parcial: boolean, adiantarChefe = false, aceitaCurta = false, aparelho?: string, base?: object): Promise<Response> {
  // O pedido do chefe mexe na ancora (adiantamento) e a aba antiga quer a mochila
  // inteira: os dois seguem pelo caminho de tres idas.
  const entrada = parcial && !adiantarChefe
    // Um minuto antes do limite: a janela tomada aqui nao pode virar "abandonada"
    // (e perder tempo e entregas) enquanto a resposta viaja.
    ? await entrarNoFlush(cfg, userId, SESSAO_INATIVA_SEGUNDOS - 60, aparelho, base)
    : null
  const sessao = await sessaoAberta(cfg, userId, entrada?.sessoes)
  if (!sessao) throw new ErroHttp(409, 'nenhuma sessao aberta')
  // Janela represada nao credita nada: ler e regravar o estado seriam idas ao
  // banco sem efeito. So pra quem declara `curta` — aba antiga espera `estado`.
  if (aceitaCurta && !adiantarChefe && !entrada?.janela && janelaRepresada(sessao)) {
    return json({
      curta: true, segundosCreditados: 0, truncado: false, resumo: createEmptySummary(),
      piso: { aplicado: false, ouroAdicionado: 0, xpAdicionado: 0 },
      // O cliente decide o pedido extra da sala pelos abates do servidor.
      ...(sessao.sala_chave && {
        sala: {
          indice: Number(sessao.sala_indice ?? 0), chave: sessao.sala_chave,
          abates: Number(sessao.sala_abates ?? 0), ciclos: Number(sessao.ciclos ?? 0),
        },
      }),
    })
  }
  const resultado = await aplicarFlush(cfg, userId, sessao, { comBag: !parcial, adiantarChefe, janelaAberta: entrada?.janela })
  if (resultado === FLUSH_OCUPADO) {
    return json({
      segundosCreditados: 0,
      truncado: false,
      resumo: createEmptySummary(),
      piso: { aplicado: false, ouroAdicionado: 0, xpAdicionado: 0 },
      estadoParcial: parcial,
      estado: await carregarEstado(cfg, userId, { comBag: !parcial }),
      conquistasNovas: [],
    })
  }
  if (!resultado) {
    await sairDaHunt(cfg, userId, sessao.id)
    throw new ErroHttp(409, 'nenhuma sessao aberta')
  }
  if (resultado.encerrada) await sairDaHunt(cfg, userId, sessao.id)
  return json({
    ...corpoDoFlush(resultado),
    // `estadoParcial` anda SEMPRE junto de `estado`: e ele que diz ao cliente se
    // `bagPokes` e a mochila inteira ou so as capturas desta janela. Mandar o
    // estado sem a marca e a unica forma de esta otimizacao virar perda de dado
    // na tela do jogador.
    estadoParcial: parcial,
    // Com base, so a diferenca: o cliente a aplica sobre o que mandou
    // (src/data/remote/baseDoFlush.ts). JSON ida e volta tira os `undefined`.
    ...(parcial && base
      ? { estadoDelta: diferenca(base, JSON.parse(JSON.stringify(resultado.estado))) ?? { o: {} } }
      : { estado: resultado.estado }),
  })
}

/**
 * A entrada numa chamada so (24/12/2026): o flush que o boot fazia logo depois do
 * `/estado` roda aqui, e a resposta leva os dois. Separados, cada pedido podia
 * cair numa copia fria da funcao (medido: ate 3,9 s so de partida).
 *
 * `null` = nao ha sessao pra continuar daqui, ou algo falhou: quem chama responde
 * o `/estado` de sempre, e o cliente segue pelo caminho antigo.
 */
async function estadoComContinuacao(cfg: Config, userId: string): Promise<Response | null> {
  try {
    const sessao = await sessaoAberta(cfg, userId)
    // Sequencia (Campeao Lance): a resposta nao diz em que encontro ela esta, e o
    // cliente fecha e reabre (bootDaSessao.ts).
    if (!sessao || MAPS[sessao.map_id]?.sequence) return null
    const resultado = await aplicarFlush(cfg, userId, sessao, { comBag: false })
    if (!resultado || resultado === FLUSH_OCUPADO) return null
    if (resultado.encerrada) await sairDaHunt(cfg, userId, sessao.id)
    // Relido, e nao o do flush: aquele vem sem Pokedex completa nem missoes.
    const estado = await carregarEstado(cfg, userId, { comBag: false, comMissoes: true })
    return json({
      estado, estadoParcial: true,
      continuacao: { ...corpoDoFlush(resultado), bagDaJanela: resultado.estado.bagPokes },
    })
  } catch (erro) {
    console.error('entrada: nao deu pra continuar a sessao junto do estado:', String(erro).slice(0, 200))
    return null
  }
}

/** O que o flush conta ao cliente, fora o estado. */
function corpoDoFlush(resultado: ResultadoFlush) {
  return {
    segundosCreditados: resultado.segundosCreditados,
    truncado: resultado.truncado,
    resumo: resultado.resumo,
    piso: resultado.piso,
    sessaoEncerrada: resultado.encerrada,
    // Idem pra sala: o cliente sorteia a propria como predicao, e quem decidiu
    // o pool e o loot que de fato foram creditados foi esta aqui.
    sala: resultado.sala,
    // PH-140: `aplicarFlush` ja resolvia o clima da sala, e esta linha e que
    // faltava pra ele CHEGAR ao cliente. Sem ela, `/sessao/abrir` mandava o
    // clima e todo flush seguinte vinha sem o campo — e como campo ausente
    // significa "sem informacao, mantenha o que tem", a primeira troca de sala
    // sob autoridade deixava o jogador sem clima nenhum pelo resto da hunt.
    // Passou pela suite inteira: so aparece chamando a funcao publicada.
    clima: resultado.clima,
    // PH-475: o PROTETOR autoritativo. Mesma armadilha do `clima` acima, e ela
    // ja custou uma sessao: o motor resolve o campo e a ROTA nao o repassa —
    // nada estoura, `tsc` nao reclama (o objeto do `json()` nao tem tipo
    // declarado) e o cliente le "campo ausente", que significa "servidor
    // velho, mantenha o que tem". O sintoma seria o cliente voltando a
    // sortear o proprio chefe depois de 120s, exatamente o bug que a PH-475
    // existe pra fechar.
    protetor: resultado.protetor,
    // Conquistas que fecharam nesta janela — o cliente mostra a celebracao.
    conquistasNovas: resultado.conquistasNovas,
  }
}

/**
 * PH-178: avanco manual de sala. Mesmo formato de resposta de `flush` —
 * roda a MESMA infra de claim/CAS/retry (`aplicarFlush`), so com a flag que
 * destrava a sala parada em 30/30 depois de simular o intervalo normal. Nao
 * existe caminho de escrita paralelo: se corresse por fora do claim atomico
 * de `aplicarFlush`, reabriria a classe de bug de corrida que aquele claim
 * foi criado pra fechar (ver comentario dele, "BUG DE DUPLICACAO").
 */
async function avancarSala(cfg: Config, userId: string, parcial: boolean): Promise<Response> {
  const sessao = await sessaoAberta(cfg, userId)
  if (!sessao) throw new ErroHttp(409, 'nenhuma sessao aberta')
  const resultado = await aplicarFlush(cfg, userId, sessao, { comBag: !parcial, forcarAvancoDeSala: true })
  if (resultado === FLUSH_OCUPADO) throw new ErroHttp(409, 'flush em andamento, tente novamente')
  if (!resultado) {
    await sairDaHunt(cfg, userId, sessao.id)
    throw new ErroHttp(409, 'nenhuma sessao aberta')
  }
  if (resultado.encerrada) await sairDaHunt(cfg, userId, sessao.id)
  return json({
    segundosCreditados: resultado.segundosCreditados,
    truncado: resultado.truncado,
    resumo: resultado.resumo,
    piso: resultado.piso,
    sessaoEncerrada: resultado.encerrada,
    sala: resultado.sala,
    clima: resultado.clima,
    // PH-475: idem — o avanco manual devolve o mesmo formato do flush, e um
    // campo a menos aqui faria a resposta do botao "Proximo Nivel" mentir
    // enquanto a do flush periodico dizia a verdade.
    protetor: resultado.protetor,
    // `false` quando a sala nao estava mais travada em 30/30 ao fim da
    // simulacao (corrida rara: outro flush avancou primeiro) — nao e erro,
    // o cliente so nao tem uma sala nova pra aplicar.
    avancoAplicado: resultado.avancoDeSalaAplicado,
    estadoParcial: parcial,
    estado: resultado.estado,
    // Conquistas que fecharam nesta janela — o cliente mostra a celebracao.
    conquistasNovas: resultado.conquistasNovas,
  })
}

async function fechar(cfg: Config, userId: string, parcial: boolean): Promise<Response> {
  // `sessaoAberta` fecha a sessao ABANDONADA (30 min sem flush) sem creditar;
  // o cron faz o mesmo com quem nao voltou. E essa sessao fechada por abandono
  // que o bau do farm offline paga, logo abaixo.
  const sessao = await sessaoAberta(cfg, userId)
  if (!sessao) {
    const bau = await prepararBauDoJogador(cfg, userId)
    if (!bau) return json({ fechada: false })
    return json({ fechada: false, estado: bau.estado, estadoParcial: true })
  }
  // `ignorarPiso` (PH-278): o jogador esta saindo da hunt — represar tempo aqui
  // seria descarta-lo, porque a sessao fecha na linha seguinte.
  const resultado = await aplicarFlush(cfg, userId, sessao, { comBag: !parcial, ignorarPiso: true })
  await sairDaHunt(cfg, userId, sessao.id)
  if (!resultado || resultado === FLUSH_OCUPADO) return json({ fechada: false })
  return json({
    fechada: true,
    resumo: resultado.resumo,
    piso: resultado.piso,
    estadoParcial: parcial,
    estado: resultado.estado,
    // Conquistas que fecharam nesta janela — o cliente mostra a celebracao.
    conquistasNovas: resultado.conquistasNovas,
  })
}

/**
 * Converte a ausencia em BAU PENDENTE (bauOffline.ts) e grava. `null` quando
 * nao ha o que guardar. O claim da sessao e desfeito se a gravacao falhar.
 */
async function prepararBauDoJogador(cfg: Config, userId: string): Promise<{ estado: unknown } | null> {
  return comEstadoParaEscrita(cfg, userId, async (ctx) => {
    const { dados } = criarEstadoDoJogador(ctx.estado)
    const sessaoId = await prepararBau(cfg, userId, dados)
    if (!sessaoId) {
      if (ctx.entregas.length) await devolverEntregas(cfg, ctx.entregas)
      return null
    }
    try {
      await gravarEstado(cfg, userId, dados, ctx.pokeIdsNoLoad, ctx.playerUpdatedAt, ctx.linhasNoLoad, ctx.dexCarregada)
    } catch (erro) {
      await atualizar(cfg, `game_sessions?id=eq.${sessaoId}`, { farm_offline_em: null })
      throw erro
    }
    return { estado: dados }
  }, { comBag: false, comDex: false })
}

/**
 * Botao Coletar: paga o bau pendente (simulacao de referencia + taxa). Fora de
 * hunt de proposito — a simulacao de referencia usa o POKE da amostra.
 */
async function coletarFarmOffline(cfg: Config, userId: string): Promise<Response> {
  return comEstadoParaEscrita(cfg, userId, async (ctx) => {
    const { store, dados } = criarEstadoDoJogador(ctx.estado)
    const activeIndex = dados.activeIndex
    const resumo = coletarBau(store, dados)
    // O `catch` de comEstadoParaEscrita devolve as entregas reivindicadas.
    if (!resumo) throw new ErroHttp(409, 'nenhum bau pendente')
    store.setActiveIndex(activeIndex)
    await gravarEstado(cfg, userId, dados, ctx.pokeIdsNoLoad, ctx.playerUpdatedAt, ctx.linhasNoLoad, ctx.dexCarregada)
    return json({ resumo, estado: dados, estadoParcial: true })
  }, { comBag: false, comDex: false })
}

/**
 * Ponte SO PRA TESTE de `sessaoAberta`.
 *
 * Ela e privada de proposito — quem precisa dela e o roteador logo acima, e
 * exporta-la de verdade convidaria outro modulo a pular o caminho do request.
 * O `__testes` deixa isso explicito no nome, em vez de promover a funcao a API
 * publica pra o teste alcancar (PH-277).
 */
export const __testes = { sessaoAberta }
