// VITRINE DOS GOLPES MAGNIFICOS (vitrine-golpes.html) — `vite dev` e staging.
// O dono escolhe o golpe e assiste em repeticao, em qualquer velocidade, no
// motor e no Renderer de verdade. Tambem e a bancada de captura:
// `scripts/harness/capturar-golpe.mjs` usa `window.vitrine`.
import { createRng } from '@/core/rng'
import { getAbility } from '@/data/abilities'
import { createPokeInstance, type PokeInstance } from '@/data/pokes'
import { criarMundoArena, stepArena } from '@/engine/arena'
import { buildMapWorld, LIVE_SIM_STEP_SECONDS, stepWorld } from '@/engine/simulation'
import type { WorldState } from '@/engine/types'
import { desenharVfx, registrarCanvasDeVfx } from '@/render/camadaVfx'
import { Renderer } from '@/render/renderer'
import { MAGNIFICOS, MAGNIFICOS_DE_AREA } from '@/render/vfx/magnificos'
import { useGameStateStore } from '@/stores/gameStateStore'
import { FICHAS } from './fichasDosGolpes'

type Cena = 'duelo' | 'campo'
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const IDS = [...Object.keys(MAGNIFICOS), ...Object.keys(MAGNIFICOS_DE_AREA)]
  .sort((a, b) => getAbility(a)!.type.localeCompare(getAbility(b)!.type) || getAbility(b)!.power - getAbility(a)!.power)
const TIPOS: Record<string, string> = {
  NORMAL: 'Normal', FIRE: 'Fogo', WATER: 'Água', GRASS: 'Planta', ELECTRIC: 'Elétrico', ICE: 'Gelo', FIGHTING: 'Lutador', POISON: 'Veneno', GROUND: 'Terra',
  FLYING: 'Voador', PSYCHIC: 'Psíquico', BUG: 'Inseto', ROCK: 'Pedra', GHOST: 'Fantasma', DRAGON: 'Dragão', DARK: 'Sombrio', STEEL: 'Aço', FAIRY: 'Fada',
}

const jogo = el<HTMLCanvasElement>('jogo'), vfx = el<HTMLCanvasElement>('vfx')
registrarCanvasDeVfx(vfx)
const renderer = new Renderer(jogo)
function medir(): void {
  for (const c of [jogo, vfx]) { c.width = c.clientWidth; c.height = c.clientHeight }
  renderer.handleResize()
}
new ResizeObserver(medir).observe(el('tela'))
medir()

// O Renderer le `performance.now`: a vitrine da a ele o relogio da cena, e a
// camera lenta atinge tudo por igual.
const relogioReal = performance.now.bind(performance)
let agora = 1000
performance.now = () => agora

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------

const IV = { hp: 31, atkFis: 31, atkEsp: 31, def: 31, defEsp: 31, speed: 31 }
function poke(especie: string, nivel: number, golpe: string): PokeInstance {
  const p = createPokeInstance(createRng(5), especie, nivel, { ivs: { ...IV }, rarity: 'legendary' })
  p.unlockedAbilities = [golpe]; p.activeAbilities = [golpe]
  return p
}
/** HP de sobra: o alvo aguenta e a cena repete. */
function robusto(p: PokeInstance): PokeInstance { p.stats = { ...p.stats, hp: p.stats.hp * 4 }; p.hp = p.stats.hp; return p }

