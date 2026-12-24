// O INSTANTE em que um efeito entra: de quem saiu, em quem chegou e o que e.
//
//   1. um sinal com o icone do efeito voa de quem causou ate quem recebeu;
//   2. as setas correm por dentro do corpo (atributo) ou um anel abre no chao;
//   3. uma placa nos pes diz o nome inteiro, e embaixo o golpe e o POKE de onde veio.
//
// Tudo e DEDUZIDO comparando a lista unica de efeitos (data/efeitosVisiveis.ts)
// de um quadro pro outro: a simulacao nao sabe que isto existe. Origem que nao
// da pra afirmar fica em branco, em vez de culpar o POKE errado.
import { getAbility, isDamagingAbility } from '@/data/abilities'
import { COR_DESCE, COR_PROTECAO, COR_SOBE, efeitosVisiveis, type ContextoDoEfeito, type EfeitoVisivel } from '@/data/efeitosVisiveis'
import { SPECIES } from '@/data/pokes'
import { setasDeEstagio } from '@/data/statLabels'
import type { FonteDeEstagio } from '@/data/statusEffects'
import { nomeDaTrait } from '@/data/traits'
import type { WorldEffect, WorldEntity, WorldState } from '@/engine/types'
import { PELES } from '../vfx/paletas'
import { seta } from './desenhos'
import { desenharIcone, iconeDoEfeito, type Icone } from './icones'
import { DURA_A_CORRENTE_S } from './silhueta'

type Ctx = CanvasRenderingContext2D
export interface CorpoNaTela { x: number; pe: number; alt: number; meia: number }

/** Quanto o sinal leva de um POKE ao outro. */
export const VOO_MS = 340
/** Quanto a placa fica: da tempo de ler duas linhas curtas. */
export const PLACA_MS = 2100
const ANEL_MS = 420
/** Um golpe explica um efeito que entrou ate isto depois de ele aparecer. */
const JANELA_DO_GOLPE_S = 1.6
/** Vao e vem todo turno, ou ja tem desenho proprio: placa a cada vez seria ruido. */
const SEM_PLACA = new Set(['habilidade', 'preparando', 'folga', 'mirado'])

/** Nome por extenso na placa: o da etiqueta e abreviado. */
const NOME_DO_ATRIBUTO: Record<string, string> = {
  atkFis: 'Ataque', atkEsp: 'Atq. Esp.', def: 'Defesa', defEsp: 'Def. Esp.', speed: 'Velocidade', accuracy: 'Precisão', evasion: 'Evasão',
}

export interface LinhaDaPlaca { id: string; rotulo: string; detalhe: string | null; icone: Icone | null; bom: boolean; cor: string; setas: number }
export interface Origem { deId: string | null; deQuem: string | null; golpe: string | null }
export interface Placa extends Origem { alvoId: string; linhas: LinhaDaPlaca[]; nasce: number; chega: number }

interface Visto { uid: string; efeitos: Map<string, { valor: number; prazos: Map<string, number> }>; quadro: number }

const especie = (e: WorldEntity) => SPECIES[e.poke.speciesId]?.name ?? null

function maisPerto(lista: readonly WorldEntity[], x: number, y: number): WorldEntity | null {
  let melhor: WorldEntity | null = null, menor = Infinity
  for (const e of lista) { const d = Math.hypot(e.x - x, e.y - y); if (d < menor) { menor = d; melhor = e } }
  return melhor
}

