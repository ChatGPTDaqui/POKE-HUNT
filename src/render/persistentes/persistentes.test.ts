// O MAPA: todo golpe de status, toda habilidade e todo estado do motor tem um
// desenho que fica, ou um motivo escrito pra nao ter. Golpe novo sem entrada
// aqui quebra o teste — foi assim que ~40 estados ficaram invisiveis antes.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ABILITIES } from '@/data/abilities'
import { efeitosDoLugar, efeitosVisiveis } from '@/data/efeitosVisiveis'
import { TRAIT_ANULADA, TRAITS } from '@/data/traits'
import type { WorldEntity, WorldState } from '@/engine/types'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { PELES } from '../vfx/paletas'
import { campoNaLotacao, DESENHOS_DO_CAMPO } from './campo'
import { DESENHOS } from './desenhos'
import {
  cenaDoMundo, contextoDoEfeito, COR_DO_CAMPO, desejoACaminho, efeitosDoCampo, estadosVisuais, LOTACAO, naLotacao,
  TEMPORARIO_SEM_VISUAL, VISUAL_DA_CONDICAO, VISUAL_DO_CAMPO, VISUAL_DO_ESTAGIO, VISUAL_DO_TEMPORARIO, type Cena,
} from './estados'
import { SINAL_DA_TRAIT } from './habilidades'
import { SIGILOS } from './sigilos'
import type { EstadoVisual, Vaga } from './tipos'

const CENA: Cena = { clima: null, banco: [], mirados: new Set(), gas: false, bastao: false }
const ent = (extra: Record<string, unknown> = {}, poke: Record<string, unknown> = {}): WorldEntity => ({
  id: 'e1', kind: 'player', state: 'engaged',
  poke: { uid: 'u1', speciesId: 'pikachu', hp: 50, stats: { hp: 100 }, status: null, trait: null, ...poke }, ...extra,
}) as unknown as WorldEntity
const ids = (e: WorldEntity, cena = CENA) => estadosVisuais(e, cena).filter((s) => s.vaga !== 'presenca').map((s) => s.id)

/** Contexto que aceita tudo e guarda se algum numero saiu invalido. */
function ctxFalso() {
  const ruins: string[] = []
  let chamadas = 0
  const alvo: Record<string | symbol, unknown> = { globalAlpha: 1 }
  const ctx = new Proxy(alvo, {
    get: (o, k) => k in o ? o[k] : (...a: unknown[]) => {
      chamadas++
      if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) ruins.push(`${String(k)}(${a.join()})`)
      if (k === 'ellipse' && ((a[2] as number) < 0 || (a[3] as number) < 0)) ruins.push(`ellipse negativa ${a.join()}`)
      if (k === 'arc' && (a[2] as number) < 0) ruins.push(`arc negativo ${a.join()}`)
    },
    set: (o, k, v) => { o[k] = v; return true },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, ruins, chamadas: () => chamadas }
}

