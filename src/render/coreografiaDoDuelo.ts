// COREOGRAFIA DO DUELO (04/12/2026, direcao "A · investida de luta" escolhida
// pelo dono). Vale em todo duelo treinador x treinador (`mapDef.encarada`:
// Campeao Lance, bots e PvP da arena) e e SO DESENHO: o `x/y` do motor nao muda,
// o servidor nao sabe que isto existe e o resultado do combate nao depende dele.
//
// Pedido: "algo dinamico, que mostre agilidade e agressividade dos pokemons".
// A partitura vem dos jogos de luta 2D e dos guias de "game feel" (antecipacao,
// investida, hitstop, knockback, follow-through), com o tempo tirado das TRES
// marcas do PMD (RushFrame, HitFrame, ReturnFrame) de cada especie:
//
//   preparo  (0 → RushFrame)      encolhe pra tras: o olho le "vai vir golpe"
//   investida(RushFrame → HitFrame) dispara ate colar no alvo, acelerando,
//                                  com rastro de silhuetas
//   contato  (HitFrame → ReturnFrame) segura colado; o alvo congela (hitstop),
//                                  e arremessado e a camera da um tranco
//   volta    (ReturnFrame → fim)   salta de volta em arco pro proprio lugar
//
// Golpe de canalizar/soltar (Shoot, Charge, SpAttack...) nao investe: no apice
// o corpo leva um COICE pra tras, como quem dispara.
//
// Entre os golpes, a "guarda": um saltito curto de lutador, cada POKE no seu
// ritmo. Quem levou o golpe desliza de volta ao lugar levantando poeira.
//
// `prefers-reduced-motion` desliga tudo isto (como o resto do corpo).
import { INVESTIDA_DO_ATAQUE } from '@/data/generated/investidaDoAtaque.generated'
import { APICE_DO_ATAQUE } from '@/data/generated/apiceDoAtaque.generated'
import type { AnimName } from '@/data/battleSpriteAnims'
import type { ImpactoVisual } from '@/engine/types'
import { AVANCO_DA_POSE } from './avancoDoGolpe'
import type { Deslocamento } from './reacaoAoGolpe'

/**
 * Distancia (px de mundo) que a investida cobre no duelo quando nao se sabe
 * onde o alvo esta. Com o alvo conhecido, ela vai ate os corpos se tocarem
 * (`DISTANCIA_DE_CONTATO` entre os centros), dentro de [MIN, MAX].
 */
export const INVESTIDA_NO_DUELO = 18
export const DISTANCIA_DE_CONTATO = 15
const INVESTIDA_MIN = 8
const INVESTIDA_MAX = 26

/** Quanto investir pra encostar num alvo a `distancia` (centro a centro). */
export function alcanceDaInvestida(distancia: number | undefined): number {
  if (distancia === undefined) return INVESTIDA_NO_DUELO
  return Math.max(INVESTIDA_MIN, Math.min(INVESTIDA_MAX, distancia - DISTANCIA_DE_CONTATO))
}
/** Quanto o corpo encolhe pra tras no preparo. */
export const PREPARO_NO_DUELO = 4
/** Altura do salto de volta. */
export const SALTO_DE_VOLTA = 6
/** Coice dos golpes a distancia, e quanto tempo ele dura (s). */
export const COICE_NO_DUELO = 5
const DURACAO_DO_COICE = 0.22
/** Arremesso de quem levou, por grau do impacto (indice = grau). */
export const ARREMESSO_POR_GRAU = [0, 6, 11, 18] as const
/** Tempo (s) ate o arremesso chegar no maximo depois do hitstop. */
const SUBIDA_DO_ARREMESSO = 0.07
/** Tranco da camera (px de mundo) nos impactos fortes, e quanto dura (s). */
export const TRANCO_DA_CAMERA = 3
const DURACAO_DO_TRANCO = 0.16
/** Saltito da guarda: altura (px) e passos por segundo. */
export const SALTITO_DA_GUARDA = 1.6
const RITMO_DA_GUARDA = 2.3
/** Volta ao lugar depois que a pose acaba ou o arremesso termina (1/s). */
const VOLTA_AO_LUGAR = 9
/** Camera 3/4: o chao e achatado, o deslocamento vertical vale menos. */
const ACHATAMENTO = 0.6

