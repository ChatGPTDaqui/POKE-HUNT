// A ENCENACAO DA BATALHA (conceito "Compasso", aprovado em 22/12/2026).
//
// O motor marca, em cada POKE, a frase do golpe que ele esta dando (`frase`) e
// o golpe que ele levou (`impactoVisual`). Aqui isso vira corpo: quanto ele sai
// do lugar, quanto estica, que quadro da arte toca e com que brilho. SO DESENHO:
// o `x/y` do motor nao muda e o resultado do combate nao depende daqui.
//
// Duas regras do dono (22/12/2026):
//   - duelo: um protagonista por vez, a frase inteira;
//   - campo: ninguem espera a vez. Quem leva no meio do proprio golpe NAO o
//     interrompe: o corpo so acusa depois que ele termina (`reacaoNaFila`).
//
// `prefers-reduced-motion`: ninguem sai do lugar; fica a pose e o brilho.
import type { AnimName } from '@/data/battleSpriteAnims'
import { APICE_DO_ATAQUE } from '@/data/generated/apiceDoAtaque.generated'
import { INVESTIDA_DO_ATAQUE } from '@/data/generated/investidaDoAtaque.generated'
import { getGroundOffset } from '@/engine/entity'
import {
  cargaDaIntencao, corpoDeQuemBate, corpoDeQuemLeva, encosta, FAISCA_ABRE, instanteNaTela, relogioDaFrase, trechoDaPose,
} from '@/engine/partitura'
import { fraseDoImpacto } from '@/engine/systems/animationSystem'
import type { ImpactoVisual, WorldEntity, WorldState } from '@/engine/types'
import { PELES } from './vfx/paletas'

export interface CorpoEmCena {
  /** Pe do corpo (e a sombra), em px de mundo. */
  dx: number
  dy: number
  /** Altura do salto: levanta a sprite, nao a sombra. */
  salto: number
  sx: number
  sy: number
  /** Quadro da arte de ataque preso na frase; `null` = o do motor. */
  quadro: number | null
  /** Energia do golpe tingindo o corpo na intencao. */
  brilho: { cor: string; alpha: number } | null
}

/** Centro a centro no contato: mais perto que isto, um corpo tapa o outro. */
const DISTANCIA_NO_CONTATO = 20
/** O corpo e mais alto que largo: na vertical encosta com mais folga. */
const FOLGA_NA_VERTICAL = 7
const ALCANCE_MINIMO = 6
/** Golpe disparado de longe (alvo fugindo) nao atravessa a tela. */
const ALCANCE_MAXIMO = 60
/** Camera 3/4: o chao e achatado, o arremesso vertical vale menos. */
const ACHATAMENTO = 0.8
/** Quando um movimento corta o outro, a diferenca some aos poucos (1/s). */
const AMACIA = 14

export function alcanceDoGolpe(distancia: number, angulo: number): number {
  const ate = distancia - DISTANCIA_NO_CONTATO - FOLGA_NA_VERTICAL * Math.abs(Math.sin(angulo))
  return Math.min(ALCANCE_MAXIMO, Math.max(ALCANCE_MINIMO, ate))
}

/** Prende a arte de ataque nas marcas do PMD: Rush segura a intencao, Hit o contato, Return solta. */
export function quadroDoGolpe(
  especie: string, arte: { name: AnimName; durations: readonly number[] }, trecho: ReturnType<typeof trechoDaPose>,
): number {
  const d = arte.durations
  const ultimo = d.length - 1
  if (!trecho) return ultimo
  const hit = Math.min(ultimo, APICE_DO_ATAQUE[especie]?.[arte.name] ?? Math.floor(d.length * 0.4))
  const [rush, ret] = INVESTIDA_DO_ATAQUE[especie]?.[arte.name] ?? [Math.max(0, hit - 1), hit + 2]
  const arma = Math.max(0, Math.min(hit - 1, rush))
  const solta = Math.min(d.length, Math.max(hit + 1, ret))
  const [de, ate] = {
    preparo: [0, arma + 1], entrega: [arma, hit], contato: [hit, solta], volta: [Math.min(ultimo, solta), d.length],
  }[trecho.trecho]
  // Dentro do trecho cada quadro dura na proporcao da arte original.
  let resta = Math.min(0.999, Math.max(0, trecho.u)) * d.slice(de, ate).reduce((s, x) => s + x, 0)
  for (let k = de; k < ate; k++) {
    if (resta < d[k]) return k
    resta -= d[k]
  }
  return Math.min(ultimo, Math.max(de, ate - 1))
}

interface Sobra { chave: string; dx: number; dy: number; salto: number; vistoDx: number; vistoDy: number; vistoSalto: number }

/** Um por `Renderer`: guarda so o que amacia a troca de um movimento pelo outro. */
export class Encenacao {
  private sobras = new Map<string, Sobra>()
  private relogio = 0