/** Normal e imune a Fantasma: sem trocar o alvo, o golpe passa e nao machuca. */
const ALVO: Record<string, string> = { phantom_force: 'machamp', shadow_ball: 'machamp' }
const MAPAS_DO_CAMPO = 'mata_e5'
function montar(id: string, cena: Cena, semente: number): WorldState {
  const quem = FICHAS[id]?.quem ?? 'eevee'
  if (cena === 'campo') return buildMapWorld(MAPAS_DO_CAMPO, robusto(poke(quem, 60, id)), { seed: semente, rng: createRng(semente), counters: { entity: 1, effect: 1, pendingHit: 1 } })
  return criarMundoArena({ semente, meuTime: [robusto(poke(quem, 80, id))], rivalTime: [robusto(poke(ALVO[id] ?? 'snorlax', 80, 'growl'))], nomeDoRival: 'Alvo', cenario: null })
}
function andar(w: WorldState): void {
  if (w.arena) stepArena(w, LIVE_SIM_STEP_SECONDS)
  else {
    stepWorld(w, LIVE_SIM_STEP_SECONDS, useGameStateStore.getState())
    const p = w.player?.poke
    if (p && p.hp > 0) p.hp = p.stats.hp
  }
}
const meuEfeito = (w: WorldState, id: string) => w.effects.find((e) => e.type === 'abilityEffect' && e.abilityId === id && !e.statusDirection && e.id === w.player?.frase?.efeitoId)
/** O golpe comecou? A preparacao (dois turnos) tambem conta: ela faz parte da cena. */
const comecou = (w: WorldState, id: string) => w.player?.preparando?.abilityId === id || w.pendingHits.some((h) => h.atrasadoDe && h.ability.id === id) || !!meuEfeito(w, id)

const LIMITE = Math.round(40 / LIVE_SIM_STEP_SECONDS)
const boas = new Map<string, { semente: number; passos: number }>()
/** Procura uma semente em que o golpe sai logo e ACERTA (o que erra some no meio). */
function ensaiar(id: string, cena: Cena): { semente: number; passos: number } {
  const chave = `${id}|${cena}`
  const pronta = boas.get(chave)
  if (pronta) return pronta
  let reserva = { semente: 1, passos: 0 }
  for (let semente = 1; semente <= 14; semente++) {
    const w = montar(id, cena, semente)
    let passos = 0
    while (passos < LIMITE && !comecou(w, id)) { andar(w); passos++ }
    if (passos >= LIMITE) continue
    reserva = { semente, passos }
    let acertou = false
    for (let i = 0; i < 9 / LIVE_SIM_STEP_SECONDS && !acertou; i++) {
      andar(w)
      acertou = w.effects.some((e) => e.type === 'damageNumber' && e.ownerId !== w.player?.id && (e.value ?? 0) > 0) && w.effects.some((e) => e.abilityId === id && (e.pausas?.length ?? 0) > 0)
    }
    if (acertou) break
  }
  boas.set(chave, reserva)
  return reserva
}

let id = IDS[0], cena: Cena = 'duelo', world: WorldState
/** ms de cena desde o comeco do golpe; e quanto falta para repetir depois que ele acaba. */
let tempo = 0, silencio = 0
function recomecar(): void {
  const { semente, passos } = ensaiar(id, cena)
  world = montar(id, cena, semente)
  // Tres passos antes de o golpe comecar: a repeticao abre com os dois parados.
  for (let i = 0; i < passos - 3; i++) andar(world)
  tempo = 0; silencio = 0; sobra = 0
}

let sobra = 0
/** Avanca `dt` s de cena e desenha. */
function avancar(dt: number): void {
  agora += dt * 1000; tempo += dt * 1000; sobra += dt
  while (sobra >= LIVE_SIM_STEP_SECONDS) { andar(world); sobra -= LIVE_SIM_STEP_SECONDS }
  desenhar(dt)
}
function desenhar(dt: number): void {
  renderer.movimentoReduzido = el<HTMLInputElement>('reduzido').checked
  if (world.mapDef) renderer.renderMap(world.mapDef, world)
  desenharVfx(dt)
}
const emCurso = () => !!world.player?.preparando || world.effects.some((e) => e.abilityId === id) || world.pendingHits.some((h) => h.ability.id === id)

// ---------------------------------------------------------------------------
// Controles
// ---------------------------------------------------------------------------

