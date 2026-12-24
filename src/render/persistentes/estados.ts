// O que esta entidade mostra AGORA. Puro: estado da batalha entra, lista de
// desenhos sai. Nenhum relogio, nenhum canvas — os testes leem daqui.
//
// Marca e controle (vaga `orbita`) nao tem desenho no corpo: viram icone na
// coluna fixa ao lado do POKE (coluna.ts).
import { TURNO_SEGUNDOS } from '@/data/abilities'
import { PRAZO_ACABANDO_SEGUNDOS, type ContextoDoEfeito } from '@/data/efeitosVisiveis'
import type { ElementType } from '@/data/generated/types'
import { SPECIES } from '@/data/pokes'
import type { StatDeEstagio, StatusCondition } from '@/data/statusEffects'
import { TRAIT_ANULADA, traitDoPoke } from '@/data/traits'
import type { WorldEntity, WorldState } from '@/engine/types'
import { SINAL_DA_TRAIT } from './habilidades'
import type { EstadoVisual, Vaga } from './tipos'

/** A cor e o icone de cada atributo, na placa do instante. No corpo todos sao seta. */
export const VISUAL_DO_ESTAGIO: Record<StatDeEstagio, { cor: ElementType; icone: string }> = {
  atkFis: { cor: 'FIRE', icone: 'espada' },
  atkEsp: { cor: 'PSYCHIC', icone: 'orbe' },
  def: { cor: 'STEEL', icone: 'escudo' },
  defEsp: { cor: 'ICE', icone: 'cristal' },
  speed: { cor: 'FLYING', icone: 'bota' },
  accuracy: { cor: 'ELECTRIC', icone: 'mira' },
  evasion: { cor: 'FAIRY', icone: 'vulto' },
}

/** Verde sobe, vermelho desce: as mesmas cores das etiquetas (data/efeitosVisiveis.ts). */
export const COR_DAS_SETAS = { sobe: 'GRASS', desce: 'FIGHTING' } as const satisfies Record<string, ElementType>

/** Condicao -> desenho em condicoes.ts. */
export const VISUAL_DA_CONDICAO: Record<StatusCondition, { desenho: string; cor: ElementType }> = {
  burn: { desenho: 'queima', cor: 'FIRE' }, poison: { desenho: 'veneno', cor: 'POISON' }, paralysis: { desenho: 'choque', cor: 'ELECTRIC' },
  freeze: { desenho: 'gelo', cor: 'ICE' }, sleep: { desenho: 'sono', cor: 'PSYCHIC' }, confusion: { desenho: 'confuso', cor: 'ELECTRIC' },
}

interface Receita { vaga: Vaga; desenho: string; cor: ElementType; peso: number }
const r = (vaga: Vaga, desenho: string, cor: ElementType, peso: number): Receita => ({ vaga, desenho, cor, peso })

