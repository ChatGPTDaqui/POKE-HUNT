// O PALCO do lab Compasso: a mesma luta em dois jeitos de encenar.
//
//   'hoje'     tempos e deslocamentos das funcoes REAIS do jogo (tempoDoGolpe,
//              golpeNoDuelo, avancoDoGolpe, reacaoAoGolpe...), num roteiro fixo.
//   'compasso' a partitura nova (partitura.ts) e, no campo, a agenda (agenda.ts).
//
// O VFX dos dois lados e o do jogo (`desenharVfxDeGolpe`). A cena inteira e
// funcao de `t` (ms no ciclo): da pra pausar, voltar e andar quadro a quadro.
import { getAbility, type Ability } from '@/data/abilities'
import type { AnimName } from '@/data/battleSpriteAnims'
import { resolveBattleAnim, type ResolvedBattleAnim } from '@/data/battleSprites'
import { APICE_DO_ATAQUE } from '@/data/generated/apiceDoAtaque.generated'
import { INVESTIDA_DO_ATAQUE } from '@/data/generated/investidaDoAtaque.generated'
import { COR_DO_RASTRO_DE_DANO, ESCOAMENTO_DO_RASTRO_S, ESPERA_DO_RASTRO_S, tonsDaBarraDeHp } from '@/data/hpBar'
import { poseDoGolpe } from '@/data/poseDoGolpe'
import { footOffsetFraction } from '@/data/spriteFootOffsets'
import { directionRowFromFacing, duracaoDoHurt, duracaoDoImpactoVisual, hitstopDoImpacto, HITSTOP_NO_DUELO, type GrauDoImpacto } from '@/engine/systems/animationSystem'
import { tempoDoGolpe, type TempoDoGolpe } from '@/engine/tempoDoGolpe'
import type { AttackAnimKind, ImpactoVisual, WorldEffect } from '@/engine/types'
import { avancoDoGolpe } from '@/render/avancoDoGolpe'
import { arremessoNoDuelo, golpeNoDuelo } from '@/render/coreografiaDoDuelo'
import { deslocamentoDoImpacto } from '@/render/reacaoAoGolpe'
import { desenharVfxDeGolpe, duracaoDoTier } from '@/render/vfx/desenharVfx'
import { PELES } from '@/render/vfx/paletas'
import { resolverVfx } from '@/render/vfx/resolverVfx'
import { agendarCompasso, TURNO_S } from './agenda'
import {
  cargaDaIntencao, FAISCA_ABRE, corpoDeQuemBate, corpoDeQuemLeva, escreverPartitura, instanteNaTela, REACAO_DO_VENCEDOR, relogioDaFrase,
  SILENCIO_DO_NOCAUTE, trechoDaPose, type Arquetipo, type Modo, type Partitura, type Peso, type VfxDoGolpe,
} from './partitura'

export type Lado = 'hoje' | 'compasso'
type Ponto = { x: number; y: number }

export interface Papel { especie: string; golpe: string; arquetipo: Arquetipo; acertos?: number }
export interface Numero { nome: string; eu: Papel; rival: Papel }

/** Os golpes da prova. O rival responde sempre com um golpe comum. */
export const NUMEROS: Record<string, Numero> = {
  contato: { nome: 'Contato · Blaze Kick', eu: { especie: 'blaziken', golpe: 'blaze_kick', arquetipo: 'contato' }, rival: { especie: 'machamp', golpe: 'mach_punch', arquetipo: 'contato' } },
  demorado: { nome: 'Contato longo · Outrage', eu: { especie: 'dragonite', golpe: 'outrage', arquetipo: 'contato' }, rival: { especie: 'tyranitar', golpe: 'crunch', arquetipo: 'contato' } },
  projetil: { nome: 'Projétil · Shadow Ball', eu: { especie: 'gengar', golpe: 'shadow_ball', arquetipo: 'projetil' }, rival: { especie: 'blastoise', golpe: 'ice_beam', arquetipo: 'feixe' } },
  feixe: { nome: 'Feixe · Flamethrower', eu: { especie: 'charizard', golpe: 'flamethrower', arquetipo: 'feixe' }, rival: { especie: 'scizor', golpe: 'metal_claw', arquetipo: 'contato' } },
  rajada: { nome: 'Rajada · Fury Swipes', eu: { especie: 'persian', golpe: 'fury_swipes', arquetipo: 'rajada', acertos: 4 }, rival: { especie: 'machamp', golpe: 'mach_punch', arquetipo: 'contato' } },
}
const BANDO: readonly Papel[] = [
  { especie: 'machamp', golpe: 'mach_punch', arquetipo: 'contato' },
  { especie: 'tyranitar', golpe: 'crunch', arquetipo: 'contato' },
  { especie: 'scizor', golpe: 'metal_claw', arquetipo: 'contato' },
]

