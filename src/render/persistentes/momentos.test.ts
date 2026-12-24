// O instante do efeito: quem causou, o que mudou, e o que NAO e noticia
// (prazo vencido, alvo novo que ja veio com efeito).
import { describe, expect, it } from 'vitest'
import { efeitosVisiveis } from '@/data/efeitosVisiveis'
import type { StatDeEstagio } from '@/data/statusEffects'
import { createWorldEffect } from '@/engine/effect'
import { aplicarEstagioUnico } from '@/engine/systems/statusSystem'
import { criarInimigoDeTeste } from '@/engine/testes/inimigoDeTeste'
import type { WorldEntity, WorldState } from '@/engine/types'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { efeitosDaColuna, FICHAS_NA_COLUNA, Prazos } from './coluna'
import { VISUAL_DO_CAMPO, VISUAL_DO_ESTAGIO, VISUAL_DO_TEMPORARIO } from './estados'
import { iconeDoEfeito } from './icones'
import { MomentosDoEfeito } from './momentos'
import { SIGILOS } from './sigilos'

function cena() {
  const counters = { entity: 1, effect: 1, pendingHit: 1 }
  const p = criarInimigoDeTeste({ counters }, 'pikachu', 20, { x: 100, y: 100 })
  const alvo = criarInimigoDeTeste({ counters }, 'rattata', 20, { x: 160, y: 100 })
  const longe = criarInimigoDeTeste({ counters }, 'rattata', 20, { x: 400, y: 400 })
  const world = { counters, player: p, enemies: [alvo, longe], effects: [] } as unknown as WorldState
  const m = new MomentosDoEfeito()
  let agora = 1000
  const passo = (ms = 16) => { agora += ms; m.atualizar(world, [p, alvo, longe], new Set([p.id, alvo.id]), () => ({}), agora) }
  const golpe = (id: string, de: WorldEntity, em: WorldEntity, isAoe = false) => {
    world.effects.push(createWorldEffect(counters, {
      type: 'abilityEffect', x: isAoe ? de.x : em.x, y: isAoe ? de.y : em.y, origemX: de.x, origemY: de.y, abilityId: id,
      duration: 1, color: '#fff', seguir: isAoe ? de : em, isAoe, worldSize: isAoe ? 200 : 0,
    } as never))
  }
  passo()
  return { world, p, alvo, longe, m, passo, golpe }
}
const muda = (e: WorldEntity, stat: StatDeEstagio, n: number, id: string, deQuem: string | null = null) =>
  aplicarEstagioUnico(e, stat, n, { id, tipo: 'golpe', proprio: !deQuem, deQuem } as never)

