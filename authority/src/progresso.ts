// Carrega o progresso do jogador, simula, grava. E aqui que a autoridade mora.
import {
  buildMapWorld, ehCovil, stepWorld, simulateWorldSeconds, restoreRng,
  snapshotToGameState, gameStateToPlayerRow, gameStateToPokemonRows,
  gameStateToItemRows, gameStateToPokedexRows, gameStateToAutoCatchRuleRows,
  defaultGameStateData, MAPS, GRUPOS_DO_LANCE, ITEMS,
  OFFLINE_SIM_STEP_SECONDS, LIVE_SIM_STEP_SECONDS, recordBatch, LIMIAR_OFFLINE_SEGUNDOS,
  solicitarAvancoDeSala, SALA_TRANSITION_COUNTDOWN, protetorDaSala,
  quotaDeAbatesDaSala, SPECIES, descontarAbatesDosOvos, arredondarPorSorteio, contadoresDasProvas,
  type GameStateData, type PlayerSnapshot, type OvoRow, type OfflineSimSummary, type SalaAtiva,
  type ClimaTipo, type ProtetorPendente, type ProtetorDaAutoridade,
} from '#engine'
import {
  ErroHttp, selecionarTudo, selecionar, atualizar, inserir, apagar, chamarRpc, type Config,
} from './db.js'
import { cronometrar } from './tempos.js'
import { criarEstadoDoJogador } from './estadoDoJogador.js'
import { aplicarPiso, NENHUM_PISO, type ResultadoPiso } from './farmOffline.js'
import { BAU_TETO_SEGUNDOS, preverTaxa, somarAoBau } from './bauOffline.js'
import {
  aplicarEntregasNoEstado, devolverEntregas, type LinhaEntrega,
} from './entregas.js'

// `id=in.(...)` com centenas de UUIDs estoura o tamanho de URL que o gateway
// aceita — o fetch nem chega a ter resposta HTTP, so falha ("PostgREST
// inacessivel"), vira 502 e o jogador ve "falha ao falar com o banco". Medido
// em producao: conta real com 268+ pokemon_instances pra reconciliar num
// unico flush ja estourava. Contas de teste locais nunca tem POKE suficiente
// pra reproduzir. 100 ids por lote fica bem abaixo de qualquer limite comum
// de proxy (~8KB de request-line) mesmo com filtro/select junto na mesma URL.
const TAMANHO_LOTE_ID = 100
function porLotesDeId(ids: string[]): string[][] {
  const lotes: string[][] = []
  for (let i = 0; i < ids.length; i += TAMANHO_LOTE_ID) lotes.push(ids.slice(i, i + TAMANHO_LOTE_ID))
  return lotes
}

// Chave usada em `hall_da_fama.conquista` pra "derrotou o Campeao Lance".
// Vivia em ranking.ts (rota de leitura, apagada na migracao RPC-everything) —
// so a constante sobrevive, e so aqui, unico lugar que ainda escreve nela.
const CONQUISTA_LANCE = 'boss_lance'

/**
 * As chaves de `player_contador` que uma janela de hunt fez andar (conquistas,
 * spec 2026-10-14-conquistas-design). Pura, pra ser testada sem banco.
 *
 * O que entra e so o que a SIMULACAO AUTORITATIVA resolveu: capturas (inclusive
 * as auto-vendidas — foram capturadas), ouro da caca, tempo simulado, tempo com
 * cada especie em campo, tempo sob cada clima de ambiente e itens consumidos.
 * Abates nao entram: ja moram em `player_pokedex`, e o SQL le de la.
 */
export function contadoresDaJanela(
  resumo: Pick<OfflineSimSummary, 'captures' | 'autoVendidos' | 'gold' | 'simulatedSeconds' | 'itemsConsumed'>,
  especieAtiva: string | null,
  clima: ClimaTipo | null,
  /** Feitos de Especialidade que a simulacao contou (engine/feitos.ts). */
  feitos: Record<string, number> = {},
): Record<string, number> {
  const contadores: Record<string, number> = {}
  const somar = (chave: string, valor: number) => {
    const inteiro = Math.floor(valor)
    if (inteiro > 0) contadores[chave] = (contadores[chave] ?? 0) + inteiro
  }
  somar('captura_total', resumo.captures.length + resumo.autoVendidos)
  for (const captura of resumo.captures) somar(`captura:${captura.speciesId}`, 1)
  somar('ouro_caca', resumo.gold)
  somar('hunt_seg', resumo.simulatedSeconds)
  if (especieAtiva) somar(`ativo_seg:${especieAtiva}`, resumo.simulatedSeconds)
  // Especialidade como missao (17/10/2026): tempo com um POKE de cada TIPO em
  // campo. Os dois tipos da especie contam — um Gyarados anda as missoes de
  // WATER e de FLYING.
  const sp = especieAtiva ? SPECIES[especieAtiva] : undefined
  if (sp) for (const tipo of new Set([sp.type, sp.type2].filter(Boolean))) somar(`ativo_tipo_seg:${tipo}`, resumo.simulatedSeconds)
  if (clima) somar(`clima_seg:${clima}`, resumo.simulatedSeconds)
  for (const [itemId, quantidade] of Object.entries(resumo.itemsConsumed)) somar(`item:${itemId}`, quantidade)
  // Especialidade (23/10/2026): capturas por tipo + os feitos do combate.
  for (const captura of resumo.captures) {
    const c = SPECIES[captura.speciesId]
    if (c) for (const tipo of new Set([c.type, c.type2].filter(Boolean))) somar(`captura_tipo:${tipo}`, 1)
  }
  for (const [chave, n] of Object.entries(feitos)) somar(chave, n)
  return contadores
}

/** Sessoes cuja janela `gravar_e_fechar_janela` ja fechou (e soltou `flushing_since`). */
const janelaFechada = new Set<string>()


// Teto de quanto tempo um unico flush pode creditar. NAO e uma regra de
// balanceamento — e o limite que impede um relogio maluco (ou uma sessao
// esquecida aberta por uma semana) de virar uma simulacao de dias num request.
// O Farm Offline do cliente ja tinha um teto proprio pelo mesmo motivo.
export const MAX_SEGUNDOS_POR_FLUSH = 6 * 3600

/**
 * Janela minima que vale a pena SIMULAR, em segundos (PH-278).
 *
 * O servidor nao guarda posicao: a cada flush ele reconstroi o mundo com
 * `buildMapWorld`, o POKE volta pro ponto de entrada e os inimigos sao
 * recriados. Isso cobra uma RAMPA por janela — o tempo ate o primeiro abate —
 * paga em TODA janela, e nao uma vez por hunt.
 *
 * A rampa TEM uma compensacao, e ignora-la foi o erro da primeira leitura desta
 * issue: a janela nova nasce com o campo cheio, sem pagar o `respawnDelay` que
 * uma simulacao continua pagaria. Medido em
 * scripts/harness/custo-fixo-por-janela.mjs (8 sementes, 900s de mata_faixa1,
 * saldo de abates contra uma janela unica de 900s):
 *
 *   janela   lure off   lure 2    lure 4
 *      3s     -71,3%    -67,9%    -93,7%
 *      5s     -40,6%    -39,6%    -42,6%
 *      8s     +12,7%     +8,1%     -3,7%
 *     10s     +11,4%    +12,6%    +26,7%
 *     30s     +17,2%    +19,2%    +18,3%
 *
 * Ou seja: de 10s pra cima a compensacao vence e o servidor rende MAIS que a
 * simulacao continua — nao ha o que corrigir ali, e a hipotese original da issue
 * ("o rendimento por janela continua abaixo do que deveria") nao se sustenta na
 * janela de 30s de hoje. Abaixo de 10s o quadro vira, e vira forte. O ponto de
 * virada mais tardio e o do lure com 4 (ainda negativo em 8s), e este piso fica
 * logo depois dele.
 *
 * POR QUE ISSO ACONTECE NA PRATICA: TODO request do jogador passa por um flush
 * obrigatorio. Comprar, vender, mexer no auto, abrir o Mercado — cada um encerra
 * a janela em andamento. Uma rajada de cliques nao produz "varias janelas
 * normais": produz varias janelas de 2-5s seguidas, cada uma rendendo perto de
 * zero. Era o jogador MAIS ativo que pagava.
 *
 * O QUE O PISO FAZ: abaixo dele o flush nao simula E NAO MOVE A ANCORA
 * (`last_flush_at` fica onde estava), entao o tempo NAO e descartado — acumula
 * pro proximo flush, que ai simula uma janela util. E o oposto deliberado da
 * regra do teto de 6h e do farm pausado, que descartam: la o descarte impede
 * sacar semanas de uma vez, aqui o descarte roubaria segundos de quem esta
 * jogando agora.
 *
 * O claim atomico do intervalo perde o efeito nesses flushes (dois concorrentes
 * passam pelo filtro `last_flush_at=eq.<lido>`), e isso e seguro porque a classe
 * de bug que o claim existe pra impedir — o MESMO POKE capturado duas vezes — so
 * acontece se a janela simular alguma coisa. Com `segundos = 0` nao ha sorteio,
 * nao ha captura, nao ha linha nova. A escrita segue serializada pelo CAS de
 * `gravarEstado` e pelo `flushing_since`.
 *
 * NAO se aplica quando a sessao esta FECHANDO (`ignorarPiso`): ali nao existe
 * "proximo flush" pra herdar o tempo acumulado, e represar viraria descarte.
 */
export const PISO_DE_JANELA_SEGUNDOS = 10

/**
 * CHEFE CAIU NA TELA, O SERVIDOR ADIANTA (sugestão de jogador, 17/12/2026: a
 * troca de mapa depois do chefe levava ~26 s com "Chefe derrotado" na tela).
 *
 * O cliente derruba o chefe antes do servidor e pede flush; o servidor só
 * simulava o tempo de parede (e represava abaixo do piso de 10 s), então a sala
 * esperava o servidor alcançar. Com `adiantarChefe`, o flush simula ATÉ este
 * tanto à frente e empurra `last_flush_at` para o futuro na mesma medida: é
 * tempo ADIANTADO, não dado — o próximo flush desconta (intervalo negativo
 * pequeno fica represado em vez de reancorar). Só adianta sem dívida aberta,
 * então repetir o pedido não acumula.
 */
export const ADIANTAMENTO_DO_CHEFE_SEGUNDOS = 15

/**
 * Um flush comum agora so represaria o tempo desta sessao? Intervalo negativo
 * pequeno e divida de um adiantamento (ver `aplicarFlush`).
 */
export function janelaRepresada(sessao: Pick<LinhaSessao, 'last_flush_at'>, agora = Date.now()): boolean {
  const bruto = (agora - new Date(sessao.last_flush_at).getTime()) / 1000
  return bruto > -(ADIANTAMENTO_DO_CHEFE_SEGUNDOS + 1) && bruto < PISO_DE_JANELA_SEGUNDOS
}

/**
 * FARM OFFLINE PAUSADO — chave temporaria, ligada a pedido do usuario.
 *
 * Com `true`, o intervalo que caracteriza AUSENCIA (acima de
 * LIMIAR_OFFLINE_SEGUNDOS) deixa de ser simulado: o jogador que volta depois de
 * horas fora nao recebe nada por esse tempo. Jogo AO VIVO nao e afetado — os
 * flushes de 30 em 30 segundos continuam creditando normalmente, porque ficam
 * abaixo do limiar.
 *
 * O TEMPO PARADO E DESCARTADO, nao acumulado. `last_flush_at` continua avancando
 * pra agora no claim, entao retomar nao paga uma divida represada. E a mesma
 * regra que este arquivo ja aplica ao teto de 6h logo acima ("creditar depois
 * daria ao jogador o direito de acumular semanas paradas e sacar tudo de uma
 * vez") — e, na pratica, evita que religar o farm despeje 6 horas de recompensa
 * na conta de todo mundo no mesmo instante.
 *
 * A pausa vive NO SERVIDOR porque e ele quem simula: desde a Fase D o cliente
 * so pede o resumo (ver useOfflineFarmOnBoot). Uma chave no cliente nao pausaria
 * nada — so esconderia o relatorio de um farm que aconteceu.
 *
 * PARA RETOMAR: trocar para `false` e republicar a Edge Function
 * (`npm run edge:publicar`). Nao basta mergear — o deploy dela e manual.
 */
export const FARM_OFFLINE_PAUSADO = true

/**
 * Quanto tempo de um intervalo bruto vira simulação de verdade (PH-495).
 *
 * EXPORTADA E PURA DE PROPÓSITO. Ela nasceu inline dentro de `aplicarFlush`, e
 * o teste que a cobria REESCREVIA a regra em vez de chamá-la — a sabotagem
 * (voltar ao descarte) passou verde nos 11 casos. Uma função de decisão que o
 * teste não consegue chamar não está testada; está descrita. É a mesma lição
 * que a PH-494 pagou hoje, com o `playerMapper`.
 *
 * A REGRA, e as duas direções que ela precisa segurar:
 *
 *   até LIMIAR_OFFLINE_SEGUNDOS   credita tudo (jogo ao vivo, cadência normal)
 *   acima, com o farm pausado     APARA no limiar — não descarta
 *   acima, com o farm religado    credita tudo, até MAX_SEGUNDOS_POR_FLUSH
 *
 * O aparo é o conserto e o teto é a guarda: uma janela de 25 minutos credita 2,
 * e uma de 6 horas também credita 2. Ninguém acumula tempo parado pra sacar
 * depois, e esconder a aba nunca rende mais do que jogar olhando.
 */
export function segundosACreditar(segundos: number): number {
  const offline = segundos > LIMIAR_OFFLINE_SEGUNDOS
  const aparado = offline && FARM_OFFLINE_PAUSADO
  return aparado ? Math.min(segundos, LIMIAR_OFFLINE_SEGUNDOS) : segundos
}

// LIMIAR_OFFLINE_SEGUNDOS vem do engine compartilhado (src/engine/simulation.ts)
// — o farm offline sem servidor (GameShell.tsx) precisa do MESMO limiar pra
// decidir `world.pessimista`, senao os dois caminhos discordam sobre o que
// conta como ausencia (PH-15).
//
// Acima disto, o intervalo e tratado como AUSENCIA (farm offline) e nao como
// jogo ao vivo. O cliente liquida de 30 em 30 segundos enquanto o jogador esta
// com o jogo aberto, entao 120s deixa folga confortavel pra um flush atrasado
// por rede sem ser confundido com ausencia.
//
// Isto e o que separa os dois regimes: offline roda em modo pessimista e ganha o
// piso de 50%; ao vivo roda normal e ALIMENTA a taxa que o piso usa de
// referencia. Ligar o modo pessimista em todo flush (como estava) penalizava
// quem estava jogando de verdade E destruia a propria referencia do piso.

