// O PALCO dos golpes magnificos: antecipacao, chao por baixo dos corpos, escuro
// atras deles e tremor da camera. O golpe em si continua em desenharVfx.ts.
//
// So LE os efeitos do mundo. O unico estado e onde a marca do chao congelou.
import type { WorldEffect } from '@/engine/types'
import { hashTexto, rngSemeado } from './aleatorio'
import { avisarCoreografiaQuebrada, passoDaCoreografia, retanguloDoEfeito, vidaDoDesenho } from './desenharVfx'
import { recortarNaJanela, telaEstreita } from './janelaVisivel'
import { desenharLuz } from './luz'
import { movimentoReduzidoNoVfx } from './movimentoReduzido'
import { orcamentoDoQuadro } from './orcamento'
import { PELES, paletaDaPele } from './paletas'
import { desenharPixelizado } from './pixelizador'
import { resolverVfx, type VfxResolvido } from './resolverVfx'
import type { Coreografia, EstadoDaCena, Palco, Ponto } from './tipos'

/** O motor solta o efeito 3 s depois do golpe sair: nada no chao pode passar disso. */
const TETO_DO_CHAO = 2700
/** O chao muda devagar: metade da cadencia do golpe. */
const PASSO_DO_CHAO_MS = 1000 / 15

interface EmPalco { r: VfxResolvido; palco: Palco }

function emPalco(effect: Readonly<WorldEffect>): EmPalco | null {
  if (effect.type !== 'abilityEffect' || !effect.abilityId) return null
  const r = resolverVfx({ abilityId: effect.abilityId, elementType: effect.elementType, area: !!effect.isAoe, critico: effect.isCrit })
  return r?.entrada.palco ? { r, palco: r.entrada.palco } : null
}

/** Este efeito tem encenacao propria na intencao (as particulas genericas saem)? */
export const temAntecipacao = (effect: Readonly<WorldEffect>): boolean => {
  const p = emPalco(effect)?.palco
  return !!(p?.antecipa || p?.antecipaLuz)
}

const pontos = (e: Readonly<WorldEffect>): { origem: Ponto; alvo: Ponto } => {
  const alvo = { x: e.targetX ?? e.x, y: e.targetY ?? e.y }
  return { alvo, origem: e.origemX !== undefined && e.origemY !== undefined ? { x: e.origemX, y: e.origemY } : alvo }
}

interface Camada {
  chave: string; ms: number; duracao: number; origem: Ponto; alvo: Ponto; angulo: number
  margem: { cima: number; baixo: number; lados: number }; alcance: number
  corpo?: Coreografia; luz?: Coreografia
}

function pintarCamada(ctx: CanvasRenderingContext2D, effect: Readonly<WorldEffect>, r: VfxResolvido, c: Camada): void {
  const raio = r.area ? (effect.worldSize ?? 0) / 2 : 0
  const pele = r.entrada.pele ?? PELES[r.tipo]
  const visto = recortarNaJanela(retanguloDoEfeito(c.origem, c.alvo, c.alcance, raio, c.margem))
  if (!visto) return
  const { ret } = visto
  const versao = `${c.ms}|${raio}|${r.tier}${visto.corte}`
  const pintar = (f: Coreografia) => (d: CanvasRenderingContext2D) => {
    try {
      f({
        ctx: d, ms: c.ms, duracao: c.duracao, origem: c.origem, alvo: c.alvo, angulo: c.angulo, raio, tier: r.tier, pele,
        acertos: effect.acertosVisuais, rng: rngSemeado(hashTexto(effect.id)), pedir: orcamentoDoQuadro().pedir, reduzido: movimentoReduzidoNoVfx(),
      })
    } catch (erro) { avisarCoreografiaQuebrada(`${effect.abilityId}:${c.chave}`, erro) }
  }
  if (c.corpo) desenharPixelizado(ctx, ret, paletaDaPele(pele), pintar(c.corpo), { id: `${effect.id}:${c.chave}`, versao })
  if (c.luz) desenharLuz(ctx, ret, pintar(c.luz), { id: `${effect.id}:${c.chave}Luz`, versao })
}

/** A intencao do golpe, por cima dos corpos. `effect.age < delay`: ele ainda nao saiu. */
export function desenharAntecipacao(ctx: CanvasRenderingContext2D, effect: Readonly<WorldEffect>): void {
  const cena = emPalco(effect)
  const { delay } = effect
  if (!cena || movimentoReduzidoNoVfx() || delay <= 0.05 || effect.age >= delay) return
  const { antecipa, antecipaLuz } = cena.palco
  if (!antecipa && !antecipaLuz) return
  const { origem, alvo } = pontos(effect)
  pintarCamada(ctx, effect, cena.r, {
    chave: 'antes', ms: passoDaCoreografia(effect.age * 1000, effect.id), duracao: delay * 1000, origem, alvo,
    angulo: effect.anguloDeAtaque ?? 0, margem: cena.r.entrada.margem ?? { cima: 60, baixo: 40, lados: 60 },
    alcance: cena.r.entrada.alcance, corpo: antecipa, luz: antecipaLuz,
  })
}

const presos = new Map<string, { origem: Ponto; alvo: Ponto; angulo: number }>()

