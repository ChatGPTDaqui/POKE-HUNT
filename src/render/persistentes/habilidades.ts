// As 150 habilidades (Traits), uma a uma, e o que cada uma mostra no corpo.
//
// Dois tipos de sinal, porque sao duas informacoes diferentes:
//   ATIVA     a habilidade depende de uma condicao e a condicao vale AGORA
//             (Blaze com pouca vida, Swift Swim na chuva): efeito continuo.
//   PRESENCA  a habilidade e passiva e vale sempre (Static, Rough Skin): um
//             sinal de um segundo a cada cinco. Continuo, ele deixaria todo POKE
//             do jogo aceso o tempo todo, e aura deixaria de significar buff.
//
// Habilidade que vira ESTAGIO de atributo (Speed Boost, Intimidate, Moxie...)
// aparece pela aura do atributo; aqui fica so a presenca dela.
// Habilidade nova no catalogo sem linha aqui derruba `cobertura.test.ts`.
import type { ElementType } from '@/data/generated/types'
import type { ClimaTipo, WorldEntity } from '@/engine/types'
import type { Vaga } from './tipos'

export interface SituacaoDaTrait { entidade: WorldEntity; clima: ClimaTipo | null; banco: readonly string[] }

interface Ativa { quando: (s: SituacaoDaTrait) => boolean; vaga: Vaga; desenho: string; cor: ElementType }
export interface SinalDaTrait {
  /** Desenho da presenca e a cor. `null` quando a habilidade so tem o modo ativo. */
  presenca: [desenho: string, cor: ElementType] | null
  ativa?: Ativa
}

const hp = (s: SituacaoDaTrait) => s.entidade.poke.hp / Math.max(1, s.entidade.poke.stats.hp)
// As mesmas fracoes do combate: LOW_HP_TRAIT_HP_FRACTION e HP cheio.
const noAperto = (s: SituacaoDaTrait) => hp(s) <= 1 / 3
const cheio = (s: SituacaoDaTrait) => hp(s) >= 1
const comStatus = (s: SituacaoDaTrait) => !!s.entidade.poke.status
const status = (tipo: string) => (s: SituacaoDaTrait) => s.entidade.poke.status?.tipo === tipo
const clima = (...tipos: ClimaTipo[]) => (s: SituacaoDaTrait) => s.clima !== null && tipos.includes(s.clima)
const noBanco = (...traits: string[]) => (s: SituacaoDaTrait) => s.entidade.kind === 'player' && traits.some((t) => s.banco.includes(t))

const passiva = (desenho: string, cor: ElementType): SinalDaTrait => ({ presenca: [desenho, cor] })
const ativa = (quando: Ativa['quando'], vaga: Vaga, desenho: string, cor: ElementType): SinalDaTrait =>
  ({ presenca: null, ativa: { quando, vaga, desenho, cor } })