export interface LinhaSessao {
  id: string
  user_id: string
  map_id: string
  poke_uid: string
  seed: number | string
  // Onde a sequencia de sorteio PAROU no ultimo flush. Distinto de `seed`, que e
  // so a origem imutavel da sessao — ver a migration
  // `sessao_guarda_o_estado_do_sorteio` pro bug que a ausencia disto causava.
  rng_state: number | string
  rng_draws: number | string
  last_flush_at: string
  simulated_seconds: number | string
  closed_at: string | null
  // Quando o flush em andamento comecou a simular/gravar; nulo fora disso. Ver
  // `aguardarFlushEmAndamento` — migration `marca_de_flush_em_andamento`.
  flushing_since: string | null
  // Progresso da sequencia do Campeao Lance. Mesma razao do `rng_state`: o
  // mundo e reconstruido a cada janela de flush, entao o que precisa
  // sobreviver e o PROGRESSO, nao o mundo. Sem isto a luta recomecava no
  // primeiro POKE dele a cada ~30s e era inganhavel — e agora ela e o portao
  // de metade do conteudo.
  sequence_index: number | string
  sequence_cleared: boolean
  /**
   * PH-307: HP do membro da sequencia em campo no fim da janela anterior.
   * Ausente (servidor antigo, coluna recem-criada) e `null` valem igual: sem
   * informacao, o membro nasce com HP cheio. `0` quer dizer "ja caiu, o indice
   * ainda nao avancou" — ver `ProgressoDaSessao.sequenceHp` no motor.
   *
   * Sem ele o dano sumia na borda de cada janela e o Lance era inganhavel pra
   * quem nao derrubasse um membro inteiro dentro de ~30 segundos.
   */
  sequence_hp?: number | string | null
  // Sala atual da hunt. `sala_chave` nula = a sessao ainda nao entrou em
  // nenhuma sala (hunt sem salas, ou primeira janela).
  sala_indice: number | string
  sala_chave: string | null
  sala_abates: number | string
  ciclos: number | string
  // PH-241/236: protetor pendente da sala atual — tabela dedicada
  // `sala_protetor`, nao mais colunas `boss_*` aqui (as 15 colunas antigas
  // saíram de `game_sessions` na migration do PH-241). Embutido via
  // PostgREST (`select=*,sala_protetor(*)`, ver appSessao.ts#sessaoAberta) —
  // objeto UNICO (nao array) porque `session_id` e PRIMARY KEY da tabela
  // filha. Ausente/`undefined` (INSERT sem embed, ex.: abertura de sessao
  // nova) tratado igual a `null` — sessao recem-criada nunca tem protetor.
  // Linha ausente == sem protetor ativo, mesma semantica do antigo
  // `boss_uid` nulo.
  sala_protetor?: LinhaSalaProtetor | null
}

/** PH-241: espelha as colunas de `sala_protetor` (uma linha por sessao, no maximo). */
export interface LinhaSalaProtetor {
  session_id: string
  uid: string
  species_id: string
  encounter_id: string
  level: number | string
  iv_hp: number | string
  iv_atk_fis: number | string
  iv_atk_esp: number | string
  iv_def: number | string
  iv_def_esp: number | string
  iv_speed: number | string
  rarity: string
  is_shiny: boolean
  nature: string | null
  trait: string | null
  hp_atual: number | string
  tipo: string
}

/**
 * PH-217/236/241: reconstroi o `ProtetorPendente` da linha da sessao (via
 * `sala_protetor` embutido) pra passar ao `buildMapWorld`, ou `null` quando
 * nao ha protetor pendente.
 *
 * Le o que `payloadDoProtetor` (abaixo) monta e `gravar_flush_de_sessao`
 * grava — mas NAO e round-trip simetrico: a RPC recebe jsonb camelCase
 * (`payloadDoProtetor`) e devolve colunas relacionais snake_case
 * (`LinhaSalaProtetor`, via `sala_protetor` embutido), porque uma vira
 * INSERT/UPDATE e a outra e SELECT de volta. Os `Number()` cobrem o
 * PostgREST devolver `numeric`/`int8` como string, igual ao resto de
 * `LinhaSessao`.
 */
export function protetorDaLinha(s: LinhaSessao): ProtetorPendente | null {
  const p = s.sala_protetor
  if (!p) return null
  return {
    uid: p.uid,
    speciesId: p.species_id,
    encounterId: p.encounter_id,
    level: Number(p.level),
    ivs: {
      hp: Number(p.iv_hp),
      atkFis: Number(p.iv_atk_fis),
      atkEsp: Number(p.iv_atk_esp),
      def: Number(p.iv_def),
      defEsp: Number(p.iv_def_esp),
      speed: Number(p.iv_speed),
    },
    rarity: p.rarity as ProtetorPendente['rarity'],
    isShiny: p.is_shiny,
    nature: (p.nature ?? undefined) as ProtetorPendente['nature'],
    trait: p.trait ?? undefined,
    hpAtual: Number(p.hp_atual),
  }
}

/**
 * PH-241: monta o payload jsonb de `p_protetor` pra `gravar_flush_de_sessao`
 * — `null` quando nao ha protetor (a funcao Postgres DELETA a linha de
 * `sala_protetor` nesse caso). `tipo` (Guardian/Lord) nao vem de
 * `ProtetorPendente` — precisa ser resolvido a parte por quem chama
 * (`protetorDaSala(world.sala)`, ver `simularSessao`), porque o motor nunca
 * guardou o proprio tipo no objeto persistido.
 */
/**
 * O que gravar em `sala_protetor` (PH-472): o protetor VIVO, ou o marcador do
 * que JA CAIU, ou nada.
 *
 * Os tres estados, e por que os tres precisam existir:
 *
 *     vivo (hpAtual > 0)   a janela seguinte recria fiel, sem re-sortear
 *     caido (hpAtual = 0)  a janela seguinte NAO recria, e a sala destrava
 *     null                 a sala nao pede protetor, ou trocou
 *
 * Antes disto o segundo e o terceiro eram o MESMO valor (`null` → a RPC deleta
 * a linha), e a ausencia da linha le igual a "nunca nasceu nesta sala":
 * `buildMapWorld` sorteava um protetor novo com HP cheio. Ver
 * `WorldState.protetorCaido`.
 *
 * O TIPO SAI DAQUI TAMBEM. `payloadDoProtetor` exige `tipo` (a coluna tem
 * `check (tipo in ('guardian','lord'))`), e `world.protetorPendente` nunca
 * carregou o proprio tipo — quem o re-deriva e `protetorDaSala`, que e pura.
 * No caso do caido a sala e a MESMA que travou pro protetor nascer, entao a
 * re-derivacao continua valendo: o tipo nao muda debaixo dele.
 */
export function payloadDoProtetorOuDoCaido(
  world: { protetorPendente: ProtetorPendente | null; protetorCaido: ProtetorPendente | null; sala: SalaAtiva | null; mapDef: { id: string } | null },
  tipoDoVivo: string | null,
): Record<string, unknown> | null {
  if (world.protetorPendente) return payloadDoProtetor(world.protetorPendente, tipoDoVivo)
  if (!world.protetorCaido) return null
  const tipo = protetorDaSala(world.sala, world.mapDef?.id ?? '')
  // Sem tipo a coluna recusaria a linha (`not null` + check). Nao acontece —
  // um protetor so cai numa sala que o pedia —, e por isso mesmo o caso nao
  // merece virar linha silenciosamente perdida.
  if (!tipo) return null
  return payloadDoProtetor({ ...world.protetorCaido, hpAtual: 0 }, tipo)
}

export function payloadDoProtetor(
  bp: ProtetorPendente | null, tipo: string | null,
): Record<string, unknown> | null {
  if (!bp) return null
  return {
    uid: bp.uid,
    speciesId: bp.speciesId,
    encounterId: bp.encounterId,
    level: bp.level,
    ivs: bp.ivs,
    rarity: bp.rarity,
    isShiny: bp.isShiny,
    nature: bp.nature ?? null,
    trait: bp.trait ?? null,
    hpAtual: bp.hpAtual,
    tipo,
  }
}

/**
 * PH-307: o que gravar em `game_sessions.sequence_hp` no fim desta janela.
 *
 * Vale tambem pro COVIL de lendario (23/12/2026): sem isto o lendario renascia
 * inteiro no servidor a cada janela, o jogador que "ja venceu" na tela seguia
 * apanhando e era derrotado, e luta de mais de ~30 s nunca terminava aqui.
 *
 *   `null` — hunt comum (nao ha o que guardar).
 *   `> 0`  — o membro em campo, com o HP em que a luta parou.
 *   `0`    — o membro deste indice CAIU e o indice ainda nao avancou (o avanco
 *            espera `respawnDelay`). E o valor que impede a proxima janela de
 *            ressuscita-lo inteiro e cobrar a mesma luta duas vezes.
 *
 * Mapa de sequencia tem `maxEnemies: 1` e `keepCorpses`, entao "o inimigo em
 * campo" e o unico vivo — o cadaver que fica na tela nao conta.
 */
export function hpDaSequencia(world: { mapDef?: { sequence?: string[]; encarada?: boolean; noRespawn?: boolean } | null; enemies: Array<{ poke: { hp: number } }> }): number | null {
  if (!world.mapDef?.sequence && !ehCovil(world.mapDef)) return null
  const vivo = world.enemies.find((e) => e.poke.hp > 0)
  return vivo ? Math.ceil(vivo.poke.hp) : 0
}

// Marca de flush mais velha que isto e tratada como lixo: a invocacao morreu no
// meio (limite de CPU da Edge Function, deploy, queda) e nunca limpou. Sem a
// expiracao, uma marca orfa faria TODO request seguinte esperar o tempo maximo.
const MARCA_DE_FLUSH_EXPIRA_MS = 30000
// Teto da espera. Estourar nao e erro: seguir em frente cai no CAS de
// `gravarEstado` (playerUpdatedAt) — que so falha (409) se AINDA houver
// colisao real, e nesse caso o chamador decide se tenta de novo.
const ESPERA_MAXIMA_POR_FLUSH_MS = 2500
const INTERVALO_DE_SONDAGEM_MS = 120

const dormir = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/**
 * Segura o request enquanto um flush do MESMO jogador ainda esta escrevendo.
 *
 * O CAS de `gravarEstado` (playerUpdatedAt) impede sobrescrita SILENCIOSA —
 * mas nao impede DESCARTE: `aplicarFlush` avanca `last_flush_at` no claim,
 * ANTES de simular, e so grava no fim. Se o CAS final perder a corrida (outro
 * request escreveu `players` no meio da simulacao), a excecao 409 propaga e a
 * simulacao inteira — ouro, XP, capturas de um intervalo real — e jogada fora
 * SEM que `last_flush_at` volte atras, entao aquele tempo nao credita em
 * flush nenhum. Esperar em vez de correr evita perder o trabalho: quem chega
 * depois so precisa ler o resultado do flush que ja estava terminando.
 */
export async function aguardarFlushEmAndamento(cfg: Config, userId: string): Promise<void> {
  const limite = Date.now() + ESPERA_MAXIMA_POR_FLUSH_MS
  for (;;) {
    const linhas = await selecionar<{ flushing_since: string }>(
      cfg,
      `game_sessions?user_id=eq.${userId}&flushing_since=not.is.null&select=flushing_since`,
    )
    const emAndamento = linhas.some(
      (l) => Date.now() - new Date(l.flushing_since).getTime() < MARCA_DE_FLUSH_EXPIRA_MS,
    )
    if (!emAndamento) return
    if (Date.now() >= limite) return
    await dormir(INTERVALO_DE_SONDAGEM_MS)
  }
}

/**
 * Estado carregado com a lista de POKEs que EXISTIAM no momento da leitura.
 *
 * O conjunto de ids nao e detalhe de implementacao: e o que permite `gravarEstado`
 * distinguir "este POKE sumiu do estado, apague a linha" de "esta linha nasceu
 * DEPOIS que eu li, nao e minha pra apagar". Sem isso, um snapshot velho apaga o
 * POKE que outro request acabou de comprar (ver o cabecalho de `gravarEstado`).
 */
export interface EstadoParaEscrita {
  estado: GameStateData
  pokeIdsNoLoad: Set<string>
  /**
   * As entregas do Mercado reivindicadas por ESTE request.
   *
   * Ficam expostas porque o claim e irreversivel do ponto de vista do banco: a
   * linha ja esta carimbada. Se a operacao abortar antes de gravar, elas TEM que
   * voltar pra fila — ver `devolverEntregas`. Quem usa `comEstadoParaEscrita`
   * ganha isso de graca.
   */
  entregas: LinhaEntrega[]
  /**
   * `players.updated_at` no momento desta leitura — CAS obrigatorio na
   * escrita final de `gravarEstado` (PH-5). Sem isso, duas acoes concorrentes
   * do mesmo jogador (duas abas, duplo clique, comprar+evoluir quase juntos)
   * leem o mesmo snapshot e a escrita que terminar por ultimo sobrescreve em
   * silencio o efeito da outra.
   */
  playerUpdatedAt: string
  /**
   * Se a mochila veio junto (ver `OpcoesDeLeitura`).
   *
   * `false` significa que `estado.bagPokes` NAO e a mochila do jogador: e so o
   * que esta janela adicionou a ela. Quem for mandar esse estado pro cliente
   * tem que avisar que ele e PARCIAL — senao o cliente troca a mochila inteira
   * por essa lista curta.
   */
  bagCarregada: boolean
  /**
   * Se a Pokedex veio junto (PH-186). Mesma ideia de `bagCarregada`, e pelo
   * mesmo motivo: ela e a maior leitura recorrente do jogo depois da mochila.
   *
   * `false` significa que `estado.pokedexKills` NAO e a Pokedex do jogador: sao
   * so os abates DESTA janela. Duas consequencias obrigatorias em `gravarEstado`:
   *
   *  - o diff de REMOCAO fica desligado (ele apagaria toda especie ausente do
   *    estado, ou seja, a colecao inteira);
   *  - a gravacao SOMA sobre o valor do banco em vez de sobrescrever (senao um
   *    POKE com 400 abates viraria 3).
   *
   * E quem mandar esse estado pro cliente tem que avisar que e parcial — igual
   * a mochila.
   */
  dexCarregada: boolean
  /**
   * As LINHAS CRUAS que este snapshot leu, guardadas pra `gravarEstado` poder
   * gravar so o que mudou.
   *
   * Sem baseline, todo flush reescrevia o conjunto inteiro: as linhas do time em
   * `pokemon_instances`, TODOS os itens, TODA a Pokedex e TODAS as regras de
   * auto-captura — 120 vezes por hora por jogador, mesmo numa janela em que o
   * jogador nao matou nada. E cada tabela dessas custa dois round-trips (o
   * select do diff de remocao e o upsert), o que fazia um flush parado custar o
   * mesmo que um flush cheio de abates.
   *
   * Guardado como linha, e nao como `PokeInstance`: `rowToPoke` recalcula campo
   * derivado na leitura (`unlockedAbilities`, `stats`) e e justamente esse
   * recalculo que atualiza a coluna quando o catalogo muda. Comparar objeto de
   * jogo congelaria essa atualizacao; comparar a linha ja mapeada nao.
   */
  linhasNoLoad: PlayerSnapshot
}

