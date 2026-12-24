// O INSTANTE em que um efeito entra: de quem saiu, em quem chegou e o que e.
//
//   1. um sinal com o icone do efeito voa de quem causou ate quem recebeu;
//   2. as setas correm por dentro do corpo (atributo) ou um anel abre no chao;
//   3. o simbolo do que mudou aparece nos pes, com setas pra cima ou pra baixo.
//
// Sem texto no campo (24/12/2026, pedido do dono: placa a cada golpe polui). Nome,
// golpe e autor aparecem quando a seta passa por cima (components/InfoDoCampo.tsx),
// e por isso a origem fica guardada enquanto o efeito durar.
//
// Tudo e DEDUZIDO comparando a lista unica de efeitos (data/efeitosVisiveis.ts)
// de um quadro pro outro: a simulacao nao sabe que isto existe. Origem que nao
// da pra afirmar fica em branco, em vez de culpar o POKE errado.
import { getAbility } from '@/data/abilities'
import { COR_DESCE, COR_SOBE, efeitosVisiveis, type ContextoDoEfeito, type EfeitoVisivel } from '@/data/efeitosVisiveis'
import { itemSeguravel } from '@/data/itensSeguraveis'
import { SPECIES } from '@/data/pokes'
import { setasDeEstagio } from '@/data/statLabels'
import type { FonteDeEstagio } from '@/data/statusEffects'
import { nomeDaTrait, traitDoPoke } from '@/data/traits'
import type { WorldEffect, WorldEntity, WorldState } from '@/engine/types'
import { PELES } from '../vfx/paletas'
import { seta } from './desenhos'
import { golpeCausa } from './golpes'
import { desenharIcone, iconeDoEfeito, type Icone } from './icones'
import { DURA_A_CORRENTE_S } from './silhueta'

type Ctx = CanvasRenderingContext2D
export interface CorpoNaTela { x: number; pe: number; alt: number; meia: number }

/** Quanto o sinal leva de um POKE ao outro. */
export const VOO_MS = 340
/** Quanto o simbolo do que mudou fica nos pes. */
export const SIMBOLO_MS = 1500
const ANEL_MS = 420
/** Um golpe explica um efeito que entrou ate isto depois de ele aparecer. */
const JANELA_DO_GOLPE_S = 1.6
/** Aba coberta: a luta segue e o desenho para. O que entrou nesse meio tempo nao e noticia. */
const AUSENCIA_MS = 600
/** Vao e vem todo turno, ou ja tem desenho proprio: avisar a cada vez seria ruido. */
const SEM_AVISO = new Set(['habilidade', 'preparando', 'folga', 'mirado'])

/** Como o motor escreve o atributo no aviso dele, que o simbolo substitui. */
const NOME_DO_ATRIBUTO: Record<string, string> = {
  atkFis: 'Ataque', atkEsp: 'Atq. Esp.', def: 'Defesa', defEsp: 'Def. Esp.', speed: 'Velocidade', accuracy: 'Precisão', evasion: 'Evasão',
}

/** `noPe`: aparece nos pes; os outros ja tem a coluna. `setas`: quanto mudou AGORA, com sinal. */
export interface Simbolo { id: string; rotulo: string; icone: Icone | null; bom: boolean; setas: number; noPe: boolean }
/** Onde um efeito foi desenhado, em coordenada de mundo. */
export interface CaixaDoEfeito { donoId: string; efeitoId: string; x: number; y: number; w: number; h: number }
export interface Origem { deId: string | null; deQuem: string | null; golpe: string | null }
export interface Aviso extends Origem { alvoId: string; uid: string; simbolos: Simbolo[]; nasce: number; chega: number }

interface EfeitoVisto { valor: number; prazos: Map<string, number>; origem: Origem | null }
interface Visto { uid: string; efeitos: Map<string, EfeitoVisto>; quadro: number; em: number }

const especie = (e: WorldEntity) => SPECIES[e.poke.speciesId]?.name ?? null