/** Golpe de status que so o motor conhece (sem statChanges/status/cura no dado) -> o que fica na tela. */
const GOLPE_QUE_FICA: Record<string, string> = {
  aurora_veil: 'campo:reflect', reflect: 'campo:reflect', light_screen: 'campo:lightScreen', safeguard: 'campo:safeguard',
  mist: 'campo:mist', lucky_chant: 'campo:luckyChant', wide_guard: 'campo:wideGuard',
  protect: 'campo:protegida', detect: 'campo:protegida', endure: 'campo:enduraAtiva', substitute: 'campo:substitutoHp',
  aqua_ring: 'campo:regenPercent', ingrain: 'campo:regenPercent', magnet_rise: 'campo:imuneAoTipoVolatil',
  focus_energy: 'campo:estagioDeCritico', laser_focus: 'campo:proximoGolpeCriticoGarantido',
  lock_on: 'campo:mirado', mind_reader: 'campo:mirado', foresight: 'campo:revelado', odor_sleuth: 'campo:revelado', miracle_eye: 'campo:revelado',
  leech_seed: 'campo:seeded', curse: 'campo:curseDot', nightmare: 'campo:nightmareDot', attract: 'campo:atracaoRestante',
  taunt: 'campo:silenciadoAte', encore: 'campo:forcedAbilityUntil', disable: 'campo:disabledAbilityUntil', torment: 'campo:tormentedUntil',
  embargo: 'campo:embargoRestante', heal_block: 'campo:curaBloqueadaAte', perish_song: 'campo:perishCountdown', yawn: 'campo:yawnTurnos',
  destiny_bond: 'campo:destinyBondAtiva', baton_pass: 'campo:bastao',
  soak: 'campo:tipoForcado', reflect_type: 'campo:tiposEmBatalha', conversion: 'campo:tiposEmBatalha', conversion_2: 'campo:tiposEmBatalha', camouflage: 'campo:tiposEmBatalha',
  mimic: 'campo:golpesCopiados', sketch: 'campo:golpesCopiados', power_split: 'campo:razaoDeAtributos', guard_split: 'campo:razaoDeAtributos',
  gastro_acid: 'campo:traitAnulada', role_play: 'campo:traitTrocada', worry_seed: 'campo:traitTrocada', entrainment: 'campo:traitTrocada',
  transform: 'temp:transformado', tailwind: 'temp:tailwind', telekinesis: 'temp:telekinesis', helping_hand: 'temp:helping_hand',
  power_trick: 'temp:power_trick', follow_me: 'temp:follow_me', rage_powder: 'temp:follow_me', spotlight: 'temp:spotlight',
  imprison: 'temp:imprison', ally_switch: 'temp:ally_switch', spiky_shield: 'temp:spiky_shield', quick_guard: 'temp:quick_guard',
  magic_coat: 'temp:magic_coat', snatch: 'temp:snatch', grudge: 'temp:grudge',
  spider_web: 'temp:sem_fuga', block: 'temp:sem_fuga', mean_look: 'temp:sem_fuga',
  trick_room: 'lugar:trick_room', gravity: 'lugar:gravity', magic_room: 'lugar:magic_room', wonder_room: 'lugar:wonder_room',
  water_sport: 'lugar:water_sport', mud_sport: 'lugar:mud_sport', ion_deluge: 'lugar:ion_deluge',
  grassy_terrain: 'lugar:grassy_terrain', electric_terrain: 'lugar:electric_terrain',
  spikes: 'lugar:spikes', toxic_spikes: 'lugar:toxic_spikes', stealth_rock: 'lugar:stealth_rock', sticky_web: 'lugar:sticky_web',
  // Mexem em atributos por codigo: caem nos desenhos de estagio.
  guard_swap: 'estagio', power_swap: 'estagio', psych_up: 'estagio', acupressure: 'estagio', belly_drum: 'estagio', flash: 'estagio',
  wish: 'desejo',
}
const CLIMA = 'o clima ja tem camada propria (render/climaVisual.ts)'
const UMA_VEZ = 'acontece e acaba: a animacao do golpe basta'
const COPIA = 'usa outro golpe: vale o desenho do golpe que saiu'
const CONDICAO = 'mexe em condicao, que ja tem tinta e desenho no corpo'
const GOLPE_INSTANTANEO: Record<string, string> = {
  rain_dance: CLIMA, sunny_day: CLIMA, hail: CLIMA, sandstorm: CLIMA,
  roar: UMA_VEZ, whirlwind: UMA_VEZ, teleport: UMA_VEZ, splash: UMA_VEZ, haze: UMA_VEZ, spite: UMA_VEZ, pain_split: UMA_VEZ,
  quash: UMA_VEZ, after_you: UMA_VEZ, trick: UMA_VEZ, switcheroo: UMA_VEZ, bestow: UMA_VEZ, recycle: UMA_VEZ,
  healing_wish: 'cura quem entra na hora da troca: nao ha POKE em campo pra vestir',
  heal_bell: CONDICAO, aromatherapy: CONDICAO, refresh: CONDICAO, psycho_shift: CONDICAO, rest: CONDICAO,
  me_first: COPIA, metronome: COPIA, mirror_move: COPIA, copycat: COPIA, assist: COPIA, sleep_talk: COPIA, nature_power: COPIA,
}

const temVisual = (ref: string): boolean => {
  const [tipo, chave] = ref.split(':')
  if (tipo === 'campo') return chave in VISUAL_DO_CAMPO
  if (tipo === 'temp') return chave in VISUAL_DO_TEMPORARIO
  if (tipo === 'lugar') return chave in COR_DO_CAMPO && chave in DESENHOS_DO_CAMPO
  return ref === 'estagio' || ref === 'desejo'
}