describe('de onde veio', () => {
  it('atributo: golpe e POKE da fonte, com o sinal saindo do mais perto daquela especie', () => {
    const { p, alvo, m, passo } = cena()
    muda(p, 'atkFis', -1, 'growl', 'Rattata'); passo()
    expect(m.avisos).toHaveLength(1)
    expect(m.avisos[0]).toMatchObject({ alvoId: p.id, deId: alvo.id, deQuem: 'Rattata', golpe: 'Growl' })
    expect(m.avisos[0].simbolos[0]).toMatchObject({ rotulo: 'Ataque', bom: false, setas: -1 })
    expect(m.avisos[0].chega).toBeGreaterThan(m.avisos[0].nasce)
  })
  it('golpe em si mesmo: dois atributos num aviso so, sem voo', () => {
    const { p, m, passo } = cena()
    muda(p, 'atkFis', 1, 'dragon_dance'); muda(p, 'speed', 1, 'dragon_dance'); passo()
    expect(m.avisos).toHaveLength(1)
    expect(m.avisos[0].simbolos.map((l) => l.rotulo)).toEqual(['Ataque', 'Velocidade'])
    expect(m.avisos[0]).toMatchObject({ deQuem: null, golpe: 'Dragon Dance' })
    expect(m.avisos[0].chega).toBe(m.avisos[0].nasce)
  })
  it('condicao: o golpe recente que acertou aquele POKE', () => {
    const { p, alvo, m, passo, golpe } = cena()
    golpe('thunder_wave', p, alvo); alvo.poke.status = { tipo: 'paralysis', turnosRestantes: null }; passo()
    expect(m.avisos[0]).toMatchObject({ alvoId: alvo.id, deId: p.id, deQuem: 'Pikachu', golpe: 'Thunder Wave' })
  })
  it('condicao que o golpe de dano nao causa fica sem origem, em vez de culpar o errado', () => {
    const { p, alvo, m, passo, golpe } = cena()
    golpe('tackle', p, alvo); alvo.poke.status = { tipo: 'poison', turnosRestantes: null }; passo()
    expect(m.avisos[0]).toMatchObject({ deId: null, deQuem: null, golpe: null })
  })
  it('golpe ainda em preparo nao leva a culpa do escudo que entrou agora', () => {
    const { world, p, alvo, m, passo, golpe } = cena()
    golpe('reflect', p, p); golpe('tackle', alvo, p); world.effects[1].delay = 0.4
    p.escudos = { reflect: 15 } as never; passo()
    expect(m.avisos[0]).toMatchObject({ golpe: 'Reflect', deQuem: null })
  })
  it('efeito que golpe nenhum causou (cansaco) fica sem origem', () => {
    const { p, alvo, m, passo, golpe } = cena()
    golpe('tackle', alvo, p); p.tempoDeLuta = 9999; passo()
    expect(m.avisos[0].simbolos[0].id).toBe('cansado')
    expect(m.avisos[0]).toMatchObject({ deId: null, golpe: null })
  })
  it('Static: a habilidade de quem ele acertou, e nao o Growl que veio antes', () => {
    const { p, alvo, m, passo, golpe } = cena()
    alvo.poke.trait = 'static'
    golpe('growl', alvo, p); golpe('tackle', p, alvo); p.poke.status = { tipo: 'paralysis', turnosRestantes: null }; passo()
    expect(m.avisos[0]).toMatchObject({ alvoId: p.id, deId: alvo.id, deQuem: 'Rattata', golpe: 'Static' })
  })
  it('a origem fica guardada enquanto o efeito dura, pra bolha', () => {
    const { p, alvo, m, passo, golpe } = cena()
    golpe('taunt', alvo, p); p.silenciadoAte = 9; passo(); passo(5000 / 10)
    expect(m.origemDe(p.id, 'provocado')).toMatchObject({ golpe: 'Taunt', deQuem: 'Rattata' })
    p.silenciadoAte = 0; passo()
    expect(m.origemDe(p.id, 'provocado')).toBeNull()
  })
  it('semente: quem plantou', () => {
    const { p, alvo, m, passo } = cena()
    alvo.seeded = { sourceId: p.id } as never; passo()
    expect(m.avisos[0]).toMatchObject({ deId: p.id, golpe: 'Leech Seed' })
  })
})

describe('o que nao e noticia', () => {
  it('prazo que venceu', () => {
    const { p, m, passo } = cena()
    muda(p, 'atkFis', 2, 'swords_dance'); passo(); m.avisos = []
    p.estagios = {} as never; p.estagiosFonte = {} as never; passo()
    expect(m.avisos).toEqual([])
  })
  it('efeito que o POKE ja tinha ao aparecer, e a troca de POKE na mesma entidade', () => {
    const { world, p, m, passo } = cena()
    const outro = new MomentosDoEfeito()
    muda(p, 'def', 1, 'harden')
    outro.atualizar(world, [p], new Set([p.id]), () => ({}), 5)
    expect(outro.avisos).toEqual([])
    p.poke = { ...p.poke, uid: 'outro' }; passo()
    expect(m.avisos).toEqual([])
  })
  it('trocar de POKE descarta o aviso do que saiu', () => {
    const { p, m, passo } = cena()
    muda(p, 'atkFis', -1, 'growl', 'Rattata'); passo()
    expect(m.avisos).toHaveLength(1)
    p.poke = { ...p.poke, uid: 'outro' }; p.estagios = {} as never; p.estagiosFonte = {} as never; passo()
    expect(m.avisos).toEqual([])
  })
  it('o que entrou com a aba coberta', () => {
    const { p, m, passo } = cena()
    muda(p, 'def', 1, 'harden'); passo(20000)
    expect(m.avisos).toEqual([])
  })
  it('POKE fora de foco', () => {
    const { longe, m, passo } = cena()
    longe.poke.status = { tipo: 'burn', turnosRestantes: null }; passo()
    expect(m.avisos).toEqual([])
  })
})

it('no maximo dois avisos por POKE', () => {
  const { p, m, passo } = cena()
  for (const [s, g] of [['atkFis', 'growl'], ['def', 'leer'], ['speed', 'string_shot']] as const) { muda(p, s, -1, g, 'Rattata'); passo() }
  expect(m.avisos.map((x) => x.golpe)).toEqual(['Leer', 'String Shot'])
})