/** Marcas no chao, antes dos corpos. Chamado uma vez por quadro com os efeitos do mundo. */
export function desenharChaoDosGolpes(ctx: CanvasRenderingContext2D, effects: readonly Readonly<WorldEffect>[]): void {
  const vivos = new Set<string>()
  for (const effect of effects) {
    const cena = emPalco(effect)
    if (!cena || (!cena.palco.chao && !cena.palco.chaoLuz)) continue
    vivos.add(effect.id)
    const ms = (effect.age - effect.delay) * 1000
    const duracao = Math.min(TETO_DO_CHAO, cena.palco.duracaoDoChao ?? vidaDoDesenho(cena.r))
    if (ms < 0 || ms >= duracao) continue
    const contato = cena.r.entrada.impactos?.[cena.r.tier]?.[0] ?? 0
    const lugar = presos.get(effect.id) ?? { ...pontos(effect), angulo: effect.anguloDeAtaque ?? 0 }
    if (ms >= contato) presos.set(effect.id, lugar)
    // Rapido enquanto abre; depois e quase estatico.
    const ultimo = cena.r.entrada.impactos?.[cena.r.tier]?.at(-1) ?? contato
    const estreita = telaEstreita(), abrindo = ms < ultimo + 400
    const passo = estreita ? PASSO_DO_CHAO_MS * (abrindo ? 1 : 2) : abrindo ? 1000 / 30 : PASSO_DO_CHAO_MS
    pintarCamada(ctx, effect, cena.r, {
      chave: 'chao', ms: Math.floor(ms / passo) * passo, duracao, ...lugar,
      margem: cena.palco.margemDoChao ?? { cima: 30, baixo: 44, lados: 60 }, alcance: 0,
      corpo: cena.palco.chao,
      // No celular a brasa do chao sai: a luz do golpe ja cobre o mesmo pedaco da tela.
      luz: (estreita || movimentoReduzidoNoVfx()) && cena.palco.chao ? undefined : cena.palco.chaoLuz,
    })
  }
  for (const id of presos.keys()) if (!vivos.has(id)) presos.delete(id)
}

/** Na cacada a cena pertence ao jogador: quem luta longe dele nao escurece nem treme a tela. */
const FORCA_NO_CAMPO = 0.6
const ESCURO_MAXIMO = { duelo: 0.72, campo: 0.42 }
export const TREMOR_MAXIMO = 5

export interface CenaDosGolpes { escuro: number; tinta: string; clarao: number; corDoClarao: string; dx: number; dy: number }

/** Soma o que os golpes em curso pedem da cena. `null` = nada (o caso comum). */
export function cenaDosGolpes(
  effects: readonly Readonly<WorldEffect>[], duelo: boolean, doJogador: (e: Readonly<WorldEffect>) => boolean,
): CenaDosGolpes | null {
  let maior: (EstadoDaCena & { ms: number }) | null = null
  let tremor = 0
  for (const effect of effects) {
    const cena = emPalco(effect)
    if (!cena?.palco.cena || !doJogador(effect)) continue
    const ms = (effect.age - effect.delay) * 1000
    if (ms > Math.max(vidaDoDesenho(cena.r), cena.palco.duracaoDoChao ?? 0)) continue
    const q = cena.palco.cena(ms)
    tremor = Math.max(tremor, q.tremor ?? 0)
    if (!maior || (q.escuro ?? 0) + (q.clarao ?? 0) > (maior.escuro ?? 0) + (maior.clarao ?? 0)) {
      maior = { ...q, ms }
    }
  }
  if (!maior) return null
  const k = duelo ? 1 : FORCA_NO_CAMPO
  // Movimento reduzido: sem tremor nem clarao, e o escuro pela metade.
  const forca = movimentoReduzidoNoVfx() ? 0 : Math.min(TREMOR_MAXIMO, tremor) * k
  const passo = Math.floor(maior.ms / 33)
  return {
    escuro: Math.min(duelo ? ESCURO_MAXIMO.duelo : ESCURO_MAXIMO.campo, Math.max(0, (maior.escuro ?? 0) * k)) * (movimentoReduzidoNoVfx() ? 0.5 : 1),
    tinta: maior.tinta ?? '#070a1e',
    clarao: movimentoReduzidoNoVfx() ? 0 : Math.min(0.6, Math.max(0, maior.clarao ?? 0)) * k,
    corDoClarao: maior.corDoClarao ?? '#ffffff',
    dx: Math.round(Math.sin(passo * 2.4) * forca), dy: Math.round(Math.cos(passo * 3.7) * forca * 0.8),
  }
}

/** O escuro e o clarao, depois do fundo e antes dos corpos. Cor lisa: degrade de tela cheia pesava no celular. */
export function desenharEscuroDosGolpes(
  ctx: CanvasRenderingContext2D, c: CenaDosGolpes, janela: { x: number; y: number; w: number; h: number },
): void {
  if (c.escuro < 0.01 && c.clarao < 0.01) return
  ctx.save()
  for (const [cor, a] of [[c.tinta, c.escuro * 0.9], [c.corDoClarao, c.clarao * 0.9]] as const) {
    if (a < 0.01) continue
    ctx.globalAlpha = a
    ctx.fillStyle = cor
    ctx.fillRect(janela.x, janela.y, janela.w, janela.h)
  }
  ctx.restore()
}
