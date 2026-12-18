// Bancada: o que o dobro dos atributos do chefe e o passo por Velocidade custam.
//
//   npm run build:engine && node scripts/harness/forca-do-chefe-e-passo.mjs [motor.js]
//
// Passe o caminho de outro build do motor para comparar com a versao anterior.
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const motor = process.argv[2]
const { createRng, createPokeInstance, buildMapWorld, stepWorld, defaultGameStateData } =
  await import(motor ? pathToFileURL(resolve(motor)).href : '../../authority/engine/headless.js')

const PASSO = 1 / 30
const SEMENTES = Number(process.env.SEMENTES ?? 30)
const LIMITE = 420

function estado(poke, c) {
  const d = defaultGameStateData()
  d.team = [poke]
  d.autoToggles = { ...d.autoToggles, autoRevive: true, autoPot: true }
  d.lureConfig = { ligado: false, quantidade: 2 }
  return {
    ...d,
    hasItem: (id) => id === 'potion' || id === 'revive',
    removeItem: () => { c.itens++; return true }, consumeItem: () => true,
    addGold: (n) => { c.ouro += n }, grantTrainerExp: () => {}, addItem: () => {},
    setPokedexKillEntry: () => {}, setBiomaProgress: () => {}, updatePokeInstance: () => {},
    setActiveIndex: () => {}, setTrainer: () => {}, unlockContinent: () => {}, isContinentUnlocked: () => true,
    addCapturedPoke: () => {}, incrementPerfStats: () => {}, isItemLocked: () => false,
    addPokeToTeam: () => {}, moveTeamToBag: () => {},
  }
}

// [hunt, especie, nivel]: o POKE no nivel em que o jogador chega ali.
const CENARIOS = [
  ['route_46', 'charmander', 3], ['campo_aberto_e1', 'charmander', 8], ['campo_aberto_e1', 'charmander', 14],
  ['campo_aberto_e1', 'rattata', 14], ['campo_aberto_e1', 'charmeleon', 25],
  ['campo_aberto_e4', 'charmeleon', 35], ['campo_aberto_e4', 'charizard', 60], ['campo_aberto_e7', 'charizard', 100],
]
const media = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)

for (const [hunt, especie, nivel] of CENARIOS) {
  const ate = [], luta = [], mortes = [], abates = []
  let semChefe = 0, naoCaiu = 0
  for (let s = 1; s <= SEMENTES; s++) {
    const c = { itens: 0, ouro: 0 }
    const poke = createPokeInstance(createRng(s), especie, nivel)
    const w = buildMapWorld(hunt, poke, { seed: s, rng: createRng(s), counters: { entity: 1, effect: 1, pendingHit: 1 } })
    const g = estado(poke, c)
    let nasceu = null, caiu = null, m = 0, desm = false, n = 0
    for (let t = 0; t < LIMITE; t += PASSO) {
      n += stepWorld(w, PASSO, g, { silent: true }).length
      const chefe = w.enemies.find((e) => e.isProtetor)
      if (nasceu == null && chefe) nasceu = t
      if (nasceu != null) {
        if (w.player?.fainted && !desm) m++
        desm = Boolean(w.player?.fainted)
        if (!chefe || chefe.poke.hp <= 0) { caiu = t; break }
      }
    }
    if (nasceu == null) { semChefe++; abates.push(n); continue }
    ate.push(nasceu); mortes.push(m)
    if (caiu == null) naoCaiu++; else luta.push(caiu - nasceu)
  }
  console.log(`${hunt.padEnd(17)} ${especie.padEnd(11)} Nv${String(nivel).padEnd(4)}`
    + ` ate o chefe ${media(ate).toFixed(0).padStart(4)}s  luta ${media(luta).toFixed(1).padStart(5)}s`
    + `  desmaios ${media(mortes).toFixed(2)}  nao caiu ${naoCaiu}/${SEMENTES}  sem chefe ${semChefe}`)
}