it('o texto do motor que repete o simbolo some', () => {
  const { world, p, m, passo } = cena()
  world.effects.push(createWorldEffect(world.counters, { type: 'abilityName', x: 0, y: 0, text: 'Ataque ▼ −33%', owner: p, duration: 1, color: '#fff' } as never))
  muda(p, 'atkFis', -1, 'growl', 'Rattata'); passo()
  expect(m.escondidos.has(world.effects[0].id)).toBe(true)
})

describe('icones da coluna', () => {
  it('todo estado do motor tem icone, e todo icone existe', () => {
    const { p } = cena()
    Object.assign(p, {
      escudos: { reflect: 9, lightScreen: 9, safeguard: 9, mist: 9, luckyChant: 9, wideGuard: 9 }, protegida: true, enduraAtiva: true, proximoGolpeCriticoGarantido: true,
      flashFireAtivo: true, curseDot: true, nightmareDot: true, destinyBondAtiva: true, truantDeFolga: true, substitutoHp: 2, estagioDeCritico: 2, presoAte: 2, atracaoRestante: 2,
      silenciadoAte: 2, tormentedUntil: 2, embargoRestante: 2, curaBloqueadaAte: 2, perishCountdown: 2, yawnTurnos: 2, regenPercent: 0.1, imuneAoTipoVolatil: { tipo: 'GROUND', restante: 9 },
      seeded: { sourceId: 'x' }, revelado: 'ghost', tipoForcado: 'WATER', forcedAbilityId: 'tackle', forcedAbilityUntil: 5, disabledAbilityId: 'tackle', disabledAbilityUntil: 5,
      tiposEmBatalha: ['DRAGON', null], golpesCopiados: ['tackle'], razaoDeAtributos: { def: 1.2 }, traitOriginal: null,
      efeitosTemporarios: Object.fromEntries(Object.keys(VISUAL_DO_TEMPORARIO).map((k) => [k, 5])),
    })
    const lista = efeitosDaColuna(p, { mirado: true, bastao: true, semHabilidade: true } as never)
    expect(lista.length).toBeGreaterThan(Object.keys(VISUAL_DO_CAMPO).length + Object.keys(VISUAL_DO_TEMPORARIO).length - 6)
    expect(lista.filter((x) => !((iconeDoEfeito(x.id)?.icone ?? '-') in SIGILOS)).map((x) => x.id)).toEqual([])
    expect(lista.length).toBeGreaterThan(FICHAS_NA_COLUNA)
  })
  it('a barra vai do prazo cheio ao fim, e renovar volta ao cheio', () => {
    const { p } = cena(), z = new Prazos()
    const ler = (prazo: number | null) => { z.novoQuadro(); return z.ler(p, { id: 'reflect', prazo } as never, 0).fracao }
    expect([ler(10), ler(5), ler(12), ler(6), ler(null)]).toEqual([1, 0.5, 1, 0.5, null])
    // O alvo vai e volta em meio segundo: a barra nao volta cheia.
    const y = new Prazos()
    y.novoQuadro(); y.ler(p, { id: 'reflect', prazo: 10 } as never, 0)
    for (let i = 0; i < 30; i++) y.novoQuadro()
    expect(y.ler(p, { id: 'reflect', prazo: 2 } as never, 0).fracao).toBeCloseTo(0.2)
  })
})

it('tudo que o numero e a bolha escrevem tem traducao', () => {
  const { p, m, passo } = cena()
  for (const s of Object.keys(VISUAL_DO_ESTAGIO) as StatDeEstagio[]) { muda(p, s, 1, 'teste'); passo(); }
  const rotulos = ['Ataque', 'Atq. Esp.', 'Defesa', 'Def. Esp.', 'Velocidade', 'Precisão', 'Evasão']
  expect(rotulos).toContain(m.avisos.at(-1)!.simbolos[0].rotulo)
  const causas = ['Envenenado', 'Queimado', 'Confusão', 'Maldição', 'Recuo', 'Semente', 'Pesadelo', 'Item', 'Tempestade de areia', 'Granizo']
  p.statusVolatil = { tipo: 'confusion', turnosRestantes: 2 }
  const nomes = efeitosVisiveis(p).filter((x) => x.categoria === 'condicao').map((x) => x.nome)
  for (const dic of [EN, ES]) {
    const t = criarTradutor(dic)
    expect([...rotulos, ...causas, ...nomes].filter((x) => t.traduzir(x) == null && x !== 'Item')).toEqual([])
  }
})