  /** Uma vez por quadro de tela, antes de desenhar. */
  encenar(world: WorldState, dt: number, reduzido: boolean): Map<string, CorpoEmCena> {
    this.relogio += dt
    const todos: WorldEntity[] = world.player ? [world.player, ...world.enemies] : [...world.enemies]
    const cena = new Map<string, CorpoEmCena>()
    const duelo = !!world.mapDef?.encarada
    for (const e of todos) cena.set(e.id, this.corpo(e, todos, duelo, reduzido, dt))
    for (const id of this.sobras.keys()) if (!cena.has(id)) this.sobras.delete(id)
    return cena
  }

  private corpo(e: WorldEntity, todos: WorldEntity[], duelo: boolean, reduzido: boolean, dt: number): CorpoEmCena {
    const q: CorpoEmCena = { dx: 0, dy: 0, salto: 0, sx: 1, sy: 1, quadro: null, brilho: null }
    const vivo = e.poke.hp > 0
    const atacando = vivo && e.attackAnimTimer > 0
    let chave = ''
    const somar = (angulo: number | null, c: { ao: number; salto: number; sx: number; sy: number }, chao: number) => {
      if (reduzido) return
      if (angulo !== null) { q.dx += Math.cos(angulo) * c.ao; q.dy += Math.sin(angulo) * c.ao * chao }
      q.salto += c.salto; q.sx *= c.sx; q.sy *= c.sy
    }

    if (vivo && e.frase) {
      const { partitura: p, angulo, distancia, tipo } = e.frase
      const { t } = relogioDaFrase(p, e.frase.idade * 1000)
      chave = `g${e.frase.n}`
      somar(angulo, corpoDeQuemBate(p, t, alcanceDoGolpe(distancia, angulo ?? 0)), 1)
      if (atacando && e.battleAnim) q.quadro = quadroDoGolpe(e.poke.speciesId, e.battleAnim, trechoDaPose(p, t))
      const carga = cargaDaIntencao(p, t)
      if (carga > 0) q.brilho = { cor: PELES[tipo].base, alpha: carga * (reduzido ? 0.45 : 0.3 + 0.1 * Math.sin(e.frase.idade * 36)) }
    }

    const i = e.impactoVisual
    if (!atacando && i && !i.adiado) {
      const { t, pausa } = fraseDoImpacto(i)
      chave += `|l${i.angulo}`
      somar(i.angulo, corpoDeQuemLeva(i.frase, Math.min(t, i.frase.fim - 1)), ACHATAMENTO)
      const desde = t - i.frase.contato
      if (!reduzido && (pausa !== null || (i.frase.pausas.length > 0 && desde < FAISCA_ABRE))) {
        q.dx += (Math.floor(i.idade / 0.032) % 2 ? 1 : -1) * 2.2 * (1 - 0.6 * (pausa ?? 0))
      }
    } else if (vivo && !atacando) {
      // Percebe o golpe que vem: se firma um pouco antes do contato.
      for (const outro of todos) {
        const f = outro.frase
        if (!f || f.alvoId !== e.id || outro.poke.hp <= 0) continue
        const { t } = relogioDaFrase(f.partitura, f.idade * 1000)
        if (t >= f.partitura.contato) continue
        somar(f.angulo, corpoDeQuemLeva(f.partitura, t), ACHATAMENTO)
        break
      }
    }

    if (duelo && !reduzido) q.salto += saltitoDaGuarda(e, this.relogio)
    this.amaciar(e.id, q, chave, dt)
    return q
  }

  /** Golpe novo no meio de um recuo (comum no campo): o corpo desliza, nao teletransporta. */
  private amaciar(id: string, q: CorpoEmCena, chave: string, dt: number): void {
    let s = this.sobras.get(id)
    if (!s) this.sobras.set(id, s = { chave, dx: 0, dy: 0, salto: 0, vistoDx: q.dx, vistoDy: q.dy, vistoSalto: q.salto })
    if (s.chave !== chave) {
      s.chave = chave
      s.dx = s.vistoDx - q.dx; s.dy = s.vistoDy - q.dy; s.salto = s.vistoSalto - q.salto
    }
    const k = Math.exp(-AMACIA * dt)
    s.dx *= k; s.dy *= k; s.salto *= k
    q.dx += s.dx; q.dy += s.dy; q.salto += s.salto
    s.vistoDx = q.dx; s.vistoDy = q.dy; s.vistoSalto = q.salto
  }
}

/** Saltito da guarda do duelo: altura (px) e passos por segundo. */
export const SALTITO_DA_GUARDA = 1.6
const RITMO_DA_GUARDA = 2.3

/** Fase (0..1) estavel por entidade, pra os dois POKEs nao saltitarem em sincronia. */
function faseDe(id: string): number {
  let h = 0
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) >>> 0
  return (h % 1000) / 1000
}

/** So parado em Idle, vivo, sem golpe nem impacto em curso. */
export function saltitoDaGuarda(e: Pick<WorldEntity, 'id' | 'poke' | 'attackAnimTimer' | 'impactoVisual' | 'battleAnim'>, relogio: number): number {
  if (e.poke.hp <= 0 || e.attackAnimTimer > 0 || e.impactoVisual || e.battleAnim?.name !== 'Idle') return 0
  return SALTITO_DA_GUARDA * Math.abs(Math.sin(Math.PI * (relogio * RITMO_DA_GUARDA + faseDe(e.id))))
}