function maisPerto(lista: readonly WorldEntity[], x: number, y: number): WorldEntity | null {
  let melhor: WorldEntity | null = null, menor = Infinity
  for (const e of lista) { const d = Math.hypot(e.x - x, e.y - y); if (d < menor) { menor = d; melhor = e } }
  return melhor
}

/** Habilidades que passam condicao a quem encostou no dono (combatSystem.ts, contato). */
const TRAIT_QUE_CAUSA: Record<string, readonly string[]> = {
  'status-paralysis': ['static', 'effect_spore', 'synchronize'], 'status-burn': ['flame_body', 'synchronize'],
  'status-poison': ['poison_point', 'effect_spore', 'synchronize'], 'status-sleep': ['effect_spore'], 'status-confusion': ['cute_charm'],
}
const ORBE: Record<string, string> = { toxic_orb: 'status-poison', flame_orb: 'status-burn' }
const SEM_ORIGEM: Origem = { deId: null, deQuem: null, golpe: null }

/** De onde veio o efeito que acabou de entrar em `alvo`. */
export function origemDoEfeito(world: WorldState, alvo: WorldEntity, efeito: EfeitoVisivel, fonte: FonteDeEstagio | null): Origem {
  const todos = world.player ? [world.player, ...world.enemies] : world.enemies
  const outros = todos.filter((e) => e.id !== alvo.id)
  if (fonte) {
    const golpe = fonte.tipo === 'golpe' ? getAbility(fonte.id)?.name ?? null : nomeDaTrait(fonte.id)
    if (fonte.proprio) return { deId: alvo.id, deQuem: null, golpe }
    const de = maisPerto(outros.filter((e) => especie(e) === fonte.deQuem), alvo.x, alvo.y)
    return { deId: de?.id ?? null, deQuem: fonte.deQuem, golpe }
  }
  if (efeito.id === 'semente') {
    const de = todos.find((e) => e.id === alvo.seeded?.sourceId)
    if (de) return { deId: de.id, deQuem: especie(de), golpe: 'Leech Seed' }
  }
  let golpe: WorldEffect | null = null
  for (const x of world.effects) {
    if (x.type !== 'abilityEffect' || !x.abilityId || x.origemX == null) continue
    const idade = x.age - x.delay
    // Idade negativa = ainda se preparando: nao causou nada.
    if (idade < 0 || idade > JANELA_DO_GOLPE_S || !golpeCausa(x.abilityId, efeito.id)) continue
    const alcanca = x.isAoe ? Math.hypot(x.x - alvo.x, x.y - alvo.y) <= (x.worldSize ?? 0) / 2 + 24 : x.seguirId === alvo.id
    if (alcanca && (!golpe || idade < golpe.age - golpe.delay)) golpe = x
  }
  if (!golpe) return semGolpe(world, alvo, outros, efeito)
  const nome = getAbility(golpe.abilityId!)?.name ?? null
  // `seguirId` no anel de area e quem usou; no golpe unico, quem recebeu.
  const de = golpe.isAoe ? todos.find((e) => e.id === golpe.seguirId) ?? null : maisPerto(todos, golpe.origemX!, golpe.origemY!)
  if (!de || de.id === alvo.id) return { deId: alvo.id, deQuem: null, golpe: nome }
  return { deId: de.id, deQuem: especie(de), golpe: nome }
}

/** Nenhum golpe explica: orbe segurada, ou a habilidade de quem este POKE acabou de acertar. Senao, em branco. */
function semGolpe(world: WorldState, alvo: WorldEntity, outros: readonly WorldEntity[], efeito: EfeitoVisivel): Origem {
  const item = itemSeguravel(alvo.poke.itemSegurado)
  if (item && ORBE[item.id] === efeito.id) return { deId: alvo.id, deQuem: null, golpe: item.name }
  const traits = TRAIT_QUE_CAUSA[efeito.id]
  if (!traits) return SEM_ORIGEM
  for (const x of world.effects) {
    const idade = x.age - x.delay
    if (x.type !== 'abilityEffect' || !x.abilityId || x.isAoe || x.origemX == null || idade < 0 || idade > JANELA_DO_GOLPE_S) continue
    const dono = outros.find((e) => e.id === x.seguirId)
    const trait = dono && traitDoPoke(dono.poke)
    if (!dono || !trait || !traits.includes(trait)) continue
    if (maisPerto([alvo, ...outros], x.origemX, x.origemY!)?.id === alvo.id) return { deId: dono.id, deQuem: especie(dono), golpe: nomeDaTrait(trait) }
  }
  return SEM_ORIGEM
}