export const SINAL_DA_TRAIT: Record<string, SinalDaTrait> = {
  // --- ultimo folego: abaixo de 1/3 da vida ----------------------------------
  blaze: ativa(noAperto, 'aura', 'chama', 'FIRE'),
  torrent: ativa(noAperto, 'aura', 'mare', 'WATER'),
  overgrow: ativa(noAperto, 'aura', 'folhagem', 'GRASS'),
  swarm: ativa(noAperto, 'aura', 'enxame', 'BUG'),
  // --- forca que nasce da condicao -------------------------------------------
  guts: ativa(comStatus, 'aura', 'chama', 'FIGHTING'),
  toxic_boost: ativa(status('poison'), 'aura', 'chama', 'POISON'),
  marvel_scale: ativa(comStatus, 'cupula', 'escamas', 'WATER'),
  quick_feet: ativa(comStatus, 'chao', 'vento', 'ELECTRIC'),
  poison_heal: ativa(status('poison'), 'chao', 'regeneracao', 'POISON'),
  early_bird: ativa(status('sleep'), 'orbita', 'sol', 'FIRE'),
  tangled_feet: ativa((s) => s.entidade.statusVolatil?.tipo === 'confusion', 'cupula', 'miragem', 'FLYING'),
  // --- vida cheia ------------------------------------------------------------
  multiscale: ativa(cheio, 'cupula', 'escamas', 'DRAGON'),
  sturdy: ativa(cheio, 'cupula', 'placas', 'ROCK'),
  // --- clima -----------------------------------------------------------------
  chlorophyll: ativa(clima('sol'), 'chao', 'vento', 'GRASS'),
  swift_swim: ativa(clima('chuva'), 'chao', 'vento', 'WATER'),
  sand_rush: ativa(clima('areia'), 'chao', 'vento', 'GROUND'),
  sand_force: ativa(clima('areia'), 'aura', 'redemoinho', 'GROUND'),
  solar_power: ativa(clima('sol'), 'aura', 'essencia', 'FIRE'),
  sand_veil: ativa(clima('areia'), 'cupula', 'miragem', 'GROUND'),
  snow_cloak: ativa(clima('granizo', 'neve'), 'cupula', 'miragem', 'ICE'),
  rain_dish: ativa(clima('chuva'), 'chao', 'regeneracao', 'WATER'),
  ice_body: ativa(clima('granizo'), 'chao', 'regeneracao', 'ICE'),
  hydration: ativa(clima('chuva'), 'chao', 'regeneracao', 'WATER'),
  dry_skin: ativa(clima('chuva'), 'chao', 'regeneracao', 'WATER'),
  leaf_guard: ativa(clima('sol'), 'cupula', 'folhas', 'GRASS'),
  harvest: ativa(clima('sol'), 'orbita', 'fruta', 'GRASS'),
  forecast: ativa((s) => s.clima !== null, 'orbita', 'nuvem', 'FLYING'),
  // --- apoio que vem da equipe -----------------------------------------------
  plus: ativa(noBanco('plus', 'minus'), 'orbita', 'mais', 'FIRE'),
  minus: ativa(noBanco('plus', 'minus'), 'orbita', 'menos', 'WATER'),
  friend_guard: passiva('placa', 'FAIRY'),
  healer: passiva('cruz', 'FAIRY'),
  telepathy: passiva('onda', 'PSYCHIC'),
  // --- pele que revida -------------------------------------------------------
  static: passiva('raio', 'ELECTRIC'),
  flame_body: passiva('brasa', 'FIRE'),
  poison_point: passiva('bolha', 'POISON'),
  poison_touch: passiva('bolha', 'POISON'),
  effect_spore: passiva('esporo', 'BUG'),
  rough_skin: passiva('brilho', 'GROUND'),
  aftermath: passiva('brasa', 'GHOST'),
  cute_charm: passiva('coracao', 'FAIRY'),
  cursed_body: passiva('fogo_fatuo', 'GHOST'),
  liquid_ooze: passiva('gota', 'POISON'),
  stench: passiva('gas', 'POISON'),
  weak_armor: passiva('lasca', 'ROCK'),
  color_change: passiva('prisma', 'NORMAL'),
  // --- absorve um tipo -------------------------------------------------------
  flash_fire: passiva('brasa', 'FIRE'),
  volt_absorb: passiva('raio', 'ELECTRIC'),
  lightning_rod: passiva('raio', 'ELECTRIC'),
  water_absorb: passiva('gota', 'WATER'),
  storm_drain: passiva('gota', 'WATER'),
  sap_sipper: passiva('folha', 'GRASS'),
  wind_rider: passiva('brisa', 'FLYING'),
  levitate: passiva('flutua', 'PSYCHIC'),
  // --- forca bruta e tecnica -------------------------------------------------
  huge_power: passiva('brasa', 'FIGHTING'),
  pure_power: passiva('brasa', 'FIGHTING'),
  hustle: passiva('brasa', 'FIGHTING'),
  iron_fist: passiva('brilho', 'FIGHTING'),
  reckless: passiva('brasa', 'FIGHTING'),
  rock_head: passiva('brilho', 'ROCK'),
  sheer_force: passiva('brasa', 'GROUND'),
  technician: passiva('brilho', 'STEEL'),
  adaptability: passiva('prisma', 'NORMAL'),
  analytic: passiva('olho', 'STEEL'),
  tinted_lens: passiva('olho', 'BUG'),
  sniper: passiva('mira', 'DARK'),
  super_luck: passiva('estrela', 'ELECTRIC'),
  serene_grace: passiva('estrela', 'FAIRY'),
  skill_link: passiva('brilho', 'NORMAL'),
  rivalry: passiva('brasa', 'DARK'),
  scrappy: passiva('brasa', 'NORMAL'),
  normalize: passiva('onda', 'NORMAL'),
  protean: passiva('prisma', 'WATER'),
  no_guard: passiva('mira', 'FIGHTING'),
  compound_eyes: passiva('olho', 'BUG'),
  keen_eye: passiva('olho', 'FLYING'),
  mold_breaker: passiva('lasca', 'GROUND'),
  infiltrator: passiva('sombra', 'GHOST'),
  prankster: passiva('estrela', 'DARK'),
  // --- reacao que vira estagio -----------------------------------------------
  anger_point: passiva('raiva', 'FIRE'),
  justified: passiva('brilho', 'FIGHTING'),
  moxie: passiva('brasa', 'DARK'),
  defiant: passiva('raiva', 'FIGHTING'),
  competitive: passiva('raiva', 'PSYCHIC'),
  rattled: passiva('brisa', 'BUG'),
  steadfast: passiva('brisa', 'FIGHTING'),
  speed_boost: passiva('brisa', 'FIRE'),
  moody: passiva('prisma', 'PSYCHIC'),
  contrary: passiva('troca', 'PSYCHIC'),
  simple: passiva('onda', 'WATER'),
  download: passiva('prisma', 'STEEL'),
  // --- blindagem -------------------------------------------------------------
  battle_armor: passiva('placa', 'STEEL'),
  shell_armor: passiva('placa', 'WATER'),
  big_pecks: passiva('placa', 'FLYING'),
  clear_body: passiva('placa', 'ICE'),
  white_smoke: passiva('gas', 'NORMAL'),
  hyper_cutter: passiva('brilho', 'STEEL'),
  filter: passiva('placa', 'PSYCHIC'),
  solid_rock: passiva('placa', 'ROCK'),
  thick_fat: passiva('placa', 'NORMAL'),
  shield_dust: passiva('esporo', 'NORMAL'),
  overcoat: passiva('placa', 'GRASS'),
  soundproof: passiva('onda', 'NORMAL'),
  wonder_guard: passiva('placa', 'GHOST'),
  wonder_skin: passiva('placa', 'FAIRY'),
  magic_guard: passiva('placa', 'PSYCHIC'),
  magic_bounce: passiva('placa', 'PSYCHIC'),
  unaware: passiva('onda', 'FAIRY'),
  sticky_hold: passiva('gota', 'POISON'),
  suction_cups: passiva('flutua', 'WATER'),
  damp: passiva('gota', 'WATER'),
  // --- mente e corpo sao -----------------------------------------------------
  immunity: passiva('cruz', 'POISON'),
  limber: passiva('brisa', 'NORMAL'),
  insomnia: passiva('olho', 'DARK'),
  vital_spirit: passiva('olho', 'FIGHTING'),
  water_veil: passiva('gota', 'WATER'),
  magma_armor: passiva('brasa', 'FIRE'),
  own_tempo: passiva('onda', 'PSYCHIC'),
  inner_focus: passiva('onda', 'FIGHTING'),
  oblivious: passiva('onda', 'NORMAL'),
  shed_skin: passiva('lasca', 'BUG'),
  natural_cure: passiva('cruz', 'GRASS'),
  regenerator: passiva('cruz', 'GRASS'),
  synchronize: passiva('troca', 'PSYCHIC'),
  // --- quem manda no campo ---------------------------------------------------
  drizzle: passiva('gota', 'WATER'),
  drought: passiva('brasa', 'FIRE'),
  sand_stream: passiva('poeira', 'GROUND'),
  cloud_nine: passiva('gas', 'FLYING'),
  air_lock: passiva('brisa', 'DRAGON'),
  neutralizing_gas: passiva('gas', 'POISON'),
  pressure: passiva('peso', 'GHOST'),
  intimidate: passiva('raiva', 'DARK'),
  stall: passiva('peso', 'NORMAL'),
  shadow_tag: passiva('sombra', 'GHOST'),
  arena_trap: passiva('poeira', 'GROUND'),
  magnet_pull: passiva('raio', 'STEEL'),
  trace: passiva('troca', 'STEEL'),
  imposter: passiva('prisma', 'FAIRY'),
  // Entram em campo como efeito com prazo (`efeitosTemporarios`), e o sigilo
  // continuo delas sai de estados.ts; aqui e so a presenca.
  forewarn: passiva('olho', 'PSYCHIC'),
  anticipation: passiva('olho', 'FAIRY'),
  unnerve: passiva('raiva', 'GHOST'),
  unburden: passiva('brisa', 'GRASS'),
  // Folga do Truant e estado proprio (`truantDeFolga`), em estados.ts.
  truant: passiva('peso', 'NORMAL'),
  // --- caca e bolso ----------------------------------------------------------
  pickup: passiva('estrela', 'NORMAL'),
  honey_gather: passiva('gota', 'ELECTRIC'),
  pickpocket: passiva('sombra', 'DARK'),
  frisk: passiva('olho', 'GHOST'),
  gluttony: passiva('fruta', 'GRASS'),
  illuminate: passiva('estrela', 'ELECTRIC'),
  run_away: passiva('brisa', 'NORMAL'),
  heavy_metal: passiva('peso', 'STEEL'),
  light_metal: passiva('brisa', 'STEEL'),
}