export interface Roteiro { numero: string; modo: Modo; peso: Peso; empilhado: boolean; reduzido: boolean }

interface Ator extends Papel { id: string; x: number; y: number; ability: Ability }
interface Acao {
  id: string; quem: Ator; alvo: Ator; em: number; peso: Peso; vfx: VfxDoGolpe; angulo: number; distancia: number
  partitura: Partitura
  tempo: TempoDoGolpe
  pose: AnimName
  /** ms no ciclo em que cada acerto pousa NESTE lado, com a fracao de HP que tira. */
  pousos: { em: number; dano: number }[]
}

const DANO: Record<Peso, number> = { comum: 0.14, forte: 0.34, climax: 1 }
const GRAU: Record<Peso, GrauDoImpacto> = { comum: 2, forte: 3, climax: 3 }
const INTERVALO_DO_MOTOR = 0.1
const HP_FALSO = 400
/** `radius * 0.6` do combatSystem: o peito, onde o golpe mira. */
const PEITO = 12
/** Centro a centro no contato. O corpo fica ali ate o fim do golpe: mais perto que isto, um tapa o outro (na vertical, com folga extra: o corpo e mais alto que largo). */
const DISTANCIA_NO_COMPASSO = 20

function vfxDe(papel: Papel): VfxDoGolpe {
  const r = resolverVfx({ abilityId: papel.golpe, area: false })
  if (!r) return { impactos: [0], duracao: 500 }
  const base = r.entrada.impactos?.[r.tier] ?? [0]
  const n = papel.acertos ?? 1
  // Fury Swipes desenha uma passada a cada 95 ms, mas so declara a primeira.
  const impactos = n > 1 && base.length === 1 ? Array.from({ length: n }, (_, k) => base[0] + k * 95) : base
  return { impactos, duracao: duracaoDoTier(r) }
}

export class Cena {
  readonly lado: Lado
  readonly roteiro: Roteiro
  readonly atores: Ator[]
  readonly acoes: Acao[]
  /** ms ate a cena recomecar. */
  readonly ciclo: number
  /** Metade da largura visivel (unidades de mundo): numero nenhum sai da tela. */
  meiaLargura = 75

  constructor(lado: Lado, roteiro: Roteiro) {
    this.lado = lado
    this.roteiro = roteiro
    const n = NUMEROS[roteiro.numero]
    const ator = (id: string, p: Papel, x: number, y: number): Ator => ({ ...p, id, x, y, ability: getAbility(p.golpe)! })
    const duelo = roteiro.modo === 'duelo'
    if (duelo) {
      this.atores = roteiro.empilhado
        ? [ator('eu', n.eu, 0, 20), ator('i0', n.rival, 0, -16)]
        : [ator('eu', n.eu, -18, 2), ator('i0', n.rival, 18, -2)]
    } else {
      const bando = BANDO.filter((b) => b.especie !== n.eu.especie)
      const lugares = [[36, 4], [-24, 26], [-20, -30]]
      this.atores = [ator('eu', n.eu, 0, 0), ...bando.map((b, k) => ator(`i${k}`, b, lugares[k][0], lugares[k][1]))]
    }
    const [eu, ...inimigos] = this.atores
    const climax = roteiro.peso === 'climax'
    this.ciclo = duelo && climax ? 4200 : 6000

    const pesoDe = (a: Ator, em: number): Peso => (a !== eu ? 'comum' : climax && em > 0 ? 'forte' : roteiro.peso)
    const ocupa = (id: string) => {
      const a = this.atores.find((x) => x.id === id)!
      const p = escreverPartitura('campo', a.arquetipo, pesoDe(a, 0), vfxDe(a))
      return Math.max(1, (instanteNaTela(p, p.ultimo) + 300) / 1000)
    }
    const vivos = climax ? inimigos.slice(1) : inimigos
    const falas = duelo
      ? [{ quem: 'eu', em: 0 }, ...(climax ? [] : [{ quem: 'i0', em: TURNO_S }])]
      : lado === 'compasso'
        ? agendarCompasso('eu', vivos.map((a) => a.id), 6, ocupa)
        // Hoje cada um tem o proprio relogio de 3 s, contado de quando engajou.
        : [0, TURNO_S].flatMap((volta) => [{ quem: 'eu', em: volta }, ...vivos.map((a) => ({ quem: a.id, em: volta + [0, 0.25, 1.8][inimigos.indexOf(a)] }))])

    this.acoes = falas.map((f, k) => {
      const quem = this.atores.find((a) => a.id === f.quem)!
      const alvo = quem !== eu ? eu : climax && f.em > 0 ? inimigos[1] : inimigos[0]
      const peso = pesoDe(quem, f.em)
      const vfx = vfxDe(quem)
      const partitura = escreverPartitura(roteiro.modo, quem.arquetipo, peso, vfx)
      // Golpe que sai do corpo usa Shoot tambem no duelo: a arte de Attack ja pula
      // em cima do alvo, e o projetil nascia longe de quem o lancou.
      const deLonge = quem.arquetipo === 'projetil' || quem.arquetipo === 'feixe'
      const pose = poseDoGolpe(quem.especie, quem.ability, duelo && !(lado === 'compasso' && deLonge))
      const tempo = tempoDoGolpe(quem.especie, pose as AttackAnimKind, quem.golpe)
      const em = f.em * 1000
      const acertos = quem.acertos ?? 1
      const pousos = lado === 'compasso'
        ? partitura.impactos.map((i) => em + instanteNaTela(partitura, i))
        // O motor tira o HP no primeiro impacto; a rajada mostra um acerto por vez.
        : Array.from({ length: acertos }, (_, j) => em + (tempo.impacto + j * INTERVALO_DO_MOTOR) * 1000)
      // Golpe de um acerto so com varios impactos (Outrage): o HP cai no primeiro.
      const quantos = lado === 'compasso' && acertos === 1 ? 1 : pousos.length
      return {
        id: `${lado}-${roteiro.numero}-${roteiro.modo}-${peso}-${k}`, quem, alvo, em, peso, vfx, partitura, tempo, pose,
        angulo: Math.atan2(alvo.y - quem.y, alvo.x - quem.x), distancia: Math.hypot(alvo.x - quem.x, alvo.y - quem.y),
        pousos: pousos.slice(0, quantos).map((p) => ({ em: p, dano: DANO[peso] / quantos })),
      }
    })
  }