/**
 * Opcoes de leitura do snapshot.
 *
 * `comBag: false` e o que separa um flush de ~35 KB de um flush de MEGABYTES.
 *
 * O snapshot completo le `pokemon_instances` INTEIRA do jogador — inclusive a
 * mochila, que so cresce (auto-catch despeja tudo la e nada sai sozinho). Medido
 * em producao em 2026-08-17: uma conta com 5035 POKEs custava 3,23 MB POR
 * LEITURA, e o flush le a cada 30s (ou a cada 5s, quando `commitAgora` dispara
 * por level-up). Um unico jogador ativo queimava ~2 GB/h de egress; tres
 * jogadores estouraram 10x a cota do plano.
 *
 * A simulacao de hunt NAO precisa da mochila: o unico caminho que a toca durante
 * um flush e `addCapturedPoke`, que so faz `push`. Vender/soltar/mover POKE sao
 * RPC (`acoesRpc`/`mercadoRpc`), nao passam por aqui. Entao, no modo parcial:
 *
 *  - le so `location=eq.team` (5 linhas em vez de 5 mil);
 *  - `estado.bagPokes` comeca VAZIO e termina contendo apenas as capturas desta
 *    janela — que e exatamente o conjunto que precisa ser gravado;
 *  - `pokeIdsNoLoad` fica com os ids do time, entao o diff de remocao de
 *    `gravarEstado` nao alcanca (nem pode apagar) nenhuma linha da mochila.
 *
 * Quem PRECISA da mochila inteira: `/estado` (o cliente monta a tela da Mochila
 * com ela) e qualquer caminho que va decidir algo olhando POKE guardado.
 */
export interface OpcoesDeLeitura {
  comBag?: boolean
  /**
   * `comDex: false` tira a Pokedex do snapshot (PH-186).
   *
   * Mesma familia do `comBag`, e a segunda maior leitura recorrente do jogo:
   * `player_pokedex` era relida INTEIRA a cada flush — 21.126 leituras contra
   * 12.713 flushes em 24h, medido no log de producao em 26/08, e sozinha
   * respondia por praticamente todo o egress de PostgREST do projeto.
   *
   * Vale porque a simulacao NAO precisa dos totais: `recordPokedexKill` so
   * acumula, e quem le contagem (a Pokedex) e tela, nao motor. O que a
   * gravacao precisa saber — o total anterior das especies que MUDARAM — e lido
   * na hora de gravar, e sao 2 a 5 especies por janela em vez de centenas.
   *
   * Quem PRECISA da Pokedex inteira: `/estado` (o cliente monta a tela com ela)
   * e qualquer caminho que va decidir algo olhando contagem de abate.
   */
  comDex?: boolean
  /**
   * `comMissoes: true` le `player_missoes_reivindicadas` (20/10/2026).
   *
   * Desligado por padrao: o flush nao usa (ver o comentario em `lerSnapshot`).
   * So `/estado` liga — e o estado com que a pagina ABRE, e la nao existe lista
   * local pra `mesclarMissoes` unir. Sem isto toda Task reivindicada voltava a
   * aparecer como disponivel a cada recarga da pagina.
   */
  comMissoes?: boolean
}

// COLUNAS DO SNAPSHOT — pedidas uma a uma, e nao com `select=*` (PH-185).
//
// `select=*` custava caro no lugar mais quente do jogo: `player_pokedex` e
// relida INTEIRA a cada flush, e sozinha respondia por praticamente todo o
// egress de PostgREST do projeto — 21.126 leituras contra 12.713 flushes em
// 24h, medido no log de producao em 26/08. Cortar coluna que ninguem le tira
// 30% da pokedex (30.710 -> 21.510 bytes numa conta de 192 especies) e 31% dos
// itens, sem mudar comportamento nenhum.
//
// O QUE DECIDE ESTAS LISTAS, e por que elas nao podem encolher mais:
//
//  - `user_id` FICA, mesmo sendo constante e ja estar no filtro. `linhaIgual`
//    compara as chaves que a linha NOVA traz, e `gameStateTo*Rows` monta
//    `user_id` em todas. Sem ele no baseline toda linha pareceria diferente, e
//    o flush voltaria a gravar a tabela inteira — o oposto do que a PH-90
//    corrigiu.
//  - `player_items.locked` FICA: `snapshotToGameState` le essa coluna pra
//    montar `lockedItems`. Sem ela item trancado voltaria a ser vendavel, e em
//    silencio.
//  - `updated_at`/`created_at` SAEM: nenhum gerador de linha os produz, entao
//    `linhaIgual` nunca os consulta. Sao eles o grosso do que se corta aqui.
//
// `colunasDoSnapshot.test.ts` tranca isto: mexer no que `gameStateTo*Rows`
// monta sem acompanhar aqui deixa o teste vermelho.
export const COLUNAS_ITENS = 'user_id,item_id,quantity,locked'
export const COLUNAS_POKEDEX = 'user_id,species_id,normal_kills,shiny_kills'
export const COLUNAS_AUTO_CATCH = 'user_id,species_id,ball_item_id'

// Exportada (sem side-effect, ao contrario de `carregarEstadoParaEscrita`, que
// tambem reivindica entregas) pra permitir recarregar estado fresco no meio
// de uma escrita ja em andamento — usado pelo retry de `criarOrdem` (PH-8)
// quando o CAS final perde a corrida depois de um casamento real ja gravado.
export async function lerSnapshot(
  cfg: Config,
  userId: string,
  opcoes: OpcoesDeLeitura = {},
): Promise<EstadoParaEscrita> {
  return (await lerSnapshotNumaChamada(cfg, userId, opcoes, false)).snapshot
}

export interface RespostaDoSnapshot {
  player: PlayerSnapshot['player'] | null
  pokemon: PlayerSnapshot['pokemon']
  items: PlayerSnapshot['items']
  pokedex: PlayerSnapshot['pokedex']
  autoCatchRules: PlayerSnapshot['autoCatchRules']
  especialidades: PlayerSnapshot['especialidades']
  missoesReivindicadas: PlayerSnapshot['missoesReivindicadas']
  ovos: OvoRow[]
  contratosEntregues: number
  entregas: LinhaEntrega[]
}

/**
 * Auditoria de consumo (14/12/2026): as 7 leituras do snapshot + a
 * reivindicacao das entregas saiam como 8 requests REST, e cada uma vira uma
 * linha de log no Supabase. Agora e UMA RPC (`ler_snapshot_do_flush`) que
 * devolve as mesmas colunas de antes (ver COLUNAS_* acima e a migration
 * 20261214120000). `comBag`/`comDex`/`comMissoes` continuam valendo — sao
 * repassados e o banco so monta o que foi pedido.
 */
async function lerSnapshotNumaChamada(
  cfg: Config,
  userId: string,
  opcoes: OpcoesDeLeitura,
  reivindicar: boolean,
  // O que `abrir_janela_do_flush` ja leu junto do claim: poupa a chamada.
  jaLido?: RespostaDoSnapshot,
): Promise<{ snapshot: EstadoParaEscrita; entregas: LinhaEntrega[] }> {
  const comBag = opcoes.comBag !== false
  const comDex = opcoes.comDex !== false
  const comMissoes = opcoes.comMissoes === true
  const r = jaLido ?? await chamarRpc<RespostaDoSnapshot>(cfg, 'ler_snapshot_do_flush', {
    p_user: userId, p_com_bag: comBag, p_com_dex: comDex, p_com_missoes: comMissoes, p_reivindicar: reivindicar,
  })
  const player = r?.player ? [r.player] : []
  const { pokemon = [], items = [], pokedex = [], autoCatchRules = [], especialidades = [], missoesReivindicadas = [], ovos = [] } = r ?? {}
  const contratosEntregues = { length: Number(r?.contratosEntregues ?? 0) }
  const entregas = r?.entregas ?? []
  if (!player[0]) throw new ErroHttp(404, 'jogador sem linha em `players`')
  // `missoesReivindicadas` fica vazio de proposito (fora de `/estado`, ver
  // `comMissoes`), ao contrario de
  // `especialidades` (PH-198): missao nunca muda calculo de combate, so paga
  // gold via `reivindicar_missao` (RPC de menu, fora da resimulacao) — a
  // resimulacao de sessao nunca le nem escreve este campo, so precisa dele
  // presente pro tipo `GameStateData` fechar.
  //
  // CUIDADO (PH-265): esta lista vazia VIAJA pro cliente dentro de `estado`, e
  // por um tempo ela APAGAVA a lista de la. Um flush a cada 30s fazia a tela de
  // Tasks voltar a mostrar como disponivel uma missao ja reivindicada, e o
  // clique seguinte batia na RPC com "Missao ja reivindicada". Quem defende
  // disso e `mesclarMissoes` (src/data/remote/autoridade.ts): no cliente a
  // lista de missoes e UNIAO, nunca substituicao. Se um dia esta rota passar a
  // ler a tabela, aquela uniao continua correta — a chave so entra.
  const linhasNoLoad: PlayerSnapshot = {
    player: player[0], pokemon, items, pokedex, autoCatchRules, especialidades, missoesReivindicadas, ovos,
  }
  const estado = snapshotToGameState(linhasNoLoad, defaultGameStateData())
  estado.contratosEntregues = contratosEntregues.length
  return {
    entregas,
    snapshot: {
      estado,
      pokeIdsNoLoad: new Set(pokemon.map((p) => p.id)),
      entregas: [],
      playerUpdatedAt: player[0].updated_at,
      bagCarregada: comBag,
      dexCarregada: comDex,
      linhasNoLoad,
    },
  }
}

export async function carregarEstado(
  cfg: Config,
  userId: string,
  opcoes: OpcoesDeLeitura = {},
): Promise<GameStateData> {
  return (await lerSnapshot(cfg, userId, opcoes)).estado
}

/**
 * Como `carregarEstado`, mas tambem REIVINDICA as entregas pendentes do
 * Mercado e as soma ao estado devolvido.
 *
 * So pode ser usada por quem VAI GRAVAR o estado em seguida: a reivindicacao
 * carimba a linha como entregue, entao um caminho que carregue e nao grave
 * perderia o credito. Por isso `/sessao/abrir` (que so valida a intencao)
 * continua usando `carregarEstado` cru.
 */
export async function carregarEstadoParaEscrita(
  cfg: Config,
  userId: string,
  opcoes: OpcoesDeLeitura = {},
  jaLido?: RespostaDoSnapshot,
): Promise<EstadoParaEscrita> {
  const { snapshot, entregas } = await lerSnapshotNumaChamada(cfg, userId, opcoes, true, jaLido)
  if (entregas.length) aplicarEntregasNoEstado(snapshot.estado, entregas)
  snapshot.entregas = entregas
  return snapshot
}

/**
 * Carrega o estado pra escrita, roda `fn`, e DEVOLVE as entregas se `fn` abortar.
 *
 * Este embrulho existe porque a versao "carregue e lembre de tratar o erro" ja
 * falhou na pratica em TODOS os call sites de uma vez: nenhum tinha try/catch, e
 * qualquer 409 (o erro mais comum do jogo — ouro insuficiente, item travado,
 * POKE indisponivel) apagava o que o jogador tinha recebido no Mercado. Com o
 * embrulho, esquecer o tratamento deixa de ser possivel: quem carrega, carrega
 * por aqui.
 */
export async function comEstadoParaEscrita<T>(
  cfg: Config,
  userId: string,
  fn: (ctx: EstadoParaEscrita) => Promise<T>,
  // So o proprio flush passa `esperarFlush: false`: ele E o dono da marca,
  // entao esperaria por si mesmo ate o teto. E so ele passa `comBag: false` —
  // ver `OpcoesDeLeitura`.
  opcoes: { esperarFlush?: boolean; jaLido?: RespostaDoSnapshot } & OpcoesDeLeitura = {},
): Promise<T> {
  if (opcoes.esperarFlush !== false) await aguardarFlushEmAndamento(cfg, userId)
  const ctx = await carregarEstadoParaEscrita(cfg, userId, { comBag: opcoes.comBag, comDex: opcoes.comDex, comMissoes: opcoes.comMissoes }, opcoes.jaLido)
  try {
    return await fn(ctx)
  } catch (erro) {
    await devolverEntregas(cfg, ctx.entregas)
    throw erro
  }
}

interface LinhaLocalizacao {
  id: string
  user_id: string
  location: string
}

/**
 * Grava o snapshot do jogador nas cinco tabelas.
 *
 * `pokeIdsNoLoad` (os ids que existiam quando ESTE estado foi lido) e o que
 * impede um snapshot velho de destruir POKE que mudou de dono no meio do
 * caminho. Duas regras, e as duas vieram de bug real de duplicacao/sumico:
 *
 *  - So APAGA linha que este snapshot conhecia. Uma linha criada depois da
 *    leitura (o POKE que o jogador acabou de comprar no Mercado, num request
 *    paralelo) nao esta no conjunto — antes ela caia no diff de remocao e o
 *    comprador pagava por um POKE que sumia.
 *  - So GRAVA linha que AINDA e deste jogador e ainda esta em team/bag. Sem
 *    isso, o upsert (que escreve `user_id` e `location` a partir do estado em
 *    memoria) ressuscitava o POKE recem-anunciado de volta pra mochila — com o
 *    anuncio ainda de pe, ou seja, o mesmo POKE em dois lugares — e revertia
 *    pro vendedor um POKE que o comprador ja tinha pago.
 */