describe('mapa dos golpes', () => {
  it('todo golpe de status fica na tela ou tem motivo pra nao ficar', () => {
    const faltando = Object.values(ABILITIES)
      .filter((a) => a.category === 'status' && !a.statChanges?.length && !a.status && !a.healPercent)
      .map((a) => a.id).filter((id) => !(id in GOLPE_QUE_FICA) && !(id in GOLPE_INSTANTANEO))
    expect(faltando).toEqual([])
  })
  it('todo destino do mapa existe', () => {
    expect(Object.entries(GOLPE_QUE_FICA).filter(([, ref]) => !temVisual(ref))).toEqual([])
  })
  it('todo atributo que um golpe muda tem desenho pra cima e pra baixo', () => {
    for (const a of Object.values(ABILITIES)) {
      for (const s of a.statChanges ?? []) expect(VISUAL_DO_ESTAGIO, `${a.id}: ${s.stat}`).toHaveProperty(s.stat)
    }
  })
})

describe('mapa das habilidades', () => {
  it('toda habilidade do catalogo tem sinal, e nenhum sinal sobra', () => {
    expect(Object.keys(TRAITS).filter((t) => !SINAL_DA_TRAIT[t])).toEqual([])
    expect(Object.keys(SINAL_DA_TRAIT).filter((t) => !(t in TRAITS))).toEqual([])
  })
  it('habilidade anulada, ou sob Neutralizing Gas, perde o sinal', () => {
    const com = (trait: string, cena = CENA) => estadosVisuais(ent({}, { trait }), cena).map((s) => s.id)
    expect(com('static')).toEqual(['presenca-static'])
    expect(com(TRAIT_ANULADA)).toEqual(['traitAnulada'])
    expect(com('static', { ...CENA, gas: true })).toEqual(['traitAnulada'])
  })
  it('a aura da habilidade so acende quando ela esta valendo', () => {
    expect(ids(ent({}, { trait: 'blaze', hp: 90 }))).toEqual([])
    expect(ids(ent({}, { trait: 'blaze', hp: 10 }))).toEqual(['trait-blaze'])
  })
})

