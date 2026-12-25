// Arena (PH-540): duelo time-contra-time no MESMO motor do modo livre.
//
// Um mundo de arena e uma hunt sem economia: os dois lados sao entidades
// reais (jogador e rival), `updateMovement`/`updateCombat` decidem tudo, e
// nada e creditado — sem EXP, ouro, captura, drop, auto-pocao, lure, sala,
// protetor ou respawn. Quando um POKE cai, o proximo do time entra depois de
// `ESPERA_DE_TROCA_SEGUNDOS`, dos dois lados. Acaba quando um lado nao tem
// mais ninguem de pe.
//
// DETERMINISMO E O CONTRATO. O servidor roda `rodarArena` headless com uma
// semente e devolve o veredito; o cliente monta o mesmo mundo com a mesma
// semente e os mesmos snapshots, e roda ao vivo pelo loop normal com passo
// fixo. Nada aqui consome RNG fora de `world.rng` (movimento deriva o seu de
// ids; ver movementSystem/encaradaSystem), e `silent` so cala toast/VFX —
// `arena.test.ts` prova que silencioso e ao vivo terminam identicos.
import { decairCampo } from './systems/efeitosTemporarios'
import { ESPERA_DE_TROCA_SEGUNDOS } from '@/data/huntTypes'
import { mapDefParaSala } from '@/data/maps'
import { colisaoDaArenaDeDuelo, escolherArenaDeDuelo } from '@/data/arenasDeDuelo'
import type { ElementType } from '@/data/generated/types'
import { LANCE_MAP_ID } from '@/data/nightmareMaps'
import type { PokeInstance } from '@/data/pokes'
import type { MapDef } from '@/data/maps'
import { createEnemyEntity, createPlayerEntity, isDead } from './entity'
import { DEATH_ANIM_GRACE_PERIOD } from './simulation'
import { apresentarEntrada, tickAberturaDoDuelo } from './systems/aberturaDoDuelo'
import { tickVitoriaDoDuelo } from './systems/vitoriaDoDuelo'
import { updateAnimations, tickAttackAnimTimers } from './systems/animationSystem'
import { tickClimaDeGolpe } from './systems/climaAmbiente'
import { tickEffects, updateCombat } from './systems/combatSystem'
import { updateMovement, voltarTodosPraCasa } from './systems/movementSystem'
import { apagarTodosOsEstagios } from './systems/statusSystem'
import type { EnemyEntity, WorldEntity, WorldState } from './types'
import { emptyWorldState } from './worldState'

export type ResultadoDaArena = 'lutando' | 'vitoria' | 'derrota' | 'empate'

export interface EstadoDaArena {
  /** Copias dos POKEs, HP cheio e sem status; `[0]` entra primeiro. */
  meuTime: PokeInstance[]
  rivalTime: PokeInstance[]
  indiceMeu: number
  indiceRival: number
  nomeDoRival: string
  resultado: ResultadoDaArena
  /** Contagem ate o proximo do time entrar, por lado. `null` = ninguem caido. */
  trocaMeu: number | null
  trocaRival: number | null
  ticks: number
  /**
   * So tempo de LUTA (23/12/2026): conta com os dois POKEs de pe, fora da
   * abertura e das trocas. E o tempo que vale no ginasio; `ticks` segue sendo o
   * total, que e o que limita a duracao do duelo.
   */
  ticksDeLuta: number
  encounterId: string
  /** Bola amarela: onde eu nasco e por onde meu substituto entra (PH-545). */
  meuSpawn: { x: number; y: number }
  rivalSpawn: { x: number; y: number }
}

export const ARENA_MAP_ID = 'arena'

/**
 * Semente do duelo a partir do id da sessao de PvP: servidor e os DOIS
 * clientes chegam ao mesmo numero sem coluna nova nem troca de mensagem
 * extra (o segundo a chamar `/pvp/resolver` so recebe `jaResolvido`).
 * FNV-1a 32 bits sobre o uuid, mesmo passo de `deriveRng`.
 */
export function sementeDaSessao(sessaoId: string): number {
  let h = 0x811c9dc5 | 0
  for (let i = 0; i < sessaoId.length; i++) h = Math.imul(h ^ sessaoId.charCodeAt(i), 0x01000193) | 0
  return h
}
// Teto de seguranca (30 min simulados a 60 Hz) pra dois times que nao se
// arranham nunca travarem o servidor; empata.
export const ARENA_TICKS_MAXIMO = 30 * 60 * 60