/** Campos soltos de WorldEntity: escudos, travas, marcas. */
export const VISUAL_DO_CAMPO: Record<string, Receita> = {
  // escudos
  reflect: r('cupula', 'parede', 'FIGHTING', 80),
  lightScreen: r('cupula', 'parede_externa', 'ELECTRIC', 79),
  safeguard: r('cupula', 'veu', 'GRASS', 60),
  mist: r('chao', 'nevoa', 'ICE', 45),
  luckyChant: r('orbita', 'estrela', 'FAIRY', 40),
  wideGuard: r('cupula', 'arco', 'ROCK', 85),
  protegida: r('cupula', 'domo', 'GRASS', 100),
  enduraAtiva: r('aura', 'chama', 'NORMAL', 90),
  substitutoHp: r('orbita', 'boneco', 'GRASS', 95),
  regenPercent: r('chao', 'regeneracao', 'GRASS', 60),
  imuneAoTipoVolatil: r('chao', 'ima', 'ELECTRIC', 65),
  // poder guardado
  estagioDeCritico: r('orbita', 'mira', 'FIRE', 62),
  proximoGolpeCriticoGarantido: r('orbita', 'estrela', 'ELECTRIC', 75),
  flashFireAtivo: r('orbita', 'chama', 'FIRE', 70),
  // controle e maldicao
  presoAte: r('chao', 'grilhao', 'STEEL', 90),
  atracaoRestante: r('orbita', 'coracao', 'FAIRY', 88),
  seeded: r('chao', 'vinha', 'GRASS', 80),
  curseDot: r('orbita', 'prego', 'GHOST', 92),
  nightmareDot: r('orbita', 'lua', 'GHOST', 91),
  silenciadoAte: r('orbita', 'raiva', 'FIRE', 84),
  forcedAbilityUntil: r('orbita', 'repetir', 'FAIRY', 82),
  disabledAbilityUntil: r('orbita', 'proibido', 'PSYCHIC', 81),
  tormentedUntil: r('orbita', 'corrente', 'DARK', 78),
  embargoRestante: r('orbita', 'cadeado', 'DARK', 60),
  curaBloqueadaAte: r('orbita', 'cruz_partida', 'PSYCHIC', 83),
  perishCountdown: r('orbita', 'nota', 'GHOST', 99),
  yawnTurnos: r('orbita', 'sonolento', 'NORMAL', 94),
  destinyBondAtiva: r('aura', 'sombras', 'GHOST', 70),
  revelado: r('orbita', 'olho', 'NORMAL', 50),
  mirado: r('orbita', 'mira', 'STEEL', 77),
  // identidade trocada
  tipoForcado: r('orbita', 'orbe', 'WATER', 55),
  tiposEmBatalha: r('orbita', 'orbe', 'NORMAL', 48),
  golpesCopiados: r('orbita', 'mascara', 'FAIRY', 47),
  razaoDeAtributos: r('orbita', 'troca', 'PSYCHIC', 46),
  traitAnulada: r('orbita', 'proibido', 'POISON', 58),
  traitTrocada: r('orbita', 'mascara', 'GRASS', 44),
  truantDeFolga: r('orbita', 'sonolento', 'GRASS', 72),
  // Baton Pass: os atributos guardados pro proximo POKE da equipe.
  bastao: r('orbita', 'mao', 'GRASS', 56),
}

/** Chaves de `efeitosTemporarios` (engine/systems/efeitosTemporarios.ts). */
export const VISUAL_DO_TEMPORARIO: Record<string, Receita> = {
  tailwind: r('chao', 'vento', 'FLYING', 70),
  unburden: r('chao', 'vento', 'GRASS', 50),
  telekinesis: r('chao', 'ima', 'PSYCHIC', 64),
  helping_hand: r('orbita', 'mao', 'FIRE', 74),
  power_trick: r('orbita', 'troca', 'FIRE', 57),
  follow_me: r('chao', 'alvo', 'FIRE', 76),
  spotlight: r('chao', 'holofote', 'ELECTRIC', 78),
  imprison: r('orbita', 'cadeado', 'PSYCHIC', 61),
  sem_fuga: r('chao', 'teia', 'GHOST', 72),
  ally_switch: r('cupula', 'miragem', 'PSYCHIC', 86),
  spiky_shield: r('cupula', 'espinhos', 'GRASS', 98),
  quick_guard: r('cupula', 'arco', 'FLYING', 87),
  magic_coat: r('cupula', 'domo', 'PSYCHIC', 96),
  snatch: r('orbita', 'mao', 'DARK', 73),
  grudge: r('aura', 'sombras', 'DARK', 68),
  transformado: r('cupula', 'miragem', 'FAIRY', 40),
  forewarn: r('orbita', 'olho', 'PSYCHIC', 59),
  anticipation: r('orbita', 'olho', 'FAIRY', 59),
  unnerve: r('orbita', 'caveira', 'DARK', 53),
}

/** Contabilidade do motor, nao efeito: nao ha o que o jogador deva ver. */
export const TEMPORARIO_SEM_VISUAL: Record<string, string> = {
  berry_comida: 'só impede comer a mesma Berry duas vezes; a cura dela já aparece',
}

const forcaDe = (n: number) => Math.min(3, Math.max(1, Math.abs(n)))
/** Prazo de 999+ s e "ate o fim da luta": nunca esta acabando. */
const acabando = (s: number | null | undefined) => s != null && s > 0 && s <= PRAZO_ACABANDO_SEGUNDOS