// Mensagem do CAS de `gravarEstado` — exportada pra `aplicarFlush` poder
// identificar ESTE 409 especifico (colisao efemera, seguro retentar) e nao
// confundir com qualquer outro 409 do jogo (ouro insuficiente, item travado).
export const CONFLITO_ESCRITA_JOGADOR = 'outro comando em andamento — tente de novo'

/**
 * Duas linhas do banco dizem a mesma coisa?
 *
 * Compara so as chaves que a linha NOVA traz: o tipo `Insert` omite coluna com
 * default (`created_at`, `updated_at`), e exigir igualdade nelas faria toda
 * linha parecer diferente — que e exatamente o comportamento que este diff
 * existe pra evitar.
 *
 * Em caso de duvida o resultado e `false` (grava). Um falso "mudou" custa uma
 * escrita a mais; um falso "nao mudou" perde progresso.
 */
function linhaIgual(nova: Record<string, unknown>, atual: Record<string, unknown> | undefined): boolean {
  if (!atual) return false
  for (const [chave, valor] of Object.entries(nova)) {
    const antes = atual[chave]
    if (valor === antes) continue
    // `null` e `undefined` significam a mesma coisa aqui: o PostgREST devolve
    // `null` na coluna vazia e o mapper as vezes omite a chave.
    if (valor == null && antes == null) continue
    if (typeof valor === 'object' || typeof antes === 'object') {
      // Array (`unlocked_abilities`) e jsonb (`disabled_abilities`, configs de
      // auto). JSON.stringify e comparacao por FORMA, entao ordem de array e de
      // chave importa — pro dado deste jogo as duas sao estaveis (o mapper monta
      // sempre na mesma ordem), e onde nao forem o efeito e gravar a mais.
      if (JSON.stringify(valor) === JSON.stringify(antes)) continue
      return false
    }
    return false
  }
  return true
}

/**
 * Só as linhas que mudaram em relacao ao baseline — o que de fato precisa subir.
 *
 * POR QUE ISTO EXISTE (PH-90)
 *
 * O diff antes era so por TABELA: bastava uma linha diferente pra reescrever
 * todas. Como a Pokedex guarda contagem de abates, matar UM mob mudava uma
 * contagem e regravava a dex inteira — 104 linhas pra registrar 1 abate no
 * jogador com a dex maior. Medido em producao: 484.746 escritas em
 * `player_pokedex` contra 13.045 em `players`, a tabela principal. Mesma coisa
 * em `player_items`, onde cada pocao consumida reescrevia o inventario todo.
 *
 * `undefined` = nao ha baseline (chamador antigo, ou leitura que nao guardou as
 * linhas). Sem baseline nao da pra saber o que mudou, entao devolve tudo — o
 * mesmo fallback conservador de antes.
 *
 * Linha nova (sem par no baseline) entra: `linhaIgual(nova, undefined)` e
 * false. Linha REMOVIDA nao aparece aqui — quem cuida disso e o diff de
 * remocao de cada bloco, que compara contra o que o banco tem agora.
 */
// DOIS parametros de tipo, e nao um (PH-184). `novas` sao linhas de ESCRITA
// (`Insert`, com `user_id`); `atuais` sao as linhas LIDAS no load — e desde a
// PH-184 a leitura de `pokemon_instances` traz MENOS colunas que a escrita.
// Exigir o mesmo tipo dos dois lados amarrava um ao outro sem motivo: a
// comparacao e estrutural e por chave, e nunca precisou que as duas formas
// coincidissem.
function linhasQueMudaram<T extends Record<string, unknown>, A extends Record<string, unknown>>(
  novas: T[],
  atuais: A[] | undefined,
  chaveDe: (linha: T | A) => string,
): T[] {
  if (!atuais) return novas
  const porChave = new Map(atuais.map((l) => [chaveDe(l), l]))
  return novas.filter((nova) => !linhaIgual(nova, porChave.get(chaveDe(nova))))
}

/** Nada mudou nesta tabela: mesmas chaves, e nenhuma linha diferente. */
function tabelaIntacta<T extends Record<string, unknown>, A extends Record<string, unknown>>(
  novas: T[],
  atuais: A[] | undefined,
  chaveDe: (linha: T | A) => string,
): boolean {
  // `undefined` = nao ha baseline (chamador antigo, ou leitura que nao guardou
  // as linhas). Sem baseline nao ha como afirmar que nada mudou.
  if (!atuais) return false
  // Contagem diferente ja resolve: sobrou ou faltou linha em relacao ao load.
  if (novas.length !== atuais.length) return false
  return linhasQueMudaram(novas, atuais, chaveDe).length === 0
}

export async function gravarEstado(
  cfg: Config,
  userId: string,
  estado: GameStateData,
  pokeIdsNoLoad: Set<string>,
  playerUpdatedAtEsperado: string,
  linhasNoLoad?: PlayerSnapshot,
  dexCarregada = true,
  /**
   * So o flush manda: fecha a janela na MESMA transacao da gravacao
   * (`gravar_e_fechar_janela`, migration 20261224200000), uma ida a menos.
   * O retorno sao as conquistas que fecharam.
   */
  fechamento?: FechamentoDaJanela,
): Promise<string[]> {
  // Sem baseline nao da pra montar o diff sem ler o banco: caminho antigo.
  if (!linhasNoLoad) {
    await gravarEstadoLegado(cfg, userId, estado, pokeIdsNoLoad, playerUpdatedAtEsperado, linhasNoLoad, dexCarregada)
    if (!fechamento) return []
    if (fechamento.p_hall) {
      await inserir(cfg, 'hall_da_fama', { user_id: userId, conquista: fechamento.p_hall }, { upsert: 'user_id,conquista' })
    }
    const { p_hall: _hall, ...janela } = fechamento
    const novas = await chamarRpc<string[] | null>(cfg, 'fechar_janela_do_flush', { p_user: userId, ...janela })
    return Array.isArray(novas) ? novas : []
  }
  // Auditoria de consumo (14/12/2026): CAS + todas as linhas numa RPC so
  // (`gravar_estado_completo`, migration 20261214140000), numa transacao so.
  // O diff continua sendo calculado aqui; as checagens que antes pediam uma
  // releitura (POKE ainda e meu e esta em team/bag?) rodam dentro do banco.
  const ops: Record<string, Record<string, unknown[]>> = {}

  const linhasPoke = gameStateToPokemonRows(userId, estado)
  if (!tabelaIntacta(linhasPoke, linhasNoLoad.pokemon, (l) => String(l.id))) {
    const idsAgora = new Set(linhasPoke.map((l) => l.id).filter((id): id is string => id != null))
    ops.pokes = {
      remover: [...pokeIdsNoLoad].filter((id) => !idsAgora.has(id)),
      gravar: linhasQueMudaram(linhasPoke, linhasNoLoad.pokemon, (l) => String(l.id)).map((l) => ({ ...l, origem: 'captura' })),
    }
  }

  const todosItens = gameStateToItemRows(userId, estado)
  const creditosDeTm = todosItens.filter((l) => l.item_id?.startsWith('tm_')).map((item) => ({
    item, delta: Number(item.quantity) - (linhasNoLoad.items.find((l) => l.item_id === item.item_id)?.quantity ?? 0),
  })).filter((c) => c.delta > 0)
  const linhasItens = todosItens.filter((l) => !l.item_id?.startsWith('tm_'))
  const itensComunsNoLoad = linhasNoLoad.items.filter((l) => !l.item_id.startsWith('tm_'))
  if (!tabelaIntacta(linhasItens, itensComunsNoLoad, (l) => String(l.item_id))) {
    const agora = new Set(linhasItens.map((l) => l.item_id))
    ops.itens = {
      remover: itensComunsNoLoad.map((l) => l.item_id).filter((id) => !agora.has(id)),
      gravar: linhasQueMudaram(linhasItens, itensComunsNoLoad, (l) => String(l.item_id)),
    }
  }

  const linhasDex = gameStateToPokedexRows(userId, estado)
  if (!dexCarregada) {
    if (linhasDex.length > 0) ops.dex = { somar: linhasDex }
  } else if (!tabelaIntacta(linhasDex, linhasNoLoad.pokedex, (l) => String(l.species_id))) {
    const agora = new Set(linhasDex.map((l) => l.species_id))
    ops.dex = {
      remover: linhasNoLoad.pokedex.map((l) => l.species_id).filter((id) => !agora.has(id)),
      gravar: linhasQueMudaram(linhasDex, linhasNoLoad.pokedex, (l) => String(l.species_id)),
    }
  }

  const linhasAuto = gameStateToAutoCatchRuleRows(userId, estado)
  if (!tabelaIntacta(linhasAuto, linhasNoLoad.autoCatchRules, (l) => String(l.species_id))) {
    const agora = new Set(linhasAuto.map((l) => l.species_id))
    ops.auto = {
      remover: linhasNoLoad.autoCatchRules.map((l) => l.species_id).filter((id) => !agora.has(id)),
      gravar: linhasQueMudaram(linhasAuto, linhasNoLoad.autoCatchRules, (l) => String(l.species_id)),
    }
  }

  const resultado = await chamarRpc<{
    ok: boolean; conflito?: boolean; updatedAt?: string
    dexSomada?: { species_id: string; normal_kills: number; shiny_kills: number }[]
    novas?: string[] | null
  }>(cfg, fechamento ? 'gravar_e_fechar_janela' : 'gravar_estado_completo', {
    p_user: userId,
    p_patch: gameStateToPlayerRow(userId, estado),
    p_updated_at_esperado: playerUpdatedAtEsperado,
    p_ops: ops,
    ...fechamento,
  })
  if (!resultado?.ok) throw new ErroHttp(409, CONFLITO_ESCRITA_JOGADOR)
  for (const l of resultado.dexSomada ?? []) {
    estado.pokedexKills[l.species_id] = { normal: Number(l.normal_kills), shiny: Number(l.shiny_kills) }
  }
  // TM: credito idempotente por origem (raro — so quando caiu TM na janela).
  for (const { item, delta } of creditosDeTm) {
    await chamarRpc(cfg, 'creditar_drop_tm', {
      p_user_id: userId, p_item_id: item.item_id, p_qtd: delta, p_origem: playerUpdatedAtEsperado,
    })
  }
  return Array.isArray(resultado.novas) ? resultado.novas : []
}

/** Argumentos de `gravar_e_fechar_janela` alem dos da gravacao. */
interface FechamentoDaJanela {
  p_sessao: Record<string, unknown>
  p_abates_ovos: number
  p_contadores: Record<string, unknown>
  /** Conquista do Hall da Fama ganha nesta janela, ou `null`. */
  p_hall: string | null
}