describe('mapa dos estados do motor', () => {
  const motor = path.resolve(import.meta.dirname, '../../engine/systems')
  const fontes = fs.readdirSync(motor).filter((f) => f.endsWith('.ts') && !f.includes('.test.')).map((f) => fs.readFileSync(path.join(motor, f), 'utf8')).join('\n')

  it('toda chave gravada por darEfeito tem desenho', () => {
    const chaves = [...fontes.matchAll(/darEfeito\([^,()]+, '(\w+)'/g)].map((m) => m[1])
    expect(chaves.length).toBeGreaterThan(8)
    expect(chaves.filter((c) => !(c in VISUAL_DO_TEMPORARIO) && !(c in TEMPORARIO_SEM_VISUAL))).toEqual([])
  })

  it('todo campo que o fim da luta limpa tem desenho ou motivo', () => {
    const SEM_DESENHO: Record<string, string> = {
      statusVolatil: 'confusao: VISUAL_DA_CONDICAO', preparando: 'desenho proprio (preparoDoGolpe.ts)',
      escudos: 'desenhado escudo por escudo', estagiosFonte: 'origem dos estagios', traitOriginal: 'vira traitTrocada',
      miraGarantidaAlvoId: 'desenhado no ALVO (mirado)', disabledAbilityId: 'par de disabledAbilityUntil', forcedAbilityId: 'par de forcedAbilityUntil',
      ultimoQuash: 'contabilidade', lastUsedAbilityId: 'contabilidade', perdeVez: 'contabilidade', danoDoBide: 'contabilidade',
      repeticaoDoItem: 'contabilidade', entradaProcessada: 'contabilidade', protecoesSeguidas: 'contabilidade',
    }
    const corpo = fontes.slice(fontes.indexOf('export function limparEstadoVolatil'))
    const campos = [...corpo.slice(0, corpo.indexOf('\n}')).matchAll(/entity\.(\w+) = /g)].map((m) => m[1])
    expect(campos.length).toBeGreaterThan(25)
    expect(campos.filter((c) => !(c in VISUAL_DO_CAMPO) && !(c in SEM_DESENHO))).toEqual([])
  })

  it.each([
    [{ estagios: { atkFis: 2 } }, 'estagio-atkFis'], [{ statusVolatil: { tipo: 'confusion' } }, 'condicao-confusion'], [{ escudos: { reflect: 9 } }, 'reflect'], [{ protegida: true }, 'protegida'],
    [{ substitutoHp: 5 }, 'substitutoHp'], [{ presoAte: 5 }, 'presoAte'], [{ yawnTurnos: 1 }, 'yawnTurnos'],
    [{ perishCountdown: 0 }, 'perishCountdown'], [{ tipoForcado: 'WATER' }, 'tipoForcado'], [{ efeitosTemporarios: { tailwind: 3 } }, 'temp-tailwind'],
  ])('%j acende %s, e some com o estado', (estado, id) => {
    expect(ids(ent(estado))).toEqual([id])
    expect(ids(ent())).toEqual([])
    expect(ids(ent(estado, { hp: 0 }))).toEqual([])
  })

  it('so pisca no fim quem tem prazo', () => {
    const s = (extra: Record<string, unknown>) => estadosVisuais(ent(extra), CENA)[0]
    expect(s({ escudos: { reflect: 1 } }).acabando).toBe(true)
    expect(s({ escudos: { reflect: 15 } }).acabando).toBe(false)
    expect(s({ curseDot: true }).acabando).toBe(false)
    expect(s({ estagios: { def: 1 }, estagiosFonte: { def: [{ expiraEm: 1 }, { expiraEm: 15 }] } }).acabando).toBe(false)
  })

  it('a mira garantida aparece no alvo, e o Wish desce ate a hora', () => {
    const world = { player: ent({ miraGarantidaAlvoId: 'x' }), enemies: [], clima: null, pendingWishes: [{ timer: 0, targetId: 'e1' }] } as unknown as WorldState
    const cena = cenaDoMundo(world)
    expect(ids({ ...ent(), id: 'x' } as WorldEntity, cena)).toEqual(['mirado'])
    expect(desejoACaminho(world, 'e1')).toBe(1)
    expect(desejoACaminho(world, 'x')).toBeNull()
  })

  it('salas, terrenos e armadilhas do campo tem desenho', () => {
    expect(Object.keys(DESENHOS_DO_CAMPO).sort()).toEqual(Object.keys(COR_DO_CAMPO).sort())
    const lista = efeitosDoCampo({ trickRoomRestante: 5, campo: { gravity: 5, mud_sport: 5 }, enemyHazards: { spikes: 2, toxicSpikes: 1, stealthRock: true, stickyWeb: true } } as unknown as WorldState)
    expect(lista).toHaveLength(7)
    expect(campoNaLotacao(lista)).toHaveLength(4)
  })
})

describe('todo desenho do corpo tem nome no HUD', () => {
  // Estado de exemplo por chave. Desenho novo no mapa sem exemplo reprova.
  const EXEMPLO: Record<string, [Record<string, unknown>, Partial<Cena>?]> = {
    ...Object.fromEntries(['reflect', 'lightScreen', 'safeguard', 'mist', 'luckyChant', 'wideGuard'].map((k) => [k, [{ escudos: { [k]: 9 } }]])),
    ...Object.fromEntries(['protegida', 'enduraAtiva', 'proximoGolpeCriticoGarantido', 'flashFireAtivo', 'curseDot', 'nightmareDot', 'destinyBondAtiva', 'truantDeFolga'].map((k) => [k, [{ [k]: true }]])),
    ...Object.fromEntries(['substitutoHp', 'estagioDeCritico', 'presoAte', 'atracaoRestante', 'silenciadoAte', 'tormentedUntil', 'embargoRestante', 'curaBloqueadaAte', 'perishCountdown', 'yawnTurnos'].map((k) => [k, [{ [k]: 2 }]])),
    regenPercent: [{ regenPercent: 1 / 16 }], imuneAoTipoVolatil: [{ imuneAoTipoVolatil: { tipo: 'GROUND', restante: 9 } }],
    seeded: [{ seeded: { sourceId: 'x' } }], revelado: [{ revelado: 'ghost' }], tipoForcado: [{ tipoForcado: 'WATER' }],
    forcedAbilityUntil: [{ forcedAbilityId: 'tackle', forcedAbilityUntil: 5 }], disabledAbilityUntil: [{ disabledAbilityId: 'tackle', disabledAbilityUntil: 5 }],
    tiposEmBatalha: [{ tiposEmBatalha: ['DRAGON', null] }], golpesCopiados: [{ golpesCopiados: ['tackle'] }], razaoDeAtributos: [{ razaoDeAtributos: { def: 1.2 } }],
    traitTrocada: [{ traitOriginal: null }], mirado: [{}, { mirados: new Set(['e1']) }], bastao: [{}, { bastao: true }], traitAnulada: [{}, { gas: true }],
    ...Object.fromEntries(Object.keys(VISUAL_DO_TEMPORARIO).map((k) => [`temp-${k}`, [{ efeitosTemporarios: { [k]: 5 } }]])),
  }
  const chaves = [...Object.keys(VISUAL_DO_CAMPO), ...Object.keys(VISUAL_DO_TEMPORARIO).map((k) => `temp-${k}`)]
  const etiquetas = (chave: string) => {
    const [estado, extra] = EXEMPLO[chave]
    const cena = { ...CENA, ...extra }
    const e = { ...ent(estado, { trait: 'static' }), kind: 'player' } as WorldEntity
    expect(estadosVisuais(e, cena).map((s) => s.id), chave).toContain(chave)
    return efeitosVisiveis(e, contextoDoEfeito(e, cena))
  }

  it('uma etiqueta para cada estado, com nome e explicacao', () => {
    expect(chaves.filter((k) => !EXEMPLO[k])).toEqual([])
    for (const k of chaves) {
      const l = etiquetas(k)
      expect(l, k).toHaveLength(1)
      expect(l[0].nome && l[0].verbete.corpo[0], k).toBeTruthy()
    }
  })
  it('traduzidas em ingles e espanhol', () => {
    for (const dic of [EN, ES]) {
      const t = criarTradutor(dic)
      // Nome proprio do jogo original (Tailwind, Reflect...) fica igual nos tres idiomas.
      const semTraducao = chaves.flatMap((k) => etiquetas(k)[0].verbete.corpo).filter((x) => t.traduzir(x) == null)
      expect(semTraducao).toEqual([])
    }
  })
  it('a habilidade acesa ganha etiqueta so durante a luta', () => {
    const blaze = ent({}, { trait: 'blaze', hp: 10 })
    const nomes = (e: WorldEntity) => efeitosVisiveis(e, contextoDoEfeito(e, CENA)).map((x) => x.nome)
    expect(nomes({ ...blaze, state: 'idle', targetId: null } as unknown as WorldEntity)).toEqual([])
    expect(nomes({ ...blaze, targetId: 'x' } as WorldEntity)).toEqual(['Blaze'])
  })
  it('todo desenho do chao tem etiqueta traduzida, e armadilha diz de quem e', () => {
    const mundo = {
      trickRoomRestante: 9, enemyHazards: { spikes: 2, toxicSpikes: 1, stealthRock: true, stickyWeb: true },
      campo: Object.fromEntries(Object.keys(COR_DO_CAMPO).filter((k) => !['trick_room', 'spikes', 'toxic_spikes', 'stealth_rock', 'sticky_web'].includes(k)).map((k) => [k, 9])),
    } as unknown as WorldState
    const lista = efeitosDoLugar(mundo)
    expect(lista.map((x) => x.id).sort()).toEqual(Object.keys(COR_DO_CAMPO).map((k) => `campo-${k}`).sort())
    expect(lista.find((x) => x.nome === 'Spikes')).toMatchObject({ polaridade: 'bom', detalhe: '2/3', prazo: null })
    expect(lista.find((x) => x.nome === 'Trick Room')).toMatchObject({ polaridade: 'neutro', prazo: 9 })
    for (const dic of [EN, ES]) expect(lista.flatMap((x) => x.verbete.corpo).filter((x) => criarTradutor(dic).traduzir(x) == null)).toEqual([])
    expect(efeitosDoLugar({})).toEqual([])
  })
  it('prazo "ate o fim da luta" nao vira contagem', () => {
    const e = ent({ efeitosTemporarios: { imprison: 9999, tailwind: 6 } })
    expect(efeitosVisiveis(e).map((x) => x.prazo)).toEqual([null, 6])
  })
})

describe('lotacao', () => {
  it('mantem os de maior peso dentro do limite de cada vaga', () => {
    const muitos = estadosVisuais(ent({
      estagios: { atkFis: 6, atkEsp: 1, def: 2, defEsp: 2, speed: 2 }, escudos: { reflect: 9, lightScreen: 9, mist: 9, luckyChant: 9 }, enduraAtiva: true,
      protegida: true, curseDot: true, nightmareDot: true, atracaoRestante: 9, perishCountdown: 2, substitutoHp: 3,
    }), CENA)
    for (const completo of [true, false]) {
      const conta: Partial<Record<Vaga, number>> = {}
      for (const s of naLotacao(muitos, completo)) conta[s.vaga] = (conta[s.vaga] ?? 0) + 1
      for (const [vaga, n] of Object.entries(conta)) expect(n).toBeLessThanOrEqual(LOTACAO[completo ? 'completo' : 'resumo'][vaga as Vaga])
    }
    // Icone solto nao ocupa vaga no corpo: vai pra coluna (coluna.test.ts).
    expect(naLotacao(muitos, true).filter((s) => s.vaga === 'orbita')).toEqual([])
  })
})

describe('desenhos', () => {
  const receitas: Pick<EstadoVisual, 'vaga' | 'desenho'>[] = [
    ...Object.values(VISUAL_DO_ESTAGIO).map((v) => ({ vaga: 'orbita' as const, desenho: v.icone })),
    ...(['sobe', 'desce'] as const).map((desenho) => ({ vaga: 'setas' as const, desenho })),
    ...Object.values(VISUAL_DA_CONDICAO).map((v) => ({ vaga: 'condicao' as const, desenho: v!.desenho })),
    ...Object.values(VISUAL_DO_CAMPO), ...Object.values(VISUAL_DO_TEMPORARIO),
    ...Object.values(SINAL_DA_TRAIT).flatMap((s) => [
      ...(s.ativa ? [s.ativa] : []), ...(s.presenca ? [{ vaga: 'presenca' as const, desenho: s.presenca[0] }] : []),
    ]),
  ]
  it('toda receita aponta pra um desenho que existe, e nenhum desenho sobra', () => {
    const existe = (v: Vaga, d: string) => (v === 'orbita' ? d in SIGILOS : d in DESENHOS[v])
    expect(receitas.filter((r) => !existe(r.vaga, r.desenho)).map((r) => `${r.vaga}/${r.desenho}`)).toEqual([])
    const usados = new Set(receitas.map((r) => `${r.vaga}/${r.desenho}`))
    expect(Object.entries(DESENHOS).flatMap(([v, ds]) => Object.keys(ds).map((d) => `${v}/${d}`)).filter((d) => !usados.has(d))).toEqual([])
  })
  it('sigilos sao 9x9', () => {
    for (const [nome, linhas] of Object.entries(SIGILOS)) {
      expect(linhas, nome).toHaveLength(9)
      for (const l of linhas) expect(l, nome).toHaveLength(9)
    }
  })
  it('todo desenho pinta algo no laco, sem numero invalido, do menor ao maior corpo', () => {
    for (const [vaga, ds] of Object.entries(DESENHOS)) {
      for (const [nome, desenho] of Object.entries(ds)) {
        const { ctx, ruins, chamadas } = ctxFalso()
        for (const c of [{ alt: 16, meia: 9 }, { alt: 96, meia: 42 }]) {
          for (const k of [0.05, 1]) for (let i = 0; i < 40; i++) for (const frente of [true, false]) {
            desenho(ctx, { c, t: vaga === 'presenca' ? i / 40 : i * 0.13, f: 1 + (i % 3), k, pele: PELES.FIRE, frente })
          }
        }
        expect(ruins.slice(0, 2), `${vaga}/${nome}`).toEqual([])
        expect(chamadas(), `${vaga}/${nome}`).toBeGreaterThan(0)
      }
    }
    for (const [nome, desenho] of Object.entries(DESENHOS_DO_CAMPO)) {
      const { ctx, ruins } = ctxFalso()
      for (let i = 0; i < 40; i++) desenho(ctx, i * 0.13, PELES.ROCK, 1 + (i % 3))
      expect(ruins, nome).toEqual([])
    }
  })
  it('a camada nao sorteia nem escreve na simulacao', () => {
    const dir = import.meta.dirname
    for (const f of fs.readdirSync(dir).filter((a) => !a.includes('.test.'))) {
      expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(/Math\.random|\.rng\b/)
    }
    const e = Object.freeze(ent({ estagios: Object.freeze({ atkFis: 1 }), protegida: true }))
    expect(() => estadosVisuais(e, CENA)).not.toThrow()
  })
})