const PARADO: Deslocamento = Object.freeze({ dx: 0, dy: 0 })
type Ponto = { x: number; y: number }

export interface CorpoNoDuelo {
  id: string
  poke: { speciesId: string; hp: number }
  battleAnim: { name: AnimName; durations: readonly number[] } | null
  animFrame: number
  animElapsed: number
  attackAnimTimer: number
  facing: { x: number; y: number }
  state?: string
  impactoVisual?: ImpactoVisual
}

const somaAte = (duracoes: readonly number[], quadro: number) => {
  let s = 0
  for (let k = 0; k < quadro && k < duracoes.length; k++) s += duracoes[k]
  return s
}
const suave = (t: number) => t * t * (3 - 2 * t)
const saida = (t: number) => 1 - (1 - t) ** 3

/**
 * Posicao da investida (px ao longo do `facing`, negativo = pra tras) e altura
 * do salto, em `t` ticks desde o inicio da pose. Pura, pra teste.
 */
export function partituraDaInvestida(
  duracoes: readonly number[], rush: number, apice: number, retorno: number, t: number,
  alcance = INVESTIDA_NO_DUELO,
): { ao: number; salto: number; fase: 'preparo' | 'investida' | 'contato' | 'volta' | 'fim' } {
  const tRush = somaAte(duracoes, rush)
  const tApice = Math.max(tRush + 1, somaAte(duracoes, apice))
  const tRetorno = Math.max(tApice, somaAte(duracoes, retorno))
  const tFim = somaAte(duracoes, duracoes.length)
  if (t < tRush) return { ao: -PREPARO_NO_DUELO * suave(t / tRush), salto: 0, fase: 'preparo' }
  if (t < tApice) {
    // Acelera ate o contato: comeca devagar e chega com tudo (ease-in).
    const u = (t - tRush) / (tApice - tRush)
    const ini = tRush > 0 ? -PREPARO_NO_DUELO : 0
    return { ao: ini + (alcance - ini) * u * u, salto: 0, fase: 'investida' }
  }
  if (t < tRetorno) return { ao: alcance, salto: 0, fase: 'contato' }
  if (tFim <= tRetorno) return { ao: alcance, salto: 0, fase: 'contato' }
  const u = Math.min(1, (t - tRetorno) / (tFim - tRetorno))
  if (u >= 1) return { ao: 0, salto: 0, fase: 'fim' }
  return { ao: alcance * (1 - saida(u)), salto: SALTO_DE_VOLTA * Math.sin(Math.PI * u), fase: 'volta' }
}

function ticksNaPose(e: CorpoNoDuelo): number {
  return somaAte(e.battleAnim!.durations, e.animFrame) + e.animElapsed * 60
}

/** Deslocamento do PROPRIO golpe: investida dos de contato, coice dos de distancia. */
export function golpeNoDuelo(e: CorpoNoDuelo, distanciaDoAlvo?: number): Deslocamento & { salto: number; investindo: boolean } {
  const nada = { ...PARADO, salto: 0, investindo: false }
  if (e.attackAnimTimer <= 0 || !e.battleAnim) return nada
  const pose = e.battleAnim.name
  const apice = APICE_DO_ATAQUE[e.poke.speciesId]?.[pose]
  if (apice === undefined) return nada
  const t = ticksNaPose(e)
  const marcas = INVESTIDA_DO_ATAQUE[e.poke.speciesId]?.[pose]
  if (AVANCO_DA_POSE[pose] && marcas) {
    const p = partituraDaInvestida(e.battleAnim.durations, marcas[0], apice, marcas[1], t, alcanceDaInvestida(distanciaDoAlvo))
    return {
      dx: e.facing.x * p.ao,
      // Sem achatamento: o alvo esta a `distancia` de verdade no desenho, e
      // achatar deixaria a investida vertical sem encostar.
      dy: e.facing.y * p.ao,
      salto: p.salto,
      investindo: p.fase === 'investida',
    }
  }
  // Canalizar/soltar: coice pra tras no apice.
  const desde = (t - somaAte(e.battleAnim.durations, apice)) / 60
  if (desde < 0 || desde >= DURACAO_DO_COICE) return nada
  const k = -COICE_NO_DUELO * (1 - desde / DURACAO_DO_COICE) ** 2
  return { dx: e.facing.x * k, dy: e.facing.y * k * ACHATAMENTO, salto: 0, investindo: false }
}