  /** Folhas de sprite que a cena usa, pra carregar antes de comecar. */
  folhas(): string[] {
    const urls = new Set<string>()
    for (const a of this.atores) for (const p of ['Idle', 'Hurt', 'Faint', 'Hop'] as AnimName[]) urls.add(resolveBattleAnim(a.especie, p)!.url)
    for (const a of this.acoes) urls.add(resolveBattleAnim(a.quem.especie, a.pose)!.url)
    return [...urls]
  }

  hp(ator: Ator, t: number): { hp: number; rastro: number } {
    let hp = 1, extra = 0
    for (const a of this.acoes) {
      if (a.alvo !== ator) continue
      for (const p of a.pousos) {
        if (t < p.em) continue
        hp -= p.dano
        const u = ((t - p.em) / 1000 - ESPERA_DO_RASTRO_S) / ESCOAMENTO_DO_RASTRO_S
        extra += p.dano * (1 - Math.min(1, Math.max(0, u))) ** 2
      }
    }
    hp = Math.max(0, hp)
    return { hp: hp < 0.005 ? 0 : hp, rastro: Math.min(1, hp + extra) }
  }

  // -------------------------------------------------------------------------
  // Estado do corpo neste instante
  // -------------------------------------------------------------------------

  private corpo(ator: Ator, t: number): Quadro {
    const q: Quadro = { x: ator.x, y: ator.y, salto: 0, sx: 1, sy: 1, linha: 0, arte: null, quadro: 0, silhueta: null, contorno: null }
    const olha = this.acoes.find((a) => a.quem === ator)?.alvo ?? this.atores[0]
    let facing = { x: olha.x - ator.x, y: olha.y - ator.y }
    let pose: { nome: AnimName; ticks: number; volta: boolean } | null = null
    let hurt: { ticks: number } | null = null
    let queda: number | null = null

    for (const a of this.acoes) {
      const s = t - a.em
      if (s < 0) continue
      const ux = Math.cos(a.angulo), uy = Math.sin(a.angulo)
      if (this.lado === 'hoje') {
        if (a.quem === ator && s < 2600) {
          const passo = this.baterHoje(a, s)
          q.x += passo.dx; q.y += passo.dy; q.salto += passo.salto
          if (passo.ticks !== null) { pose = { nome: a.pose, ticks: passo.ticks, volta: false }; facing = { x: ux, y: uy } }
        }
        if (a.alvo === ator) {
          const r = this.levarHoje(a, s)
          q.x += r.dx; q.y += r.dy
          if (r.hurt !== null) hurt = { ticks: r.hurt }
          if (r.flash) q.silhueta = { cor: '#ffffff', alpha: 0.75 }
          if (a.peso === 'climax' && s >= a.tempo.impacto * 1000 + 150) queda = s - a.tempo.impacto * 1000 - 150
        }
        continue
      }
      const p = a.partitura
      if (s >= p.duracao && !(a.peso === 'climax' && a.alvo === ator)) continue
      const { t: f, pausa } = relogioDaFrase(p, s)
      const reduz = this.roteiro.reduzido
      if (a.quem === ator) {
        const c = corpoDeQuemBate(p, f, Math.max(6, a.distancia - DISTANCIA_NO_COMPASSO - 7 * Math.abs(uy)))
        if (!reduz) { q.x += ux * c.ao; q.y += uy * c.ao; q.salto += c.salto; q.sx *= c.sx; q.sy *= c.sy }
        const trecho = trechoDaPose(p, f)
        if (trecho) { pose = { nome: a.pose, ticks: ticksDoTrecho(ator.especie, a.pose, trecho), volta: false }; facing = { x: ux, y: uy } }
        const carga = cargaDaIntencao(p, f)
        if (carga > 0) q.silhueta = { cor: PELES[ator.ability.type].base, alpha: carga * (reduz ? 0.45 : 0.3 + 0.1 * Math.sin(s / 28)) }
        if (reduz && carga > 0.3) q.contorno = PELES[ator.ability.type].nucleo
        // Terceiro tempo do nocaute: quem venceu comemora.
        const comemora = a.peso === 'climax' ? f - p.ultimo - REACAO_DO_VENCEDOR : -1
        if (comemora >= 0 && comemora < 500) pose = { nome: 'Hop', ticks: comemora * 0.06, volta: false }
      }
      if (a.alvo === ator) {
        const c = corpoDeQuemLeva(p, a.peso === 'climax' ? Math.min(f, p.fim - 1) : f)
        if (!reduz) { q.x += ux * c.ao; q.y += uy * c.ao * 0.8; q.salto += c.salto; q.sx *= c.sx; q.sy *= c.sy }
        const tocou = f - ultimoAte(p.impactos, f)
        if (pausa !== null || (tocou >= 0 && tocou < FAISCA_ABRE)) {
          if (!reduz) q.x += (Math.floor(s / 32) % 2 ? 1 : -1) * 2.2 * (1 - 0.6 * (pausa ?? 0))
          // Um clarao por impacto; o reduzido troca por contorno (WCAG 2.3.1).
          if (reduz) q.contorno = '#ffffff'
          else if ((pausa ?? 0) < 0.65) q.silhueta = { cor: '#ffffff', alpha: 0.95 }
        }
        if (f >= p.contato && f < p.fimDaConsequencia - 60) hurt = { ticks: pausa !== null ? 0 : (f - ultimoAte(p.impactos, f)) * 0.06 }
        if (a.peso === 'climax' && f >= p.ultimo + SILENCIO_DO_NOCAUTE) queda = f - p.ultimo - SILENCIO_DO_NOCAUTE
      }
    }

    const idle = resolveBattleAnim(ator.especie, 'Idle')!
    if (queda !== null) {
      const arte = resolveBattleAnim(ator.especie, 'Faint')!
      q.arte = arte
      q.quadro = quadroEm(arte, queda * 0.06, false)
      q.apaga = Math.max(0, 1 - Math.max(0, queda - 900) / 500)
    } else if (pose) {
      q.arte = resolveBattleAnim(ator.especie, pose.nome)!
      q.quadro = quadroEm(q.arte, pose.ticks, pose.volta)
    } else if (hurt) {
      q.arte = resolveBattleAnim(ator.especie, 'Hurt')!
      q.quadro = quadroEm(q.arte, hurt.ticks, false)
    } else {
      q.arte = idle
      q.quadro = quadroEm(idle, (t + ator.x * 13 + 900) * 0.06, true)
      if (this.roteiro.modo === 'duelo' && !this.roteiro.reduzido) q.salto += 1.6 * Math.abs(Math.sin(Math.PI * ((t / 1000) * 2.3 + (ator.id === 'eu' ? 0.2 : 0.7))))
    }
    q.linha = directionRowFromFacing(facing)
    return q
  }