/** O estagio mudou por um golpe novo, e nao porque um prazo venceu? Devolve a fonte. */
function fonteNova(efeito: EfeitoVisivel, valor: number, antes: EfeitoVisto | undefined): FonteDeEstagio | null {
  const delta = valor - (antes?.valor ?? 0)
  if (delta === 0) return null
  for (const f of efeito.fontes) {
    if (Math.sign(f.estagios) !== Math.sign(delta)) continue
    if ((f.expiraEm ?? Infinity) > (antes?.prazos.get(f.id) ?? -1)) return f
  }
  return null
}

const valorDe = (e: WorldEntity, efeito: EfeitoVisivel) =>
  efeito.categoria === 'atributo' ? e.estagios?.[efeito.id.slice(8) as keyof typeof e.estagios] ?? 0 : 1

function simboloDe(efeito: EfeitoVisivel, delta: number): Simbolo {
  const atributo = efeito.categoria === 'atributo'
  return {
    id: efeito.id, icone: iconeDoEfeito(efeito.id),
    rotulo: atributo ? NOME_DO_ATRIBUTO[efeito.id.slice(8)] ?? efeito.nome : efeito.nome,
    bom: atributo ? delta > 0 : efeito.polaridade === 'bom',
    setas: atributo ? Math.sign(delta) * setasDeEstagio(delta).length : 0,
    noPe: atributo || efeito.categoria === 'condicao',
  }
}

export class MomentosDoEfeito {
  private vistos = new Map<string, Visto>()
  avisos: Aviso[] = []
  private quadro = 0
  /** Textos do motor que o simbolo ja diz (mesmo POKE, mesma hora). */
  readonly escondidos = new Set<string>()

  /** Uma vez por quadro, so com quem esta em foco (o POKE do jogador e o alvo dele). */
  atualizar(world: WorldState, emCena: readonly WorldEntity[], emFoco: ReadonlySet<string>, contexto: (e: WorldEntity) => ContextoDoEfeito, agora: number): void {
    this.quadro++
    // Trocou de POKE na mesma entidade: o aviso era do que saiu.
    this.avisos = this.avisos.filter((p) => agora - p.nasce < SIMBOLO_MS + VOO_MS && emCena.some((e) => e.id === p.alvoId && e.poke.uid === p.uid))
    for (const e of emCena) {
      if (!emFoco.has(e.id)) continue
      if (e.poke.hp <= 0 || e.nascendo) { this.vistos.delete(e.id); continue }
      const lista = efeitosVisiveis(e, contexto(e))
      const antes = this.vistos.get(e.id)
      // Primeira vista (entrou em campo, virou alvo, trocou de POKE): o que ele ja
      // tinha nao aconteceu agora, so vira a base da comparacao.
      const conhecido = !!antes && antes.uid === e.poke.uid && antes.quadro === this.quadro - 1 && agora - antes.em < AUSENCIA_MS
      const efeitos: Visto['efeitos'] = new Map()
      for (const x of lista) {
        const valor = valorDe(e, x)
        const prazos = new Map<string, number>()
        for (const f of x.fontes) prazos.set(f.id, Math.max(prazos.get(f.id) ?? -1, f.expiraEm ?? Infinity))
        const a = conhecido ? antes.efeitos.get(x.id) : undefined
        const visto: EfeitoVisto = { valor, prazos, origem: a?.origem ?? null }
        efeitos.set(x.id, visto)
        if (!conhecido || SEM_AVISO.has(x.id)) continue
        const fonte = x.categoria === 'atributo' ? fonteNova(x, valor, a) : null
        if (x.categoria === 'atributo' ? !fonte : !!a) continue
        // Yawn: o sono chega um turno depois, e quem bocejou ja se sabe.
        const doBocejo = x.id === 'status-sleep' ? antes.efeitos.get('bocejo')?.origem : null
        visto.origem = doBocejo ?? origemDoEfeito(world, e, x, fonte)
        this.novo(e, simboloDe(x, valor - (a?.valor ?? 0)), visto.origem, agora)
      }
      this.vistos.set(e.id, { uid: e.poke.uid, efeitos, quadro: this.quadro, em: agora })
    }
    if (this.vistos.size > 24) for (const [id, v] of this.vistos) if (this.quadro - v.quadro > 1) this.vistos.delete(id)
    this.esconderRepetidos(world, agora)
  }