async function gravarEstadoLegado(
  cfg: Config,
  userId: string,
  estado: GameStateData,
  pokeIdsNoLoad: Set<string>,
  playerUpdatedAtEsperado: string,
  /**
   * As linhas que a leitura viu (`EstadoParaEscrita.linhasNoLoad`). Ausente =
   * sem baseline, e ai o comportamento e o de sempre: reescreve tudo.
   */
  linhasNoLoad?: PlayerSnapshot,
  /**
   * `EstadoParaEscrita.dexCarregada` (PH-186). Ausente = `true`, o comportamento
   * de sempre — chamador que nao sabe da Pokedex parcial nunca cai no caminho
   * novo por acidente.
   */
  dexCarregada = true,
): Promise<void> {
  // CAS na linha de `players`: sem isso, duas acoes concorrentes do mesmo
  // jogador (duas abas, duplo clique, comprar+evoluir quase juntos) leem o
  // mesmo snapshot e a escrita que terminar por ultimo sobrescreve em
  // silencio o efeito da outra — mesma classe de bug que PH-3 corrigiu no
  // Mercado, aqui na linha do jogador (PH-5). `updated_at` e mantido pelo
  // trigger `players_set_updated_at`: todo UPDATE bem sucedido (nosso ou de
  // outro request concorrente) sempre avanca a versao.
  //
  // PH-67: RPC em vez de PATCH cru. Um PATCH direto no REST nunca disputava o
  // `pg_advisory_xact_lock` que as RPCs de acao (comprar/vender/etc) passaram
  // a tomar — duas transacoes HTTP separadas, nenhuma pedindo o mesmo lock,
  // colisao efemera batendo 409 sem nenhuma das duas estar "errada". A RPC
  // `gravar_progresso` pega o MESMO lock por usuario antes do CAS, entao
  // agora as duas familias de escrita realmente se serializam.
  const resultado = await chamarRpc<{ ok: boolean; conflito?: boolean; updatedAt?: string }>(
    cfg,
    'gravar_progresso',
    {
      p_user_id: userId,
      p_patch: gameStateToPlayerRow(userId, estado),
      p_updated_at_esperado: playerUpdatedAtEsperado,
    },
  )
  if (!resultado.ok) throw new ErroHttp(409, CONFLITO_ESCRITA_JOGADOR)

  // DEPOIS do CAS as quatro tabelas sao independentes — cada bloco abaixo so
  // toca a propria tabela (e o unico trigger cruzado, `contar_evolucao`, escreve
  // em `player_contador`, que nenhum outro bloco toca). Rodavam em serie: ~8
  // round-trips de 45-155 ms cada pelo gateway, a maior fatia do flush
  // (p50 1,66 s medido em 02/11/2026). Em paralelo o tempo e o do bloco mais
  // lento. `allSettled` e nao `all`: a resposta so sai depois que TODA escrita
  // terminou, mesmo quando uma falha — responder com escrita ainda em voo
  // deixaria o cliente reler um estado pela metade.
  const tarefas: Promise<void>[] = []

  tarefas.push((async () => {
    const linhasPoke = gameStateToPokemonRows(userId, estado)
    // JANELA SEM NADA PRA GRAVAR: sai antes dos dois round-trips (o select do
    // diff de remocao e o upsert). Isto e o caso COMUM num jogo idle — POKE
    // desmaiado, inimigo ainda nascendo, jogador parado no Hospital — e antes
    // custava exatamente o mesmo que uma janela cheia de abates.
    const pokeIntacto = tabelaIntacta(linhasPoke, linhasNoLoad?.pokemon, (l) => String(l.id))
    if (!pokeIntacto) {
      // `id` e opcional so no tipo `Insert` (coluna tem default no banco) — aqui
      // sempre vem preenchido, o proprio POKE que o gerou.
      const idsAgora = new Set(linhasPoke.map((l) => l.id).filter((id): id is string => id != null))
      // Uma leitura so, cobrindo o que eu conhecia e o que estou tentando gravar.
      const idsDeInteresse = [...new Set([...pokeIdsNoLoad, ...idsAgora])]
      const atuais: LinhaLocalizacao[] = []
      for (const lote of porLotesDeId(idsDeInteresse)) {
        atuais.push(
          ...(await selecionarTudo<LinhaLocalizacao>(
            cfg,
            `pokemon_instances?id=in.(${lote.join(',')})&select=id,user_id,location`,
          )),
        )
      }
      const porId = new Map(atuais.map((l) => [l.id, l]))
      const aindaMeu = (l: LinhaLocalizacao | undefined): boolean =>
        l != null && l.user_id === userId && (l.location === 'team' || l.location === 'bag')

      const remover = [...pokeIdsNoLoad].filter((id) => !idsAgora.has(id) && aindaMeu(porId.get(id)))
      for (const lote of porLotesDeId(remover)) {
        await apagar(cfg, `pokemon_instances?user_id=eq.${userId}&id=in.(${lote.join(',')})`)
      }
      // Duas condicoes, e as duas importam. "Mudou" (PH-90) evita reescrever os
      // outros POKE da equipe porque um deles ganhou EXP. "Ainda e meu" evita
      // ressuscitar POKE que ja foi vendido/transferido entre a leitura e agora.
      // Linha sem par no banco e POKE novo (captura, inicial, compra) — grava.
      const gravarPoke = linhasQueMudaram(linhasPoke, linhasNoLoad?.pokemon, (l) => String(l.id))
        .filter((l) => {
          const atual = porId.get(String(l.id))
          return atual == null || aindaMeu(atual)
        })
      // `origem: 'captura'` em TODA linha, e nao so nas novas: o servidor de
      // sessoes so CRIA POKE por captura (entregas do Mercado sao ouro/item), e
      // numa linha que ja existe o trigger `origem_do_poke` mantem a origem que
      // ela tinha — migration 20261014120000. Fica FORA de `linhasQueMudaram` de
      // proposito: o load traz a origem do banco, e comparar contra ela faria toda
      // linha parecer mudada a cada flush.
      if (gravarPoke.length) {
        await inserir(cfg, 'pokemon_instances', gravarPoke.map((l) => ({ ...l, origem: 'captura' })), { upsert: 'id' })
      }
    }
  })())

  tarefas.push((async () => {
    const todosItens = gameStateToItemRows(userId, estado)
    // TM só entra pela simulação como drop. Consumo/venda/negociação são RPCs.
    // Somar o delta evita apagar ou sobrescrever uma compra concorrente (PH-513).
    for (const item of todosItens.filter(l => l.item_id?.startsWith('tm_'))) {
      const anterior = linhasNoLoad?.items.find(l => l.item_id === item.item_id)?.quantity ?? 0
      const delta = Number(item.quantity) - anterior
      if (delta > 0) {
        if (!linhasNoLoad) throw new Error('Crédito de TM exige baseline do snapshot')
        await chamarRpc(cfg, 'creditar_drop_tm', {
          p_user_id: userId, p_item_id: item.item_id, p_qtd: delta,
          p_origem: playerUpdatedAtEsperado,
        })
      }
    }
    const linhasItens = todosItens.filter(l => !l.item_id?.startsWith('tm_'))
    const itensComunsNoLoad = linhasNoLoad?.items.filter(l => !l.item_id.startsWith('tm_'))
    // Mesmo diff de remocao que `pokemon_instances` acima. Sem ele, um item
    // consumido ate exatamente 0 (e nao travado) some de `estado.items` mas a
    // linha velha continua no banco — o upsert so toca as chaves presentes, nunca
    // apaga. Efeito real: 20 Stones gastas numa evolucao especial voltavam a 20 no
    // reload (evolucao especial de graca), e qualquer pocao/bola zerada
    // ressuscitava. `gameStateToItemRows` ja preserva itens travados com
    // quantidade 0, entao esses continuam na lista e nao sao removidos.
    if (!tabelaIntacta(linhasItens, itensComunsNoLoad, (l) => String(l.item_id))) {
      const itemIdsAgora = new Set(linhasItens.map((l) => l.item_id))
      // A BASELINE DO LOAD, quando existe, e nao uma releitura: `lerSnapshot` ja
      // leu a tabela inteira (o mesmo vale pra Pokedex completa e auto-catch
      // abaixo). Reler custava um GET por tabela a cada flush e ainda apagava
      // linha criada por RPC concorrente depois do load, que o estado desta
      // janela nunca viu.
      const itensNoBanco = linhasNoLoad?.items ?? await selecionarTudo<{ item_id: string }>(cfg, `player_items?user_id=eq.${userId}&select=item_id`)
      const removerItens = itensNoBanco.map((l) => l.item_id).filter((id) => !id.startsWith('tm_') && !itemIdsAgora.has(id))
      for (const lote of porLotesDeId(removerItens)) {
        await apagar(cfg, `player_items?user_id=eq.${userId}&item_id=in.(${lote.join(',')})`)
      }
      const itensMudados = linhasQueMudaram(linhasItens, itensComunsNoLoad, (l) => String(l.item_id))
      if (itensMudados.length) await inserir(cfg, 'player_items', itensMudados, { upsert: 'user_id,item_id' })
    }
  })())

  // Mesmo diff de remocao das duas tabelas acima. Sem ele, `reiniciarJogo`
  // apagava POKEs e itens mas a Pokedex sobrevivia inteira — a conta "zerada"
  // voltava com todos os abates registrados.
  tarefas.push((async () => {
    const linhasDex = gameStateToPokedexRows(userId, estado)
    if (!dexCarregada) {
      // POKEDEX PARCIAL (PH-186) — `estado.pokedexKills` tem SO os abates desta
      // janela, porque `lerSnapshot` nao leu a tabela. Dois desvios obrigatorios,
      // e os dois falham em silencio se forem esquecidos:
      //
      //  1. NADA de diff de remocao. `removerDex` apaga toda especie que o estado
      //     nao tem — com estado parcial isso e a colecao inteira do jogador. Nao
      //     da 502, nao loga: some. Mesma razao pela qual `pokeIdsNoLoad` escopa o
      //     diff dos POKE quando a mochila nao veio.
      //  2. SOMAR sobre o banco, nao sobrescrever. Escrita absoluta com o valor da
      //     janela transformaria 400 abates em 3.
      //
      // A leitura aqui e proporcional ao que MUDOU (2 a 5 especies numa janela
      // tipica), nao ao tamanho da colecao — e uma janela sem abate nenhum nao le
      // nada, porque `linhasDex` vem vazia. E esse o ganho inteiro da issue.
      if (linhasDex.length > 0) {
        const base = new Map<string, { normal: number; shiny: number }>()
        for (const lote of porLotesDeId(linhasDex.map((l) => String(l.species_id)))) {
          const atuais = await selecionarTudo<{ species_id: string; normal_kills: number; shiny_kills: number }>(
            cfg,
            `player_pokedex?user_id=eq.${userId}&species_id=in.(${lote.join(',')})&select=species_id,normal_kills,shiny_kills`,
          )
          for (const l of atuais) base.set(l.species_id, { normal: Number(l.normal_kills), shiny: Number(l.shiny_kills) })
        }
        const somadas = linhasDex.map((l) => {
          const anterior = base.get(String(l.species_id)) ?? { normal: 0, shiny: 0 }
          return {
            ...l,
            normal_kills: anterior.normal + Number(l.normal_kills),
            shiny_kills: anterior.shiny + Number(l.shiny_kills),
          }
        })
        await inserir(cfg, 'player_pokedex', somadas, { upsert: 'user_id,species_id' })
        // O estado devolvido ao cliente passa a levar o TOTAL, nao o incremento.
        // E o que torna a resposta idempotente: a camada de retry do cliente ja
        // reaplicou payload e duplicou captura uma vez neste projeto (ver o filtro
        // de `idsNovos` em `aplicarEstadoDoServidor`). Total absoluto reaplicado
        // duas vezes da o mesmo numero; incremento dobraria.
        for (const l of somadas) {
          estado.pokedexKills[String(l.species_id)] = { normal: l.normal_kills, shiny: l.shiny_kills }
        }
      }
    } else if (!tabelaIntacta(linhasDex, linhasNoLoad?.pokedex, (l) => String(l.species_id))) {
      const dexIdsAgora = new Set(linhasDex.map((l) => l.species_id))
      const dexNoBanco = linhasNoLoad?.pokedex ?? await selecionarTudo<{ species_id: string }>(cfg, `player_pokedex?user_id=eq.${userId}&select=species_id`)
      const removerDex = dexNoBanco.map((l) => l.species_id).filter((id) => !dexIdsAgora.has(id))
      for (const lote of porLotesDeId(removerDex)) {
        await apagar(cfg, `player_pokedex?user_id=eq.${userId}&species_id=in.(${lote.join(',')})`)
      }
      const dexMudada = linhasQueMudaram(linhasDex, linhasNoLoad?.pokedex, (l) => String(l.species_id))
      if (dexMudada.length) await inserir(cfg, 'player_pokedex', dexMudada, { upsert: 'user_id,species_id' })
    }
  })())

  // `player_auto_catch_rules` NUNCA era gravada: `carregarEstado` a lia,
  // `gameStateToAutoCatchRuleRows` existia sem nenhum call site, e o mapper de
  // `players` nao carrega essas regras (as outras tres configs de auto sao JSONB
  // na propria linha, esta e tabela). Resultado: a regra "capturar Dratini com
  // Ultra Ball" era aceita pela acao `configurarAuto`, entrava na simulacao do
  // request corrente e desaparecia no proximo load — e sobrevivia a um reset.
  //
  // Upsert + diff de remocao (mesmo padrao das tres tabelas acima), e NAO
  // apaga-tudo-e-insere como era antes. A versao antiga dava 502 ("falha ao
  // falar com o banco") em toda concorrencia: a tabela tem UNIQUE
  // (user_id, species_id), e dois requests do mesmo jogador intercalando
  // DELETE/DELETE/INSERT/INSERT faziam o segundo INSERT violar a constraint.
  // Medido: com 8 regras configuradas, 33 de 48 GET /estado concorrentes
  // voltaram 502 (erro real: 'duplicate key value violates unique constraint
  // "player_auto_catch_rules_user_id_species_id_key"'). A identidade da regra
  // e o proprio par (especie, bola) — a chave estavel que faltava era
  // exatamente a constraint.
  tarefas.push((async () => {
    const linhasAuto = gameStateToAutoCatchRuleRows(userId, estado)
    if (!tabelaIntacta(linhasAuto, linhasNoLoad?.autoCatchRules, (l) => String(l.species_id))) {
      const especiesAgora = new Set(linhasAuto.map((l) => l.species_id))
      const autoNoBanco = linhasNoLoad?.autoCatchRules ?? await selecionarTudo<{ species_id: string }>(
        cfg, `player_auto_catch_rules?user_id=eq.${userId}&select=species_id`,
      )
      const removerAuto = autoNoBanco.map((l) => l.species_id).filter((id) => !especiesAgora.has(id))
      for (const lote of porLotesDeId(removerAuto)) {
        await apagar(cfg, `player_auto_catch_rules?user_id=eq.${userId}&species_id=in.(${lote.join(',')})`)
      }
      const autoMudadas = linhasQueMudaram(linhasAuto, linhasNoLoad?.autoCatchRules, (l) => String(l.species_id))
      if (autoMudadas.length) {
        await inserir(cfg, 'player_auto_catch_rules', autoMudadas, { upsert: 'user_id,species_id' })
      }
    }
  })())

  const falha = (await Promise.allSettled(tarefas)).find((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (falha) throw falha.reason
}

export interface ResultadoFlush {
  segundosCreditados: number
  truncado: boolean
  resumo: OfflineSimSummary
  /**
   * O estado do jogador depois da janela — PARCIAL: `bagPokes` traz so o que
   * esta janela capturou, nao a mochila inteira (ver `OpcoesDeLeitura`). Quem
   * responde ao cliente tem que marcar `estadoParcial: true` junto.
   */
  estado: GameStateData
  piso: ResultadoPiso
  /** Sala em que a hunt parou. Nulo nas hunts sem salas. */
  sala: SalaAtiva | null
  /**
   * O clima de AMBIENTE da sala acima (PH-140) — o do LUGAR, nunca o de golpe.
   *
   * O cliente nao tem como derivar: a semente da sessao nao sai daqui. Sem
   * este campo ele mostraria um clima e o servidor cobraria o dano de outro.
   */
  clima: ClimaTipo | null
  /**
   * O protetor da sala, do jeito que o SERVIDOR o conhece (PH-475).
   *
   * `null` na hunt sem sala. Ver `ProtetorDaAutoridade` no motor: o cliente
   * parou de sortear o proprio chefe e passou a adotar este — sem o campo,
   * cliente e servidor lutavam contra protetores diferentes na mesma sala.
   */
  protetor: ProtetorDaAutoridade | null
  /**
   * A cacada acabou sozinha e a sessao TEM que ser fechada pelo chamador.
   *
   * Hoje so ha um motivo: o POKE desmaiou e nao ha como reanima-lo (auto-revive
   * desligado, sem Revive na mochila, ou hunt BOSS, onde reanimar e proibido).
   *
   * Existe porque uma sessao nesse estado nao "renderia menos" — ela rendia ZERO
   * e mesmo assim continuava consumindo o relogio: cada flush creditava o
   * intervalo inteiro, simulava 0,1 segundo (o primeiro passo ja encontra o POKE
   * caido) e devolvia nada. Medido: tres flushes seguidos de 6h creditaram 6h
   * cada e renderam 0 de ouro. O jogador ficava dias sem farmar nada sem
   * nenhum aviso, e nao havia caminho automatico de volta — o POKE so levanta
   * curando no Hospital.
   */
  encerrada: 'desmaio' | null
  /**
   * PH-178: so relevante quando o chamador pediu `forcarAvancoDeSala`. `true`
   * significa que a sala travada em 30/30 foi trocada nesta chamada; `false`
   * quer dizer que, ao fim desta janela, a sala AINDA nao estava travada —
   * nao e erro (a quota pode fechar bem no meio do intervalo simulado, ou o
   * jogador clicou antes de qualquer abate contar), so nao havia o que
   * avancar. Sempre `false` quando `forcarAvancoDeSala` nao foi pedido.
   */
  avancoDeSalaAplicado: boolean
  /** Conquistas que fecharam nesta janela (ids do catalogo). */
  conquistasNovas: string[]
}

/**
 * Outro request do mesmo jogador ja esta creditando este intervalo.
 *
 * Distinto de `null` (sessao insimulavel, tem que fechar): aqui nao ha nada
 * errado, so nao ha nada a fazer — quem perdeu a corrida nao simula, nao
 * carrega e NAO grava, pra nao sobrescrever o resultado de quem ganhou com um
 * estado lido antes dele.
 */
export const FLUSH_OCUPADO = 'ocupado' as const
export type ResultadoFlushOuOcupado = ResultadoFlush | null | typeof FLUSH_OCUPADO

// Tentativas antes de desistir e deixar o 409 subir de verdade. 3 e generoso
// pra colisao efemera (uma unica escrita concorrente): se ainda colidir depois
// disso, algo mais persistente esta acontecendo e vale reportar em vez de
// tentar pra sempre.
const MAX_TENTATIVAS_ESCRITA = 3

/**
 * Roda `fn` de novo se ela falhar por CAUSA do CAS de `gravarEstado`
 * (`CONFLITO_ESCRITA_JOGADOR`) — nunca por qualquer outro motivo.
 *
 * Exportada em vez de inline pra ser testavel isolada: a logica "quais erros
 * merecem retry e quantas vezes" e exatamente o tipo de decisao que uma
 * mudanca futura (ex: alguem adicionando outro 409 no meio) pode inverter sem
 * querer, e o sintoma so aparece como "as vezes perde progresso", nao como
 * teste vermelho.
 */
export async function comRetryDeColisao<T>(fn: () => Promise<T>): Promise<T> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await fn()
    } catch (erro) {
      const colisaoEfemera = erro instanceof ErroHttp
        && erro.status === 409 && erro.message === CONFLITO_ESCRITA_JOGADOR
      if (!colisaoEfemera || tentativa >= MAX_TENTATIVAS_ESCRITA) throw erro
    }
  }
}