  /** O golpe de HOJE no corpo de quem bate: as funcoes do jogo, com o relogio daqui. */
  private baterHoje(a: Acao, s: number): { dx: number; dy: number; salto: number; ticks: number | null } {
    const arte = resolveBattleAnim(a.quem.especie, a.pose)!
    const total = arte.durations.reduce((x, y) => x + y, 0)
    const dentro = s / 1000 < a.tempo.pose
    const ticks = arte.name === 'Charge' ? (s * 0.06) % total : s * 0.06
    const em = (tk: number, vivo: boolean) => {
      const quadro = quadroEm(arte, tk, false)
      const antes = arte.durations.slice(0, quadro).reduce((x, y) => x + y, 0)
      const corpo = {
        id: a.quem.id, poke: { speciesId: a.quem.especie, hp: HP_FALSO }, battleAnim: arte, animFrame: quadro,
        animElapsed: (tk - antes) / 60, attackAnimTimer: vivo ? 1 : 0, facing: { x: Math.cos(a.angulo), y: Math.sin(a.angulo) },
      }
      if (this.roteiro.reduzido) return { dx: 0, dy: 0, salto: 0 }
      return this.roteiro.modo === 'duelo' ? golpeNoDuelo(corpo, a.distancia) : { ...avancoDoGolpe(corpo, false), salto: 0 }
    }
    if (dentro) { const d = em(ticks, true); return { dx: d.dx, dy: d.dy, salto: d.salto, ticks } }
    return { dx: 0, dy: 0, salto: 0, ticks: null }
  }