export interface Cena {
  clima: WorldState['clima']
  banco: readonly string[]
  /** Ids que alguem tem na mira garantida (Lock-On, Mind Reader). */
  mirados: ReadonlySet<string>
  /** Baton Pass guardado, a espera da troca. */
  bastao: boolean
  /** Neutralizing Gas em campo desliga a habilidade dos outros. */
  gas: boolean
}

const TRAIT_DO_GAS = 'neutralizing_gas'
const SEM_BANCO: readonly string[] = []

export function cenaDoMundo(world: WorldState): Cena {
  const todos = world.player ? [world.player, ...world.enemies] : world.enemies
  const mirados = new Set<string>()
  let gas = false
  for (const e of todos) {
    if (e.poke.hp <= 0) continue
    if (e.miraGarantidaAlvoId) mirados.add(e.miraGarantidaAlvoId)
    if (e.state === 'engaged' || e.kind === 'player') gas ||= traitDoPoke(e.poke) === TRAIT_DO_GAS
  }
  return { clima: world.clima, banco: world.banco?.traits ?? SEM_BANCO, mirados, gas, bastao: !!world.bastao }
}

/** A habilidade do POKE foi desligada (Gastro Acid ou Neutralizing Gas)? So importa em luta. */
function traitDesligada(e: WorldEntity, cena: Cena): boolean {
  return e.poke.trait === TRAIT_ANULADA || (cena.gas && traitDoPoke(e.poke) !== TRAIT_DO_GAS)
}

/** O sinal ativo da habilidade, se a condicao dela vale agora. */
function habilidadeAcesa(e: WorldEntity, cena: Cena) {
  const trait = traitDoPoke(e.poke)
  const a = trait && !traitDesligada(e, cena) ? SINAL_DA_TRAIT[trait]?.ativa : undefined
  return a?.quando({ entidade: e, clima: cena.clima?.tipo ?? null, banco: cena.banco }) ? { trait: trait!, sinal: a } : null
}

/** O que as ETIQUETAS (data/efeitosVisiveis.ts) precisam saber do mundo: a mesma leitura do desenho. */
export function contextoDoEfeito(e: WorldEntity, cena: Cena): ContextoDoEfeito {
  return {
    mirado: cena.mirados.has(e.id),
    bastao: cena.bastao && e.kind === 'player',
    gas: cena.gas && traitDesligada(e, cena) && (e.state === 'engaged' || e.kind === 'player'),
    // Fora de luta a etiqueta seria ruido: Sturdy vale com a vida cheia, o tempo todo.
    habilidade: e.targetId || e.state === 'engaged' ? habilidadeAcesa(e, cena)?.trait ?? null : null,
  }
}