/** O golpe pode ter causado isto? So condicao da pra conferir no dado do golpe. */
function golpeExplica(abilityId: string, efeito: EfeitoVisivel): boolean {
  const a = getAbility(abilityId)
  if (!a) return false
  if (!efeito.id.startsWith('status-')) return true
  return !isDamagingAbility(a) || a.status === efeito.id.slice(7)
}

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
  // Habilidade que acabou de se anunciar (Static, Flame Body): a placa dela tem dono.
  if (efeito.categoria === 'condicao') {
    const h = world.effects.find((x) => x.type === 'abilityName' && x.estilo === 'habilidade' && x.age < 0.25 && x.ownerId !== alvo.id)
    const de = h && outros.find((e) => e.id === h.ownerId)
    if (de) return { deId: de.id, deQuem: especie(de), golpe: (h.text ?? '').replace(/✦/g, '').trim() || null }
  }
  let golpe: WorldEffect | null = null
  for (const x of world.effects) {
    if (x.type !== 'abilityEffect' || !x.abilityId || x.origemX == null) continue
    const idade = x.age - x.delay
    if (x.age < 0 || idade > JANELA_DO_GOLPE_S || !golpeExplica(x.abilityId, efeito)) continue
    const alcanca = x.isAoe ? Math.hypot(x.x - alvo.x, x.y - alvo.y) <= (x.worldSize ?? 0) / 2 + 24 : x.seguirId === alvo.id
    if (alcanca && (!golpe || idade < golpe.age - golpe.delay)) golpe = x
  }
  if (!golpe) return { deId: null, deQuem: null, golpe: null }
  const nome = getAbility(golpe.abilityId!)?.name ?? null
  // `seguirId` no anel de area e quem usou; no golpe unico, quem recebeu.
  const de = golpe.isAoe ? todos.find((e) => e.id === golpe.seguirId) ?? null : maisPerto(todos, golpe.origemX!, golpe.origemY!)
  if (!de || de.id === alvo.id) return { deId: alvo.id, deQuem: null, golpe: nome }
  return { deId: de.id, deQuem: especie(de), golpe: nome }
}