  private levarHoje(a: Acao, s: number): { dx: number; dy: number; hurt: number | null; flash: boolean } {
    const idade = s / 1000 - a.tempo.impacto
    if (idade < 0) return { dx: 0, dy: 0, hurt: null, flash: false }
    const duelo = this.roteiro.modo === 'duelo', grau = GRAU[a.peso]
    const parada = hitstopDoImpacto(grau, a.peso !== 'comum', a.peso === 'climax')
    const n = a.quem.acertos ?? 1
    const i: ImpactoVisual = {
      grau, angulo: a.angulo, idade, pulsos: n, intervalo: n > 1 ? INTERVALO_DO_MOTOR : 0,
      hitstop: duelo ? Math.max(parada, HITSTOP_NO_DUELO) : parada,
    }
    const vida = duracaoDoImpactoVisual(i)
    const hurt = idade < duracaoDoHurt(a.alvo.especie) + i.hitstop ? Math.max(0, idade - i.hitstop) * 60 : null
    const flash = idade < 0.15
    if (this.roteiro.reduzido) return { dx: 0, dy: 0, hurt, flash }
    const soma = (x: ImpactoVisual) => {
      const r = deslocamentoDoImpacto(x, false), b = duelo ? arremessoNoDuelo(x) : { dx: 0, dy: 0 }
      return { dx: r.dx + b.dx, dy: r.dy + b.dy }
    }
    if (idade < vida) return { ...soma(i), hurt, flash }
    if (!duelo) return { dx: 0, dy: 0, hurt, flash }
    // O deslize de volta de CoreografiaDoDuelo.corpo (9/s).
    const d = soma({ ...i, idade: vida - 0.001 }), k = Math.exp(-9 * (idade - vida))
    return { dx: d.dx * k, dy: d.dy * k, hurt, flash }
  }

  // -------------------------------------------------------------------------
  // Desenho
  // -------------------------------------------------------------------------

  desenhar(ctx: CanvasRenderingContext2D, t: number): void {
    const corpos = new Map(this.atores.map((a) => [a, this.corpo(a, t)]))
    const novo = this.lado === 'compasso'
    const emCurso = this.acoes.filter((a) => t >= a.em && t < a.em + (novo ? a.partitura.duracao : 1600))

    if (novo) {
      for (const a of emCurso) {
        const f = relogioDaFrase(a.partitura, t - a.em).t
        if (a.peso === 'climax') this.escurecer(ctx, a.partitura, f)
        this.anelDaVez(ctx, a, f)
      }
    }
    for (const [, q] of corpos) sombra(ctx, q)
    const ordem = [...corpos].sort((a, b) => a[1].y - b[1].y)
    for (const [, q] of ordem) desenharCorpo(ctx, q)
    if (novo) {
      for (const a of emCurso) {
        const f = relogioDaFrase(a.partitura, t - a.em).t
        if (!this.roteiro.reduzido) this.energia(ctx, a, f, corpos.get(a.quem)!)
        this.poeira(ctx, a, f)
      }
    }
    for (const a of this.acoes) this.golpe(ctx, a, t)
    for (const [a, q] of ordem) if ((q.apaga ?? 1) > 0) this.placa(ctx, a, q, t, corpos, emCurso)
    for (const a of emCurso) this.textos(ctx, a, t, corpos)
  }

  private golpe(ctx: CanvasRenderingContext2D, a: Acao, t: number): void {
    const s = t - a.em
    if (s < 0) return
    const idade = this.lado === 'compasso' ? relogioDaFrase(a.partitura, s).t - a.partitura.soltura : s - a.tempo.apice * 1000
    if (idade < 0 || idade > a.vfx.duracao) return
    const efeito: WorldEffect = {
      id: a.id, type: 'abilityEffect', x: a.alvo.x, y: a.alvo.y - PEITO, targetX: a.alvo.x, targetY: a.alvo.y - PEITO,
      origemX: a.quem.x, origemY: a.quem.y - PEITO, radius: 14, color: '#fff', duration: 3, delay: 0, age: idade / 1000,
      abilityId: a.quem.golpe, elementType: a.quem.ability.type, anguloDeAtaque: a.angulo, acertosVisuais: a.quem.acertos,
      laneSize: 1, ownerId: a.quem.id, lane: 0,
    }
    desenharVfxDeGolpe(ctx, efeito)
  }