export function estadosVisuais(e: WorldEntity, cena: Cena): EstadoVisual[] {
  const lista: EstadoVisual[] = []
  if (e.poke.hp <= 0) return lista
  const por = (id: string, receita: Receita | undefined, prazo: number | null, extra: Partial<EstadoVisual> = {}) => {
    if (receita) lista.push({ id, vaga: receita.vaga, desenho: receita.desenho, cor: receita.cor, peso: receita.peso, forca: 2, acabando: acabando(prazo), ...extra })
  }

  for (const c of [e.poke.status, e.statusVolatil]) {
    const v = c && VISUAL_DA_CONDICAO[c.tipo]
    if (v) lista.push({ id: `condicao-${c.tipo}`, vaga: 'condicao', desenho: v.desenho, cor: v.cor, forca: 2, acabando: false, peso: 100 })
  }

  for (const stat of Object.keys(VISUAL_DO_ESTAGIO) as StatDeEstagio[]) {
    const n = e.estagios?.[stat] ?? 0
    if (n === 0) continue
    const desenho = n > 0 ? 'sobe' : 'desce'
    // O atributo dura ate a fonte que vence por ULTIMO, como no HUD.
    const fontes = e.estagiosFonte?.[stat] ?? []
    let prazo: number | null = fontes.length > 0 ? 0 : null
    for (const f of fontes) prazo = prazo === null || f.expiraEm == null ? null : Math.max(prazo, f.expiraEm)
    lista.push({ id: `estagio-${stat}`, vaga: 'setas', desenho, cor: COR_DAS_SETAS[desenho], forca: forcaDe(n), acabando: acabando(prazo), peso: 70 + Math.abs(n) * 3 })
  }

  const campo = (chave: string, valor: number | null | undefined, extra?: Partial<EstadoVisual>) => {
    if ((valor ?? 0) > 0) por(chave, VISUAL_DO_CAMPO[chave], valor!, extra)
  }
  const marca = (chave: string, ligada: unknown, extra?: Partial<EstadoVisual>) => {
    if (ligada) por(chave, VISUAL_DO_CAMPO[chave], null, extra)
  }
  const esc = e.escudos
  if (esc) {
    campo('reflect', esc.reflect); campo('lightScreen', esc.lightScreen); campo('safeguard', esc.safeguard)
    campo('mist', esc.mist); campo('luckyChant', esc.luckyChant); campo('wideGuard', esc.wideGuard)
  }
  marca('protegida', e.protegida)
  marca('enduraAtiva', e.enduraAtiva)
  marca('substitutoHp', (e.substitutoHp ?? 0) > 0)
  marca('regenPercent', (e.regenPercent ?? 0) > 0)
  if (e.imuneAoTipoVolatil) campo('imuneAoTipoVolatil', e.imuneAoTipoVolatil.restante)
  marca('estagioDeCritico', (e.estagioDeCritico ?? 0) > 0)
  marca('proximoGolpeCriticoGarantido', e.proximoGolpeCriticoGarantido)
  marca('flashFireAtivo', e.flashFireAtivo)
  campo('presoAte', e.presoAte)
  campo('atracaoRestante', e.atracaoRestante)
  marca('seeded', e.seeded)
  marca('curseDot', e.curseDot)
  marca('nightmareDot', e.nightmareDot)
  campo('silenciadoAte', e.silenciadoAte)
  if (e.forcedAbilityId) campo('forcedAbilityUntil', e.forcedAbilityUntil)
  if (e.disabledAbilityId) campo('disabledAbilityUntil', e.disabledAbilityUntil)
  campo('tormentedUntil', e.tormentedUntil)
  campo('embargoRestante', e.embargoRestante)
  campo('curaBloqueadaAte', e.curaBloqueadaAte)
  marca('perishCountdown', e.perishCountdown != null)
  marca('yawnTurnos', e.yawnTurnos != null)
  marca('destinyBondAtiva', e.destinyBondAtiva)
  marca('revelado', e.revelado)
  marca('mirado', cena.mirados.has(e.id))
  marca('truantDeFolga', e.truantDeFolga)
  marca('bastao', cena.bastao && e.kind === 'player')

  // Transform muda tipo, golpes, atributos e habilidade de uma vez: um efeito
  // so conta a historia, em vez de quatro sigilos dizendo a mesma coisa.
  const transformado = (e.efeitosTemporarios?.transformado ?? 0) > 0
  if (!transformado) {
    marca('golpesCopiados', e.golpesCopiados)
    marca('razaoDeAtributos', e.razaoDeAtributos)
    if (e.tiposEmBatalha && !e.tipoForcado && e.tiposEmBatalha[0] !== SPECIES[e.poke.speciesId]?.type) {
      marca('tiposEmBatalha', true, { cor: e.tiposEmBatalha[0] })
    }
  }
  if (e.tipoForcado) marca('tipoForcado', true, { cor: e.tipoForcado })

  if (e.efeitosTemporarios) {
    for (const chave of Object.keys(e.efeitosTemporarios)) {
      const s = e.efeitosTemporarios[chave] ?? 0
      if (s > 0) por(`temp-${chave}`, VISUAL_DO_TEMPORARIO[chave], s)
    }
  }

  // --- habilidade -------------------------------------------------------------
  const trait = traitDoPoke(e.poke)
  if (traitDesligada(e, cena)) marca('traitAnulada', e.state === 'engaged' || e.kind === 'player')
  else {
    if (e.traitOriginal !== undefined && !transformado) marca('traitTrocada', true)
    const sinal = trait ? SINAL_DA_TRAIT[trait] : undefined
    const acesa = habilidadeAcesa(e, cena)
    if (acesa) {
      const { vaga, desenho, cor } = acesa.sinal
      // Peso baixo: buff e debuff da luta ganham a vaga da habilidade.
      lista.push({ id: `trait-${trait}`, vaga, desenho, cor, forca: 1, acabando: false, peso: 42 })
    }
    if (sinal?.presenca) {
      const [desenho, cor] = sinal.presenca
      lista.push({ id: `presenca-${trait}`, vaga: 'presenca', desenho, cor, forca: 1, acabando: false, peso: 1 })
    }
  }
  return lista
}