// Item seguravel nao vale em PvP nem ginasio por enquanto (decisao de 16/12/2026).
export function cloneParaArena(poke: PokeInstance): PokeInstance {
  return { ...poke, hp: Math.max(1, poke.stats.hp), status: null, itemSegurado: null }
}

export function mapaDaArena(nomeDoRival: string, arquivoDaArena: string): MapDef {
  // PH-541: `mapDefParaSala`, e nao `getMap` cru — a hunt do Lance passa por
  // ela (simulation.ts#buildMapWorld) e ganha `bounds` e `collisionGrid` da
  // ARTE pintada (dragon.jpg, 2100x2020). Com o catalogo cru (1400x900, sem
  // grade) as bolas pintadas (y=1330) caiam fora do mundo: `mapWalkRadius`
  // puxava os corpos pro centro no primeiro tick — o "teleporte" — e sem
  // grade eles atravessavam parede.
  const base = mapDefParaSala(LANCE_MAP_ID, null)
  if (!base) throw new Error('Arena indisponivel: mapa base ausente.')
  // 08/12/2026: o palco e a arena sorteada (PvP) ou do tipo (ginasio) — ver
  // data/arenasDeDuelo.ts. Bounds, grade, arte e bolas vem dela.
  const palco = colisaoDaArenaDeDuelo(arquivoDaArena)
  if (!palco) throw new Error(`Arena desconhecida: ${arquivoDaArena}`)
  return {
    ...base,
    bg: { ...base.bg, image: arquivoDaArena },
    bounds: palco.bounds,
    collisionGrid: palco.grid,
    colisaoDefineLimite: true,
    arte: palco.arte,
    playerSpawn: palco.spawnPoint,
    spawnPoints: [palco.spawnInimigo ?? palco.spawnPoint],
    id: ARENA_MAP_ID,
    name: `Arena: ${nomeDoRival}`,
    noRespawn: true,
    noCatch: true,
    noRewards: true,
    autoSwitchTeamOnFaint: false,
    sequence: undefined,
    unlocksContinentOnClear: undefined,
    // PH-552: sem contagem — a abertura (bola, pose, habilidade) e o que
    // antecede o primeiro golpe. O titulo "Duelo contra X" e so do cliente.
    startCountdown: undefined,
    keepCorpses: true,
    encarada: true,
    enemyPool: [base.enemyPool[0]],
  }
}

export interface OpcoesDaArena {
  semente: number
  meuTime: PokeInstance[]
  rivalTime: PokeInstance[]
  nomeDoRival: string
  /**
   * PH-552: eu sou o dono da casa (apresento primeiro)? So no amistoso, e so
   * pro anfitriao. Ranqueado e bot: a casa e o rival. Vem da sessao — o
   * servidor e os dois clientes passam o mesmo valor. Padrao `false`.
   */
  casaEhOJogador?: boolean
  /**
   * Tipo da arena (ginasio: o tipo dele; Lance: DRAGON). Ausente = sorteada
   * pela semente (PvP). Servidor e cliente passam o mesmo valor.
   */
  cenario?: ElementType | null
}