  private novo(alvo: WorldEntity, simbolo: Simbolo, origem: Origem, agora: number): void {
    const alvoId = alvo.id
    // Dragon Dance muda dois atributos de uma vez: um aviso, dois simbolos.
    const junto = this.avisos.find((p) => p.alvoId === alvoId && p.nasce === agora && p.golpe === origem.golpe && p.deId === origem.deId)
    if (junto) { junto.simbolos.push(simbolo); return }
    const doOutro = origem.deId !== null && origem.deId !== alvoId
    this.avisos = this.avisos.filter((p) => p.alvoId !== alvoId || !p.simbolos.some((l) => l.id === simbolo.id))
    this.avisos.push({ ...origem, alvoId, uid: alvo.poke.uid, simbolos: [simbolo], nasce: agora, chega: agora + (doOutro ? VOO_MS : 0) })
    // No maximo duas por POKE: a terceira empurra a mais velha.
    const minhas = this.avisos.filter((p) => p.alvoId === alvoId)
    if (minhas.length > 2) this.avisos.splice(this.avisos.indexOf(minhas[0]), 1)
  }

  /** De onde veio um efeito que ainda vale. Null = entrou antes de o POKE estar em foco, ou nao da pra afirmar. */
  origemDe(donoId: string, efeitoId: string): Origem | null {
    return this.vistos.get(donoId)?.efeitos.get(efeitoId)?.origem ?? null
  }

  /** O motor escreve "Paralisia!" e "Ataque ▼ −33%" nos pes; o simbolo diz o mesmo. */
  private esconderRepetidos(world: WorldState, agora: number): void {
    for (const x of world.effects) {
      if (x.type !== 'abilityName' || x.estilo || x.age > 0.3 || !x.text || this.escondidos.has(x.id)) continue
      const p = this.avisos.find((q) => q.alvoId === x.ownerId && agora - q.nasce < 300)
      if (p && (/[▲▼]/.test(x.text) || p.simbolos.some((l) => x.text === `${l.rotulo}!`))) this.escondidos.add(x.id)
    }
    if (this.escondidos.size > 60) {
      const vivos = new Set(world.effects.map((x) => x.id))
      for (const id of this.escondidos) if (!vivos.has(id)) this.escondidos.delete(id)
    }
  }

  /** As setas dentro do corpo, enquanto correm. */
  corrente(id: string, agora: number): { t: number; sobe: boolean } | null {
    for (let i = this.avisos.length - 1; i >= 0; i--) {
      const p = this.avisos[i], t = (agora - p.chega) / 1000
      if (p.alvoId !== id || t <= 0 || t >= DURA_A_CORRENTE_S) continue
      const l = p.simbolos.find((x) => x.setas !== 0)
      if (l) return { t, sobe: l.bom }
    }
    return null
  }