const DURACAO_DO_TRANCO = 0.26
/** Tranco da camera no golpe que derruba, em pixels inteiros: a arte nao borra. */
export function trancoDaCamera(impactos: readonly (ImpactoVisual | undefined)[]): { dx: number; dy: number } {
  let dx = 0, dy = 0
  for (const i of impactos) {
    if (!i || i.frase.peso !== 'climax' || i.angulo === null) continue
    const d = i.idade - (instanteNaTela(i.frase, i.frase.ultimo) - i.frase.contato) / 1000
    if (d < 0 || d >= DURACAO_DO_TRANCO) continue
    const k = 3 * (1 - d / DURACAO_DO_TRANCO) * Math.cos(d / 0.022)
    dx += Math.cos(i.angulo) * k
    dy += Math.sin(i.angulo) * k
  }
  return { dx: Math.round(dx), dy: Math.round(dy) }
}

/** Quanto o campo escurece no nocaute do duelo (0..0,45): fecha no contato, segura o silencio, abre. */
export function escuroDoNocaute(entidades: readonly (WorldEntity | null)[]): number {
  let alpha = 0
  for (const e of entidades) {
    const i = e?.impactoVisual
    if (!i || i.frase.peso !== 'climax') continue
    const desde = fraseDoImpacto(i).t - i.frase.contato, doUltimo = fraseDoImpacto(i).t - i.frase.ultimo
    alpha = Math.max(alpha, 0.45 * Math.min(1, desde / 60 + 0.2) * (1 - Math.min(1, Math.max(0, (doUltimo - 500) / 400))))
  }
  return alpha
}

const PEITO = 12

/** No chao, antes dos corpos: o anel de quem vai bater e a poeira do arranque e do arremesso. */
export function desenharChaoDaBatalha(ctx: CanvasRenderingContext2D, e: WorldEntity, reduzido: boolean): void {
  const pe = e.y + getGroundOffset(e)
  if (e.frase && e.poke.hp > 0) {
    const p = e.frase.partitura
    const { t } = relogioDaFrase(p, e.frase.idade * 1000)
    const carga = cargaDaIntencao(p, t)
    if (carga > 0) {
      const r = 24 - 9 * carga
      ctx.save()
      ctx.strokeStyle = PELES[e.frase.tipo].base; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.85 * carga
      ctx.beginPath(); ctx.ellipse(e.x, pe + 1, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    if (!reduzido && encosta(p.arquetipo)) nuvem(ctx, t - p.entrega, e.x, pe, 0.9)
  }
  const i = e.impactoVisual
  if (!reduzido && i && !i.adiado && i.frase.peso !== 'comum' && i.frase.pausas.length > 0) {
    const a = i.angulo ?? 0
    nuvem(ctx, fraseDoImpacto(i).t - i.frase.ultimo - 60, e.x + Math.cos(a) * 6, pe + Math.sin(a) * 5, 1.3)
  }
}

function nuvem(ctx: CanvasRenderingContext2D, desde: number, x: number, y: number, forca: number): void {
  const u = desde / 320
  if (u < 0 || u >= 1) return
  ctx.save(); ctx.fillStyle = '#e6dcc4'; ctx.globalAlpha = 0.55 * (1 - u)
  for (let k = 0; k < 5; k++) {
    const s = (k - 2) / 2
    ctx.beginPath()
    ctx.ellipse(x + s * (5 + 9 * u) * forca, y + 1 - Math.abs(Math.cos(k)) * 3 * u, (1.4 + 2.4 * u) * forca, (1 + 1.4 * u) * forca, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Energia do tipo correndo pro corpo na intencao, por cima dele. */
export function desenharEnergia(ctx: CanvasRenderingContext2D, e: WorldEntity, corpo: CorpoEmCena | undefined): void {
  if (!e.frase || e.poke.hp <= 0) return
  const { partitura: p, tipo, idade } = e.frase
  const { t } = relogioDaFrase(p, idade * 1000)
  if (t >= p.entrega) return
  const pele = PELES[tipo]
  const n = p.modo === 'duelo' ? 12 : 8
  const x = e.x + (corpo?.dx ?? 0), y = e.y + (corpo?.dy ?? 0) + getGroundOffset(e) - PEITO
  ctx.save()
  for (let k = 0; k < n; k++) {
    const u = (t / p.entrega) * 1.7 - (k / n) * 0.7
    if (u <= 0 || u >= 1) continue
    const ang = k * 2.4, r = 26 * (1 - u * u), lado = 1 + Math.round(u * 1.4)
    ctx.globalAlpha = Math.min(1, u * 3)
    ctx.fillStyle = k % 3 ? pele.meio : pele.nucleo
    ctx.fillRect(Math.round(x + Math.cos(ang) * r), Math.round(y + Math.sin(ang) * r * 0.75), lado, lado)
  }
  ctx.restore()
}