/**
 * Lotacao de cada vaga. `completo` e o POKE do jogador e o alvo dele, os dois
 * que decidem a luta (a mesma regra da fileira de etiquetas); os outros mostram
 * so o mais importante, senao quatro inimigos com buff viram uma fogueira.
 */
export const LOTACAO: Record<'completo' | 'resumo', Record<Vaga, number>> = {
  completo: { aura: 1, chao: 1, cupula: 2, setas: 2, condicao: 2, orbita: 0, presenca: 1 },
  resumo: { aura: 1, chao: 1, cupula: 1, setas: 1, condicao: 2, orbita: 0, presenca: 0 },
}

/** Aplica a lotacao: os de maior peso ficam, na ordem de peso. */
export function naLotacao(lista: readonly EstadoVisual[], completo: boolean): EstadoVisual[] {
  const limite = LOTACAO[completo ? 'completo' : 'resumo']
  const usadas: Partial<Record<Vaga, number>> = {}
  const vistos = new Set<string>()
  return [...lista].sort((a, b) => b.peso - a.peso || (a.id < b.id ? -1 : 1)).filter((s) => {
    // Dois motivos com o MESMO desenho e cor seriam o mesmo pixel duas vezes.
    const igual = `${s.vaga}:${s.desenho}:${s.cor}`
    if (vistos.has(igual) || (usadas[s.vaga] ?? 0) >= limite[s.vaga]) return false
    vistos.add(igual)
    usadas[s.vaga] = (usadas[s.vaga] ?? 0) + 1
    return true
  })
}

// --- o campo inteiro -----------------------------------------------------------

export interface EfeitoDeCampo { id: string; cor: ElementType; acabando: boolean; forca: number }

/** Efeito que vale pro lugar, e nao pra um POKE (chaves de `world.campo`). */
export const COR_DO_CAMPO: Record<string, ElementType> = {
  trick_room: 'PSYCHIC', gravity: 'DARK', magic_room: 'FAIRY', wonder_room: 'ICE',
  grassy_terrain: 'GRASS', electric_terrain: 'ELECTRIC', water_sport: 'WATER', mud_sport: 'GROUND', ion_deluge: 'ELECTRIC',
  spikes: 'STEEL', toxic_spikes: 'POISON', stealth_rock: 'ROCK', sticky_web: 'BUG',
}

export function efeitosDoCampo(world: WorldState): EfeitoDeCampo[] {
  const lista: EfeitoDeCampo[] = []
  const por = (id: string, s: number, forca = 1) => {
    if (s > 0 && COR_DO_CAMPO[id]) lista.push({ id, cor: COR_DO_CAMPO[id], acabando: acabando(s), forca })
  }
  por('trick_room', world.trickRoomRestante ?? 0)
  for (const chave of Object.keys(world.campo ?? {})) por(chave, world.campo?.[chave] ?? 0)
  const h = world.enemyHazards
  if (h) {
    por('spikes', h.spikes > 0 ? Infinity : 0, h.spikes)
    por('toxic_spikes', h.toxicSpikes > 0 ? Infinity : 0, h.toxicSpikes)
    por('stealth_rock', h.stealthRock ? Infinity : 0)
    por('sticky_web', h.stickyWeb ? Infinity : 0)
  }
  return lista
}

/** Wish a caminho: 0 (acabou de pedir) a 1 (vai cair agora). `null` = nenhum. */
export function desejoACaminho(world: WorldState, id: string): number | null {
  let menor = Infinity
  for (const w of world.pendingWishes) if (w.targetId === id) menor = Math.min(menor, w.timer)
  return menor === Infinity ? null : 1 - Math.min(1, Math.max(0, menor / (2 * TURNO_SEGUNDOS)))
}