export function criarMundoArena({ semente, meuTime, rivalTime, nomeDoRival, casaEhOJogador = false, cenario = null }: OpcoesDaArena): WorldState {
  if (meuTime.length === 0 || rivalTime.length === 0) throw new Error('Arena precisa de POKE dos dois lados.')
  const mapDef = mapaDaArena(nomeDoRival, escolherArenaDeDuelo(semente, cenario))
  const world = emptyWorldState(semente)
  // Mesmo palco e mesmas bolas da luta do Lance: eu na amarela, o rival na
  // verde (pontos pintados na arte, ver data/maps.ts). A arena nao tem sala.
  const meuSpawn = mapDef.playerSpawn
  const rivalSpawn = mapDef.spawnPoints[0] ?? mapDef.playerSpawn
  const arena: EstadoDaArena = {
    meuTime: meuTime.map(cloneParaArena),
    rivalTime: rivalTime.map(cloneParaArena),
    indiceMeu: 0,
    indiceRival: 0,
    nomeDoRival,
    resultado: 'lutando',
    trocaMeu: null,
    trocaRival: null,
    ticks: 0,
    ticksDeLuta: 0,
    encounterId: mapDef.enemyPool[0],
    meuSpawn,
    rivalSpawn,
  }
  const player = createPlayerEntity(world.counters, { poke: arena.meuTime[0], x: meuSpawn.x, y: meuSpawn.y })
  player.facing = { x: 0, y: -1 }
  const enemy = entidadeDoRival(world, arena, arena.rivalTime[0])
  const mundo: WorldState = {
    ...world,
    mapDef,
    player,
    enemies: [enemy],
    respawnTimer: null,
    countdownRemaining: mapDef.startCountdown ?? null,
    casaEhOJogador,
    arena,
  }
  // PH-552: os dois se apresentam antes do primeiro golpe, casa primeiro.
  apresentarEntrada(mundo, [player, enemy])
  return mundo
}

function entidadeDoRival(world: Pick<WorldState, 'counters'>, arena: EstadoDaArena, poke: PokeInstance): EnemyEntity {
  const enemy = createEnemyEntity(world.counters, { poke, x: arena.rivalSpawn.x, y: arena.rivalSpawn.y, encounterId: arena.encounterId })
  enemy.aggroRadius = 999
  enemy.leashRadius = 999
  enemy.spawnPoint = { ...arena.rivalSpawn }
  enemy.facing = { x: 0, y: 1 }
  enemy.golpesProprios = true
  return enemy
}

function temAlguemDePe(time: PokeInstance[], aPartirDe: number): number {
  for (let i = aPartirDe; i < time.length; i++) if (time[i].hp > 0) return i
  return -1
}

/**
 * Um passo da arena. Mesmo contrato de `stepWorld`: `silent` cala toast e
 * VFX, nunca muda o resultado.
 */