/** O estagio mudou por um golpe novo, e nao porque um prazo venceu? Devolve a fonte. */
function fonteNova(efeito: EfeitoVisivel, valor: number, antes: { valor: number; prazos: Map<string, number> } | undefined): FonteDeEstagio | null {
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

function linhaDe(efeito: EfeitoVisivel, valor: number, subiu: boolean): LinhaDaPlaca {
  const icone = iconeDoEfeito(efeito.id)
  if (efeito.categoria === 'atributo') {
    return { id: efeito.id, rotulo: NOME_DO_ATRIBUTO[efeito.id.slice(8)] ?? efeito.nome, detalhe: efeito.detalhe, icone, bom: subiu, cor: subiu ? COR_SOBE : COR_DESCE, setas: valor === 0 ? 0 : (valor > 0 ? 1 : -1) * setasDeEstagio(valor).length }
  }
  const bom = efeito.polaridade === 'bom'
  return { id: efeito.id, rotulo: efeito.nome, detalhe: null, icone, bom, cor: efeito.categoria === 'condicao' ? efeito.cor : bom ? COR_PROTECAO : COR_DESCE, setas: 0 }
}

export class MomentosDoEfeito {
  private vistos = new Map<string, Visto>()
  placas: Placa[] = []
  private quadro = 0
  /** Avisos do motor que a placa ja diz melhor (mesmo POKE, mesma hora). */
  readonly escondidos = new Set<string>()

  /** Uma vez por quadro, so com quem esta em foco (o POKE do jogador e o alvo dele). */
  atualizar(world: WorldState, emCena: readonly WorldEntity[], emFoco: ReadonlySet<string>, contexto: (e: WorldEntity) => ContextoDoEfeito, agora: number): void {
    this.quadro++
    this.placas = this.placas.filter((p) => agora - p.nasce < PLACA_MS + VOO_MS)
    for (const e of emCena) {
      if (!emFoco.has(e.id)) continue
      if (e.poke.hp <= 0 || e.nascendo) { this.vistos.delete(e.id); continue }
      const lista = efeitosVisiveis(e, contexto(e))
      const antes = this.vistos.get(e.id)
      // Primeira vista (entrou em campo, virou alvo, trocou de POKE): o que ele ja
      // tinha nao aconteceu agora, so vira a base da comparacao.
      const conhecido = !!antes && antes.uid === e.poke.uid && antes.quadro === this.quadro - 1
      const efeitos: Visto['efeitos'] = new Map()
      for (const x of lista) {
        const valor = valorDe(e, x)
        const prazos = new Map<string, number>()
        for (const f of x.fontes) prazos.set(f.id, Math.max(prazos.get(f.id) ?? -1, f.expiraEm ?? Infinity))
        efeitos.set(x.id, { valor, prazos })
        if (!conhecido || SEM_PLACA.has(x.id)) continue
        const a = antes.efeitos.get(x.id)
        const fonte = x.categoria === 'atributo' ? fonteNova(x, valor, a) : null
        if (x.categoria === 'atributo' ? !fonte : !!a) continue
        this.nova(e.id, linhaDe(x, valor, valor > (a?.valor ?? 0)), origemDoEfeito(world, e, x, fonte), agora)
      }
      this.vistos.set(e.id, { uid: e.poke.uid, efeitos, quadro: this.quadro })
    }
    if (this.vistos.size > 24) for (const [id, v] of this.vistos) if (this.quadro - v.quadro > 1) this.vistos.delete(id)
    this.esconderRepetidos(world, agora)
  }

  private nova(alvoId: string, linha: LinhaDaPlaca, origem: Origem, agora: number): void {
    // Dragon Dance muda dois atributos de uma vez: uma placa, duas linhas.
    const junto = this.placas.find((p) => p.alvoId === alvoId && p.nasce === agora && p.golpe === origem.golpe && p.deId === origem.deId)
    if (junto) { junto.linhas.push(linha); return }
    const doOutro = origem.deId !== null && origem.deId !== alvoId
    this.placas = this.placas.filter((p) => p.alvoId !== alvoId || !p.linhas.some((l) => l.id === linha.id))
    this.placas.push({ ...origem, alvoId, linhas: [linha], nasce: agora, chega: agora + (doOutro ? VOO_MS : 0) })
    // No maximo duas por POKE: a terceira empurra a mais velha.
    const minhas = this.placas.filter((p) => p.alvoId === alvoId)
    if (minhas.length > 2) this.placas.splice(this.placas.indexOf(minhas[0]), 1)
  }

  /** O motor escreve "Paralisia!" e "Ataque ▼ −33%" nos pes; a placa diz isso e a origem. */
  private esconderRepetidos(world: WorldState, agora: number): void {
    for (const x of world.effects) {
      if (x.type !== 'abilityName' || x.estilo || x.age > 0.3 || !x.text || this.escondidos.has(x.id)) continue
      const p = this.placas.find((q) => q.alvoId === x.ownerId && agora - q.nasce < 300)
      if (p && (/[▲▼]/.test(x.text) || p.linhas.some((l) => x.text === `${l.rotulo}!`))) this.escondidos.add(x.id)
    }
    if (this.escondidos.size > 60) {
      const vivos = new Set(world.effects.map((x) => x.id))
      for (const id of this.escondidos) if (!vivos.has(id)) this.escondidos.delete(id)
    }
  }

  /** As setas dentro do corpo, enquanto correm. */
  corrente(id: string, agora: number): { t: number; sobe: boolean } | null {
    for (let i = this.placas.length - 1; i >= 0; i--) {
      const p = this.placas[i], t = (agora - p.chega) / 1000
      if (p.alvoId !== id || t <= 0 || t >= DURA_A_CORRENTE_S) continue
      const l = p.linhas.find((x) => x.setas !== 0)
      if (l) return { t, sobe: l.bom }
    }
    return null
  }

  /** O sinal voando e o anel da chegada. Por cima dos corpos. */
  desenharSinais(ctx: Ctx, corpoDe: (id: string) => CorpoNaTela | null, agora: number, reduzido: boolean): void {
    for (const p of this.placas) {
      const alvo = corpoDe(p.alvoId)
      if (!alvo) continue
      const cor = p.linhas[0].bom ? COR_SOBE : COR_DESCE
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
        if (p.linhas[0].icone) desenharIcone(ctx, p.linhas[0].icone, x, y)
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

  /** As placas de nome e origem, embaixo dos pes. `raias`: quantas linhas o motor ja escreveu ali. */
  desenharPlacas(ctx: Ctx, corpoDe: (id: string) => CorpoNaTela | null, raias: (id: string) => number, janela: { x: number; w: number }, agora: number, reduzido: boolean): void {
    const ocupadas: { x: number; y: number; w: number; h: number }[] = []
    const usado = new Map<string, number>()
    for (const p of this.placas) {
      const alvo = corpoDe(p.alvoId), idade = agora - p.chega
      if (!alvo || idade < 0 || idade > PLACA_MS) continue
      ctx.save()
      const medida = medirPlaca(ctx, p)
      const base = usado.get(p.alvoId) ?? alvo.pe + 5 + raias(p.alvoId) * 12
      let y = Math.round(base)
      const x = Math.round(Math.min(Math.max(alvo.x - medida.w / 2, janela.x + 2), janela.x + janela.w - medida.w - 2))
      // Os dois POKES lado a lado: a placa de baixo desce ate caber.
      for (const o of ocupadas) if (x < o.x + o.w + 2 && o.x < x + medida.w + 2 && y < o.y + o.h + 2 && o.y < y + medida.h + 2) y = o.y + o.h + 3
      ocupadas.push({ x, y, w: medida.w, h: medida.h })
      usado.set(p.alvoId, y + medida.h + 3)
      const entra = reduzido ? 1 : Math.min(1, idade / 130)
      const sai = Math.min(1, (PLACA_MS - idade) / 260)
      ctx.globalAlpha *= Math.min(entra, sai)
      ctx.translate(0, (1 - entra) * 5)
      pintarPlaca(ctx, p, x, y, medida)
      ctx.restore()
    }
  }
}

const FONTE_DO_NOME = 'bold 8px "Poke Digitos", "Pixelify Sans", monospace'
const FONTE_DA_ORIGEM = '7px "Poke Digitos", "Pixelify Sans", monospace'
const ALTURA_DA_LINHA = 11
const ALTURA_DA_ORIGEM = 8
const LARGURA_DA_SETA = 7

interface Medida { w: number; h: number; larguras: number[]; origem: string[] }

/** `Growl` e `Rattata` em pedacos: cada um passa sozinho pelo tradutor. */
function origemEmPedacos(p: Origem): string[] {
  return [p.golpe, p.deQuem].filter((s): s is string => !!s)
}

function medirPlaca(ctx: Ctx, p: Placa): Medida {
  ctx.font = FONTE_DO_NOME
  const larguras = p.linhas.map((l) => 13 + Math.ceil(ctx.measureText(l.rotulo).width) + Math.abs(l.setas) * LARGURA_DA_SETA + (l.setas ? 3 : 0) + (l.detalhe ? 4 + Math.ceil(ctx.measureText(l.detalhe).width) : 0))
  ctx.font = FONTE_DA_ORIGEM
  const origem = origemEmPedacos(p)
  const daOrigem = origem.reduce((s, o) => s + Math.ceil(ctx.measureText(o).width), 0) + (origem.length > 1 ? 7 : 0)
  return { w: Math.max(...larguras, daOrigem) + 6, h: p.linhas.length * ALTURA_DA_LINHA + (origem.length ? ALTURA_DA_ORIGEM : 0) + 2, larguras, origem }
}

function pintarPlaca(ctx: Ctx, p: Placa, x: number, y: number, m: Medida): void {
  const cor = p.linhas[0].cor
  ctx.fillStyle = cor
  ctx.fillRect(x - 1, y - 1, m.w + 2, m.h + 2)
  ctx.fillStyle = '#10131b'
  ctx.fillRect(x, y, m.w, m.h)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  p.linhas.forEach((l, i) => {
    const yy = y + 1 + i * ALTURA_DA_LINHA
    let tx = Math.round(x + (m.w - m.larguras[i]) / 2)
    if (l.icone) desenharIcone(ctx, l.icone, tx + 4, yy + 5)
    tx += 13
    ctx.font = FONTE_DO_NOME
    ctx.fillStyle = '#ffffff'
    ctx.fillText(l.rotulo, tx, yy + 8)
    tx += Math.ceil(ctx.measureText(l.rotulo).width)
    if (l.setas) {
      const pele = PELES[l.setas > 0 ? 'GRASS' : 'FIGHTING']
      for (let s = 0; s < Math.abs(l.setas); s++) seta(ctx, tx + 6 + s * LARGURA_DA_SETA, yy + (l.setas > 0 ? 4 : 6), l.setas > 0 ? 1 : -1, 1, pele)
      tx += Math.abs(l.setas) * LARGURA_DA_SETA + 3
    }
    if (l.detalhe) { ctx.fillStyle = l.cor; ctx.fillText(l.detalhe, tx + 4, yy + 8) }
  })
  if (m.origem.length === 0) return
  ctx.font = FONTE_DA_ORIGEM
  const larguras = m.origem.map((o) => Math.ceil(ctx.measureText(o).width))
  let tx = Math.round(x + (m.w - larguras.reduce((a, b) => a + b, 0) - (m.origem.length > 1 ? 7 : 0)) / 2)
  const yy = y + p.linhas.length * ALTURA_DA_LINHA + 6
  m.origem.forEach((o, i) => {
    if (i) { ctx.fillStyle = '#64748b'; ctx.fillRect(tx + 3, yy - 3, 1, 1); ctx.fillRect(tx + 2, yy - 3, 2, 1); tx += 7 }
    ctx.fillStyle = i ? '#ffe9a8' : '#cbd5e1'
    ctx.fillText(o, tx, yy)
    tx += larguras[i]
  })
}