/**
 * Arremesso de quem levou: depois do hitstop, o corpo e jogado no sentido do
 * golpe e fica la ate o impacto acabar — a volta ao lugar e o deslize de
 * `CoreografiaDoDuelo.corpo`.
 */
export function arremessoNoDuelo(i: ImpactoVisual | undefined): Deslocamento {
  if (!i || i.angulo === null || i.idade < i.hitstop) return PARADO
  const u = Math.min(1, (i.idade - i.hitstop) / SUBIDA_DO_ARREMESSO)
  const d = ARREMESSO_POR_GRAU[i.grau] * saida(u)
  return { dx: Math.cos(i.angulo) * d, dy: Math.sin(i.angulo) * d * ACHATAMENTO }
}

/** Tranco da camera no instante do contato dos impactos fortes (grau 3: forte, critico, KO). */
export function trancoDaCamera(impactos: readonly (ImpactoVisual | undefined)[]): Deslocamento {
  let dx = 0, dy = 0
  for (const i of impactos) {
    if (!i || i.grau < 3 || i.angulo === null || i.idade >= DURACAO_DO_TRANCO) continue
    // Empurra no sentido do golpe e volta com uma oscilacao amortecida.
    const u = i.idade / DURACAO_DO_TRANCO
    const k = TRANCO_DA_CAMERA * (1 - u) * Math.cos(u * Math.PI * 3)
    dx += Math.cos(i.angulo) * k
    dy += Math.sin(i.angulo) * k * ACHATAMENTO
  }
  return { dx, dy }
}

/** Fase (0..1) estavel por entidade, pra os dois POKEs nao saltitarem em sincronia. */
function faseDe(id: string): number {
  let h = 0
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) >>> 0
  return (h % 1000) / 1000
}

/** Saltito da guarda: so parado em Idle, vivo, sem golpe nem impacto em curso. */
export function saltitoDaGuarda(e: CorpoNoDuelo, relogio: number): number {
  if (e.poke.hp <= 0 || e.attackAnimTimer > 0 || e.impactoVisual || e.battleAnim?.name !== 'Idle') return 0
  return -SALTITO_DA_GUARDA * Math.abs(Math.sin(Math.PI * (relogio * RITMO_DA_GUARDA + faseDe(e.id))))
}

interface EstadoDoCorpo { dx: number; dy: number; quadro: number; rastro: { dx: number; dy: number; t: number }[] }

/** Quantas silhuetas o rastro guarda, e de quanto em quanto tempo (s). */
const SILHUETAS = 3
const PASSO_DO_RASTRO = 0.025
const VIDA_DO_RASTRO = 0.12

/**
 * O estado que o desenho precisa guardar entre quadros: onde cada corpo
 * estava (pra deslizar de volta sem teletransporte quando a pose acaba no meio
 * da investida) e o rastro de silhuetas. Um por `Renderer`, por quadro de tela.
 */
export class CoreografiaDoDuelo {
  private estados = new WeakMap<object, EstadoDoCorpo>()
  private distancias = new WeakMap<object, number>()
  relogio = 0
  private quadro = 0
  private dt = 0