/**
 * O coracao da Fase D: simula do ultimo flush ate agora e grava.
 *
 * Repare no que NAO entra aqui: nada vindo do cliente. Nem quanto tempo passou
 * (sai de `now()` menos `last_flush_at`), nem quantos kills houve, nem quanto
 * ouro. O cliente so declarou, na abertura da sessao, em qual hunt esta.
 */
/**
 * O CUSTO da amostra ao vivo, que o farm offline (bauOffline.ts) usa pra
 * calcular a autonomia e exigir 15 min sem desmaio. Exportada pra teste.
 */
export function registrarCustoDaAmostra(
  perf: GameStateData['perfStats'],
  resumo: Pick<OfflineSimSummary, 'itemsConsumed' | 'mortesDoJogador'>,
  agora: number,
): void {
  const consumidos = perf.consumidos ?? {}
  for (const [id, n] of Object.entries(resumo.itemsConsumed)) {
    // Bola vai na CAPTURA, e o bau nao captura: nem limita a autonomia nem e
    // debitada. Pocao, revive, cura de status e lure (que entra na taxa) sim.
    if (ITEMS[id]?.kind === 'ball') continue
    if (n > 0) consumidos[id] = (consumidos[id] ?? 0) + n
  }
  perf.consumidos = consumidos
  if (resumo.mortesDoJogador > 0) perf.semDesmaioDesde = agora
}

/** Janela que `entrar_no_flush` ja tomou: o claim e a leitura vieram na entrada. */
export interface JanelaAberta {
  agora: number
  snapshot: RespostaDoSnapshot
}

type ItemCompacto = [item_id: string, quantity: number, locked: boolean]

/** O que o servidor ja tem em maos, no formato de `p_base` (migration 20270101220000). */
interface BaseDoFlush {
  player: Record<string, unknown>
  pokemon: Record<string, Record<string, unknown>>
  items: Record<string, [quantity: number, locked: boolean]>
}

/**
 * O ultimo estado que o aparelho recebeu, como linhas do banco. Vem do cliente e
 * NUNCA vale como verdade: o banco compara coluna a coluna e devolve o que
 * diferir, entao o resultado da mescla e sempre a linha do banco. `undefined` =
 * base que nao da pra ler; o flush segue pela leitura inteira.
 */
export function baseDoAparelho(userId: string, estado: unknown): BaseDoFlush | undefined {
  if (!estado || typeof estado !== 'object') return undefined
  try {
    const s = { ...(estado as GameStateData), bagPokes: [] }
    const pokemon = gameStateToPokemonRows(userId, s).map((linha, i) => [linha.id, { ...linha, created_at: s.team[i].capturedAt }])
    const items = gameStateToItemRows(userId, s).map((l) => [l.item_id, [l.quantity, l.locked]])
    // JSON ida e volta: o banco tem de comparar exatamente o que sera mesclado aqui.
    return JSON.parse(JSON.stringify({
      player: gameStateToPlayerRow(userId, s), pokemon: Object.fromEntries(pokemon), items: Object.fromEntries(items),
    })) as BaseDoFlush
  } catch {
    return undefined
  }
}

/**
 * Le a sessao e, se a janela for comum, ja a toma junto com o estado (migration
 * 20270101200000): uma ida ao banco em vez de duas. `null` = o banco nao
 * respondeu no formato esperado; quem chama segue pelo caminho antigo.
 */
export async function entrarNoFlush(
  cfg: Config, userId: string, maximoDeSegundos: number, aparelho?: string, estadoDoAparelho?: unknown,
): Promise<{ sessoes: LinhaSessao[]; janela?: JanelaAberta } | null> {
  const agora = Date.now()
  const marca = new Date(agora).toISOString()
  const base = baseDoAparelho(userId, estadoDoAparelho)
  const r = await chamarRpc<{
    sessoes?: LinhaSessao[]
    janela?: (Omit<RespostaDoSnapshot, 'items'> & { items: ItemCompacto[]; items_fora?: string[] }) | null
  } | null>(cfg, base ? 'entrar_no_flush_com_base' : 'entrar_no_flush', {
    p_user: userId, p_agora: marca, p_min_s: PISO_DE_JANELA_SEGUNDOS, p_max_s: maximoDeSegundos,
    p_aparelho: aparelho ?? null, ...(base && { p_base: base }),
  }).catch(async (erro) => {
    // Resposta perdida na rede pode ter deixado a marca. Mesmo cuidado de `aplicarFlush`.
    await atualizar(cfg, `game_sessions?user_id=eq.${userId}&flushing_since=eq.${encodeURIComponent(marca)}`, { flushing_since: null })
      .catch(() => {})
    throw erro
  })
  if (!Array.isArray(r?.sessoes)) return null
  if (!r.janela) return { sessoes: r.sessoes }
  let { player, pokemon, items: compactos } = r.janela
  // `items_fora` so existe na resposta reduzida: sem ele, o que veio ja e inteiro.
  if (base && r.janela.items_fora) {
    player = { ...base.player, ...player } as typeof player
    pokemon = pokemon.map((linha) => ({ ...base.pokemon[linha.id], ...linha }))
    const porId = new Map(Object.entries(base.items))
    for (const id of r.janela.items_fora) porId.delete(id)
    for (const [id, quantity, locked] of compactos) porId.set(id, [quantity, locked])
    compactos = [...porId].map(([id, [quantity, locked]]) => [id, quantity, locked])
  }
  // `user_id` volta aqui: o diff da gravacao compara a linha inteira (COLUNAS_ITENS).
  const items = compactos.map(([item_id, quantity, locked]) => ({ user_id: userId, item_id, quantity, locked }))
  return {
    sessoes: r.sessoes,
    janela: { agora, snapshot: { ...r.janela, player, pokemon, items: items as RespostaDoSnapshot['items'] } },
  }
}

export async function aplicarFlush(
  cfg: Config,
  userId: string,
  sessao: LinhaSessao,
  // So existe pra CLIENTE ANTIGO: uma aba aberta antes deste deploy sobrescreve
  // a mochila local com `estado.bagPokes` sem saber que ele e parcial, e ficaria
  // com a Mochila vazia na tela ate recarregar. Quem declara `parcial: true` no
  // corpo do flush recebe o estado enxuto; quem nao declara paga a leitura
  // inteira, como antes. Nada no banco muda entre os dois modos.
  // `forcarAvancoDeSala` (PH-178): so quem chama /sessao/avancar-sala liga
  // isto. Sem ele, um flush normal nunca destrava uma sala parada em 30/30 —
  // e exatamente o que o toggle de avanco manual promete.
  // `ignorarPiso` (PH-278): quem esta FECHANDO a sessao passa isto. Ver
  // PISO_DE_JANELA_SEGUNDOS — represar tempo so faz sentido quando existe um
  // proximo flush pra herda-lo.
  opcoes: OpcoesDeLeitura & { forcarAvancoDeSala?: boolean; ignorarPiso?: boolean; adiantarChefe?: boolean; janelaAberta?: JanelaAberta } = {},
): Promise<ResultadoFlushOuOcupado> {
  // Com a janela ja tomada, o instante e o do claim: e ate ele que se credita.
  const agora = opcoes.janelaAberta?.agora ?? Date.now()
  const desde = new Date(sessao.last_flush_at).getTime()
  const bruto = (agora - desde) / 1000

  // PH-278: janela curta demais rende quase nada (ver PISO_DE_JANELA_SEGUNDOS),
  // entao ela nao e simulada NEM descartada — a ancora fica parada e o tempo
  // acumula pro proximo flush.
  //
  // `bruto >= 0` no teste: intervalo NEGATIVO (relogio do servidor pra tras) tem
  // que continuar re-ancorando como sempre fez. Sem essa guarda, uma ancora no
  // futuro tornaria todo flush seguinte "abaixo do piso" e a hunt congelaria ate
  // o relogio alcancar a ancora.
  // Adiantamento do chefe: só quando não há adiantamento anterior em aberto
  // (`bruto >= 0`). Ignora o piso — o pedido existe justamente para não esperar.
  const adiantamento = opcoes.adiantarChefe && !opcoes.ignorarPiso && bruto >= 0 ? ADIANTAMENTO_DO_CHEFE_SEGUNDOS : 0
  // Intervalo negativo PEQUENO é dívida de um adiantamento: fica represado (a
  // âncora no futuro se mantém) em vez de reancorar, que daria o tempo de graça.
  // Relógio para trás de verdade (mais negativo que isso) segue reancorando.
  const represado = !opcoes.ignorarPiso && adiantamento === 0 && janelaRepresada(sessao, agora)

  // Relogio pra tras (resync de NTP, maquina com hora errada) daria intervalo
  // negativo. Nao creditar e so re-ancorar — creditar seria pagar por tempo que
  // nao passou, e um `while` com segundos negativos nao termina.
  const segundos = represado ? 0 : Math.max(0, Math.min(bruto, MAX_SEGUNDOS_POR_FLUSH)) + adiantamento
  const truncado = bruto > MAX_SEGUNDOS_POR_FLUSH

  // ---------------------------------------------------------------------
  // CLAIM ATOMICO DO INTERVALO — a correcao do bug de DUPLICACAO DE POKE.
  //
  // O cliente tem varios gatilhos de flush (timer de 30s, toda `/acao`, toda
  // rota de Mercado, `visibilitychange`, e o commit forcado de level-up), entao
  // dois requests do mesmo jogador simulando o MESMO intervalo nao e caso raro:
  // e o caso normal quando o jogador clica em algo perto do tique dos 30s.
  //
  // Ouro nao denunciava porque e gravado como valor ABSOLUTO — os dois flushes
  // convergiam pro mesmo total. Ja uma CAPTURA cria linha nova com `uid` de
  // `crypto.randomUUID()`, que fica FORA da sequencia semeada de proposito (ver
  // core/rng.ts): os dois flushes sorteavam o mesmo POKE e gravavam com ids
  // DIFERENTES. Se o diff de remocao do segundo lesse o banco antes do insert do
  // primeiro, as duas linhas sobreviviam — o mesmo POKE capturado duas vezes.
  //
  // `last_flush_at=eq.<valor lido>` no filtro e o que serializa: quem escreve
  // primeiro move a ancora e o outro nao encontra linha, entao desiste antes de
  // carregar estado, reivindicar entrega ou simular qualquer coisa.
  //
  // `flushing_since` entra JUNTO com o claim, na mesma escrita: o claim diz
  // "este intervalo e meu" e a marca diz "e eu ainda estou escrevendo". Sem
  // ela, um GET /estado (pagina recarregando) ou um /acao que caia durante a
  // simulacao lia o estado no meio dela e regravava depois, e o CAS de
  // `gravarEstado` (playerUpdatedAt) so detecta a colisao — nao evita que ELE
  // seja quem perde e joga a simulacao fora. `aguardarFlushEmAndamento` (em
  // `comEstadoParaEscrita`) e quem usa esta marca pra esperar em vez de correr.
  //
  // O claim e a leitura do estado vao numa RPC so (`abrir_janela_do_flush`,
  // migration 20261224200000): `null` e a corrida perdida, e nesse caso o banco
  // nao leu estado nem reivindicou entrega nenhuma.
  const marca = new Date(agora).toISOString()
  const comBag = opcoes.comBag === true
  const janela = opcoes.janelaAberta?.snapshot ?? await chamarRpc<RespostaDoSnapshot | null>(cfg, 'abrir_janela_do_flush', {
    p_user: userId,
    p_session_id: sessao.id,
    p_ancora_lida: sessao.last_flush_at,
    // PH-278: janela represada nao move a ancora — e o que faz o tempo
    // acumular em vez de ser descartado. Reescrever o MESMO valor mantem o CAS
    // valido pro proximo flush; o claim perde a exclusividade nesses casos de
    // proposito (com `segundos = 0` nao ha sorteio nem captura pra duplicar), e
    // a marca continua entrando.
    p_nova_ancora: represado ? sessao.last_flush_at : new Date(agora + adiantamento * 1000).toISOString(),
    p_marca: marca,
    p_com_bag: comBag,
    p_com_dex: comBag,
  }).catch(async (erro) => {
    // Erro de SQL desfaz o claim junto; resposta perdida na rede pode ter
    // deixado a marca. O filtro por `marca` nunca solta a de outro request.
    await atualizar(cfg, `game_sessions?id=eq.${sessao.id}&flushing_since=eq.${encodeURIComponent(marca)}`, { flushing_since: null })
      .catch(() => {})
    throw erro
  })
  if (!janela) return FLUSH_OCUPADO
  // So a primeira tentativa usa a leitura do claim: a repeticao por colisao
  // precisa do estado de AGORA.
  let jaLido: RespostaDoSnapshot | undefined = janela

  try {
    // Toda saida daqui pra baixo que NAO grave (POKE sumiu, hunt sumiu, erro de
    // simulacao) tem que devolver as entregas reivindicadas — senao o ouro de uma
    // venda no Mercado some porque o jogador tirou o POKE da equipe.
    //
    // RETRY no CAS de `gravarEstado` (BUG REAL: sequencia do Campeao Lance
    // nunca fechava mesmo com time forte o bastante). `esperarFlush:false`
    // acima cobre flush-contra-flush (via `flushing_since`), mas nao cobre
    // flush-contra-QUALQUER-OUTRA-escrita em `players` (config de auto,
    // comprar, vender — RPC-everything, que nao conhece essa marca). Qualquer
    // uma delas bate `updated_at` e o CAS final de `gravarEstado` falha com
    // 409, mesmo sem conflito de DADO nenhum (colunas diferentes). Sem retry,
    // isso jogava fora a JANELA INTEIRA — inclusive `sequenceIndex`/
    // `sequenceCleared`, que so persistem no mesmo golpe de escrita — e o
    // cliente (que trata qualquer 409 de flush como "sessao sumiu") encerrava
    // a cacada. Pra quem estava terminando de vencer o Lance, era voltar pro
    // encontro 0 sem aviso nenhum do motivo.
    //
    // `sessao`/`janela` sao reusados sem mudanca: nada no banco (rng_state,
    // sequence_index) foi escrito na tentativa que falhou, entao reler o
    // jogador e rodar `simularSessao` de novo e seguro e idempotente.
    return await comRetryDeColisao(() => {
      const primeiraLeitura = jaLido
      jaLido = undefined
      // `comBag: false`: a simulacao de hunt so ADICIONA POKE na mochila
      // (`addCapturedPoke`), nunca le nem remove — ver `OpcoesDeLeitura`. Ler a
      // mochila inteira aqui era o que fazia um flush custar megabytes.
      return comEstadoParaEscrita(cfg, userId, async (ctx) => {
        const resultado = await simularSessao(
          cfg, userId, sessao, ctx.estado, ctx.pokeIdsNoLoad, ctx.playerUpdatedAt, { agora, segundos, truncado },
          ctx.linhasNoLoad, opcoes.forcarAvancoDeSala === true, ctx.dexCarregada,
        )
        // `null` = sessao insimulavel; sai SEM gravar, entao as entregas voltam pra
        // fila (o `catch` do embrulho so cobre excecao, e aqui nao ha excecao).
        if (!resultado) await devolverEntregas(cfg, ctx.entregas)
        return resultado
        // `comDex` acompanha `comBag`: quem declarou que sabe receber estado
        // parcial (o corpo `{parcial:true}` do flush) tambem sabe MESCLAR a
        // Pokedex por especie. Cliente antigo, que nao declara, continua no
        // caminho completo — ver PH-186.
      }, { esperarFlush: false, comBag, comDex: comBag, jaLido: primeiraLeitura })
    })
  } finally {
    // No `finally` porque uma marca que sobrevive a um erro (inclusive o 409
    // do proprio CAS de gravarEstado, se AINDA colidir depois da espera) faria
    // todo request seguinte esperar o teto ate ela expirar sozinha. No caminho
    // feliz `gravar_e_fechar_janela` ja soltou a marca: nao repete o request.
    if (!janelaFechada.delete(sessao.id)) {
      await atualizar(cfg, `game_sessions?id=eq.${sessao.id}`, { flushing_since: null })
    }
  }
}

