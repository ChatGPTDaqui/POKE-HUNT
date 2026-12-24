// O jogo da demo por fora do React: monta o save local do visitante, protege o
// POKE dele e chama o rival. Tudo mexe nas stores de sempre, que na demo rodam
// sem servidor (lib/modoDemo.ts).
import { SPECIES, createPokeInstance } from '@/data/pokes'
import { getMap } from '@/data/maps'
import { STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { createEnemyEntity } from '@/engine/entity'
import { STARTER_IVS, STARTER_LEVEL, STARTER_RARITY } from '@/engine/simulation'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { useAvatarStore } from '@/stores/avatarStore'
import { useSkinDoTreinadorStore } from '@/stores/skinDoTreinadorStore'
import { useUiStore } from '@/stores/uiStore'
import { useCelebracaoStore } from '@/stores/celebracaoStore'
import { ativarPredicoesDeCaptura } from '@/data/remote/predicoesDeCaptura'
import { JOGADOR_DA_DEMO } from '@/lib/modoDemo'
import { COMPRA, KIT, NIVEL_MAXIMO_DA_DEMO, NIVEL_MAXIMO_DO_TREINADOR, type Retrato } from './roteiro'
import { useDemoStore, type JogoGuardado } from './demoStore'

/** O rival que derruba o POKE: a evolucao de um morador da propria rota. */
export const RIVAL = { especie: 'raticate', encontro: `${STARTER_HUNT_ID}_rattata`, nivel: 22 } as const

/** Save do visitante, do zero ou da copia. Chamar ANTES de montar o canvas. */
export function prepararJogo(): void {
  const { inicial, skin, avatar, aRestaurar } = useDemoStore.getState()
  ativarPredicoesDeCaptura(false)
  useGameStateStore.getState().resetToDefaults()
  useWorldStore.getState().resetWorld()
  useUiStore.setState({
    currentScreen: null, autoOpen: false, moreOpen: false, perfilOpen: false, perfilPublicoAlvo: null, analyzerOpen: false,
  })
  // Sem isto a Mochila perguntaria ao servidor o que ha nela.
  useMochilaStore.setState({ carregada: true })
  useAvatarStore.getState().lembrar([[JOGADOR_DA_DEMO, avatar]])
  useSkinDoTreinadorStore.getState().lembrar([[JOGADOR_DA_DEMO, skin]])

  if (aRestaurar) {
    const { autoCatch, ...jogo } = aRestaurar
    useGameStateStore.setState((s) => ({ ...jogo, activeIndex: 0, autoToggles: { ...s.autoToggles, autoCatch } }))
    useGameStateStore.getState().healTeamFully()
    return
  }
  useGameStateStore.setState((s) => ({
    items: {}, wallet: { ...s.wallet, gold: 0 },
    autoToggles: { ...s.autoToggles, autoCatch: false, autoRevive: false },
  }))
  const poke = useWorldStore.getState().sortear((rng) =>
    createPokeInstance(rng, inicial ?? 'charmander', STARTER_LEVEL, { ivs: STARTER_IVS, rarity: STARTER_RARITY }))
  useGameStateStore.getState().addPokeToTeam(poke)
  useGameStateStore.getState().setActiveIndex(0)
}

export function copiaDoJogo(): JogoGuardado {
  const s = useGameStateStore.getState()
  return {
    team: s.team, bagPokes: s.bagPokes, items: s.items, wallet: s.wallet, trainer: s.trainer,
    pokedexKills: s.pokedexKills, autoCatch: s.autoToggles.autoCatch,
  }
}

export function entregarKit(): void {
  const s = useGameStateStore.getState()
  s.addItem('potion', KIT.potion)
  s.addItem('poke_ball', KIT.poke_ball)
  s.addGold(KIT.ouro)
}

/** As Poke Balls "acabaram": a caca passou do tempo sem gastar todas. */
export function esvaziarBolsos(): void {
  const s = useGameStateStore.getState()
  s.removeItem('poke_ball', s.items.poke_ball ?? 0)
  const sobra = (s.items.potion ?? 0) - 1
  if (sobra > 0) s.removeItem('potion', sobra)
}

/** O passo da Loja nunca pode travar por falta de ouro. */
export function garantirOuroDaCompra(compradas: Retrato['compradas'], preco: (item: string) => number): void {
  const falta = (['poke_ball', 'potion'] as const)
    .reduce((n, item) => n + (compradas[item] >= COMPRA ? 0 : COMPRA * preco(item)), 0)
  const s = useGameStateStore.getState()
  if (s.wallet.gold < falta) s.addGold(falta - s.wallet.gold)
}

/** Fora do rival ninguem desmaia na demo: abaixo de um terco da vida, volta a dois tercos. */
export function protegerPoke(): void {
  const { player, mapDef } = useWorldStore.getState()
  if (!player || !mapDef || player.poke.hp > player.poke.stats.hp / 3) return
  useWorldStore.getState().update((w) => {
    if (!w.player) return
    w.player.poke.hp = Math.ceil((w.player.poke.stats.hp * 2) / 3)
    if (w.player.fainted) { w.player.fainted = false; w.player.state = 'wander'; w.player.targetId = null }
  })
}

/** Chance de captura da demo: a primeira e certa, as outras sao generosas. */
export function facilitarCaptura(pokes: number): void {
  const vezes = pokes < 2 ? 100 : 2.2
  const w = useWorldStore.getState()
  if (w.capturaFacilitada === vezes && w.tetoDeNivel) return
  w.update((d) => { d.capturaFacilitada = vezes; d.tetoDeNivel = { poke: NIVEL_MAXIMO_DA_DEMO, treinador: NIVEL_MAXIMO_DO_TREINADOR } })
}

/** Poe o rival em campo, ja de olho no POKE do visitante. */
export function chamarRival(): void {
  const { player, mapDef } = useWorldStore.getState()
  if (!player || !mapDef || !SPECIES[RIVAL.especie] || !getMap(mapDef.id)) return
  const poke = useWorldStore.getState().sortear((rng) => createPokeInstance(rng, RIVAL.especie, RIVAL.nivel))
  // Sem a cura automatica: com ela a queda viraria um cabo de guerra de Potions.
  useGameStateStore.getState().setAutoToggle('autoPot', false)
  useWorldStore.getState().update((w) => {
    if (!w.player) return
    // No lugar de um selvagem que ja estava em campo (chao livre garantido).
    const vaga = w.enemies.find((e) => e.poke.hp > 0)
    const rival = createEnemyEntity(w.counters, {
      poke, x: vaga?.x ?? w.player.x + 120, y: vaga?.y ?? w.player.y, encounterId: RIVAL.encontro,
    })
    rival.targetId = w.player.id
    w.enemies = [rival]
    w.player.targetId = rival.id
  })
}

/** O rival demorou: a queda faz parte da licao, entao ela vem. */
export function apressarRival(segundos: number): void {
  if (segundos < 9) return
  useWorldStore.getState().update((w) => {
    if (!w.player || w.player.fainted) return
    w.player.poke.hp = segundos < 18 ? Math.min(w.player.poke.hp, 1) : 0
    if (segundos >= 18) { w.player.fainted = true; w.player.state = 'idle' }
  })
}

export function depoisDaCura(): void {
  useGameStateStore.getState().setAutoToggle('autoPot', true)
}

/** Saiu da demo sem recarregar a pagina: nada do jogo local pode sobrar. */
export function limparJogo(): void {
  useGameStateStore.getState().resetToDefaults()
  useWorldStore.getState().resetWorld()
  // O reset nao apaga campo opcional que o mundo vazio nao tem.
  useWorldStore.getState().update((w) => { w.capturaFacilitada = undefined; w.tetoDeNivel = undefined })
  useCelebracaoStore.getState().limpar()
  useMochilaStore.setState({ carregada: false })
}