  /**
   * Quanto cada corpo esta do adversario mais perto (centro a centro), pra a
   * investida parar no contato. O renderer passa os lados a cada quadro.
   */
  medirDistancias(lado: readonly Ponto[], outro: readonly Ponto[]): void {
    for (const [a, b] of [[lado, outro], [outro, lado]] as const) {
      for (const e of a) {
        let melhor = Infinity
        for (const o of b) melhor = Math.min(melhor, Math.hypot(o.x - e.x, o.y - e.y))
        if (melhor < Infinity) this.distancias.set(e, melhor)
        else this.distancias.delete(e)
      }
    }
  }

  distanciaDoAlvo(e: object): number | undefined {
    return this.distancias.get(e)
  }

  /** Uma vez por quadro de tela, antes de desenhar. */
  avancar(dt: number): void {
    this.relogio += dt
    this.dt = dt
    this.quadro++
  }

  /**
   * Deslocamento final da sprite neste quadro (sem o saltito, que nao arrasta
   * sombra). `alvo` = golpe + arremesso + tremor ja somados; quando ele zera, o
   * corpo DESLIZA de volta ao lugar em vez de pular. Idempotente no quadro: o
   * mesmo corpo e desenhado mais de uma vez (`drawCorpoPorCima`, sombra).
   */
  corpo(e: object, alvo: Deslocamento, investindo: boolean): Deslocamento {
    let s = this.estados.get(e)
    if (!s) {
      s = { dx: 0, dy: 0, quadro: -1, rastro: [] }
      this.estados.set(e, s)
    }
    if (s.quadro === this.quadro) return { dx: s.dx, dy: s.dy }
    s.quadro = this.quadro
    const dt = this.dt
    if (alvo.dx !== 0 || alvo.dy !== 0) {
      s.dx = alvo.dx
      s.dy = alvo.dy
    } else {
      const k = Math.exp(-VOLTA_AO_LUGAR * dt)
      s.dx = Math.abs(s.dx * k) < 0.05 ? 0 : s.dx * k
      s.dy = Math.abs(s.dy * k) < 0.05 ? 0 : s.dy * k
    }
    // Rastro: so enquanto investe; as silhuetas velhas somem sozinhas.
    const agora = this.relogio
    s.rastro = s.rastro.filter((r) => agora - r.t < VIDA_DO_RASTRO)
    if (investindo && (s.rastro.length === 0 || agora - s.rastro[s.rastro.length - 1].t >= PASSO_DO_RASTRO)) {
      s.rastro.push({ dx: s.dx, dy: s.dy, t: agora })
      if (s.rastro.length > SILHUETAS) s.rastro.shift()
    }
    return { dx: s.dx, dy: s.dy }
  }

  /** Silhuetas do rastro, da mais velha pra mais nova, com a opacidade de cada uma. */
  rastro(e: object): { dx: number; dy: number; alpha: number }[] {
    const s = this.estados.get(e)
    if (!s) return []
    return s.rastro.map((r) => ({ dx: r.dx, dy: r.dy, alpha: 0.4 * (1 - (this.relogio - r.t) / VIDA_DO_RASTRO) }))
  }
}

/**
 * Poeira levantada pelo arremesso: tufos que ficam no chao por onde o corpo
 * deslizou, crescendo e sumindo. Devolve [x, y, raio, opacidade] relativos ao pe.
 */
export function poeiraDoArremesso(i: ImpactoVisual | undefined): [number, number, number, number][] {
  if (!i || i.angulo === null || i.grau < 2 || i.idade < i.hitstop) return []
  const u = (i.idade - i.hitstop) / 0.35
  if (u >= 1) return []
  const d = ARREMESSO_POR_GRAU[i.grau]
  const cx = Math.cos(i.angulo), cy = Math.sin(i.angulo) * ACHATAMENTO
  const tufos: [number, number, number, number][] = []
  for (let k = 0; k < 3; k++) {
    const ao = d * (0.25 + k * 0.3)
    const lado = (k - 1) * 3
    tufos.push([cx * ao - cy * lado, cy * ao + cx * lado * 0.5, 1.5 + 3.5 * u, 0.45 * (1 - u)])
  }
  return tufos
}