  /** O sinal voando e o anel da chegada. Por cima dos corpos. */
  desenharSinais(ctx: Ctx, corpoDe: (id: string) => CorpoNaTela | null, agora: number, reduzido: boolean): void {
    for (const p of this.avisos) {
      const alvo = corpoDe(p.alvoId)
      if (!alvo) continue
      const cor = p.simbolos[0].bom ? COR_SOBE : COR_DESCE
      const de = p.deId && p.deId !== p.alvoId ? corpoDe(p.deId) : null
      if (de && !reduzido && agora < p.chega) {
        const v = (agora - p.nasce) / VOO_MS
        const em = (u: number): [number, number] => {
          const s = u * u * (3 - 2 * u)
          const y0 = de.pe - de.alt * 0.5, y1 = alvo.pe - alvo.alt * 0.5
          return [de.x + (alvo.x - de.x) * s, y0 + (y1 - y0) * s - Math.sin(s * Math.PI) * 16]
        }
        for (let i = 9; i > 0; i--) {
          const u = v - i * 0.045
          if (u <= 0) continue
          const [x, y] = em(u), n = i < 4 ? 4 : i < 7 ? 3 : 2
          ctx.fillStyle = '#0c0e14'; ctx.fillRect(Math.round(x - n / 2) - 1, Math.round(y - n / 2) - 1, n + 2, n + 2)
          ctx.fillStyle = i < 3 ? '#ffffff' : cor; ctx.fillRect(Math.round(x - n / 2), Math.round(y - n / 2), n, n)
        }
        const [x, y] = em(v)
        if (p.simbolos[0].icone) desenharIcone(ctx, p.simbolos[0].icone, x, y)
        continue
      }
      const t = (agora - p.chega) / ANEL_MS
      if (t < 0 || t >= 1 || reduzido) continue
      const r = alvo.meia + 3 + 9 * t * (2 - t)
      ctx.save()
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = '#0c0e14'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.ellipse(alvo.x, alvo.pe, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke()
      ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.stroke()
      ctx.restore()
    }
  }

  /**
   * O que mudou, em simbolo: icone e setas, sem fundo e sem texto. Sobe se
   * ajudou, cai se atrapalhou. So atributo e condicao: trava, marca e escudo ja
   * pulam na coluna. Devolve as caixas, pra seta do mouse abrir a explicacao.
   */
  desenharSimbolos(ctx: Ctx, corpoDe: (id: string) => CorpoNaTela | null, raias: (id: string) => number, agora: number, reduzido: boolean): CaixaDoEfeito[] {
    const caixas: CaixaDoEfeito[] = []
    const usados = new Map<string, number>()
    for (const a of this.avisos) {
      const alvo = corpoDe(a.alvoId), idade = agora - a.chega
      const simbolos = a.simbolos.filter((s) => s.noPe && s.icone)
      if (!alvo || idade < 0 || idade > SIMBOLO_MS || simbolos.length === 0) continue
      const linha = usados.get(a.alvoId) ?? 0
      usados.set(a.alvoId, linha + 1)
      const larguras = simbolos.map((s) => 9 + (s.setas ? Math.abs(s.setas) * 7 + 1 : 0))
      let x = Math.round(alvo.x - (larguras.reduce((t, w) => t + w, 0) + (simbolos.length - 1) * 5) / 2)
      const pulo = reduzido ? 0 : Math.max(0, 1 - idade / 260)
      const anda = reduzido ? 0 : Math.min(1, idade / 700) * 3
      ctx.save()
      ctx.globalAlpha *= Math.min(1, (SIMBOLO_MS - idade) / 260)
      simbolos.forEach((s, i) => {
        const y = Math.round(alvo.pe + 11 + raias(a.alvoId) * 12 + linha * 15 + (s.bom ? -anda : anda) - Math.sin(pulo * Math.PI) * 4)
        desenharIcone(ctx, s.icone!, x + 4, y)
        const pele = PELES[s.setas > 0 ? 'GRASS' : 'FIGHTING']
        for (let k = 0; k < Math.abs(s.setas); k++) seta(ctx, x + 14 + k * 7, y + (s.setas > 0 ? -1 : 1), s.setas > 0 ? 1 : -1, 1, pele)
        caixas.push({ donoId: a.alvoId, efeitoId: s.id, x: x - 1, y: y - 6, w: larguras[i] + 2, h: 12 })
        x += larguras[i] + 5
      })
      ctx.restore()
    }
    return caixas
  }
}