async function simularSessao(
  cfg: Config,
  userId: string,
  sessao: LinhaSessao,
  dados: GameStateData,
  pokeIdsNoLoad: Set<string>,
  playerUpdatedAt: string,
  janela: { agora: number; segundos: number; truncado: boolean },
  // Baseline pro diff de escrita de `gravarEstado` — ver `EstadoParaEscrita.linhasNoLoad`.
  linhasNoLoad: PlayerSnapshot,
  // PH-178: avanco manual de sala — so quem chama /sessao/avancar-sala liga.
  forcarAvancoDeSala: boolean,
  // `EstadoParaEscrita.dexCarregada` (PH-186). Default `true` pra um chamador
  // novo que esqueca o argumento cair no caminho seguro, nao no parcial.
  // Vem DEPOIS de `forcarAvancoDeSala` porque parametro com default nao pode
  // preceder obrigatorio.
  dexCarregada = true,
): Promise<ResultadoFlush | null> {
  const { agora, segundos, truncado } = janela
  const { store, dados: estado } = criarEstadoDoJogador(dados)
  // Copia (nao referencia): a simulacao muta `estado.unlockedContinents` em
  // lugar quando o jogador limpa a sequencia do Campeao Lance, e o Hall da
  // Fama precisa comparar o antes com o depois.
  const continentesAntes = new Set(estado.unlockedContinents)

  // POKE da sessao nao existe mais (reset de conta, venda, liberacao). Isto NAO
  // e erro do jogador e nao pode virar 409: a sessao e insimulavel pra sempre, e
  // como todo request passa por um flush obrigatorio, um 409 aqui travava a conta
  // inteira — inclusive "escolher o inicial" depois de um `reiniciarJogo`. Devolve
  // null pro chamador FECHAR a sessao e seguir.
  const ativo = estado.team.find((p) => p.uid === sessao.poke_uid)
  if (!ativo) return null
  store.setActiveIndex(estado.team.indexOf(ativo))

  // Mesma classe de problema, outra causa: a hunt da sessao pode ter deixado de
  // existir entre a abertura e o flush (rebalanceamento que recorta os pools,
  // sync que renomeia). `buildMapWorld` estouraria, e como TODO request passa
  // por um flush obrigatorio, isso travaria a conta inteira em 502 — sem nada
  // que o jogador pudesse fazer. Devolver null fecha a sessao e segue.
  if (!MAPS[sessao.map_id]) return null

  // A sequencia RETOMA de onde o flush anterior parou. O cliente nunca escolhe a
  // semente: e ela que decide shiny, IV, raridade e crit (ver core/rng.ts).
  //
  // Retomar (em vez de `createRng(sessao.seed)`) e o que impede o jogo inteiro de
  // virar um loop: o cliente liquida de 30 em 30 segundos, entao recomecar da
  // semente fazia todo flush repetir os MESMOS inimigos, niveis, IVs, raridade e
  // shiny. Na mochila isso aparecia como a mesma especie chegando de novo a cada
  // meio minuto. Ver a migration `sessao_guarda_o_estado_do_sorteio`.
  const rng = restoreRng(Number(sessao.rng_state), Number(sessao.rng_draws))
  const world = buildMapWorld(
    sessao.map_id,
    ativo,
    // `seed` alem do `rng` (PH-140): o clima de AMBIENTE e derivado dela, e nao
    // guardado. Passar a semente REAL da sessao e o que faz o servidor simular
    // sob o mesmo clima que a tela do jogador mostrou — com um valor fixo aqui,
    // o dano de areia/granizo fecharia diferente dos dois lados.
    { rng, seed: Number(sessao.seed), counters: { entity: 1, effect: 1, pendingHit: 1 } },
    // Progresso que atravessa a janela. Mesma familia do `rng_state`: o mundo e
    // reconstruido, o progresso nao pode ser.
    {
      sequenceIndex: Number(sessao.sequence_index ?? 0),
      sequenceCleared: Boolean(sessao.sequence_cleared),
      // PH-307. `?? null` e nao `?? undefined`: os dois significam a mesma
      // coisa pro motor (sem informacao = HP cheio), e o `null` explicito deixa
      // claro que a ausencia foi LIDA, nao esquecida.
      sequenceHp: sessao.sequence_hp == null ? null : Number(sessao.sequence_hp),
      sala: sessao.sala_chave
        ? {
            indice: Number(sessao.sala_indice ?? 0),
            chave: sessao.sala_chave,
            abates: Number(sessao.sala_abates ?? 0),
            ciclos: Number(sessao.ciclos ?? 0),
          }
        : null,
      // PH-217/236: protetor vivo da sala, recriado FIEL (zero RNG) em vez
      // de sorteado de novo. Sem isto, `buildMapWorld` recebia `undefined` e
      // `protetorDaSala` ainda pedia protetor -> sorteava um novo a cada
      // janela, e o RNG do servidor saia de sincronia com o do cliente a
      // partir da 2a janela.
      protetorPendente: protetorDaLinha(sessao),
    },
    estado.especialidades,
    // PH-428: o servidor precisa da MESMA leitura que o cliente sobre "este
    // estagio ja foi limpo". Sem ela ele reporia o Guardian que o cliente nao
    // mostra, e a sala travaria em 30/30 sem nada na tela explicando.
    estado.biomaProgress,
    estado.profissoes,
  )
  // Pior caso SO quando o intervalo caracteriza ausencia — ver
  // LIMIAR_OFFLINE_SEGUNDOS. Jogo ao vivo resolve o combate normalmente.
  const offline = segundos > LIMIAR_OFFLINE_SEGUNDOS
  world.pessimista = offline

  // O INTERVALO LONGO E APARADO, E NAO MAIS DESCARTADO (PH-495).
  //
  // O QUE ESTAVA ERRADO, e e o sistema se contradizendo:
  //
  //   SESSAO_INATIVA_SEGUNDOS (30 min, appSessao.ts)  a sessao esta VIVA
  //   LIMIAR_OFFLINE_SEGUNDOS (120s, aqui)            o intervalo e AUSENCIA
  //
  // Entre 2 e 30 minutos as duas reguas discordavam: o sistema considerava a
  // sessao viva (por isso ela chega aqui — sessao abandonada e fechada antes,
  // em `sessaoAberta`, e nunca alcanca `aplicarFlush`) e jogava fora TODO o
  // tempo dela. `createEmptySummary()` nao credita nada: zero abate, zero XP,
  // zero ouro, e — o que abriu esta issue — zero avanco de sala.
  //
  // ONDE ISSO MORDIA. O cabecalho de `SESSAO_INATIVA_SEGUNDOS` diz que "o
  // cliente flusha a cada 30s e nunca deixa passar mais que 90s enquanto a aba
  // esta viva". Essa premissa nao sobrevive ao navegador: uma aba em segundo
  // plano tem os timers estrangulados (o Chrome cai pra 1 por minuto, e menos
  // ainda depois de 5 minutos oculta), entao o intervalo passa dos 120s com o
  // jogador ali, jogando.
  //
  // MEDIDO EM PRODUCAO, em sessoes de jogador real, 04/09:
  //
  //   parede   creditado   %       abates
  //   3018s     229s       7,6%     18
  //   1835s     264s      14,4%     10
  //   7938s    2794s      35,2%      7
  //
  // Cinquenta minutos de jogo pagos como quatro. E a sala nao troca porque
  // quem a troca e o servidor, e o contador dele nunca chega na quota — o
  // cliente mostra 30/30 (ele simula localmente) e espera pra sempre.
  //
  // O CONSERTO E APARAR, NAO CREDITAR TUDO. `Math.min` mantem a propriedade que
  // o descarte existia pra garantir: ninguem acumula tempo parado pra sacar
  // depois. Uma janela de 25 minutos credita 2; uma de 6 horas credita 2. O
  // farm offline continua pausado pra AUSENCIA de verdade — quem fecha a aba e
  // volta horas depois tem a sessao fechada por abandono (30 min) e abre uma
  // NOVA, que nem passa por aqui.
  //
  // E NAO CRIA INCENTIVO PRA ESCONDER A ABA: com a aba visivel o jogador
  // credita ~100% do tempo; com ela estrangulada, no maximo 120s por flush.
  // Jogar olhando continua sendo estritamente melhor.
  //
  // Cai aqui DEPOIS de `buildMapWorld` de proposito: o mundo precisa existir
  // pra o `rng_state` ser gravado adiante e a sequencia de sorteio nao voltar
  // pro comeco.
  const segundosCreditados = segundosACreditar(segundos)

  // PH-37: fora do regime offline, o passo precisa bater com o do client ao
  // vivo (useGameLoop.ts, 1/60s) — senao o resim do servidor e o client
  // desalinham a sequencia de sorteios de RNG so pelo tamanho do passo, e o
  // level-up do POKE que o client mostrou nunca e confirmado. Ver
  // LIVE_SIM_STEP_SECONDS em simulation.ts pro raciocinio completo.
  const resumo = cronometrar(cfg, 'simular', () => simulateWorldSeconds({
    world,
    gameState: store,
    seconds: segundosCreditados,
    stepSeconds: offline ? OFFLINE_SIM_STEP_SECONDS : LIVE_SIM_STEP_SECONDS,
    stepFn: (w, dt, opts) => stepWorld(w, dt, store, { ...opts, offline }),
  }))

  // PH-178: avanco manual de sala. So depois da simulacao normal do
  // intervalo — a quota pode ter fechado no MEIO desta janela, e e essa sala
  // (nao uma anterior) que precisa estar travada em 30/30.
  //
  // NUNCA lancar erro daqui pra baixo quando a sala nao estiver travada: o
  // claim atomico ja moveu `last_flush_at` la em cima, a simulacao acima ja
  // rodou (RNG consumido, XP/ouro ja calculados) — abortar por excecao
  // jogaria essa janela inteira fora sem gravar nada, o mesmo intervalo
  // "gasto e nao creditado" que o comentario de `aplicarFlush` ja avisa pra
  // nunca deixar acontecer. Reporta no retorno em vez de lancar.
  let avancoDeSalaAplicado = false
  // PH-473: a quota vigente, e nao os 30 fixos. Com o protetor de pe ela e 29 —
  // `solicitarAvancoDeSala` continua recusando enquanto ele nao cai, entao o
  // gate aqui nao afrouxa nada; ele so para de exigir um abate que a regra nova
  // nao pede.
  if (forcarAvancoDeSala && world.sala
    && world.sala.abates >= quotaDeAbatesDaSala(world.sala, sessao.map_id, world)) {
    if (world.salaCountdownRemaining == null && !world.salaPendente) {
      solicitarAvancoDeSala(world, sessao.map_id)
    }
    // Fecha a transicao NA HORA (o countdown de 3s que rodaria sozinho no
    // proximo tick ao vivo) — o jogador clicou o botao pra trocar agora, nao
    // pra esperar mais um flush. Nada morre nesses passos: movimento e
    // combate ficam congelados enquanto a contagem corre (mesma regra do
    // tick ao vivo), entao nao ha o que somar ao `resumo` ja calculado.
    let restante = SALA_TRANSITION_COUNTDOWN + LIVE_SIM_STEP_SECONDS
    while (world.salaCountdownRemaining != null && restante > 0) {
      stepWorld(world, LIVE_SIM_STEP_SECONDS, store, { silent: true })
      restante -= LIVE_SIM_STEP_SECONDS
    }
    avancoDeSalaAplicado = true
  }

  // O piso so existe pra impedir que o pior caso degenere pra zero — nao tem o
  // que fazer num flush de jogo ao vivo.
  //
  // PH-495: ELE VOLTA PRO CASO APARADO. Enquanto a janela longa era DESCARTADA,
  // o piso saia de cena com razao — zero era o resultado pretendido, e aplicar
  // o piso pagaria justamente o que a pausa queria nao pagar. Agora a janela
  // aparada e SIMULADA de verdade, com `world.pessimista` ligado: e exatamente
  // o cenario que o piso existe pra cobrir.
  //
  // E ele nao vaza pra escala errada: `aplicarPiso` multiplica por
  // `resumo.simulatedSeconds` — o tempo REALMENTE simulado, ou seja os 120s
  // aparados, e nao os 50 minutos brutos. Um piso proporcional ao intervalo cru
  // seria a porta de entrada do farm de aba escondida que este conserto se
  // recusa a abrir.
  const piso = offline ? aplicarPiso(store, estado, resumo, agora) : NENHUM_PISO

  // A taxa "online medida" que o piso usa de referencia so pode vir de jogo ao
  // vivo. Sem isto ela nunca sairia do zero: `recordKill` vive dentro de um
  // `if (!silent)` no motor, e o servidor simula SEMPRE em silencio — entao o
  // piso ficava permanentemente reprovado pela guarda de amostra minima. Mesmo
  // remedio que o catch-up de aba oculta ja usava no cliente (recordBatch).
  //
  // Alimentar tambem com o resultado offline tornaria a referencia
  // auto-referente: a taxa passaria a incluir os proprios periodos ausentes.
  if (!offline) {
    recordBatch(store, { gold: resumo.gold, xp: resumo.xp, mobs: resumo.kills, shinys: resumo.shinySeen })
    registrarCustoDaAmostra(estado.perfStats, resumo, agora)
  } else if (estado.perfStats && (estado.perfStats.bauPendente?.creditadoSegundos ?? 0) < BAU_TETO_SEGUNDOS) {
    // Ausencia curta (aba fechada ou oculta, menos de 30 min): so o limiar e
    // simulado acima; o resto vira BAU pelas mesmas regras da ausencia longa.
    somarAoBau({
      perf: estado.perfStats, itens: estado.items, mapId: sessao.map_id, pokeUid: sessao.poke_uid,
      fimDaAmostraMs: agora - segundos * 1000, ausenciaSegundos: segundos - segundosCreditados,
      // Orcamento menor que no boot: este request ja simulou o limiar.
      previsao: cronometrar(cfg, 'prever', () => preverTaxa(estado, sessao.map_id, sessao.poke_uid, 400)),
    })
  }

  // A cacada acabou com o POKE no chao: o jogador NAO esta mais numa hunt.
  // Zerar aqui (e nao so na coluna, depois) e o que mantem banco, resposta e
  // cliente contando a mesma historia — o cliente sobrescreve o estado local com
  // esta resposta, entao um `currentMapId` sobrevivente o deixaria desenhando
  // uma cacada que o servidor ja encerrou.
  estado.currentMapId = resumo.stoppedEarly ? null : sessao.map_id

  // Hall da Fama: a unica coisa que libera os grupos do Lance e limpar a
  // sequencia dele (`unlocksContinentOnClear`, ver data/nightmareMaps.ts). O
  // QUANDO nao cabia em `unlocked_continents`, e "os primeiros a completar" e
  // uma ordem por tempo — dai a tabela propria.
  //
  // Registrado aqui, e nao no motor, de proposito: o motor roda igual no
  // cliente, e o cliente nao pode escrever conquista. `on_conflict` faz a
  // segunda vez ser no-op, entao a data guardada e sempre a da PRIMEIRA vez.
  const ganhouGrupoDoLance = GRUPOS_DO_LANCE.some(
    (g) => !continentesAntes.has(g) && estado.unlockedContinents.includes(g),
  )
  // `last_flush_at` ja avancou pra AGORA no claim la em cima — e nao pra
  // `desde + segundos`: o tempo descartado pelo teto foi tempo real que passou,
  // e credita-lo depois daria ao jogador o direito de acumular semanas paradas e
  // sacar tudo de uma vez.
  //
  // PH-241: RPC `gravar_flush_de_sessao` no lugar do PATCH cru em
  // `game_sessions` — o protetor agora vive em `sala_protetor` (tabela
  // separada), e update+upsert-ou-delete nas duas tabelas so ficam atomicos
  // dentro de uma funcao Postgres (um PATCH via PostgREST so cobre UMA
  // tabela). Sem lock novo aqui: o claim atomico do intervalo (topo de
  // `aplicarFlush`) ja serializou qualquer flush concorrente do mesmo
  // jogador antes desta chamada.
  //
  // `protetorDaSala(world.sala)` re-derivado (nao lido de `world.protetorPendente`,
  // que nao carrega o proprio tipo) — pura, sem RNG, e a sala fica travada
  // enquanto o protetor existe, entao reavaliar aqui e seguro.
  const tipoDeProtetor = world.protetorPendente ? protetorDaSala(world.sala, world.mapDef?.id ?? '') : null
  const argumentosDaSessao = {
    // `resumo.simulatedSeconds` e nao `segundos`: os dois so divergem quando a
    // simulacao PAROU antes do fim do intervalo (POKE caido), e ai creditar o
    // intervalo cheio mentiria no "tempo de jogo" do Perfil — na medicao que
    // originou este fix, tres flushes de 6h somaram 30 horas de tempo jogado
    // pra 6 horas de simulacao real.
    p_simulated_seconds: Number(sessao.simulated_seconds) + resumo.simulatedSeconds,
    p_session_id: sessao.id,
    // Grava onde a sequencia parou. `world.rng` e o MESMO objeto passado pro
    // `buildMapWorld` — `nextFloat` muta em lugar de proposito (ver core/rng.ts),
    // entao ler daqui pega o estado ja avancado pela simulacao inteira.
    p_rng_state: world.rng.state,
    p_rng_draws: world.rng.draws,
    // BUG REAL (achado com o Campeao Lance): `poke_uid` so era gravado na
    // ABERTURA da sessao (`/sessao/abrir`) e nunca mais mudava.
    // `autoSwitchTeamOnFaint` troca `world.player.poke` dentro da simulacao
    // (cada POKE do Lance derrotado avanca pro proximo membro vivo da
    // equipe) — mas a linha 579 usa `sessao.poke_uid`, nao
    // `estado.activeIndex`, pra decidir QUEM simular. Como a luta contra o
    // Lance raramente cabe numa unica janela de ~30s, a janela SEGUINTE
    // reconstruia o mundo com o POKE ORIGINAL da abertura — que, se ja tinha
    // desmaiado (o caso comum), chegava com HP 0 e `fainted` verdadeiro. Sem
    // um evento de desmaio FRESCO nesta janela pra disparar
    // `autoSwitchTeamOnFaint`, a simulacao so via um cadaver parado em campo:
    // sessao encerrada por "desmaio sem revive" (kick pro Hospital com o
    // resto da equipe intacta e viva), e nunca mais avancava a sequencia —
    // como se o Lance fosse inganhavel a partir da primeira troca de POKE.
    // Gravar aqui o UID de quem estava de fato em campo no fim desta janela
    // fecha o ciclo: a proxima reconstroi exatamente de onde a luta parou.
    p_poke_uid: world.player!.poke.uid,
    p_sequence_index: world.sequenceIndex,
    p_sequence_cleared: world.sequenceCleared,
    // PH-307: o HP do membro da sequencia em campo AGORA. `null` fora de mapa
    // de sequencia (nao ha o que guardar); `0` quando ele ja caiu e o indice
    // ainda nao avancou, que e o que impede a proxima janela de ressuscita-lo
    // inteiro. Ver `ProgressoDaSessao.sequenceHp`.
    p_sequence_hp: hpDaSequencia(world),
    p_sala_indice: world.sala?.indice ?? 0,
    p_sala_chave: world.sala?.chave ?? null,
    p_sala_abates: world.sala?.abates ?? 0,
    p_ciclos: world.sala?.ciclos ?? 0,
    // PH-241/236: protetor vivo persistido pra proxima janela recriar sem
    // re-sortear.
    //
    // PH-472: E O CHEFE CAIDO TAMBEM, com `hpAtual: 0`. Antes esta linha
    // mandava `null` quando o protetor era resolvido na janela, e a RPC
    // DELETAVA a linha de `sala_protetor` — e a ausencia dela le igual a
    // "nunca nasceu nesta sala". `buildMapWorld` entao sorteava um protetor
    // NOVO com HP cheio, e o jogador que matou o chefe no fim de uma janela o
    // encontrava inteiro na seguinte.
    //
    // Mesma solucao de tres valores da PH-307 pro POKE da sequencia, e ela nao
    // pede coluna nova: `sala_protetor.hp_atual` e `integer not null` sem
    // CHECK, entao 0 e armazenavel. `null` aqui passou a significar so uma
    // coisa — a sala nao pede protetor, ou trocou.
    p_protetor: payloadDoProtetorOuDoCaido(world, tipoDeProtetor),
  }

  // OVOS (20/10/2026): cada abate desta janela desconta 1 de todo ovo NA
  // EQUIPE. Relativo no banco (`_descontar_abates_dos_ovos`), entao nao briga
  // com mover/chocar no meio do caminho; o estado devolvido ja sai descontado.
  const descontarOvos = resumo.kills > 0 && estado.ovos.some((o) => o.naEquipe && o.abatesRestantes > 0)
  // Ninho aquecido (Criador): a fracao que sobra e sorteada, senao 5% sumiria
  // no arredondamento de toda janela curta.
  const abatesDosOvos = arredondarPorSorteio(resumo.kills * (world.profissao?.ovos ?? 1), Math.random())
  const comOvo = estado.ovos.some((o) => o.naEquipe)
  if (descontarOvos) estado.ovos = descontarAbatesDosOvos(estado.ovos, abatesDosOvos)
  const { aprendiz_vitoria = 0, aprendiz_nivel = 0, ...feitos } = world.feitos ?? {}
  const provas = contadoresDasProvas(world.profissao ?? null, {
    vitorias: resumo.kills, capturas: resumo.captures.length + resumo.autoVendidos, comOvo,
    comAprendiz: aprendiz_vitoria > 0, niveisDoAprendiz: aprendiz_nivel,
  }, agora)

  // Estado + Hall + sessao + ovos + conquistas + soltar `flushing_since` numa
  // RPC e numa transacao so. As conquistas rodam por ultimo la dentro, depois de
  // tudo gravado, e falha nelas nao derruba o flush (bloco com excecao propria).
  const conquistasNovas = await gravarEstado(
    cfg, userId, estado, pokeIdsNoLoad, playerUpdatedAt, linhasNoLoad, dexCarregada,
    {
      p_sessao: argumentosDaSessao,
      p_abates_ovos: descontarOvos ? abatesDosOvos : 0,
      p_contadores: {
        ...contadoresDaJanela(resumo, world.player?.poke.speciesId ?? null, world.climaAmbiente?.tipo ?? null, feitos),
        ...provas,
      },
      p_hall: ganhouGrupoDoLance ? CONQUISTA_LANCE : null,
    },
  )
  janelaFechada.add(sessao.id)

  return {
    segundosCreditados: segundos,
    truncado,
    resumo,
    estado,
    piso,
    // A sala AUTORITATIVA. O cliente roda a propria simulacao como predicao e
    // sorteia a propria sala; sem isto a sala mostrada seria o palpite dele,
    // que diverge do que de fato decidiu o pool e o loot creditados.
    sala: world.sala,
    // `climaAmbiente` e nao `clima`: o efetivo pode estar sob um Rain Dance que
    // a simulacao desta janela lancou, e isso e estado de combate, nao
    // propriedade da sala. Mandar o efetivo faria o cliente tratar um golpe
    // passageiro como o tempo do lugar.
    clima: world.climaAmbiente?.tipo ?? null,
    // PH-475: o PROTETOR autoritativo, pelo mesmo argumento de `sala` e
    // `clima`. Sem este campo havia dois chefes por sala — o do servidor,
    // sorteado com a semente da sessao, e o do cliente, sorteado com a
    // sequencia de predicao dele — possivelmente de especies diferentes e com
    // HPs que nao se falavam. Ver `ProtetorDaAutoridade` em engine/types.ts
    // pros dois sintomas que isso produzia.
    //
    // `null` (e nao um objeto com os dois campos vazios) quando a hunt nao tem
    // sala: la nao existe protetor de sala nenhum, e o cliente nao precisa
    // limpar nada.
    protetor: world.sala
      ? { pendente: world.protetorPendente ?? null, resolvido: world.protetorResolvido }
      : null,
    encerrada: resumo.stoppedEarly ? 'desmaio' : null,
    avancoDeSalaAplicado,
    conquistasNovas,
  }
}