export function stepArena(world: WorldState, dt: number, opts: { silent?: boolean } = {}): void {
  const arena = world.arena
  const player = world.player
  if (!arena || !player || !world.mapDef) return
  const silent = opts.silent ?? false

  if (arena.resultado !== 'lutando') {
    // PH: comemoracao ao vencer (vitoriaDoDuelo.ts) — a arena ja congela tudo
    // aqui, so falta a pose. Silent tambem: e estado, nao efeito visual.
    // 04/12/2026: antes, quem ficou de pe volta pra frente da propria bola
    // (casaNoDuelo.ts). So desenho de fato — o resultado ja esta decidido e o
    // servidor (silent) nem chega aqui de novo.
    if (!silent) {
      tickAttackAnimTimers(world, dt)
      voltarTodosPraCasa(world, dt)
      // O golpe final termina: parado, o escuro e o clarao dele ficavam na tela.
      tickEffects(world, dt)
    }
    tickVitoriaDoDuelo(world)
    if (!silent) updateAnimations(world, dt)
    return
  }
  arena.ticks++

  tickClimaDeGolpe(world, dt)
  if (world.trickRoomRestante) world.trickRoomRestante = Math.max(0, world.trickRoomRestante - dt)
  decairCampo(world, dt)

  if (world.countdownRemaining != null) {
    world.countdownRemaining -= dt
    if (world.countdownRemaining <= 0) world.countdownRemaining = null
    if (!silent) updateAnimations(world, dt)
    return
  }

  // PH-552: abertura (bola, pose, habilidade de entrada) — a cada entrada de
  // POKE, dos dois lados. Nada anda nem bate ate acabar; so poses e efeitos.
  if (tickAberturaDoDuelo(world, dt, silent)) {
    tickEffects(world, dt)
    tickAttackAnimTimers(world, dt)
    if (!silent) updateAnimations(world, dt)
    return
  }

  // Antes do combate: o tick do golpe final ainda e luta.
  if (!isDead(player) && world.enemies.some((e) => !isDead(e))) arena.ticksDeLuta++

  updateMovement(world, dt)
  updateCombat(world, dt, { silent })
  tickAttackAnimTimers(world, dt)
  if (!silent) updateAnimations(world, dt)

  // Corpo fica em campo (`keepCorpses`); o timer so toca a pose de desmaio.
  for (const enemy of world.enemies) {
    if (!isDead(enemy)) continue
    if (enemy.deathRemovalTimer == null) enemy.deathRemovalTimer = silent ? 0 : DEATH_ANIM_GRACE_PERIOD
    else if (enemy.deathRemovalTimer > 0) enemy.deathRemovalTimer -= dt
  }

  // Troca do meu lado: o proximo de pe entra depois da espera, pela BOLA
  // AMARELA (PH-545, mesma regra de `trocarPorDesmaio` na hunt do Lance e da
  // bola verde do rival), na mesma entidade — HUD e camera seguem
  // `world.player`.
  //
  // PH-552: quem entra se apresenta. As entradas do tick sao juntadas numa
  // chamada so, pra os dois lados caindo juntos apresentarem casa primeiro.
  const entraram: WorldEntity[] = []
  if (isDead(player)) {
    const proximo = temAlguemDePe(arena.meuTime, arena.indiceMeu + 1)
    if (proximo !== -1) {
      arena.trocaMeu = (arena.trocaMeu ?? ESPERA_DE_TROCA_SEGUNDOS) - dt
      if (arena.trocaMeu <= 0) {
        arena.trocaMeu = null
        arena.indiceMeu = proximo
        player.poke = arena.meuTime[proximo]
        player.cooldowns = {}
        player.globalCooldown = 0
        player.flashTimer = 0
        player.fainted = false
        player.deathHandled = false
        player.entradaProcessada = false
        player.state = 'idle'
        player.targetId = null
        player.x = arena.meuSpawn.x
        player.y = arena.meuSpawn.y
        player.pathWaypoints = null
        player.pathIndex = 0
        player.pathTargetX = null
        player.pathTargetY = null
        apagarTodosOsEstagios(player)
        entraram.push(player)
      }
    }
  } else {
    arena.trocaMeu = null
  }

  // Troca do rival: o caido fica como corpo (`keepCorpses`) e o proximo nasce
  // na bola do rival.
  const rivalVivo = world.enemies.some((e) => !isDead(e))
  if (!rivalVivo) {
    const proximo = temAlguemDePe(arena.rivalTime, arena.indiceRival + 1)
    if (proximo !== -1) {
      arena.trocaRival = (arena.trocaRival ?? ESPERA_DE_TROCA_SEGUNDOS) - dt
      if (arena.trocaRival <= 0) {
        arena.trocaRival = null
        arena.indiceRival = proximo
        const substituto = entidadeDoRival(world, arena, arena.rivalTime[proximo])
        world.enemies.push(substituto)
        entraram.push(substituto)
      }
    }
  } else {
    arena.trocaRival = null
  }
  if (entraram.length > 0) apresentarEntrada(world, entraram)

  // Relido DEPOIS das trocas: quem acabou de entrar conta como vivo.
  const meuLadoAcabou = isDead(player) && temAlguemDePe(arena.meuTime, arena.indiceMeu + 1) === -1
  const rivalAcabou = !world.enemies.some((e) => !isDead(e)) && temAlguemDePe(arena.rivalTime, arena.indiceRival + 1) === -1
  if (meuLadoAcabou && rivalAcabou) arena.resultado = 'empate'
  else if (rivalAcabou) arena.resultado = 'vitoria'
  else if (meuLadoAcabou) arena.resultado = 'derrota'
  else if (arena.ticks >= ARENA_TICKS_MAXIMO) arena.resultado = 'empate'

  if (arena.resultado !== 'lutando') {
    player.state = arena.resultado === 'derrota' ? 'dead' : 'idle'
    player.targetId = null
  }
}

/**
 * Resolucao headless — o que o servidor roda. Mesmo `criarMundoArena` +
 * `stepArena` do cliente, com passo fixo e sem VFX.
 */
export function rodarArena(opcoes: OpcoesDaArena, passo: number): { resultado: ResultadoDaArena; ticks: number; ticksDeLuta: number; world: WorldState } {
  const world = criarMundoArena(opcoes)
  while (world.arena!.resultado === 'lutando') stepArena(world, passo, { silent: true })
  return { resultado: world.arena!.resultado, ticks: world.arena!.ticks, ticksDeLuta: world.arena!.ticksDeLuta, world }
}