const sel = el<HTMLSelectElement>('golpe')
for (const i of IDS) { const g = getAbility(i)!; sel.add(new Option(`${TIPOS[g.type]} · ${g.name} (${g.power})`, i)) }
let velocidade = 1, pausado = false
const botoes = [1, 0.5, 0.25, 0.1].map((v) => {
  const b = document.createElement('button')
  b.textContent = `${String(v).replace('.', ',')}×`
  b.onclick = () => { velocidade = v; marcar() }
  el('velocidades').append(b)
  return [v, b] as const
})
const marcar = () => { for (const [v, b] of botoes) b.setAttribute('aria-pressed', String(v === velocidade)) }
marcar()
function escolher(novo: string): void {
  id = novo; sel.value = novo
  const g = getAbility(id)!
  el('nome').textContent = `${g.name} · ${TIPOS[g.type]} · poder ${g.power}`
  el('conceito').textContent = FICHAS[id]?.conceito ?? ''
  try { history.replaceState(null, '', `?golpe=${id}&cena=${cena}`) } catch { /* arquivo local */ }
  recomecar()
}
const vizinho = (d: number) => escolher(IDS[(IDS.indexOf(id) + d + IDS.length) % IDS.length])
sel.onchange = () => escolher(sel.value)
el('anterior').onclick = () => vizinho(-1)
el('proximo').onclick = () => vizinho(1)
el<HTMLSelectElement>('cena').onchange = (e) => { cena = (e.target as HTMLSelectElement).value as Cena; escolher(id) }
el('pausa').onclick = () => { pausado = !pausado; el('pausa').textContent = pausado ? 'Continuar' : 'Pausar' }
el('passo').onclick = () => { pausado = true; el('pausa').textContent = 'Continuar'; avancar(1 / 30) }

const q = new URLSearchParams(location.search)
if (q.get('cena') === 'campo') { cena = 'campo'; el<HTMLSelectElement>('cena').value = 'campo' }
escolher(IDS.includes(q.get('golpe') ?? '') ? q.get('golpe')! : IDS[0])

// ---------------------------------------------------------------------------
// Captura: quadros exatos, sem depender do relogio da maquina
// ---------------------------------------------------------------------------

let manual = false
const vitrine = {
  ids: IDS,
  /** Prepara a cena parada no comeco do golpe. */
  abrir(golpe: string, onde: Cena, reduzido = false): void {
    manual = true; cena = onde; el<HTMLInputElement>('reduzido').checked = reduzido; escolher(golpe); avancar(1 / 60)
  },
  avancar(ms: number): void { for (let i = 0, n = Math.max(1, Math.round(ms / (1000 / 60))); i < n; i++) avancar(1 / 60) },
  /** ms desde que o golpe SAIU (negativo na intencao); `null` se ele ainda nao foi disparado. */
  instante(): number | null {
    const e = world.effects.find((o) => o.type === 'abilityEffect' && o.abilityId === id)
    return e ? Math.round((e.age - e.delay) * 1000) : null
  },
  /** Custo medio (ms) de desenhar a cena como ela esta, e o de cada quadro. */
  medir(quadros: number): { media: number; p95: number; pior: number } {
    const t: number[] = []
    for (let i = 0; i < quadros; i++) {
      agora += 1000 / 60; sobra += 1 / 60
      while (sobra >= LIVE_SIM_STEP_SECONDS) { andar(world); sobra -= LIVE_SIM_STEP_SECONDS }
      const t0 = relogioReal(); desenhar(1 / 60); jogo.getContext('2d')!.getImageData(0, 0, 1, 1); t.push(relogioReal() - t0)
    }
    t.sort((a, b) => a - b)
    return { media: t.reduce((a, b) => a + b, 0) / t.length, p95: t[Math.floor(t.length * 0.95)], pior: t[t.length - 1] }
  },
  /** O quadro atual da cena como PNG, recortado em volta da luta. */
  quadro(largura: number, altura: number): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = largura; c.height = altura
    c.getContext('2d')!.drawImage(jogo, (jogo.width - largura) / 2, (jogo.height - altura) / 2, largura, altura, 0, 0, largura, altura)
    return c
  },
}
;(window as unknown as { vitrine: typeof vitrine }).vitrine = vitrine

let ultimo = relogioReal()
requestAnimationFrame(function quadro() {
  const t = relogioReal(), dt = Math.min(1 / 15, (t - ultimo) / 1000)
  ultimo = t
  if (!manual && !pausado) {
    avancar(dt * velocidade)
    silencio = emCurso() || tempo < 800 ? 0 : silencio + dt * 1000 * velocidade
    if (silencio > 500 || tempo > 14000) { if (el<HTMLInputElement>('passar').checked) vizinho(1); else recomecar() }
  }
  requestAnimationFrame(quadro)
})