  /** De quem e a vez: um anel da cor do tipo que fecha ate a entrega. */
  private anelDaVez(ctx: CanvasRenderingContext2D, a: Acao, f: number): void {
    const carga = cargaDaIntencao(a.partitura, f)
    if (carga <= 0) return
    const pele = PELES[a.quem.ability.type]
    const r = 24 - 9 * carga
    ctx.save()
    ctx.strokeStyle = pele.base; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.85 * carga
    ctx.beginPath(); ctx.ellipse(a.quem.x, a.quem.y + 1, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }

  /** Energia do tipo correndo pro corpo na intencao. */
  private energia(ctx: CanvasRenderingContext2D, a: Acao, f: number, q: Quadro): void {
    const p = a.partitura
    if (f >= p.entrega) return
    const pele = PELES[a.quem.ability.type]
    const n = p.modo === 'duelo' ? 12 : 8
    ctx.save()
    for (let i = 0; i < n; i++) {
      const u = (f / p.entrega) * 1.7 - (i / n) * 0.7
      if (u <= 0 || u >= 1) continue
      const ang = i * 2.4, r = 26 * (1 - u * u)
      const lado = 1 + Math.round(u * 1.4)
      ctx.globalAlpha = Math.min(1, u * 3)
      ctx.fillStyle = i % 3 ? pele.meio : pele.nucleo
      ctx.fillRect(Math.round(q.x + Math.cos(ang) * r), Math.round(q.y - PEITO + Math.sin(ang) * r * 0.75), lado, lado)
    }
    ctx.restore()
  }

  /** Poeira do arranque, do arremesso e do pouso. */
  private poeira(ctx: CanvasRenderingContext2D, a: Acao, f: number): void {
    if (this.roteiro.reduzido) return
    const p = a.partitura
    const nuvem = (desde: number, em: Ponto, forca: number) => {
      const u = desde / 320
      if (u < 0 || u >= 1) return
      ctx.save(); ctx.fillStyle = '#e6dcc4'; ctx.globalAlpha = 0.55 * (1 - u)
      for (let k = 0; k < 5; k++) {
        const s = (k - 2) / 2
        ctx.beginPath(); ctx.ellipse(em.x + s * (5 + 9 * u) * forca, em.y + 1 - Math.abs(Math.cos(k)) * 3 * u, (1.4 + 2.4 * u) * forca, (1 + 1.4 * u) * forca, 0, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }
    if (p.arquetipo === 'contato' || p.arquetipo === 'rajada') nuvem(f - p.entrega, a.quem, 0.9)
    if (a.peso !== 'comum') nuvem(f - p.ultimo - 60, { x: a.alvo.x + Math.cos(a.angulo) * 6, y: a.alvo.y + Math.sin(a.angulo) * 5 }, 1.3)
  }

  private escurecer(ctx: CanvasRenderingContext2D, p: Partitura, f: number): void {
    const sobe = Math.min(1, Math.max(0, f / p.entrega)), desce = Math.min(1, Math.max(0, (f - p.ultimo - 500) / 400))
    ctx.save(); ctx.globalAlpha = 0.45 * sobe * (1 - desce); ctx.fillStyle = '#0a0818'
    ctx.fillRect(-400, -400, 800, 800); ctx.restore()
  }

  /** Tranco da camera: so no climax, em pixels inteiros. */
  camera(t: number): Ponto {
    if (this.lado !== 'compasso' || this.roteiro.reduzido) return { x: 0, y: 0 }
    for (const a of this.acoes) {
      if (a.peso !== 'climax') continue
      const d = t - a.em - instanteNaTela(a.partitura, a.partitura.ultimo)
      if (d < 0 || d >= 260) continue
      const k = 3 * (1 - d / 260) * Math.cos(d / 22)
      return { x: Math.round(Math.cos(a.angulo) * k), y: Math.round(Math.sin(a.angulo) * k) }
    }
    return { x: 0, y: 0 }
  }

  private placa(ctx: CanvasRenderingContext2D, ator: Ator, q: Quadro, t: number, corpos: Map<Ator, Quadro>, emCurso: Acao[]): void {
    const { hp, rastro } = this.hp(ator, t)
    const alto = q.arte ? q.arte.frameHeight * 0.5 + 8 : 28
    // Hoje a placa fica acima do corpo, que ela acompanha sem a investida.
    const x = ator.x, y = ator.y - alto - 6
    ctx.save()
    if (this.lado === 'compasso') {
      // Durante a frase, a placa que cobriria o corpo de outro fica translucida.
      const cobre = [...corpos].some(([o, c]) => o !== ator && Math.abs(c.x - x) < 24 && c.y - 26 < y + 10 && c.y > y - 8)
      const naFrase = emCurso.some((a) => (a.quem === ator || a.alvo === ator))
      if (naFrase && cobre) ctx.globalAlpha = 0.28
    }
    const w = 30
    ctx.font = 'bold 6px system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.8)'
    const nome = ator.especie[0].toUpperCase() + ator.especie.slice(1)
    ctx.strokeText(nome, x, y - 2); ctx.fillStyle = ator.id === 'eu' ? '#ffd76a' : '#ffffff'; ctx.fillText(nome, x, y - 2)
    ctx.fillStyle = '#10131c'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5)
    ctx.fillStyle = COR_DO_RASTRO_DE_DANO; ctx.fillRect(x - w / 2, y, w * rastro, 3)
    ctx.fillStyle = tonsDaBarraDeHp(hp).meio; ctx.fillRect(x - w / 2, y, w * hp, 3)
    ctx.restore()
  }

  private textos(ctx: CanvasRenderingContext2D, a: Acao, t: number, corpos: Map<Ator, Quadro>): void {
    const s = t - a.em
    const novo = this.lado === 'compasso'
    ctx.save()
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'
    // Nome do golpe: entra na intencao e sai quando ele bate.
    const ateQuando = novo ? instanteNaTela(a.partitura, a.partitura.contato) + 250 : 1200
    if (s < ateQuando) {
      ctx.font = 'bold 6.5px system-ui'
      ctx.globalAlpha = Math.min(1, s / 90, (ateQuando - s) / 150)
      escrever(ctx, a.quem.ability.name, a.quem.x, a.quem.y + 13, PELES[a.quem.ability.type].nucleo, 2.4)
    }
    const alvo = corpos.get(a.alvo)!
    const rajada = (a.quem.acertos ?? 1) > 1
    const total = Math.round(a.pousos.reduce((x, p) => x + p.dano, 0) * HP_FALSO)
    a.pousos.forEach((p, k) => {
      const d = t - p.em
      if (d < 0 || d >= 900) return
      const ultimo = k === a.pousos.length - 1
      const u = d / 900
      const forte = a.peso !== 'comum' && ultimo
      // Nasce grande e assenta: o olho cai no numero no quadro do contato.
      const incha = novo ? 1 + 0.5 * Math.max(0, 1 - d / 110) : 1
      ctx.font = `bold ${(forte ? 11 : rajada && !ultimo ? 7 : 9) * incha}px system-ui`
      ctx.globalAlpha = 1 - u ** 3
      // Do lado de fora do alvo: em cima, o numero tapava a barra que ele explica.
      const y = a.alvo.y - (novo ? 20 : 34) - 12 * (1 - (1 - u) ** 3)
      const cru = (novo ? alvo.x : a.alvo.x) + (rajada ? (k - 1.5) * 9 : 0) + (novo ? (Math.cos(a.angulo) < -0.2 ? -26 : 26) : 10)
      const borda = forte ? 30 : 18
      const x = novo ? Math.max(borda - this.meiaLargura, Math.min(this.meiaLargura - borda, cru)) : cru
      escrever(ctx, `-${novo && rajada && ultimo ? total : Math.round(p.dano * HP_FALSO)}`, x, y, forte ? '#ffd23f' : '#ffffff', 3)
      if (forte) { ctx.font = 'bold 6.5px system-ui'; escrever(ctx, 'Super efetivo', x, y - 10, '#ff9d3c', 2.4) }
    })
    ctx.restore()
  }

  /** Faixa de fases da acao em curso, pra ler o que a cena esta fazendo. */
  fases(t: number): { nome: string; quem: string } | null {
    const a = [...this.acoes].reverse().find((x) => t >= x.em && t < x.em + (this.lado === 'compasso' ? x.partitura.duracao : x.tempo.soltura * 1000))
    if (!a) return null
    const quem = a.quem.especie
    if (this.lado === 'hoje') return { quem, nome: t - a.em < a.tempo.impacto * 1000 ? 'golpe' : 'impacto' }
    const p = a.partitura, { t: f, pausa } = relogioDaFrase(p, t - a.em)
    return { quem, nome: pausa !== null ? 'CONTATO' : f < p.entrega ? 'intenção' : f < p.contato ? 'entrega' : f < p.fimDaConsequencia ? 'consequência' : 'retomada' }
  }
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

interface Quadro {
  x: number; y: number; salto: number; sx: number; sy: number; linha: number
  arte: ResolvedBattleAnim | null; quadro: number
  silhueta: { cor: string; alpha: number } | null
  contorno: string | null
  apaga?: number
}

const imagens = new Map<string, HTMLImageElement>()
export function imagem(url: string): HTMLImageElement {
  let i = imagens.get(url)
  if (!i) { i = new Image(); i.src = `/${url.replace(/^\//, '')}`; imagens.set(url, i) }
  return i
}

const ultimoAte = (impactos: readonly number[], f: number) => impactos.filter((i) => i <= f).at(-1) ?? impactos[0]

function quadroEm(arte: ResolvedBattleAnim, ticks: number, emLaco: boolean): number {
  const total = arte.durations.reduce((a, b) => a + b, 0)
  let resta = emLaco ? ((ticks % total) + total) % total : ticks
  for (let k = 0; k < arte.durations.length; k++) {
    if (resta < arte.durations[k]) return k
    resta -= arte.durations[k]
  }
  return arte.durations.length - 1
}

/** Prende a arte de ataque nas marcas do PMD: Rush segura a intencao, Hit o contato, Return solta. */
function ticksDoTrecho(especie: string, pose: AnimName, { trecho, u }: { trecho: 'preparo' | 'entrega' | 'contato' | 'volta'; u: number }): number {
  const arte = resolveBattleAnim(especie, pose)!
  const ini = (q: number) => arte.durations.slice(0, q).reduce((a, b) => a + b, 0)
  const total = ini(arte.durations.length)
  const hit = APICE_DO_ATAQUE[especie]?.[arte.name] ?? Math.floor(arte.durations.length * 0.4)
  const [rush, ret] = INVESTIDA_DO_ATAQUE[especie]?.[arte.name] ?? [Math.max(0, hit - 1), hit + 2]
  const arma = Math.max(0, Math.min(hit - 1, rush))
  const solta = Math.max(hit + 1, ret)
  const entre = (a: number, b: number) => a + (b - a) * Math.min(0.999, u)
  if (trecho === 'preparo') return entre(0, ini(arma) + 0.5)
  if (trecho === 'entrega') return entre(ini(arma), ini(hit))
  if (trecho === 'contato') return entre(ini(hit), Math.max(ini(hit) + 0.5, ini(Math.min(arte.durations.length, solta))))
  return entre(ini(Math.min(arte.durations.length - 1, solta)), total)
}

const tinta = document.createElement('canvas')

function desenharCorpo(ctx: CanvasRenderingContext2D, q: Quadro): void {
  if (!q.arte || (q.apaga ?? 1) <= 0) return
  const folha = imagem(q.arte.url)
  if (!folha.complete || !folha.naturalWidth) return
  const { frameWidth: w, frameHeight: h } = q.arte
  const linhas = Math.max(1, Math.round(folha.naturalHeight / h))
  const sy = Math.min(linhas - 1, q.linha) * h, sx = q.quadro * w
  // (x, y) e o PE: escalar em volta dele mantem o corpo no chao.
  const pe = h * (0.5 + footOffsetFraction(q.arte.url.split('/')[2]))
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = q.apaga ?? 1
  ctx.translate(q.x, q.y - q.salto); ctx.scale(q.sx, q.sy)
  if (q.contorno) {
    const s = silhuetaDe(folha, sx, sy, w, h, q.contorno)
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(s, 0, 0, w, h, -w / 2 + dx, -pe + dy, w, h)
  }
  ctx.drawImage(folha, sx, sy, w, h, -w / 2, -pe, w, h)
  if (q.silhueta) {
    ctx.globalAlpha *= Math.min(1, Math.max(0, q.silhueta.alpha))
    ctx.drawImage(silhuetaDe(folha, sx, sy, w, h, q.silhueta.cor), 0, 0, w, h, -w / 2, -pe, w, h)
  }
  ctx.restore()
}

function silhuetaDe(folha: HTMLImageElement, sx: number, sy: number, w: number, h: number, cor: string): HTMLCanvasElement {
  tinta.width = w; tinta.height = h
  const c = tinta.getContext('2d')!
  c.drawImage(folha, sx, sy, w, h, 0, 0, w, h)
  c.globalCompositeOperation = 'source-in'; c.fillStyle = cor; c.fillRect(0, 0, w, h)
  return tinta
}

function sombra(ctx: CanvasRenderingContext2D, q: Quadro): void {
  const r = 11 - Math.min(4, q.salto * 0.35)
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.globalAlpha = q.apaga ?? 1
  ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
}

function escrever(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, cor: string, borda: number): void {
  ctx.strokeStyle = 'rgba(10,10,20,.9)'; ctx.lineWidth = borda; ctx.strokeText(texto, x, y)
  ctx.fillStyle = cor; ctx.fillText(texto, x, y)
}
