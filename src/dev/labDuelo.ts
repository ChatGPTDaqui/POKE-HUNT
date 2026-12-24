// Bancada da coreografia de batalha, duelo e campo (lab-duelo.html) — `vite dev` e staging,
// nunca producao. Motor real da arena + Renderer real, numa tela de 375 px
// (celular), pra revisar investida, arremesso, guarda e a volta pra bola sem
// depender de conta logada nem de rival real.
import { createRng } from '@/core/rng'
import { createPokeInstance, type PokeInstance } from '@/data/pokes'
import { criarMundoArena, stepArena } from '@/engine/arena'
import type { ElementType } from '@/data/generated/types'
import { buildMapWorld, LIVE_SIM_STEP_SECONDS, stepWorld } from '@/engine/simulation'
import { useGameStateStore } from '@/stores/gameStateStore'
import type { WorldState } from '@/engine/types'
import { Renderer } from '@/render/renderer'
import { desenharVfx, registrarCanvasDeVfx } from '@/render/camadaVfx'

const IV = { hp: 31, atkFis: 31, atkEsp: 31, def: 31, defEsp: 31, speed: 31 }
function time(seed: number, especies: string[], nivel: number): PokeInstance[] {
  const rng = createRng(seed)
  return especies.map((id) => createPokeInstance(rng, id, nivel, { ivs: { ...IV }, rarity: 'legendary' }))
}

const DUELOS: Record<string, { meu: string[]; dele: string[]; nivelDele: number; golpes?: [string[], string[]] }> = {
  // Golpes de apoio dos dois lados: placa de origem, coluna, laco e condicoes (render/persistentes).
  'Buffs e condições A': { meu: ['venusaur'], dele: ['snorlax'], nivelDele: 80, golpes: [['leech_seed', 'growl', 'swords_dance', 'tackle'], ['screech', 'thunder_wave', 'taunt', 'tackle']] },
  'Buffs e condições B': { meu: ['alakazam'], dele: ['gengar'], nivelDele: 80, golpes: [['reflect', 'light_screen', 'toxic', 'confusion'], ['will_o_wisp', 'confuse_ray', 'curse', 'lick']] },
  'Blaziken × Machamp (contato)': { meu: ['blaziken', 'gengar'], dele: ['machamp', 'scizor'], nivelDele: 74 },
  'Dragonite × Tyranitar': { meu: ['dragonite'], dele: ['tyranitar', 'salamence'], nivelDele: 76 },
  'Seis contra seis': {
    meu: ['charizard', 'blastoise', 'venusaur', 'gengar', 'alakazam', 'snorlax'],
    dele: ['pidgeot', 'crobat', 'skarmory', 'gyarados', 'dragonite', 'swellow'], nivelDele: 80,
  },
  'Sceptile × bot fraco (KO e troca)': { meu: ['sceptile'], dele: ['rattata', 'pidgey', 'zubat'], nivelDele: 30 },
}

/** Campo: a hunt de verdade, com os inimigos atacando cada um no proprio relogio. */
const CAMPOS: Record<string, { mapa: string; meu: string; nivel: number }> = {
  'Campo: Charizard na mata 5': { mapa: 'mata_e5', meu: 'charizard', nivel: 60 },
  'Campo: Blaziken na mata 5 (contato)': { mapa: 'mata_e5', meu: 'blaziken', nivel: 60 },
  'Campo: Venusaur no mar 5': { mapa: 'marinho_e5', meu: 'venusaur', nivel: 60 },
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const selDuelo = el<HTMLSelectElement>('duelo')
for (const nome of [...Object.keys(DUELOS), ...Object.keys(CAMPOS)]) selDuelo.add(new Option(nome, nome))
const jogo = el<HTMLCanvasElement>('jogo')
const vfx = el<HTMLCanvasElement>('vfx')
for (const c of [jogo, vfx]) {
  c.width = c.clientWidth
  c.height = c.clientHeight
}
registrarCanvasDeVfx(vfx)
const renderer = new Renderer(jogo)
renderer.handleResize()
renderer.treinador.nome = 'Você'

let world: WorldState
function reiniciar(): void {
  const campo = CAMPOS[selDuelo.value]
  if (campo) {
    world = buildMapWorld(campo.mapa, time(3, [campo.meu], campo.nivel)[0], { seed: 7, rng: createRng(7), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    return
  }
  const d = DUELOS[selDuelo.value]
  // `?arena=FIRE` mostra a arena de um tipo; sem, a sorteada pela semente.
  const arena = new URLSearchParams(location.search).get('arena')?.toUpperCase() as ElementType | undefined
  const [meuTime, rivalTime] = [time(1, d.meu, 80), time(2, d.dele, d.nivelDele)]
  d.golpes?.forEach((g, i) => { for (const p of i ? rivalTime : meuTime) { p.unlockedAbilities = [...g]; p.activeAbilities = [...g] } })
  world = criarMundoArena({ semente: 7, meuTime, rivalTime, nomeDoRival: 'Bot', cenario: arena ?? null })
  renderer.treinadorRival.nome = 'Bot'
}
reiniciar()
selDuelo.onchange = reiniciar
el<HTMLButtonElement>('reiniciar').onclick = reiniciar

// CAPTURA: relogio controlado de fora, pra tirar quadros com o ritmo exato do
// jogo mesmo com a aba em segundo plano (rAF parado). `quadro(ms)` avanca
// simulacao, relogio do desenho e VFX juntos e desenha uma vez.
const relogioReal = performance.now.bind(performance)
let relogioFalso: number | null = null
performance.now = () => relogioFalso ?? relogioReal()

let sobra = 0
function avancar(dt: number): void {
  sobra += dt
  while (sobra >= LIVE_SIM_STEP_SECONDS) {
    if (world.arena) stepArena(world, LIVE_SIM_STEP_SECONDS)
    else {
      stepWorld(world, LIVE_SIM_STEP_SECONDS, useGameStateStore.getState())
      // Bancada sem fim: o POKE quase nunca cai, e recomeca se cair.
      const p = world.player?.poke
      if (p && p.hp <= 0) reiniciar()
      else if (p && p.hp < p.stats.hp * 0.6) p.hp = p.stats.hp
    }
    sobra -= LIVE_SIM_STEP_SECONDS
  }
}
function desenhar(dt: number): void {
  renderer.movimentoReduzido = el<HTMLInputElement>('reduzido').checked
  if (world.mapDef) renderer.renderMap(world.mapDef, world)
  desenharVfx(dt)
}

const lab = {
  get world() { return world },
  renderer,
  reiniciar,
  /** Liga o modo de captura: o rAF para de mexer no mundo. */
  capturar(): void { relogioFalso = relogioReal() },
  /** Avanca `ms` de jogo em passos de quadro e desenha. */
  quadro(ms: number): void {
    const passos = Math.max(1, Math.round(ms / (1000 / 60)))
    for (let i = 0; i < passos; i++) {
      relogioFalso! += 1000 / 60
      avancar(1 / 60)
      desenhar(1 / 60)
    }
  },
}
;(window as unknown as { labDuelo: typeof lab }).labDuelo = lab

let ultimo = performance.now()
requestAnimationFrame(function quadro() {
  if (relogioFalso === null) {
    const agora = performance.now()
    const dt = Math.min(1 / 15, (agora - ultimo) / 1000)
    ultimo = agora
    avancar(dt * Number(el<HTMLSelectElement>('velocidade').value))
    desenhar(dt)
  }
  requestAnimationFrame(quadro)
})
